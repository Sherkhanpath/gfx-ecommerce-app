import { createPortal } from "react-dom";
import { X } from "lucide-react";
import useDialog from "../hooks/useDialog.js";

export default function ImageZoom({ label, src, onClose }) {
  const dialog = useDialog(onClose);

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={`${label} preview`}
        tabIndex={-1}
        className="max-h-[94svh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-[#4A0E1E]">{label}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full bg-gray-100 p-1.5 hover:bg-gray-200">
            <X size={18} />
          </button>
        </div>
        <div className="mt-3 flex justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
          <img src={src} alt={label} className="h-[72svh] w-full object-contain" />
        </div>
        <button type="button" onClick={onClose} className="mt-4 w-full rounded-lg bg-[#4A0E1E] py-2 text-sm font-semibold text-white hover:opacity-90">
          Close
        </button>
      </div>
    </div>,
    document.body
  );
}
