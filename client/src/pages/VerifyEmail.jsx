import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import OtpInputs, { emptyCode, formatTime } from "../components/OtpInputs.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import { changeEmail, readPendingVerification, resendOtp, savePendingVerification } from "../services/authService.js";
import { GATE_MESSAGE, getPending } from "../utils/pendingAction.js";
import { PasswordResetCode } from "./ForgotPassword.jsx";

const expiredMessage = "This code has expired. Resend OTP to get a new one.";
const blockedMessage = "Too many incorrect codes. Verification is locked for 15 minutes.";
const primaryButton = "rounded-lg bg-[#E8731A] px-4 py-2.5 text-sm font-semibold text-gray-950 transition disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton = "rounded-lg px-3 py-2 text-sm font-medium text-[#4A0E1E] disabled:cursor-not-allowed disabled:opacity-50";

export default function VerifyEmail() {
  const { state } = useLocation();
  return state?.passwordRecovery ? <PasswordResetCode recovery={state.passwordRecovery} /> : <SignupVerification />;
}

function SignupVerification() {
  const { user, ready, verifyEmail } = useAuth();
  const { lang, t } = useLanguage();
  const { state } = useLocation();
  const [verification, setVerification] = useState(() => readPendingVerification() || state?.verification);
  const [digits, setDigits] = useState(emptyCode);
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState(verification?.message || "");
  const [busy, setBusy] = useState("");
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const inputs = useRef([]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const blocked = verification?.blockedUntil > now;
  const expired = verification?.expiresAt > 0 && verification.expiresAt <= now;
  const resendSeconds = Math.max(0, Math.ceil((verification?.resendAt - now) / 1000));
  const canEnterCode = Boolean(verification?.expiresAt) && !blocked && !expired && !sessionExpired;

  useEffect(() => {
    if (ready && canEnterCode && !editing) inputs.current[0]?.focus();
  }, [ready, canEnterCode, editing]);

  function updateVerification(details) {
    const next = { ...verification, message: undefined, ...details };
    setVerification(next);
    savePendingVerification(next);
    setNow(Date.now());
  }

  function handleError(err) {
    if (err.verification) updateVerification(err.verification);
    if (err.blockedUntil) {
      updateVerification({ blockedUntil: err.blockedUntil, resendAt: Math.max(verification.resendAt, err.blockedUntil) });
    }
    if (err.status === 401) {
      savePendingVerification(null);
      setSessionExpired(true);
      setEditing(false);
    }
    setError(err.blockedUntil ? "" : err.message);
  }

  async function submitCode(event) {
    event.preventDefault();
    if (busy || blocked || expired || sessionExpired) return;
    const code = digits.join("");
    if (code.length !== 6) return setError("Enter all 6 digits.");
    setBusy("verify");
    setError("");
    try {
      await verifyEmail(verification.token, code);
    } catch (err) {
      handleError(err);
      setDigits(emptyCode());
      inputs.current[0]?.focus();
    } finally {
      setBusy("");
    }
  }

  async function requestCode(newEmail) {
    if (busy || sessionExpired) return;
    setBusy("send");
    setError("");
    try {
      const data = newEmail === undefined
        ? await resendOtp(verification.token, lang)
        : await changeEmail(verification.token, newEmail, lang);
      updateVerification(data.verification);
      setEditing(false);
      setDigits(emptyCode());
      inputs.current[0]?.focus();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy("");
    }
  }

  const pending = getPending();
  const loginState = pending ? { message: GATE_MESSAGE } : undefined;
  if (!ready) return null;
  if (user) return <Navigate to={pending?.returnPath || "/"} replace />;
  if (!verification) return <Navigate to="/login" state={loginState} replace />;

  const feedback = sessionExpired ? "" : blocked ? blockedMessage : expired ? expiredMessage : "";

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-4 py-8 font-sans">
      <section aria-labelledby="verify-title" className="w-full max-w-md rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-bg)] p-5 shadow-[var(--glass-shadow)] backdrop-blur-md sm:p-8">
        <h1 id="verify-title" className="text-center text-2xl font-bold text-[#4A0E1E]">{t("Verify your email")}</h1>
        <p className="mt-2 break-words text-center text-sm text-gray-700">
          {t(verification.expiresAt ? "We sent a 6-digit code to {email}." : "Your email address is {email}.", { email: verification.email })}
          {verification.expiresAt > 0 && <span className="mt-1 block">{t("The code is valid for 10 minutes.")}</span>}
        </p>

        {editing ? (
          <form
            className="mt-5 space-y-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (!event.currentTarget.elements.email.validity.valid) return setError("Enter a valid email");
              requestCode(email.trim());
            }}
          >
            <div>
              <label htmlFor="verification-email" className="mb-1 block text-sm font-medium text-gray-700">{t("New email address")}</label>
              <input
                id="verification-email"
                name="email"
                type="email"
                autoComplete="email"
                autoFocus
                required
                maxLength={254}
                value={email}
                readOnly={Boolean(busy)}
                onChange={(event) => { setEmail(event.target.value); setError(""); }}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]"
              />
            </div>
            <div className="flex justify-center gap-3">
              <button type="submit" disabled={Boolean(busy)} className={primaryButton}>{t(busy ? "Sending..." : "Send code")}</button>
              <button type="button" disabled={Boolean(busy)} className={secondaryButton} onClick={() => { setEditing(false); setError(""); }}>{t("Cancel")}</button>
            </div>
          </form>
        ) : (
          <form onSubmit={submitCode} className="mt-5 space-y-4">
            <OtpInputs
              digits={digits}
              onChange={(next) => { setDigits(next); setError(""); }}
              inputs={inputs}
              disabled={!canEnterCode}
              readOnly={Boolean(busy)}
            />
            <button type="submit" disabled={!canEnterCode || Boolean(busy) || digits.some((digit) => !digit)} className={`${primaryButton} w-full`}>
              {t(busy === "verify" ? "Verifying..." : "Verify email")}
            </button>
            {!sessionExpired && (
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" disabled={Boolean(busy) || resendSeconds > 0} className={secondaryButton} onClick={() => requestCode()}>
                  {busy === "send" ? t("Sending...") : resendSeconds > 0 ? t("Resend OTP in {time}", { time: formatTime(resendSeconds) }) : t("Resend OTP")}
                </button>
                <button type="button" disabled={Boolean(busy) || blocked} className={secondaryButton} onClick={() => { setEmail(verification.email); setEditing(true); setError(""); }}>
                  {t("Change email")}
                </button>
              </div>
            )}
          </form>
        )}

        {feedback && <p role="alert" className="mt-4 text-center text-sm text-red-700 dark:text-red-300">{t(feedback)}</p>}
        {error && error !== feedback && error !== blockedMessage && (
          <p role="alert" className="mt-4 text-center text-sm text-red-700 dark:text-red-300">{t(error)}</p>
        )}
        <div className="mt-5 text-center">
          <Link to="/login" state={loginState} replace className="text-sm font-medium text-[#4A0E1E] underline underline-offset-4">{t("Back to login")}</Link>
        </div>
      </section>
    </main>
  );
}
