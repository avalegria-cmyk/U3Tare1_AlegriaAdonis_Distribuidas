const transporter = require("../config/mail.config");
const { env } = require("../config/env");
const { BadRequestError } = require("../errors/http-errors");

function ensureEmailConfig() {
  if (!env.EMAIL_USER || !env.EMAIL_APP_PASSWORD) {
    throw new BadRequestError(
      "El envío de correo no está configurado. Defina EMAIL_USER y EMAIL_APP_PASSWORD.",
      "EMAIL_NOT_CONFIGURED"
    );
  }
}

async function verifyEmailConnection() {
  ensureEmailConfig();
  return transporter.verify();
}

async function sendEmail({ to, subject, text, html }) {
  ensureEmailConfig();
  return transporter.sendMail({
    from: `"Sakila Rental" <${env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html
  });
}

async function sendRecoveryEmail({ name, email, code }) {
  const expirationText = `${env.CODE_TTL_MINUTES} minuto(s)`;
  const text = [
    `Hola ${name}:`,
    "",
    "Se solicitó recuperar el acceso a su cuenta de Sakila Rental.",
    `Su código de recuperación es: ${code}`,
    `El código vence en ${expirationText}.`,
    "",
    "Si usted no solicitó este código, puede ignorar este mensaje.",
    "",
    "Sakila Rental"
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #222;">
      <h2>Recuperación de cuenta</h2>
      <p>Hola <strong>${name}</strong>:</p>
      <p>Se solicitó recuperar el acceso a su cuenta de Sakila Rental.</p>
      <p>Su código de recuperación es:</p>
      <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px;">${code}</p>
      <p>El código vence en ${expirationText}.</p>
      <p>Si usted no solicitó este código, puede ignorar este mensaje.</p>
      <hr>
      <p style="font-size: 12px; color: #666;">Sakila Rental</p>
    </div>
  `;

  return sendEmail({
    to: email,
    subject: "Código de recuperación de cuenta",
    text,
    html
  });
}

module.exports = {
  verifyEmailConnection,
  sendEmail,
  sendRecoveryEmail
};
