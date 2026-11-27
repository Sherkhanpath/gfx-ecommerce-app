import { createPortal } from "react-dom";
import useDialog from "../hooks/useDialog.js";

// Small yes/no popup. Esc or clicking outside cancels.
export default function ConfirmDialog({ message, confirmText = "Delete", busy = false, busyText = "Deleting...", onConfirm, onCancel }) {
  const ref = useDialog(onCancel);
  return createPortal(
    <div
      className="animate-fade-in fixed inset-0 z-[70] flex items-center justify-center bg-black/50 px-4"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onCancel()}
    >
      <div ref={ref} role="alertdialog" aria-modal="true" aria-label={message} tabIndex={-1} className="animate-scale-in w-full max-w-sm rounded-xl bg-white p-6 shadow-xl outline-none">
        <p className="text-base font-medium text-gray-900">{message}</p>
        <div className="mt-5 flex gap-3">
          <button type="button" disabled={busy} onClick={onCancel} className="flex-1 rounded-lg border border-gray-300 py-2.5 text-sm font-medium disabled:opacity-50">
            Cancel
          </button>
          <button type="button" disabled={busy} onClick={onConfirm} className="flex-1 rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
            {busy ? busyText : confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
