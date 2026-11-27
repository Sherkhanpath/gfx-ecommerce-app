import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import { savePendingVerification } from "../services/authService.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Returns an errors object for the given form values
function validate(v, isSignup) {
  const e = {};
  if (isSignup && v.name.trim().length < 2) e.name = "Name must be at least 2 characters";
  if (!v.email.trim()) e.email = "Email is required";
  else if (!EMAIL_RE.test(v.email.trim())) e.email = "Enter a valid email";
  if (!v.password) e.password = "Password is required";
  else if (v.password.length < 6) e.password = "Password must be at least 6 characters";
  if (isSignup && v.confirm !== v.password) e.confirm = "Passwords do not match";
  return e;
}

// Labelled input with red error text underneath
function Field({ label, error, children }) {
  const { t } = useLanguage();
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-700">{t(label)}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{t(error)}</p>}
    </div>
  );
}

const inputCls = (err) =>
  `w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]/40 ${
    err ? "border-red-500" : "border-gray-300"
  }`;

// Login / sign-up form shared by the /login page and the login popup.
export default function AuthForm({ notice, passwordChanged, onSuccess, onLeave }) {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const { login, signup } = useAuth();
  const [tab, setTab] = useState("login");
  const [values, setValues] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const isSignup = tab === "signup";

  const set = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
    setFormError("");
  };
  const switchTab = (t) => {
    setTab(t);
    setErrors({});
    setFormError("");
  };

  // Login button stays disabled until the required fields are filled
  const filled = isSignup
    ? values.name && values.email && values.password && values.confirm
    : values.email && values.password;

  const submit = async (ev) => {
    ev.preventDefault();
    const errs = validate(values, isSignup);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      const result = isSignup
        ? await signup(values.name, values.email, values.password, lang)
        : await login(values.email, values.password, lang);
      if (result.verification) {
        savePendingVerification(result.verification);
        onLeave?.();
        navigate("/verify-email", { replace: true, state: { verification: result.verification } });
      } else {
        onSuccess?.(result);
      }
    } catch (ex) {
      if (isSignup && ex.message === "This email is reserved") setErrors({ email: ex.message });
      else setFormError(ex.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <h1 className="mb-1 text-center text-2xl font-bold text-[#4A0E1E]">
        {isSignup ? t("Create your account") : t("Welcome back")}
      </h1>
      <p className="mb-5 text-center text-sm text-gray-500">
        {isSignup ? t("Sign up to start shopping") : t("Login to continue")}
      </p>

      {/* Tabs */}
      <div className="mb-5 grid grid-cols-2 rounded-lg bg-gray-100 p-1 text-sm font-medium">
        {[["login", t("Login")], ["signup", t("Sign up")]].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => switchTab(key)}
            className={`rounded-md py-2 transition ${tab === key ? "bg-[#4A0E1E] text-white" : "text-gray-600"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && !formError && (
        <p role="status" className={`mb-4 rounded-lg px-3 py-2 text-sm ${passwordChanged ? "bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200" : "bg-amber-50 text-amber-800"}`}>
          {t(notice)}
        </p>
      )}

      <form onSubmit={submit} className="space-y-4" noValidate>
        {isSignup && (
          <Field label="Name" error={errors.name}>
            <input className={inputCls(errors.name)} value={values.name} onChange={set("name")} autoComplete="name" />
          </Field>
        )}
        <Field label="Email" error={errors.email}>
          <input type="email" className={inputCls(errors.email)} value={values.email} onChange={set("email")} autoComplete="email" />
        </Field>
        <Field label="Password" error={errors.password}>
          <div className="relative">
            <input
              type={showPw ? "text" : "password"}
              className={inputCls(errors.password) + " pr-10"}
              value={values.password}
              onChange={set("password")}
              autoComplete={isSignup ? "new-password" : "current-password"}
            />
            <button
              type="button"
              aria-label={showPw ? t("Hide password") : t("Show password")}
              onClick={() => setShowPw((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
            >
              {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </Field>
        {isSignup && (
          <Field label="Confirm Password" error={errors.confirm}>
            <input
              type={showPw ? "text" : "password"}
              className={inputCls(errors.confirm)}
              value={values.confirm}
              onChange={set("confirm")}
              autoComplete="new-password"
            />
          </Field>
        )}

        {formError && <p className="text-sm text-red-600">{t(formError)}</p>}

        <button
          type="submit"
          disabled={!filled || loading}
          className="w-full rounded-lg bg-[#E8731A] py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (isSignup ? t("Creating account...") : t("Logging in...")) : isSignup ? t("Create account") : t("Login")}
        </button>
        {!isSignup && (
          <div className="text-center">
            <Link to="/forgot-password" onClick={onLeave} className="text-sm font-medium text-[#4A0E1E] underline underline-offset-4">
              {t("Forgot password?")}
            </Link>
          </div>
        )}
      </form>
    </>
  );
}
