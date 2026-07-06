const adminService = require("../services/admin.service");

async function listFilms(req, res, next) {
  try {
    const films = await adminService.listFilms(req.query.search);
    res.status(200).json({ films });
  } catch (error) {
    next(error);
  }
}

async function createFilm(req, res, next) {
  try {
    const result = await adminService.createFilm(req.body, req.user);
    res.status(201).json({ message: "Película creada correctamente.", ...result });
  } catch (error) {
    next(error);
  }
}

async function updateFilm(req, res, next) {
  try {
    const result = await adminService.updateFilm(req.params.filmId, req.body, req.user);
    res.status(200).json({ message: "Película actualizada correctamente.", ...result });
  } catch (error) {
    next(error);
  }
}

async function addInventory(req, res, next) {
  try {
    const result = await adminService.addInventory(req.params.filmId, req.body.copies, req.user);
    res.status(201).json({ message: "Inventario agregado correctamente.", ...result });
  } catch (error) {
    next(error);
  }
}

async function updateInventoryStatus(req, res, next) {
  try {
    const result = await adminService.setInventoryStatus(req.params.inventoryId, req.body.status, req.user);
    res.status(200).json({ message: "Estado de inventario actualizado.", ...result });
  } catch (error) {
    next(error);
  }
}

async function listRentals(req, res, next) {
  try {
    const rentals = await adminService.listRentals();
    res.status(200).json({ rentals });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listFilms,
  createFilm,
  updateFilm,
  addInventory,
  updateInventoryStatus,
  listRentals
};
