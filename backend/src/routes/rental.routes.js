const express = require("express");
const rentalController = require("../controllers/rental.controller");
const { requireAuth, requireRole } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/me", requireAuth, requireRole("CUSTOMER"), rentalController.listMyRentals);
router.post("/", requireAuth, requireRole("CUSTOMER"), rentalController.createRental);
router.post("/:rentalId/return", requireAuth, requireRole("CUSTOMER"), rentalController.returnRental);

module.exports = router;
