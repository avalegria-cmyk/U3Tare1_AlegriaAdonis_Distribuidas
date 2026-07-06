const AppError = require("../errors/app-error");
const logger = require("../logs/logger");

function notFoundHandler(req, res, next) {
  next(new AppError("Ruta no encontrada.", 404, "ROUTE_NOT_FOUND"));
}

function errorHandler(error, req, res, next) {
  const status = error.statusCode || 500;
  const code = error.code || "INTERNAL_ERROR";
  const message = status === 500 ? "Ocurrió un error interno en el servidor." : error.message;

  logger[status >= 500 ? "error" : "warn"]({
    event: status >= 500 ? "INTERNAL_ERROR" : "REQUEST_REJECTED",
    status,
    code,
    path: req.originalUrl,
    user: req.user?.sub || null,
    detail: error.message
  });

  res.status(status).json({
    timestamp: new Date().toISOString(),
    status,
    error: code,
    message,
    path: req.originalUrl
  });
}

module.exports = { notFoundHandler, errorHandler };
