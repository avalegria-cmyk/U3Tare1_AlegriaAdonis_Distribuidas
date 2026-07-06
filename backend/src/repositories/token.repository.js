const { pool } = require("../config/database");

async function revoke({ jti, userId, expiresAt, reason }, conn = pool) {
  await conn.query(
    `INSERT INTO revoked_token (jti, user_id, expires_at, reason)
     VALUES (?, ?, FROM_UNIXTIME(?), ?)
     ON DUPLICATE KEY UPDATE revoked_at = CURRENT_TIMESTAMP, reason = VALUES(reason)`,
    [jti, userId, expiresAt, reason]
  );
}

async function isRevoked(jti, conn = pool) {
  const [rows] = await conn.query("SELECT jti FROM revoked_token WHERE jti = ?", [jti]);
  return rows.length > 0;
}

module.exports = { revoke, isRevoked };
