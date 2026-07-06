const app = require("./app");
const { validateEnv, env } = require("./config/env");
const { pool } = require("./config/database");
const logger = require("./logs/logger");

async function start() {
  validateEnv();
  await pool.query("SELECT 1");

  app.listen(env.PORT, () => {
    logger.info({
      event: "SERVER_STARTED",
      service: "sakila-rental-api",
      port: env.PORT
    });
  });
}

start().catch((error) => {
  logger.error({ event: "SERVER_START_FAILED", detail: error.message });
  process.exit(1);
});
