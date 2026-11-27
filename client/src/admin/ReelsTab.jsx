import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp } from "lucide-react";
import useDialog from "../hooks/useDialog.js";
import {
  addReel, deleteReel, getAdminReels, reorderReels, saveSettings, toggleReel, updateReel,
} from "../services/reelService.js";
import { useToast } from "../components/Toast.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import { ErrorState } from "../components/SectionState.jsx";

const MAX_REELS = 8;
const MAX_MB = 15;
const btn = "rounded-md border px-3 py-1.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";
const inputCls = (err) =>
  `w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]/40 ${
    err ? "border-red-500" : "border-gray-300"
  }`;

// https URL on instagram.com (or a subdomain). Empty is checked by the caller.
const isInstagramUrl = (value) => {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && (u.hostname === "instagram.com" || u.hostname.endsWith(".instagram.com"));
  } catch {
    return false;
  }
};

// Returns an error text for a bad video file, or "" when it is fine
const videoError = (f) => {
  if (!["video/mp4", "video/webm"].includes(f.type)) return "Video must be MP4 or WebM";
  if (f.size > MAX_MB * 1024 * 1024) return `Video must be ${MAX_MB} MB or smaller`;
  return "";
};

function Field({ label, error, hint, children }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

// Add / edit reel popup. `reel` is set when editing (no new file = keep the old video).
function ReelForm({ reel, onClose, onDone }) {
  const showToast = useToast();
  const [saving, setSaving] = useState(false);
  const ref = useDialog(() => !saving && onClose());
  const [link, setLink] = useState(reel?.link || "");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(reel?.video?.url || ""); // saved video while editing
  const [errors, setErrors] = useState({});

  // Preview the chosen file; free the object URL on cleanup
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pickFile = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const err = videoError(f);
    if (err) {
      e.target.value = "";
      setFile(null);
      setPreview(reel?.video?.url || "");
      return setErrors((er) => ({ ...er, file: err }));
    }
    setFile(f);
    setErrors((er) => ({ ...er, file: undefined }));
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    const er = {};
    if (!file && !reel) er.file = "Add a video";
    if (link.trim() && !isInstagramUrl(link.trim())) er.link = "Enter a valid https://instagram.com link";
    setErrors(er);
    if (Object.keys(er).length) return;

    // FormData with the real File (the browser sets Content-Type)
    const fd = new FormData();
    fd.append("link", link.trim());
    if (file) fd.append("video", file);

    setSaving(true);
    try {
      if (reel) await updateReel(reel._id, fd);
      else await addReel(fd);
      showToast(reel ? "Reel updated" : "Reel added");
      onDone();
    } catch (ex) {
      if (!ex.handled) showToast(ex.message || "Something went wrong", "error");
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="animate-fade-in fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/50 px-4 py-6"
      onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose()}
    >
      <form
        ref={ref}
        onSubmit={submit}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-label={reel ? "Edit reel" : "Add reel"}
        tabIndex={-1}
        className="animate-scale-in w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl outline-none"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#4A0E1E]">{reel ? "Edit Reel" : "Add Reel"}</h2>
          <button type="button" onClick={onClose} disabled={saving} className="text-sm text-gray-500 hover:underline">
            Close
          </button>
        </div>

        <Field label="Video (MP4 or WebM, max 15 MB)" error={errors.file} hint="Use vertical or square videos. Keep them short.">
          <input
            type="file"
            accept="video/mp4,video/webm"
            onChange={pickFile}
            className={`w-full rounded-lg border text-sm file:mr-3 file:border-0 file:bg-[#4A0E1E] file:px-3 file:py-2.5 file:text-white ${
              errors.file ? "border-red-500" : "border-gray-300"
            }`}
          />
        </Field>
        {preview && <video src={preview} muted playsInline controls preload="metadata" className="aspect-square w-32 rounded-lg bg-black object-cover" />}

        <Field label="Instagram reel link (optional)" error={errors.link}>
          <input
            className={inputCls(errors.link)}
            value={link}
            placeholder="https://www.instagram.com/reel/..."
            onChange={(e) => {
              setErrors((x) => ({ ...x, link: undefined }));
              setLink(e.target.value);
            }}
          />
        </Field>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-[#E8731A] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? "Uploading..." : "Save"}
        </button>
      </form>
    </div>,
    document.body
  );
}

// Instagram profile link + Save
function ProfileSection({ initial, onSaved, fail }) {
  const showToast = useToast();
  const [url, setUrl] = useState(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    const value = url.trim();
    if (!value) return setError("Instagram profile link is required");
    if (!isInstagramUrl(value)) return setError("Enter a valid https://instagram.com link");
    setSaving(true);
    try {
      await saveSettings(value);
      showToast("Instagram link saved");
      onSaved();
    } catch (ex) {
      fail(ex);
    }
    setSaving(false);
  };

  return (
    <form onSubmit={save} noValidate className="space-y-3 rounded-lg bg-white p-5 shadow-sm">
      <h3 className="text-base font-semibold text-[#4A0E1E]">Instagram Profile</h3>
      <Field label="Profile URL" error={error}>
        <input
          className={inputCls(error)}
          value={url}
          placeholder="https://www.instagram.com/yourstore"
          onChange={(e) => {
            setError("");
            setUrl(e.target.value);
          }}
        />
      </Field>
      <button type="submit" disabled={saving} className="rounded-lg bg-[#E8731A] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
        {saving ? "Saving..." : "Save"}
      </button>
    </form>
  );
}

// Admin "Instagram Reels" tab
export default function ReelsTab() {
  const showToast = useToast();
  const [data, setData] = useState({ instagramUrl: "", reels: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(null); // null | { reel? }
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // 401 / 403 are already handled globally (redirect); other errors become a toast
  const fail = (ex) => !ex.handled && showToast(ex.message || "Something went wrong", "error");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      setData(await getAdminReels());
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <ErrorState onRetry={load} />;
  if (loading)
    return (
      <div className="space-y-4" aria-hidden="true">
        <div className="skeleton h-40 rounded-lg" />
        <div className="skeleton h-64 rounded-lg" />
      </div>
    );

  const { reels } = data;
  const full = reels.length >= MAX_REELS;
  const refresh = () => load(true);

  // Runs one action on a reel, then refreshes the list
  const run = async (id, action, message) => {
    setBusyId(id);
    try {
      await action();
      if (message) showToast(message);
      await refresh();
    } catch (ex) {
      fail(ex);
    }
    setBusyId(null);
  };

  const move = (i, dir) => {
    const ids = reels.map((r) => r._id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    run(reels[i]._id, () => reorderReels(ids));
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteReel(toDelete._id);
      showToast("Reel deleted");
      await refresh();
    } catch (ex) {
      fail(ex);
    }
    setDeleting(false);
    setToDelete(null);
  };

  return (
    <div className="space-y-6">
      <ProfileSection key={data.instagramUrl} initial={data.instagramUrl} onSaved={refresh} fail={fail} />

      <section className="space-y-4 rounded-lg bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#4A0E1E]">Reels</h3>
          <div className="flex items-center gap-3">
            {full && <span className="text-xs text-gray-500">Maximum 8 reels</span>}
            <button
              onClick={() => setForm({})}
              disabled={full}
              className="rounded-lg bg-[#E8731A] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Add Reel
            </button>
          </div>
        </div>

        {!reels.length ? (
          <p className="py-6 text-center text-sm text-gray-500">No reels yet. The section stays hidden on the home page.</p>
        ) : (
          <ul className="space-y-3">
            {reels.map((r, i) => (
              <li key={r._id} className={`flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 p-3 ${r.visible ? "" : "opacity-70"}`}>
                <video src={r.video.url} poster={r.poster} muted playsInline preload="metadata" className="h-20 w-20 shrink-0 rounded-lg bg-black object-cover" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate text-gray-600">
                    Link: {r.link ? <a href={r.link} target="_blank" rel="noopener noreferrer" className="text-[#E8731A] hover:underline">{r.link}</a> : "-"}
                  </p>
                  {!r.visible && <span className="rounded bg-gray-200 px-1.5 py-0.5 text-xs font-medium text-gray-600">Hidden</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0 || !!busyId} className={`${btn} border-gray-400 text-gray-700 hover:bg-gray-100`}>
                    <ArrowUp size={16} />
                  </button>
                  <button aria-label="Move down" onClick={() => move(i, 1)} disabled={i === reels.length - 1 || !!busyId} className={`${btn} border-gray-400 text-gray-700 hover:bg-gray-100`}>
                    <ArrowDown size={16} />
                  </button>
                  <button
                    onClick={() => run(r._id, () => toggleReel(r._id), r.visible ? "Reel hidden" : "Reel is now visible")}
                    disabled={busyId === r._id}
                    className={`${btn} border-gray-400 text-gray-700 hover:bg-gray-100`}
                  >
                    {r.visible ? "Hide" : "Show"}
                  </button>
                  <button onClick={() => setForm({ reel: r })} className={`${btn} border-[#4A0E1E] text-[#4A0E1E] hover:bg-[#4A0E1E] hover:text-white`}>
                    Edit
                  </button>
                  <button onClick={() => setToDelete(r)} className={`${btn} border-red-600 text-red-600 hover:bg-red-600 hover:text-white`}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {form && (
        <ReelForm
          key={form.reel ? form.reel._id : "new"}
          reel={form.reel}
          onClose={() => setForm(null)}
          onDone={() => {
            setForm(null);
            refresh();
          }}
        />
      )}
      {toDelete && (
        <ConfirmDialog
          message="Are you sure you want to delete this reel?"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => !deleting && setToDelete(null)}
        />
      )}
    </div>
  );
}
