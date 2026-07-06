const { transaction } = require("../config/database");
const inventoryRepository = require("../repositories/inventory.repository");
const rentalRepository = require("../repositories/rental.repository");
const logger = require("../logs/logger");
const { BadRequestError, ConflictError, NotFoundError } = require("../errors/http-errors");

async function rentMovie({ inventoryId, user }) {
  const numericInventoryId = Number(inventoryId);

  if (!Number.isInteger(numericInventoryId) || numericInventoryId <= 0) {
    throw new BadRequestError("Debe seleccionar un ejemplar válido.", "INVALID_INVENTORY_ID");
  }

  if (!user.customerId) {
    throw new BadRequestError("El usuario no tiene cliente asociado.", "CUSTOMER_REQUIRED");
  }

  const result = await transaction(async (conn) => {
    const item = await inventoryRepository.lockAvailableCopy(numericInventoryId, conn);
    if (!item) {
      throw new ConflictError("No hay disponibilidad para el ejemplar seleccionado.", "FILM_NOT_AVAILABLE");
    }

    const rentalId = await rentalRepository.createRental({
      inventoryId: numericInventoryId,
      customerId: user.customerId
    }, conn);

    await inventoryRepository.markStatus(numericInventoryId, "RENTED", conn);
    await rentalRepository.createPayment({
      customerId: user.customerId,
      rentalId,
      amount: item.rental_rate
    }, conn);

    return {
      rentalId,
      inventoryId: numericInventoryId,
      title: item.title,
      amount: item.rental_rate
    };
  });

  logger.info({
    event: "RENTAL_CREATED",
    user: user.sub,
    rental: result.rentalId,
    inventory: result.inventoryId
  });

  return result;
}

async function returnMovie({ rentalId, user }) {
  const numericRentalId = Number(rentalId);
  if (!Number.isInteger(numericRentalId) || numericRentalId <= 0) {
    throw new BadRequestError("Debe seleccionar un alquiler válido.", "INVALID_RENTAL_ID");
  }

  const result = await transaction(async (conn) => {
    const rental = await rentalRepository.findActiveRentalForReturn(
      numericRentalId,
      user.customerId,
      conn
    );

    if (!rental) {
      throw new NotFoundError("El alquiler no existe para este cliente.", "RENTAL_NOT_FOUND");
    }

    if (rental.return_date) {
      throw new ConflictError("La devolución ya fue registrada.", "RETURN_ALREADY_REGISTERED");
    }

    await rentalRepository.markReturned(numericRentalId, conn);
    await inventoryRepository.markStatus(rental.inventory_id, "AVAILABLE", conn);

    return {
      rentalId: numericRentalId,
      inventoryId: rental.inventory_id,
      title: rental.title
    };
  });

  logger.info({
    event: "RETURN_REGISTERED",
    user: user.sub,
    rental: result.rentalId,
    inventory: result.inventoryId
  });

  return result;
}

async function listMyRentals(user) {
  if (!user.customerId) {
    throw new BadRequestError("El usuario no tiene cliente asociado.", "CUSTOMER_REQUIRED");
  }
  return rentalRepository.listByCustomer(user.customerId);
}

module.exports = {
  rentMovie,
  returnMovie,
  listMyRentals
};
