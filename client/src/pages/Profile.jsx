import { useRef, useState } from "react";
import { Camera, Eye, EyeOff } from "lucide-react";
import { changePassword } from "../services/authService.js";
import { removePhoto, uploadPhoto } from "../services/profileService.js";
import Navbar from "../components/Navbar.jsx";
import DeleteAccountDialog from "../components/DeleteAccountDialog.jsx";
import Footer from "../components/Footer.jsx";
import WhatsAppButton from "../components/WhatsAppButton.jsx";
import { useNavigate } from "react-router-dom";
import { useToast } from "../components/Toast.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";

const row = "flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-sm hover:bg-gray-50";

// /profile: account options (login required, see App.jsx).
export default function Profile() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [showInfo, setShowInfo] = useState(false);
  const [showDeletion, setShowDeletion] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [passwordPending, setPasswordPending] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState(null);
  const { lang, setLang, t } = useLanguage();
  const { theme, toggle } = useTheme();
  const showToast = useToast();
  const soon = () => showToast(t("Coming soon"));

  const groups = [
    [["Order history"], ["Order tracking"]],
    [["Help / Support"], ["Contact us"]],
    [["Delete account", null, true, () => setShowDeletion(true)]],
  ];

  const submitPassword = async (event) => {
    event.preventDefault();
    if (passwordPending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setPasswordNotice(null);
    setPasswordPending(true);
    try {
      const message = await changePassword(fields.get("currentPassword"), fields.get("newPassword"), fields.get("confirmNewPassword"), lang);
      form.reset();
      setVisiblePasswords({});
      setPasswordNotice({ message });
    } catch (error) {
      if (!error.handled) setPasswordNotice({ message: error.message, error: true });
    } finally {
      setPasswordPending(false);
    }
  };

  // Photo: pick -> square preview -> save (cropped to 512x512 in the browser)
  const fileRef = useRef(null);
  const [preview, setPreview] = useState(null); // { url, blob }
  const [busy, setBusy] = useState(false);

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return showToast("Only JPG, PNG or WEBP photos are allowed", "error");
    if (file.size > 2 * 1024 * 1024) return showToast("Photo must be 2 MB or smaller", "error");
    try {
      const bmp = await createImageBitmap(file);
      const side = Math.min(bmp.width, bmp.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = Math.min(side, 512);
      canvas.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.9));
      if (!blob) throw new Error();
      setPreview({ url: URL.createObjectURL(blob), blob });
    } catch {
      showToast("Could not read this photo", "error");
    }
  };

  const closePreview = () => {
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };

  const savePhoto = async () => {
    setBusy(true);
    try {
      await uploadPhoto(preview.blob);
      await refreshUser();
      closePreview();
      showToast("Photo updated");
    } catch (e) {
      if (!e.handled) showToast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const deletePhoto = async () => {
    setBusy(true);
    try {
      await removePhoto();
      await refreshUser();
      showToast("Photo removed");
    } catch (e) {
      if (!e.handled) showToast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const card = "divide-y divide-gray-100 overflow-hidden rounded-lg bg-white shadow-sm";

  return (
    <>
      <Navbar />
      <main className="mx-auto min-h-[50vh] max-w-2xl space-y-6 px-4 py-8">
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <button
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              aria-label={t("Change photo")}
              className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-[#4A0E1E] text-4xl font-semibold uppercase text-white"
            >
              {user?.photo ? <img src={user.photo} alt="" className="h-full w-full object-cover" /> : user?.name?.charAt(0)}
            </button>
            <span aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-[#E8731A] text-white ring-2 ring-white">
              <Camera size={16} />
            </span>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={pickFile} className="hidden" />
          </div>
          <div className="mt-3 flex gap-4 text-sm font-medium">
            <button onClick={() => fileRef.current?.click()} disabled={busy} className="text-[#E8731A] hover:underline">{t("Change photo")}</button>
            {user?.photo && <button onClick={deletePhoto} disabled={busy} className="text-red-600 hover:underline">{t("Remove photo")}</button>}
          </div>
          <h1 className="mt-3 max-w-full truncate text-2xl font-bold text-maroon md:text-3xl">{user?.name || t("My Profile")}</h1>
          <p className="max-w-full truncate text-sm text-gray-500">{user?.email}</p>
        </div>

        {preview && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 px-4" role="dialog" aria-modal="true">
            <div className="w-full max-w-xs space-y-4 rounded-lg bg-white p-6 text-center shadow-xl">
              <img src={preview.url} alt="" className="mx-auto h-48 w-48 rounded-full object-cover" />
              <div className="flex gap-3">
                <button onClick={closePreview} disabled={busy} className="flex-1 rounded-lg bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700">{t("Cancel")}</button>
                <button onClick={savePhoto} disabled={busy} className="flex-1 rounded-lg bg-[#E8731A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                  {busy ? t("Uploading...") : t("Save photo")}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            onClick={async () => {
              await logout();
              navigate("/", { replace: true });
            }}
            className="shrink-0 rounded-lg bg-[#E8731A] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            {t("Logout")}
          </button>
        </div>

        <section className={card}>
          <button onClick={() => setShowInfo((v) => !v)} aria-expanded={showInfo} className={row}>
            <span className="font-medium">{t("Personal information")}</span>
            <span aria-hidden="true" className={`text-gray-400 transition ${showInfo ? "rotate-90" : ""}`}>&rsaquo;</span>
          </button>
          {showInfo && (
            <ul className="divide-y divide-gray-100">
              {[["Name", user?.name], ["Email", user?.email], ["Phone number", user?.phone]].map(([label, value]) => (
                <li key={label} className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm">
                  <span className="font-medium">{t(label)}</span>
                  <span className="min-w-0 truncate text-gray-500">{value || "-"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card}>
          <div className={row.replace("hover:bg-gray-50", "")}>
            <span className="font-medium">{t("Language")}</span>
            <div className="grid grid-cols-2 rounded-lg bg-gray-100 p-1 text-sm font-medium" role="group" aria-label={t("Language")}>
              {[["en", "English"], ["hi", "हिन्दी"]].map(([code, label]) => (
                <button
                  key={code}
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={`rounded-md px-4 py-1.5 transition ${lang === code ? "bg-[#4A0E1E] text-white" : "text-gray-600"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className={row.replace("hover:bg-gray-50", "")}>
            <span className="font-medium">{t("Dark mode")}</span>
            <button
              role="switch"
              aria-checked={theme === "dark"}
              aria-label={t("Dark mode")}
              onClick={toggle}
              className={`relative h-6 w-11 rounded-full transition ${theme === "dark" ? "bg-[#E8731A]" : "bg-gray-300"}`}
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${theme === "dark" ? "left-[22px]" : "left-0.5"}`} />
            </button>
          </div>
        </section>

        <section className={card}>
          <button type="button" onClick={() => {
            setShowPassword((open) => !open);
            setVisiblePasswords({});
            setPasswordNotice(null);
          }}
            aria-expanded={showPassword} aria-controls="change-password-form" disabled={passwordPending} className={row}>
            <span className="font-medium">{t("Change password")}</span>
            <span aria-hidden="true" className={`text-gray-400 transition ${showPassword ? "rotate-90" : ""}`}>&rsaquo;</span>
          </button>
          {showPassword && (
            <form id="change-password-form" onSubmit={submitPassword} className="px-5 py-3.5">
              <fieldset disabled={passwordPending} className="space-y-3">
                {[
                  ["currentPassword", "Current Password", "current-password"],
                  ["newPassword", "New Password", "new-password"],
                  ["confirmNewPassword", "Confirm New Password", "new-password"],
                ].map(([name, label, autoComplete]) => {
                  const id = `change-password-${name}`;
                  const visible = visiblePasswords[name];
                  const Icon = visible ? EyeOff : Eye;
                  return (
                    <div key={name}>
                      <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-700">{t(label)}</label>
                      <div className="relative">
                        <input id={id} name={name} type={visible ? "text" : "password"} autoComplete={autoComplete}
                          autoCapitalize="none" autoCorrect="off" spellCheck={false} required
                          className="block w-full rounded-lg border border-gray-300 py-2.5 pl-3 pr-10 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]/40" />
                        <button type="button" aria-controls={id}
                          aria-label={`${t(visible ? "Hide password" : "Show password")} (${t(label)})`}
                          onClick={() => setVisiblePasswords((fields) => ({ ...fields, [name]: !fields[name] }))}
                          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-gray-500">
                          <Icon size={18} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {passwordNotice && (
                  <p role={passwordNotice.error ? "alert" : "status"} className={`text-sm ${passwordNotice.error ? "text-red-600" : "text-green-700"}`}>
                    {t(passwordNotice.message)}
                  </p>
                )}
                <button type="submit" disabled={passwordPending}
                  className="rounded-lg bg-[#E8731A] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
                  {t(passwordPending ? "Saving password..." : "Save new password")}
                </button>
              </fieldset>
            </form>
          )}
        </section>

        {groups.map((g, i) => (
          <section key={i} className={card}>
            {g.map(([label, sub, danger, action]) => (
              <button key={label} onClick={action ?? soon} className={row}>
                <span className="min-w-0">
                  <span className={`block font-medium ${danger ? "text-red-600" : ""}`}>{t(label)}</span>
                  {sub && <span className="block truncate text-xs text-gray-500">{sub}</span>}
                </span>
                <span aria-hidden="true" className="text-gray-400">&rsaquo;</span>
              </button>
            ))}
          </section>
        ))}
        {showDeletion && <DeleteAccountDialog onClose={() => setShowDeletion(false)} />}
      </main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
