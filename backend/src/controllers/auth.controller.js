const authService = require("../services/auth.service");
const { env } = require("../config/env");

async function googleLogin(req, res, next) {
  try {
    const result = await authService.loginWithGoogle(req.body.credential);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

function googleClientId(req, res) {
  res.status(200).json({
    googleClientId: env.GOOGLE_CLIENT_ID
  });
}

async function passwordLogin(req, res, next) {
  try {
    const result = await authService.loginWithPassword(req.body);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function devLogin(req, res, next) {
  try {
    const result = await authService.devLogin(req.body);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function me(req, res) {
  res.status(200).json({ user: req.user });
}

async function logout(req, res, next) {
  try {
    await authService.logout(req.user);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

async function requestRecovery(req, res, next) {
  try {
    const result = await authService.requestAccountRecovery(req.body.email);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function verifyRecovery(req, res, next) {
  try {
    const result = await authService.verifyAccountRecovery(req.body);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  googleLogin,
  googleClientId,
  passwordLogin,
  devLogin,
  me,
  logout,
  requestRecovery,
  verifyRecovery
};
