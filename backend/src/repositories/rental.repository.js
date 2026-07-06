const { pool } = require("../config/database");

async function createRental({ inventoryId, customerId }, conn = pool) {
  const [result] = await conn.query(
    `INSERT INTO rental (rental_date, inventory_id, customer_id, staff_id)
     VALUES (UTC_TIMESTAMP(), ?, ?, 1)`,
    [inventoryId, customerId]
  );
  return result.insertId;
}

async function createPayment({ customerId, rentalId, amount }, conn = pool) {
  await conn.query(
    `INSERT INTO payment (customer_id, staff_id, rental_id, amount, payment_date)
     VALUES (?, 1, ?, ?, UTC_TIMESTAMP())`,
    [customerId, rentalId, amount]
  );
}

async function findActiveRentalForReturn(rentalId, customerId, conn = pool) {
  const [rows] = await conn.query(
    `SELECT r.*, i.status, f.title
     FROM rental r
     JOIN inventory i ON i.inventory_id = r.inventory_id
     JOIN film f ON f.film_id = i.film_id
     WHERE r.rental_id = ? AND r.customer_id = ? FOR UPDATE`,
    [rentalId, customerId]
  );
  return rows[0] || null;
}

async function markReturned(rentalId, conn = pool) {
  await conn.query("UPDATE rental SET return_date = UTC_TIMESTAMP() WHERE rental_id = ?", [rentalId]);
}

async function listByCustomer(customerId, conn = pool) {
  const [rows] = await conn.query(
    `SELECT
       r.rental_id AS rentalId,
       r.rental_date AS rentalDate,
       r.return_date AS returnDate,
       i.inventory_id AS inventoryId,
       f.title,
       p.amount
     FROM rental r
     JOIN inventory i ON i.inventory_id = r.inventory_id
     JOIN film f ON f.film_id = i.film_id
     LEFT JOIN payment p ON p.rental_id = r.rental_id
     WHERE r.customer_id = ?
     ORDER BY r.rental_date DESC`,
    [customerId]
  );
  return rows;
}

async function listAll(conn = pool) {
  const [rows] = await conn.query(
    `SELECT
       r.rental_id AS rentalId,
       r.rental_date AS rentalDate,
       r.return_date AS returnDate,
       c.email AS customerEmail,
       i.inventory_id AS inventoryId,
       f.title,
       p.amount
     FROM rental r
     JOIN customer c ON c.customer_id = r.customer_id
     JOIN inventory i ON i.inventory_id = r.inventory_id
     JOIN film f ON f.film_id = i.film_id
     LEFT JOIN payment p ON p.rental_id = r.rental_id
     ORDER BY r.rental_date DESC
     LIMIT 100`
  );
  return rows;
}

module.exports = {
  createRental,
  createPayment,
  findActiveRentalForReturn,
  markReturned,
  listByCustomer,
  listAll
};
