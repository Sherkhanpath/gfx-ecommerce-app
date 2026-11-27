import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import useDialog from "../hooks/useDialog.js";
import { imageError } from "../data/productCards.js";
import { addSlide, updateSlide } from "../services/bannerService.js";
import { useToast } from "./Toast.jsx";

const inputCls = (err) =>
  `w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]/40 ${
    err ? "border-red-500" : "border-gray-300"
  }`;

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

// Add / edit slide popup. `slide` is set when editing. `onDone` closes it and reloads the list.
export default function SlideForm({ slide, onClose, onDone }) {
  const showToast = useToast();
  const [saving, setSaving] = useState(false);
  const ref = useDialog(() => !saving && onClose());
  const [v, setV] = useState({
    heading: slide?.heading || "",
    label: slide?.label || "",
    buttonText: slide?.buttonText || "",
  });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(slide?.image?.url || ""); // saved image while editing
  const [errors, setErrors] = useState({});

  // Preview the chosen file; free the object URL on cleanup
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const set = (key) => (e) => {
    setErrors((er) => ({ ...er, [key]: undefined }));
    setV((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const pickFile = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const err = imageError(f); // JPG / PNG / WebP, max 5 MB
    if (err) {
      e.target.value = "";
      setFile(null);
      setPreview(slide?.image?.url || "");
      return setErrors((er) => ({ ...er, file: err }));
    }
    setFile(f);
    setErrors((er) => ({ ...er, file: undefined }));
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    const er = {};
    if (!v.heading.trim()) er.heading = "Heading is required";
    if (!file && !slide) er.file = "Add a picture";
    setErrors(er);
    if (Object.keys(er).length) return;

    // No image field = keep the current picture
    const fd = new FormData();
    fd.append("heading", v.heading.trim());
    fd.append("label", v.label.trim());
    fd.append("buttonText", v.buttonText.trim());
    if (file) fd.append("image", file);

    setSaving(true);
    try {
      if (slide) await updateSlide(slide._id, fd);
      else await addSlide(fd);
      showToast(slide ? "Slide updated" : "Slide added");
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
        aria-label={slide ? "Edit slide" : "Add slide"}
        tabIndex={-1}
        className="animate-scale-in w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl outline-none"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#4A0E1E]">{slide ? "Edit Slide" : "Add Slide"}</h2>
          <button type="button" onClick={onClose} disabled={saving} className="text-sm text-gray-500 hover:underline">
            Close
          </button>
        </div>

        <Field label="Image" error={errors.file} hint="Recommended size 1920 x 700 px">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={pickFile}
            className={`w-full rounded-lg border text-sm file:mr-3 file:border-0 file:bg-[#4A0E1E] file:px-3 file:py-2.5 file:text-white ${
              errors.file ? "border-red-500" : "border-gray-300"
            }`}
          />
        </Field>
        {preview && <img src={preview} alt="Preview" className="h-24 w-full rounded-lg object-cover" />}

        <Field label="Heading" error={errors.heading}>
          <input className={inputCls(errors.heading)} value={v.heading} onChange={set("heading")} />
        </Field>
        <Field label="Label (small text above the heading)">
          <input className={inputCls()} value={v.label} onChange={set("label")} />
        </Field>
        <Field label="Button text">
          <input className={inputCls()} value={v.buttonText} onChange={set("buttonText")} />
        </Field>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-[#E8731A] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </form>
    </div>,
    document.body
  );
}
