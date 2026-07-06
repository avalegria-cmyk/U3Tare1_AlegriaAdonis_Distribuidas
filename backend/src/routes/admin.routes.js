const express = require("express");
const adminController = require("../controllers/admin.controller");
const { requireAuth, requireRole } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(requireAuth, requireRole("ADMIN"));
router.get("/films", adminController.listFilms);
router.post("/films", adminController.createFilm);
router.patch("/films/:filmId", adminController.updateFilm);
router.post("/films/:filmId/inventory", adminController.addInventory);
router.patch("/inventory/:inventoryId/status", adminController.updateInventoryStatus);
router.get("/rentals", adminController.listRentals);

module.exports = router;
