const catalogService = require("../services/catalog.service");

async function listFilms(req, res, next) {
  try {
    const films = await catalogService.listFilms(req.query.search);
    res.status(200).json({ films });
  } catch (error) {
    next(error);
  }
}

module.exports = { listFilms };
