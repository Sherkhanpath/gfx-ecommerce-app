import nodemailer from "nodemailer";
import { otpMail as english, resetMail as resetEnglish, passwordChangedMail as passwordChangedEnglish } from "../../client/src/i18n/en.js";
import { otpMail as hindi, resetMail as resetHindi, passwordChangedMail as passwordChangedHindi } from "../../client/src/i18n/hi.js";

const SITE_NAME = "GFX Gallery";
let transport;

export function smtpTransport() {
  if (transport) return transport;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;
  const port = Number(SMTP_PORT);
  if (!SMTP_HOST || !Number.isInteger(port) || port < 1 || port > 65535 || !SMTP_USER || !SMTP_PASS || !MAIL_FROM) {
    throw Object.assign(new Error("SMTP configuration is missing or invalid"), { code: "SMTP_CONFIG" });
  }

  transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  return transport;
}

function sendCode(email, code, mail) {
  return smtpTransport().sendMail({
    from: process.env.MAIL_FROM,
    to: { address: email, name: "" },
    subject: `${SITE_NAME} | ${mail.subject}`,
    text: [SITE_NAME, `${mail.code} ${code}`, mail.validity, mail.ignore].join("\n\n"),
  });
}

export async function sendOtp(email, code, lang) {
  await sendCode(email, code, lang === "hi" ? hindi : english);
}

export async function sendResetOtp(email, code, lang) {
  await sendCode(email, code, lang === "hi" ? resetHindi : resetEnglish);
}

export async function sendPasswordChangedEmail(email, lang) {
  const mail = lang === "hi" ? passwordChangedHindi : passwordChangedEnglish;
  await smtpTransport().sendMail({
    from: process.env.MAIL_FROM,
    to: { address: email, name: "" },
    subject: `${SITE_NAME} | ${mail.subject}`,
    text: mail.body,
  });
}
