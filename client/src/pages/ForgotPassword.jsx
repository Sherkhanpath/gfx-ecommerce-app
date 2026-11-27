import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import OtpInputs, { emptyCode, formatTime } from "../components/OtpInputs.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import { requestResetCode, setNewPassword } from "../services/authService.js";
import { getPending } from "../utils/pendingAction.js";

const primary = "w-full rounded-lg bg-[#E8731A] px-4 py-2.5 text-sm font-semibold text-gray-950 disabled:cursor-not-allowed disabled:opacity-50";
const link = "text-sm font-medium text-[#4A0E1E] underline underline-offset-4";
const input = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]";
const expiredMessage = "This code has expired. Resend OTP to get a new one.";
const blockedMessage = "Too many incorrect codes. Verification is locked for 15 minutes.";

function RecoveryPanel({ title, error, children }) {
  const { t } = useLanguage();
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-4 py-8 font-sans">
      <section aria-labelledby="recovery-title" className="w-full max-w-md rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-bg)] p-5 shadow-[var(--glass-shadow)] backdrop-blur-md sm:p-8">
        <h1 id="recovery-title" className="text-center text-2xl font-bold text-[#4A0E1E]">{t(title)}</h1>
        {children}
        {error && <p role="alert" className="mt-4 text-center text-sm text-red-700 dark:text-red-300">{t(error)}</p>}
        <div className="mt-5 text-center"><Link to="/login" replace className={link}>{t("Back to login")}</Link></div>
      </section>
    </main>
  );
}

export default function ForgotPassword() {
  const { state } = useLocation();
  return state?.resetEmail ? <NewPassword email={state.resetEmail} /> : <RequestCode />;
}

function RequestCode() {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!event.currentTarget.elements.email.validity.valid) return setError("Enter a valid email");
    setBusy(true);
    setError("");
    try {
      const sent = await requestResetCode(email.trim(), lang);
      navigate("/verify-email", { state: { passwordRecovery: { ...sent, email: email.trim() } } });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <RecoveryPanel title="Forgot password" error={error}>
      <form onSubmit={submit} noValidate className="mt-5 space-y-4">
        <div>
          <label htmlFor="recovery-email" className="mb-1 block text-sm font-medium text-gray-700">{t("Email")}</label>
          <input id="recovery-email" name="email" type="email" autoComplete="email" required autoFocus
            maxLength={254} readOnly={busy} value={email} className={input}
            onChange={(event) => { setEmail(event.target.value); setError(""); }} />
        </div>
        <button type="submit" disabled={busy} className={primary}>{t(busy ? "Sending..." : "Send code")}</button>
      </form>
    </RecoveryPanel>
  );
}

