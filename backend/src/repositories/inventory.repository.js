const { pool } = require("../config/database");

async function addInventory(filmId, copies = 1, conn = pool) {
  const values = Array.from({ length: copies }, () => [filmId, 1, "AVAILABLE"]);
  await conn.query("INSERT INTO inventory (film_id, store_id, status) VALUES ?", [values]);
}

async function findById(inventoryId, conn = pool) {
  const [rows] = await conn.query(
    `SELECT i.*, f.title, f.rental_rate, f.active AS film_active
     FROM inventory i
     JOIN film f ON f.film_id = i.film_id
     WHERE i.inventory_id = ?`,
    [inventoryId]
  );
  return rows[0] || null;
}

async function lockAvailableCopy(inventoryId, conn = pool) {
  const [rows] = await conn.query(
    `SELECT i.*, f.title, f.rental_rate, f.active AS film_active
     FROM inventory i
     JOIN film f ON f.film_id = i.film_id
     WHERE i.inventory_id = ? AND i.status = 'AVAILABLE' AND f.active = TRUE
     FOR UPDATE`,
    [inventoryId]
  );
  return rows[0] || null;
}

async function markStatus(inventoryId, status, conn = pool) {
  await conn.query("UPDATE inventory SET status = ? WHERE inventory_id = ?", [status, inventoryId]);
}

module.exports = {
  addInventory,
  findById,
  lockAvailableCopy,
  markStatus
};
