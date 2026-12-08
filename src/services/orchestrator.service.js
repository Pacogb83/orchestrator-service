const crypto = require("crypto");

const ACQUISITION_URL = process.env.ACQUISITION_URL || "http://localhost:3001";
const PREDICTION_URL = process.env.PREDICTION_URL || "http://localhost:3002";

async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
    try {
        const response = await fetch(url, {
            ...options,
            signal: AbortSignal.timeout(timeoutMs)
        });
        return response;
    } catch (error) {
        if (error.name === "TimeoutError" || error.name === "AbortError") {
            const timeoutErr = new Error(`Timeout al conectar con ${url}`);
            timeoutErr.status = 504;
            throw timeoutErr;
        }
        const gatewayErr = new Error(`Error de conexión con ${url}: ${error.message}`);
        gatewayErr.status = 502;
        throw gatewayErr;
    }
}

async function checkHealth() {
    const [acqRes, predRes] = await Promise.all([
        fetchWithTimeout(`${ACQUISITION_URL}/health`, { method: "GET" }, 5000),
        fetchWithTimeout(`${PREDICTION_URL}/ready`, { method: "GET" }, 5000)
    ]);

    if (!acqRes.ok || !predRes.ok) {
        const error = new Error("Alguno de los servicios dependientes no está disponible");
        error.status = 503;
        error.details = {
            acquisition: acqRes.ok ? "ok" : `error (${acqRes.status})`,
            prediction: predRes.ok ? "ready" : `not ready (${predRes.status})`
        };
        throw error;
    }

    return {
        status: "ok",
        service: "orchestrator-service",
        dependencies: {
            acquisition: "ok",
            prediction: "ready"
        }
    };
}

async function runExecution() {
    const correlationId = crypto.randomUUID();

    // 1. Solicitar adquisición de datos a acquisition-service
    const acqRes = await fetchWithTimeout(`${ACQUISITION_URL}/samples`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
    });

    if (!acqRes.ok) {
        const error = new Error(`acquisition-service respondió con estado ${acqRes.status}`);
        error.status = 502;
        throw error;
    }

    const acqData = await acqRes.json();

    // 2. Enviar features y metadatos a prediction-service
    const predRes = await fetchWithTimeout(`${PREDICTION_URL}/predictions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            features: acqData.features,
            meta: {
                dataId: acqData.dataId,
                source: "orchestrator",
                correlationId
            }
        })
    });

    if (!predRes.ok) {
        const error = new Error(`prediction-service respondió con estado ${predRes.status}`);
        error.status = 502;
        throw error;
    }

    const predData = await predRes.json();

    // 3. Devolver resultado compacto al cliente
    return {
        dataId: acqData.dataId,
        predictionId: predData.predictionId,
        prediction: predData.prediction,
        timestamp: predData.timestamp
    };
}

module.exports = {
    checkHealth,
    runExecution
};