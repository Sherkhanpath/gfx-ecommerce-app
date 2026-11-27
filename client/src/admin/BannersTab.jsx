import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { imageError } from "../data/productCards.js";
import {
  deleteCustomise, deleteSlide, getAdminBanners, reorderSlides, saveCustomise, saveHero,
  toggleCustomise, toggleHero, toggleSlide,
} from "../services/bannerService.js";
import { useToast } from "../components/Toast.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import SlideForm from "../components/SlideForm.jsx";
import { ErrorState } from "../components/SectionState.jsx";
import { cloudinaryUrl } from "../utils/cloudinaryUrl.js";

const MAX_SLIDES = 6;
const btn = "rounded-md border px-3 py-1.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

// Service calls per one-picture banner (remove only where Delete is allowed)
const HERO_API = { save: saveHero, toggle: toggleHero };
const CUSTOMISE_API = { save: saveCustomise, toggle: toggleCustomise, remove: deleteCustomise };

// One-picture banner (Top Banner, Customise Banner): current image, change image + Save,
// Show / Hide, and Delete (with confirm) when api.remove exists.
function SingleBannerSection({ title, hint, aspect, banner, api, onChanged, fail }) {
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    if (!file) return setPreview("");
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const err = imageError(f); // JPG / PNG / WebP, max 5 MB
    if (err) {
      e.target.value = "";
      setFile(null);
      return setError(err);
    }
    setError("");
    setFile(f);
  };

  const save = async () => {
    if (saving) return;
    if (!file) return setError("Add a picture");
    const fd = new FormData();
    fd.append("image", file);
    setSaving(true);
    try {
      await api.save(fd);
      showToast(`${title} saved`);
      setFile(null);
      await onChanged();
    } catch (ex) {
      fail(ex);
    }
    setSaving(false);
  };

  const toggle = async () => {
    setToggling(true);
    try {
      await api.toggle();
      showToast(banner.visible ? `${title} hidden` : `${title} is now visible`);
      await onChanged();
    } catch (ex) {
      fail(ex);
    }
    setToggling(false);
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.remove();
      showToast(`${title} deleted`);
      await onChanged();
    } catch (ex) {
      fail(ex);
    }
    setDeleting(false);
    setConfirming(false);
  };

  return (
    <section className="space-y-4 rounded-lg bg-white p-5 shadow-sm">
      <h3 className="text-base font-semibold text-[#4A0E1E]">{title}</h3>

      <div>
        <p className="mb-1 text-sm font-medium text-gray-700">Current image</p>
        {banner ? (
          <img src={cloudinaryUrl(banner.image.url, 1600)} alt={title} width={1600} height={600} decoding="async" className={`${aspect} w-full rounded-lg object-cover ${banner.visible ? "" : "opacity-50"}`} />
        ) : (
          <p className="rounded-lg bg-gray-100 py-6 text-center text-sm text-gray-500">No image yet. The default is shown.</p>
        )}
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700">Change image</label>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={pick}
          className={`w-full rounded-lg border text-sm file:mr-3 file:border-0 file:bg-[#4A0E1E] file:px-3 file:py-2.5 file:text-white ${
            error ? "border-red-500" : "border-gray-300"
          }`}
        />
        {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : <p className="mt-1 text-xs text-gray-500">{hint}</p>}
      </div>

      {preview && (
        <div>
          <p className="mb-1 text-sm font-medium text-gray-700">New image</p>
          <img src={preview} alt={`New ${title}`} className={`${aspect} w-full rounded-lg object-cover`} />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button onClick={save} disabled={saving} className="rounded-lg bg-[#E8731A] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
          {saving ? "Saving..." : "Save"}
        </button>
        {banner && (
          <button onClick={toggle} disabled={toggling} className={`${btn} border-gray-400 text-gray-700 hover:bg-gray-100`}>
            {banner.visible ? "Hide" : "Show"}
          </button>
        )}
        {banner && api.remove && (
          <button onClick={() => setConfirming(true)} className={`${btn} border-red-600 text-red-600 hover:bg-red-600 hover:text-white`}>
            Delete
          </button>
        )}
      </div>

      {confirming && (
        <ConfirmDialog
          message={`Are you sure you want to delete the ${title}?`}
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => !deleting && setConfirming(false)}
        />
      )}
    </section>
  );
}

