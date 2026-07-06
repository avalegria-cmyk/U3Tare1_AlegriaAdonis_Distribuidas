require("dotenv").config();

const env = {
  PORT: Number(process.env.PORT || 3000),
  DB_HOST: process.env.DB_HOST || "localhost",
  DB_PORT: Number(process.env.DB_PORT || 3306),
  DB_NAME: process.env.DB_NAME || "sakila",
  DB_USER: process.env.DB_USER || "sakila_user",
  DB_PASSWORD: process.env.DB_PASSWORD || "sakila_pass",
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
  JWT_SECRET: process.env.JWT_SECRET || "change_this_secret_for_production",
  JWT_EXPIRATION: process.env.JWT_EXPIRATION || "1h",
  FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:5173",
  ALLOW_DEV_LOGIN: String(process.env.ALLOW_DEV_LOGIN || "false") === "true",
  EMAIL_USER: process.env.EMAIL_USER || "",
  EMAIL_APP_PASSWORD: process.env.EMAIL_APP_PASSWORD || "",
  CODE_TTL_MINUTES: Number(process.env.CODE_TTL_MINUTES || 5),
  MAX_VERIFICATION_ATTEMPTS: Number(process.env.MAX_VERIFICATION_ATTEMPTS || 5)
};

function validateEnv() {
  const required = ["DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD", "JWT_SECRET"];
  const missing = required.filter((key) => !env[key]);

  if (missing.length > 0) {
    throw new Error(`Faltan variables de entorno: ${missing.join(", ")}`);
  }

  if (!Number.isInteger(env.PORT) || env.PORT <= 0) {
    throw new Error("PORT debe ser un entero positivo.");
  }

  if (!Number.isFinite(env.CODE_TTL_MINUTES) || env.CODE_TTL_MINUTES <= 0) {
    throw new Error("CODE_TTL_MINUTES debe ser un número positivo.");
  }

  if (!Number.isInteger(env.MAX_VERIFICATION_ATTEMPTS) || env.MAX_VERIFICATION_ATTEMPTS <= 0) {
    throw new Error("MAX_VERIFICATION_ATTEMPTS debe ser un entero positivo.");
  }
}

module.exports = { env, validateEnv };
