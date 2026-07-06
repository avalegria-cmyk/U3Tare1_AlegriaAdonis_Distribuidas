const express = require("express");
const authController = require("../controllers/auth.controller");
const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/google-client-id", authController.googleClientId);
router.post("/login", authController.passwordLogin);
router.post("/google", authController.googleLogin);
router.post("/dev-login", authController.devLogin);
router.post("/recovery/request", authController.requestRecovery);
router.post("/recovery/verify", authController.verifyRecovery);
router.get("/me", requireAuth, authController.me);
router.post("/logout", requireAuth, authController.logout);

module.exports = router;
