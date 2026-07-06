const { pool } = require("../config/database");

async function findByEmail(email, conn = pool) {
  const [rows] = await conn.query("SELECT * FROM app_user WHERE email = ?", [email]);
  return rows[0] || null;
}

async function findById(userId, conn = pool) {
  const [rows] = await conn.query("SELECT * FROM app_user WHERE user_id = ?", [userId]);
  return rows[0] || null;
}

async function createCustomerUser({ email, name, googleId }, conn = pool) {
  const [nameParts] = [String(name || email).trim().split(/\s+/)];
  const firstName = nameParts[0] || "Cliente";
  const lastName = nameParts.slice(1).join(" ") || "Sakila";

  const [customerResult] = await conn.query(
    `INSERT INTO customer (store_id, first_name, last_name, email, address_id, active, create_date)
     VALUES (1, ?, ?, ?, 1, TRUE, UTC_TIMESTAMP())`,
    [firstName, lastName, email]
  );

  const [userResult] = await conn.query(
    "INSERT INTO app_user (google_id, email, name, role, customer_id, active) VALUES (?, ?, ?, 'CUSTOMER', ?, TRUE)",
    [googleId || null, email, name || email, customerResult.insertId]
  );

  return findById(userResult.insertId, conn);
}

async function updateGoogleId(userId, googleId, conn = pool) {
  await conn.query("UPDATE app_user SET google_id = ? WHERE user_id = ?", [googleId, userId]);
  return findById(userId, conn);
}

async function updatePasswordHash(userId, passwordHash, conn = pool) {
  await conn.query("UPDATE app_user SET password_hash = ? WHERE user_id = ?", [passwordHash, userId]);
  return findById(userId, conn);
}

module.exports = {
  findByEmail,
  findById,
  createCustomerUser,
  updateGoogleId,
  updatePasswordHash
};