export function PasswordResetCode({ recovery }) {
  const { t, lang } = useLanguage();
  const { verifyResetCode } = useAuth();
  const navigate = useNavigate();
  const [digits, setDigits] = useState(emptyCode);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [now, setNow] = useState(Date.now);
  const inputs = useRef([]);
  const blocked = recovery.blockedUntil > now;
  const expired = recovery.expiresAt <= now;
  const canEnterCode = !blocked && !expired;
  const resendSeconds = Math.max(0, Math.ceil((recovery.resendAt - now) / 1000));

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (canEnterCode) inputs.current[0]?.focus();
  }, [canEnterCode]);

  function updateRecovery(details) {
    navigate("/verify-email", { replace: true, state: { passwordRecovery: { ...recovery, ...details } } });
    setNow(Date.now());
  }

  async function resend() {
    setBusy("send");
    setError("");
    try {
      updateRecovery(await requestResetCode(recovery.email, lang));
      setDigits(emptyCode());
      inputs.current[0]?.focus();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  async function verify(event) {
    event.preventDefault();
    if (!canEnterCode || busy || digits.some((digit) => !digit)) return;
    setBusy("verify");
    setError("");
    try {
      const result = await verifyResetCode(recovery.email, digits.join(""));
      if (result.user) {
        navigate(getPending()?.returnPath || "/", { replace: true });
      } else if (result.ready) {
        navigate("/forgot-password", { replace: true, state: { resetEmail: recovery.email } });
      } else {
        setError("Unexpected response from the server");
      }
    } catch (err) {
      if (err.blockedUntil) {
        updateRecovery({ blockedUntil: err.blockedUntil, resendAt: Math.max(recovery.resendAt, err.blockedUntil) });
      } else if (err.expired) {
        updateRecovery({ expiresAt: 0 });
      } else {
        setError(err.message);
      }
      setDigits(emptyCode());
      inputs.current[0]?.focus();
    } finally {
      setBusy("");
    }
  }

  const feedback = error || (blocked ? blockedMessage : expired ? expiredMessage : "");
  return (
    <RecoveryPanel title="Enter your code" error={feedback}>
      <div className="mt-2 space-y-1 break-words text-center text-sm text-gray-700">
        <p role="status">{t(recovery.message)}</p>
        <p>{t("Your email address is {email}.", { email: recovery.email })}</p>
        <p>{t("The code is valid for 10 minutes.")}</p>
      </div>
      <form onSubmit={verify} className="mt-5 space-y-4">
        <OtpInputs digits={digits} onChange={(next) => { setDigits(next); setError(""); }} inputs={inputs}
          disabled={!canEnterCode} readOnly={Boolean(busy)} />
        <button type="submit" disabled={Boolean(busy) || !canEnterCode || digits.some((digit) => !digit)} className={primary}>
          {t(busy === "verify" ? "Verifying..." : "Verify code")}
        </button>
        <div className="text-center">
          <button type="button" onClick={resend} disabled={Boolean(busy) || resendSeconds > 0}
            className="rounded-lg px-3 py-2 text-sm font-medium text-[#4A0E1E] disabled:cursor-not-allowed disabled:opacity-50">
            {busy === "send" ? t("Sending...") : resendSeconds > 0 ? t("Resend OTP in {time}", { time: formatTime(resendSeconds) }) : t("Resend OTP")}
          </button>
          <p className="mt-2 text-xs text-gray-600">{t("If the email doesn't arrive, check the address and try resending the code.")}</p>
        </div>
      </form>
    </RecoveryPanel>
  );
}

function PasswordField({ id, label, value, onChange, readOnly, autoFocus }) {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-700">{t(label)}</label>
      <div className="relative">
        <input id={id} type={visible ? "text" : "password"} value={value} onChange={onChange}
          autoComplete="new-password" readOnly={readOnly} autoFocus={autoFocus} className={`${input} pr-10`} />
        <button type="button" aria-label={t(visible ? "Hide password" : "Show password")} aria-controls={id}
          onClick={() => setVisible(!visible)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500">
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

function NewPassword({ email }) {
  const { t } = useLanguage();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (busy || expired) return;
    if ([...password].length < 8) return setError("New password must be at least 8 characters.");
    if (password !== confirmation) return setError("Passwords do not match");
    setBusy(true);
    setError("");
    try {
      const result = await setNewPassword(email, password, confirmation);
      await logout();
      navigate("/login", { replace: true, state: { message: result.message, passwordChanged: true } });
    } catch (err) {
      setExpired(err.status === 401);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <RecoveryPanel title="Set a new password" error={error}>
      {expired ? (
        <div className="mt-5 text-center"><Link to="/forgot-password" replace className={link}>{t("Request a new code")}</Link></div>
      ) : (
        <form onSubmit={submit} className="mt-5 space-y-4">
          <PasswordField id="new-password" label="New password" value={password} readOnly={busy} autoFocus
            onChange={(event) => { setPassword(event.target.value); setError(""); }} />
          <PasswordField id="confirm-new-password" label="Confirm new password" value={confirmation} readOnly={busy}
            onChange={(event) => { setConfirmation(event.target.value); setError(""); }} />
          <button type="submit" disabled={busy} className={primary}>{t(busy ? "Saving password..." : "Save new password")}</button>
        </form>
      )}
    </RecoveryPanel>
  );
}
