const { transaction } = require("../config/database");
const filmRepository = require("../repositories/film.repository");
const inventoryRepository = require("../repositories/inventory.repository");
const rentalRepository = require("../repositories/rental.repository");
const logger = require("../logs/logger");
const { BadRequestError, NotFoundError } = require("../errors/http-errors");

async function listFilms(search) {
  return filmRepository.listAdmin(search || "");
}

async function createFilm(data, user) {
  if (!data.title || !String(data.title).trim()) {
    throw new BadRequestError("El título es obligatorio.", "TITLE_REQUIRED");
  }

  const filmId = await filmRepository.createFilm({
    title: String(data.title).trim(),
    description: data.description || "",
    releaseYear: data.releaseYear ? Number(data.releaseYear) : null,
    rentalRate: data.rentalRate ? Number(data.rentalRate) : 2.99
  });

  logger.info({ event: "FILM_CREATED", user: user.sub, film: filmId });
  return { filmId };
}

async function updateFilm(filmId, data, user) {
  const film = await filmRepository.findFilmById(filmId);
  if (!film) {
    throw new NotFoundError("La película no existe.", "FILM_NOT_FOUND");
  }

  await filmRepository.updateFilm(filmId, data);
  logger.info({ event: "FILM_UPDATED", user: user.sub, film: Number(filmId) });
  return { filmId: Number(filmId) };
}

async function addInventory(filmId, copies, user) {
  const numericCopies = Number(copies || 1);
  if (!Number.isInteger(numericCopies) || numericCopies <= 0) {
    throw new BadRequestError("La cantidad debe ser un entero mayor que cero.", "INVALID_COPIES");
  }

  const film = await filmRepository.findFilmById(filmId);
  if (!film) {
    throw new NotFoundError("La película no existe.", "FILM_NOT_FOUND");
  }

  await inventoryRepository.addInventory(filmId, numericCopies);
  logger.info({ event: "INVENTORY_ADDED", user: user.sub, film: Number(filmId), copies: numericCopies });
  return { filmId: Number(filmId), copies: numericCopies };
}

async function setInventoryStatus(inventoryId, status, user) {
  if (!["AVAILABLE", "RENTED", "INACTIVE"].includes(status)) {
    throw new BadRequestError("Estado de inventario inválido.", "INVALID_INVENTORY_STATUS");
  }

  const item = await inventoryRepository.findById(inventoryId);
  if (!item) {
    throw new NotFoundError("El ejemplar no existe.", "INVENTORY_NOT_FOUND");
  }

  await inventoryRepository.markStatus(inventoryId, status);
  logger.info({ event: "INVENTORY_STATUS_CHANGED", user: user.sub, inventory: Number(inventoryId), status });
  return { inventoryId: Number(inventoryId), status };
}

async function listRentals() {
  return rentalRepository.listAll();
}

module.exports = {
  listFilms,
  createFilm,
  updateFilm,
  addInventory,
  setInventoryStatus,
  listRentals
};
