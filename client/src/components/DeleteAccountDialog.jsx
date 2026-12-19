import { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import useDialog from "../hooks/useDialog.js";
import { deleteAccount, verifyDeletionPassword } from "../services/profileService.js";

const field = "mt-2 block w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-maroon focus:ring-2 focus:ring-maroon/20";

export default function DeleteAccountDialog({ onClose }) {
  const { t } = useLanguage();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [proof, setProof] = useState(null);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const ref = useDialog(() => { if (!pending) onClose(); });

  const submit = async (event) => {
    event.preventDefault();
    if (pending) return;
    if (proof && !reason.trim()) {
      setError("Please enter a reason.");
      return;
    }
    setError("");
    setPending(true);
    try {
      if (!proof) {
        const input = event.currentTarget.elements.currentPassword;
        const request = verifyDeletionPassword(input.value);
        input.value = "";
        const result = await request;
        setProof(result.proof);
        return;
      }
      const { message } = await deleteAccount(proof, reason.trim());
      await logout();
      navigate("/login", { replace: true, state: { message } });
    } catch (err) {
      if (err.expired) setProof(null);
      if (!err.handled) setError(err.message);
    } finally {
      setPending(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4">
      <form ref={ref} role="dialog" aria-modal="true" aria-labelledby="delete-title"
        className="max-h-full w-full max-w-md space-y-5 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
        onSubmit={submit}>
        <div>
          <h2 id="delete-title" className="text-xl font-bold text-maroon">{t("Delete account")}</h2>
          <p className="mt-2 text-sm text-gray-600">{t("Deleting your account is permanent and cannot be undone.")}</p>
        </div>
        {proof ? (
          <label className="block text-sm font-medium">
            {t("Why are you deleting your account?")}
            <textarea className={field} required autoFocus rows={4} maxLength={2000} readOnly={pending}
              value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
        ) : (
          <label className="block text-sm font-medium">
            {t("Current Password")}
            <input className={field} type="password" name="currentPassword" autoComplete="current-password"
              required readOnly={pending} />
          </label>
        )}
        {error && <p role="alert" className="text-sm text-red-600">{t(error)}</p>}
        <div className="flex flex-wrap justify-end gap-3 text-sm font-semibold">
          <button type="button" onClick={onClose} disabled={pending}
            className="rounded-lg bg-gray-100 px-4 py-2.5 text-gray-700 disabled:opacity-60">{t("Cancel")}</button>
          <button type="submit" disabled={pending}
            className="rounded-lg !bg-red-700 px-4 py-2.5 text-white hover:!bg-red-800 disabled:opacity-60">
            {proof ? t(pending ? "Deleting..." : "Delete my account") : t(pending ? "Verifying..." : "Verify password")}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
