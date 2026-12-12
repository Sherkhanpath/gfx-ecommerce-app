import { useId, useState } from "react";
import { createPortal } from "react-dom";
import useDialog from "../hooks/useDialog.js";
import cleanTemplate from "../data/cleanTemplate.js";
import { modelLabel } from "../data/devices.js";
import { checkImage, templateShapeError } from "../data/imageCheck.js";
import { generatedTemplateFile } from "../data/phoneTemplate.js";
import { approveCoverTemplate, previewCoverTemplate } from "../services/coverService.js";

const button = "rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium disabled:opacity-50";

function TemplateImage({ title, url, empty }) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1 text-sm font-medium text-gray-700">{title}</figcaption>
      <div className="grid h-44 place-items-center rounded-lg border border-gray-200 bg-gray-50 p-2">
        {url ? <img src={url} alt={title} className="h-full min-h-0 w-full object-contain" /> : <p className="text-center text-xs text-gray-600">{empty}</p>}
      </div>
    </figure>
  );
}

export default function ChangeCoverTemplate({ modelId, template, artwork, productId, onClose, onApproved }) {
  const id = useId();
  const [candidate, setCandidate] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const close = () => { if (!busy) onClose(); };
  const dialog = useDialog(close);

  const review = async (pick) => {
    setCandidate(null);
    setError("");
    setBusy("preview");
    try {
      const file = await pick();
      const problem = await checkImage(file, { pngOnly: true, maxBytes: 3 * 1024 * 1024 }) || await templateShapeError(file);
      if (problem) throw new Error(problem);
      const replacement = await cleanTemplate(file);
      const body = new FormData();
      body.append("template", replacement);
      if (artwork) body.append("image", artwork);
      else if (productId) body.append("productId", productId);
      const preview = await previewCoverTemplate(modelId, body);
      setCandidate({ ...preview, file: replacement });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy("");
    }
  };

  const approve = async () => {
    if (busy || !candidate) return;
    setBusy("approve");
    setError("");
    try {
      const body = new FormData();
      body.append("template", candidate.file);
      body.append("templateVersion", candidate.templateVersion);
      body.append("expectedVersion", template.version);
      onApproved(await approveCoverTemplate(modelId, body));
    } catch (failure) {
      setError(failure.message);
      setBusy("");
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-5">
        <div>
          <h3 id={id} className="text-lg font-semibold text-[#4A0E1E]">Change Template</h3>
          <p className="mt-1 text-sm text-gray-600">{modelLabel(modelId)}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <TemplateImage title="Current approved template" url={template.url} empty="No approved back template." />
          <TemplateImage title="Replacement template" url={candidate?.templateUrl} empty="Choose a replacement PNG." />
          <TemplateImage title="Preview with artwork" url={candidate?.mainUrl} empty={artwork || productId ? "Preview appears after choosing a template." : "Upload a print design to preview it here."} />
        </div>
        <label htmlFor={`${id}-file`} className="block text-sm font-medium text-gray-700">Choose replacement</label>
        <input id={`${id}-file`} type="file" accept="image/png,.png" disabled={Boolean(busy)} className="block w-full min-w-0 text-sm"
          onChange={(e) => { const file = e.target.files[0]; if (file) review(() => file); }} />
        {!template.version && <button type="button" disabled={Boolean(busy)} className={button} onClick={() => review(() => generatedTemplateFile(modelId))}>Generate template</button>}
        <p className="text-xs text-gray-600">Use a transparent phone-case PNG at about 1:2, up to 3 MB.</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {busy && <p role="status" className="text-sm text-gray-600">{busy === "preview" ? "Preparing template preview…" : "Saving template…"}</p>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-gray-200 pt-4">
          <button type="button" disabled={Boolean(busy)} className={button} onClick={close}>Cancel</button>
          <button type="button" disabled={Boolean(busy) || !candidate} onClick={approve} className="rounded-lg bg-[#4A0E1E] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Approve &amp; Save Template</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
