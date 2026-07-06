const jwt = require("jsonwebtoken");
const { env } = require("../config/env");
const tokenRepository = require("../repositories/token.repository");
const logger = require("../logs/logger");
const { UnauthorizedError, ForbiddenError } = require("../errors/http-errors");

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");

    if (scheme !== "Bearer" || !token) {
      logger.warn({ event: "ACCESS_WITHOUT_TOKEN", path: req.originalUrl });
      throw new UnauthorizedError("Debe enviar un token Bearer.", "TOKEN_REQUIRED");
    }

    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: "sakila-rental-api",
      audience: "sakila-web-client"
    });

    if (await tokenRepository.isRevoked(payload.jti)) {
      logger.warn({ event: "TOKEN_REVOKED_REUSE", user: payload.sub, jti: payload.jti });
      throw new UnauthorizedError("El token fue revocado.", "TOKEN_REVOKED");
    }

    req.user = payload;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return next(new UnauthorizedError("El token está vencido.", "TOKEN_EXPIRED"));
    }
    if (error.name === "JsonWebTokenError") {
      return next(new UnauthorizedError("El token es inválido.", "TOKEN_INVALID"));
    }
    return next(error);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      logger.warn({
        event: "FORBIDDEN_ROLE",
        user: req.user?.sub || null,
        role: req.user?.role || null,
        required: roles.join(","),
        path: req.originalUrl
      });
      return next(new ForbiddenError("No tiene permisos para esta operación.", "FORBIDDEN_ROLE"));
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };
