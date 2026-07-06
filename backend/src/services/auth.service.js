const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { OAuth2Client } = require("google-auth-library");
const { env } = require("../config/env");
const { transaction } = require("../config/database");
const userRepository = require("../repositories/user.repository");
const tokenRepository = require("../repositories/token.repository");
const recoveryRepository = require("../repositories/recovery.repository");
const emailService = require("./email.service");
const logger = require("../logs/logger");
const { adaptGoogleProfile } = require("../utils/google.adapter");
const { BadRequestError, UnauthorizedError, ForbiddenError, NotFoundError } = require("../errors/http-errors");

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID || undefined);

function publicUser(user) {
  return {
    id: user.user_id,
    email: user.email,
    name: user.name,
    role: user.role,
    customerId: user.customer_id
  };
}

function signToken(user) {
  const payload = {
    sub: user.user_id,
    email: user.email,
    name: user.name,
    role: user.role,
    customerId: user.customer_id,
    jti: crypto.randomUUID()
  };

  const token = jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRATION,
    issuer: "sakila-rental-api",
    audience: "sakila-web-client"
  });

  logger.info({
    event: "JWT_CREATED",
    user: user.user_id,
    role: user.role,
    jti: payload.jti
  });

  return token;
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function generateRecoveryCode() {
  return crypto.randomInt(100000, 1000000).toString();
}

function hashRecoveryCode(code) {
  return crypto.createHash("sha256").update(String(code)).digest("hex");
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const iterations = 120000;
  const derived = crypto.pbkdf2Sync(String(password), salt, iterations, 32, "sha256").toString("hex");
  return `pbkdf2$${iterations}$${salt}$${derived}`;
}

function verifyPassword(password, passwordHash) {
  if (!passwordHash) {
    return false;
  }

  const [algorithm, iterationsText, salt, expectedHash] = String(passwordHash).split("$");
  if (algorithm !== "pbkdf2" || !iterationsText || !salt || !expectedHash) {
    return false;
  }

  const iterations = Number(iterationsText);
  const actual = crypto.pbkdf2Sync(String(password), salt, iterations, 32, "sha256");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function compareCodeHash(code, expectedHash) {
  const actual = Buffer.from(hashRecoveryCode(code), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function recoveryExpirationDate() {
  return new Date(Date.now() + env.CODE_TTL_MINUTES * 60 * 1000);
}

async function verifyGoogleCredential(credential) {
  if (!credential) {
    throw new BadRequestError("La credencial de Google es obligatoria.", "GOOGLE_CREDENTIAL_REQUIRED");
  }

  if (!env.GOOGLE_CLIENT_ID) {
    throw new BadRequestError("GOOGLE_CLIENT_ID no está configurado.", "GOOGLE_CLIENT_NOT_CONFIGURED");
  }

  const ticket = await googleClient.verifyIdToken({
    idToken: credential,
    audience: env.GOOGLE_CLIENT_ID
  });

  return ticket.getPayload();
}

async function loginWithGoogle(credential) {
  const payload = await verifyGoogleCredential(credential);
  const email = String(payload.email || "").toLowerCase();

  if (!payload.email_verified) {
    throw new UnauthorizedError("Google no confirmó el correo del usuario.", "GOOGLE_EMAIL_NOT_VERIFIED");
  }

  const user = await transaction(async (conn) => {
    let currentUser = await userRepository.findByEmail(email, conn);
    if (!currentUser) {
      currentUser = await userRepository.createCustomerUser({
        email,
        name: payload.name,
        googleId: payload.sub
      }, conn);
    } else if (!currentUser.google_id) {
      currentUser = await userRepository.updateGoogleId(currentUser.user_id, payload.sub, conn);
    }
    return currentUser;
  });

  if (!user.active) {
    throw new ForbiddenError("El usuario se encuentra inactivo.", "USER_INACTIVE");
  }

  const adapted = adaptGoogleProfile(payload, user);
  const token = signToken(user);

  logger.info({ event: "LOGIN_SUCCESS", user: user.user_id, provider: "google" });
  return { token, user: publicUser({ ...user, name: adapted.name }) };
}

async function loginWithPassword({ email, password }) {
  const cleanEmail = normalizeEmail(email);
  const cleanPassword = String(password || "");

  if (!cleanEmail || !isValidEmail(cleanEmail) || !cleanPassword) {
    throw new BadRequestError("Debe ingresar correo y contraseña.", "LOGIN_DATA_REQUIRED");
  }

  const user = await userRepository.findByEmail(cleanEmail);
  if (!user || !verifyPassword(cleanPassword, user.password_hash)) {
    throw new UnauthorizedError("Correo o contraseña incorrectos.", "INVALID_CREDENTIALS");
  }

  if (!user.active) {
    throw new ForbiddenError("El usuario se encuentra inactivo.", "USER_INACTIVE");
  }

  const token = signToken(user);
  logger.info({ event: "LOGIN_SUCCESS", user: user.user_id, provider: "password" });
  return { token, user: publicUser(user) };
}

async function devLogin({ email, name, role }) {
  if (!env.ALLOW_DEV_LOGIN) {
    throw new ForbiddenError("El inicio de sesión demo está deshabilitado.", "DEV_LOGIN_DISABLED");
  }

  const cleanEmail = String(email || "").toLowerCase().trim();
  if (!cleanEmail) {
    throw new BadRequestError("El correo es obligatorio.", "EMAIL_REQUIRED");
  }

  const user = await transaction(async (conn) => {
    let currentUser = await userRepository.findByEmail(cleanEmail, conn);
    if (!currentUser) {
      currentUser = await userRepository.createCustomerUser({
        email: cleanEmail,
        name: name || cleanEmail,
        googleId: null
      }, conn);
    }

    if (role && currentUser.email.endsWith("@example.com")) {
      await conn.query("UPDATE app_user SET role = ? WHERE user_id = ?", [role, currentUser.user_id]);
      currentUser = await userRepository.findById(currentUser.user_id, conn);
    }

    return currentUser;
  });

  const token = signToken(user);
  logger.info({ event: "LOGIN_SUCCESS", user: user.user_id, provider: "dev" });
  return { token, user: publicUser(user) };
}

async function logout(user) {
  await tokenRepository.revoke({
    jti: user.jti,
    userId: user.sub,
    expiresAt: user.exp,
    reason: "USER_LOGOUT"
  });

  logger.info({ event: "TOKEN_REVOKED", user: user.sub, jti: user.jti, reason: "USER_LOGOUT" });
}

async function requestAccountRecovery(email) {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail || !isValidEmail(cleanEmail)) {
    throw new BadRequestError("Debe ingresar un correo válido.", "INVALID_EMAIL");
  }

  const user = await userRepository.findByEmail(cleanEmail);
  if (!user) {
    throw new NotFoundError("No existe una cuenta registrada con ese correo.", "USER_NOT_FOUND");
  }

  if (!user.active) {
    throw new ForbiddenError("El usuario se encuentra inactivo.", "USER_INACTIVE");
  }

  const code = generateRecoveryCode();
  const expiresAt = recoveryExpirationDate();

  await transaction(async (conn) => {
    await recoveryRepository.createRecoveryCode({
      userId: user.user_id,
      email: cleanEmail,
      codeHash: hashRecoveryCode(code),
      expiresAt
    }, conn);
  });

  await emailService.sendRecoveryEmail({
    name: user.name,
    email: cleanEmail,
    code
  });

  logger.info({ event: "RECOVERY_CODE_SENT", user: user.user_id });
  return {
    message: "Se envió un código de recuperación al correo registrado.",
    codeExpiresAt: expiresAt.toISOString()
  };
}

async function verifyAccountRecovery({ email, code }) {
  const cleanEmail = normalizeEmail(email);
  const cleanCode = String(code || "").trim();

  if (!cleanEmail || !isValidEmail(cleanEmail) || !cleanCode) {
    throw new BadRequestError("El correo y el código son obligatorios.", "RECOVERY_DATA_REQUIRED");
  }

  const recovery = await recoveryRepository.findActiveByEmail(cleanEmail);
  if (!recovery) {
    throw new NotFoundError("No hay un código de recuperación activo para ese correo.", "RECOVERY_CODE_NOT_FOUND");
  }

  if (new Date(recovery.expires_at).getTime() < Date.now()) {
    await recoveryRepository.markUsed(recovery.recovery_id);
    throw new BadRequestError("El código ha expirado. Solicite uno nuevo.", "RECOVERY_CODE_EXPIRED");
  }

  if (recovery.attempts >= env.MAX_VERIFICATION_ATTEMPTS) {
    await recoveryRepository.markUsed(recovery.recovery_id);
    throw new BadRequestError("Se alcanzó el número máximo de intentos. Solicite un nuevo código.", "RECOVERY_ATTEMPTS_EXCEEDED");
  }

  if (!compareCodeHash(cleanCode, recovery.code_hash)) {
    await recoveryRepository.incrementAttempts(recovery.recovery_id);
    const remainingAttempts = Math.max(env.MAX_VERIFICATION_ATTEMPTS - recovery.attempts - 1, 0);
    throw new BadRequestError(`El código es incorrecto. Intentos restantes: ${remainingAttempts}`, "RECOVERY_CODE_INVALID");
  }

  const user = await userRepository.findById(recovery.user_id);
  if (!user) {
    throw new NotFoundError("La cuenta asociada al código no existe.", "USER_NOT_FOUND");
  }

  if (!user.active) {
    throw new ForbiddenError("El usuario se encuentra inactivo.", "USER_INACTIVE");
  }

  await recoveryRepository.markUsed(recovery.recovery_id);

  const token = signToken(user);
  logger.info({ event: "LOGIN_SUCCESS", user: user.user_id, provider: "email_recovery" });
  return {
    message: "Cuenta recuperada correctamente.",
    token,
    user: publicUser(user)
  };
}

module.exports = {
  loginWithPassword,
  loginWithGoogle,
  devLogin,
  logout,
  requestAccountRecovery,
  verifyAccountRecovery,
  publicUser,
  hashPassword
};
