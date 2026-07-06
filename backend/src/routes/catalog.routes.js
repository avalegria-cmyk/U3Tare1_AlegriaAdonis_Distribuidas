const express = require("express");
const catalogController = require("../controllers/catalog.controller");
const { requireAuth, requireRole } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/films", requireAuth, requireRole("CUSTOMER", "ADMIN"), catalogController.listFilms);

module.exports = router;
