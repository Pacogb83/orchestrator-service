const express = require('express');
const cors = require("cors");
const orchestratorRoutes = require('./routes/orchestrator.routes');

const app = express();

app.use(cors());

// Middleware para interpretar peticiones JSON
app.use(express.json());

// Registrar rutas
app.use('/', orchestratorRoutes);

module.exports = app;