// Slider: list of slides with Edit / Delete / Hide / Move up / Move down, and Add Slide
function SlidesSection({ slides, onChanged, fail }) {
  const showToast = useToast();
  const [form, setForm] = useState(null); // null | { slide? }
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const full = slides.length >= MAX_SLIDES;

  // Runs one action on a slide, then refreshes the list
  const run = async (id, action, message) => {
    setBusyId(id);
    try {
      await action();
      if (message) showToast(message);
      await onChanged();
    } catch (ex) {
      fail(ex);
    }
    setBusyId(null);
  };

  const move = (i, dir) => {
    const ids = slides.map((s) => s._id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    run(slides[i]._id, () => reorderSlides(ids));
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteSlide(toDelete._id);
      showToast("Slide deleted");
      await onChanged();
    } catch (ex) {
      fail(ex);
    }
    setDeleting(false);
    setToDelete(null);
  };

  return (
    <section className="space-y-4 rounded-lg bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[#4A0E1E]">Animation Banner (Slider)</h3>
        <div className="flex items-center gap-3">
          {full && <span className="text-xs text-gray-500">Maximum 6 slides</span>}
          <button
            onClick={() => setForm({})}
            disabled={full}
            className="rounded-lg bg-[#E8731A] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add Slide
          </button>
        </div>
      </div>

      {!slides.length ? (
        <p className="py-6 text-center text-sm text-gray-500">No slides yet. The default slides are shown.</p>
      ) : (
        <ul className="space-y-3">
          {slides.map((s, i) => (
            <li key={s._id} className={`flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 p-3 ${s.visible ? "" : "opacity-70"}`}>
              <img src={cloudinaryUrl(s.image.url, 400)} alt={s.heading} width={112} height={64} loading="lazy" decoding="async" className="h-16 w-28 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-semibold text-gray-900">
                  {s.heading}
                  {!s.visible && <span className="ml-2 rounded bg-gray-200 px-1.5 py-0.5 text-xs font-medium text-gray-600">Hidden</span>}
                </p>
                <p className="truncate text-gray-600">Label: {s.label || "-"}</p>
                <p className="truncate text-gray-600">Button: {s.buttonText || "-"}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0 || busyId} className={`${btn} border-gray-400 text-gray-700 hover:bg-gray-100`}>
                  <ArrowUp size={16} />
                </button>
                <button aria-label="Move down" onClick={() => move(i, 1)} disabled={i === slides.length - 1 || busyId} className={`${btn} border-gray-400 text-gray-700 hover:bg-gray-100`}>
                  <ArrowDown size={16} />
                </button>
                <button
                  onClick={() => run(s._id, () => toggleSlide(s._id), s.visible ? "Slide hidden" : "Slide is now visible")}
                  disabled={busyId === s._id}
                  className={`${btn} border-gray-400 text-gray-700 hover:bg-gray-100`}
                >
                  {s.visible ? "Hide" : "Show"}
                </button>
                <button onClick={() => setForm({ slide: s })} className={`${btn} border-[#4A0E1E] text-[#4A0E1E] hover:bg-[#4A0E1E] hover:text-white`}>
                  Edit
                </button>
                <button onClick={() => setToDelete(s)} className={`${btn} border-red-600 text-red-600 hover:bg-red-600 hover:text-white`}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {form && (
        <SlideForm
          key={form.slide ? form.slide._id : "new"}
          slide={form.slide}
          onClose={() => setForm(null)}
          onDone={() => {
            setForm(null);
            onChanged();
          }}
        />
      )}
      {toDelete && (
        <ConfirmDialog
          message="Are you sure you want to delete this slide?"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => !deleting && setToDelete(null)}
        />
      )}
    </section>
  );
}

// Admin "Banners" tab
export default function BannersTab() {
  const showToast = useToast();
  const [data, setData] = useState({ hero: null, slides: [], customise: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // 401 / 403 are already handled globally (redirect); other errors become a toast
  const fail = (ex) => !ex.handled && showToast(ex.message || "Something went wrong", "error");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      setData(await getAdminBanners());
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
        <div className="skeleton h-64 rounded-lg" />
        <div className="skeleton h-48 rounded-lg" />
      </div>
    );

  const refresh = () => load(true);
  return (
    <div className="space-y-6">
      <SingleBannerSection
        title="Top Banner (Diwali Sale)"
        hint="Recommended size 1920 x 400 px. The sale text should be inside the image."
        aspect="aspect-[1920/400]"
        banner={data.hero}
        api={HERO_API}
        onChanged={refresh}
        fail={fail}
      />
      <SlidesSection slides={data.slides} onChanged={refresh} fail={fail} />
      <SingleBannerSection
        title="Customise Banner"
        hint="Recommended size 1920 x 800 px. Put all text inside the image."
        aspect="aspect-[1920/800]"
        banner={data.customise}
        api={CUSTOMISE_API}
        onChanged={refresh}
        fail={fail}
      />
    </div>
  );
}
