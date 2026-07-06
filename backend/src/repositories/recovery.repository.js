const { pool } = require("../config/database");

async function createRecoveryCode({ userId, email, codeHash, expiresAt }, conn = pool) {
  await conn.query(
    `UPDATE email_recovery_code
     SET used_at = CURRENT_TIMESTAMP
     WHERE user_id = ? AND used_at IS NULL`,
    [userId]
  );

  const [result] = await conn.query(
    `INSERT INTO email_recovery_code (user_id, email, code_hash, expires_at)
     VALUES (?, ?, ?, ?)`,
    [userId, email, codeHash, expiresAt]
  );

  return result.insertId;
}

async function findActiveByEmail(email, conn = pool) {
  const [rows] = await conn.query(
    `SELECT *
     FROM email_recovery_code
     WHERE email = ? AND used_at IS NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

async function incrementAttempts(recoveryId, conn = pool) {
  await conn.query(
    "UPDATE email_recovery_code SET attempts = attempts + 1 WHERE recovery_id = ?",
    [recoveryId]
  );
}

async function markUsed(recoveryId, conn = pool) {
  await conn.query(
    "UPDATE email_recovery_code SET used_at = CURRENT_TIMESTAMP WHERE recovery_id = ?",
    [recoveryId]
  );
}

module.exports = {
  createRecoveryCode,
  findActiveByEmail,
  incrementAttempts,
  markUsed
};
