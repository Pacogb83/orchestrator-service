const orchestratorService = require("../services/orchestrator.service");

async function health(req, res) {
    try {
        const result = await orchestratorService.checkHealth();
        res.status(200).json(result);
    } catch (error) {
        console.error("Error en healthcheck del orquestador:", error.message);
        const status = error.status || 503;
        res.status(status).json({
            status: "error",
            service: "orchestrator-service",
            message: error.message,
            details: error.details || null
        });
    }
}

async function execute(req, res) {
    try {
        const result = await orchestratorService.runExecution();
        res.status(200).json(result);
    } catch (error) {
        console.error("Error en POST /executions:", error.message);
        const status = error.status || 500;
        res.status(status).json({
            error: error.message || "Error inesperado en el orquestador"
        });
    }
}

module.exports = {
    health,
    execute
};