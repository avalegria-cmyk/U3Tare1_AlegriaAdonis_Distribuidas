const { pool } = require("../config/database");

async function listAvailable(search = "", conn = pool) {
  const params = [`%${search}%`];
  const [rows] = await conn.query(
    `SELECT
       f.film_id AS filmId,
       f.title,
       f.description,
       f.release_year AS releaseYear,
       f.rental_rate AS rentalRate,
       f.active,
       SUM(CASE WHEN i.status = 'AVAILABLE' THEN 1 ELSE 0 END) AS availableCopies,
       MIN(CASE WHEN i.status = 'AVAILABLE' THEN i.inventory_id ELSE NULL END) AS firstAvailableInventoryId
     FROM film f
     LEFT JOIN inventory i ON i.film_id = f.film_id
     WHERE f.active = TRUE AND f.title LIKE ?
     GROUP BY f.film_id
     ORDER BY f.title`,
    params
  );
  return rows;
}

async function listAdmin(search = "", conn = pool) {
  const [rows] = await conn.query(
    `SELECT
       f.film_id AS filmId,
       f.title,
       f.description,
       f.release_year AS releaseYear,
       f.rental_rate AS rentalRate,
       f.active,
       COUNT(i.inventory_id) AS totalCopies,
       SUM(CASE WHEN i.status = 'AVAILABLE' THEN 1 ELSE 0 END) AS availableCopies,
       SUM(CASE WHEN i.status = 'RENTED' THEN 1 ELSE 0 END) AS rentedCopies,
       SUM(CASE WHEN i.status = 'INACTIVE' THEN 1 ELSE 0 END) AS inactiveCopies
     FROM film f
     LEFT JOIN inventory i ON i.film_id = f.film_id
     WHERE f.title LIKE ?
     GROUP BY f.film_id
     ORDER BY f.title`,
    [`%${search}%`]
  );
  return rows;
}

async function createFilm(data, conn = pool) {
  const [result] = await conn.query(
    `INSERT INTO film (title, description, release_year, language_id, rental_rate, active)
     VALUES (?, ?, ?, 1, ?, TRUE)`,
    [data.title, data.description || "", data.releaseYear || null, data.rentalRate || 2.99]
  );
  return result.insertId;
}

async function updateFilm(filmId, data, conn = pool) {
  await conn.query(
    `UPDATE film
     SET title = COALESCE(?, title),
         description = COALESCE(?, description),
         release_year = COALESCE(?, release_year),
         rental_rate = COALESCE(?, rental_rate),
         active = COALESCE(?, active)
     WHERE film_id = ?`,
    [
      data.title ?? null,
      data.description ?? null,
      data.releaseYear ?? null,
      data.rentalRate ?? null,
      typeof data.active === "boolean" ? data.active : null,
      filmId
    ]
  );
}

async function findFilmById(filmId, conn = pool) {
  const [rows] = await conn.query("SELECT * FROM film WHERE film_id = ?", [filmId]);
  return rows[0] || null;
}

module.exports = {
  listAvailable,
  listAdmin,
  createFilm,
  updateFilm,
  findFilmById
};
