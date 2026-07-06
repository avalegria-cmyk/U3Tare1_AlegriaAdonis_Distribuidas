const rentalService = require("../services/rental.service");

async function createRental(req, res, next) {
  try {
    const rental = await rentalService.rentMovie({
      inventoryId: req.body.inventoryId,
      user: req.user
    });
    res.status(201).json({ message: "Alquiler registrado correctamente.", rental });
  } catch (error) {
    next(error);
  }
}

async function listMyRentals(req, res, next) {
  try {
    const rentals = await rentalService.listMyRentals(req.user);
    res.status(200).json({ rentals });
  } catch (error) {
    next(error);
  }
}

async function returnRental(req, res, next) {
  try {
    const rental = await rentalService.returnMovie({
      rentalId: req.params.rentalId,
      user: req.user
    });
    res.status(200).json({ message: "Devolución registrada correctamente.", rental });
  } catch (error) {
    next(error);
  }
}

module.exports = { createRental, listMyRentals, returnRental };
