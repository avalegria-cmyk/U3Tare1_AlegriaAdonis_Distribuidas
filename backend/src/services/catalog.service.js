const filmRepository = require("../repositories/film.repository");

async function listFilms(search) {
  return filmRepository.listAvailable(search || "");
}

module.exports = { listFilms };
