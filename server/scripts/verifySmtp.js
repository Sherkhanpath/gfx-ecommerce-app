import "dotenv/config";
import { smtpTransport } from "../config/email.js";

try {
  await smtpTransport().verify();
  console.log("SMTP verification passed.");
} catch (error) {
  const messages = {
    SMTP_CONFIG: "SMTP configuration is missing or invalid.",
    EAUTH: "SMTP authentication failed.",
    EDNS: "The SMTP host could not be resolved.",
    ECONNECTION: "The SMTP connection could not be established.",
    ETIMEDOUT: "The SMTP connection timed out.",
    ETLS: "The SMTP TLS negotiation failed.",
    ESOCKET: "The SMTP socket could not be opened or was closed.",
  };
  console.error(`SMTP verification failed. ${messages[error.code] || "The server did not accept the connection."}`);
  process.exitCode = 1;
}
