import { useEffect, useState } from "react";
import { getModelCovers } from "../services/coverService.js";
import { generatedTemplate } from "../data/phoneTemplate.js";

// The has-covers check (limit=1) runs once per model and is remembered:
// pending = shared promise, so a list of cards asks the API once per model; resolved = the answer, read synchronously
// on every later render (no effect, no request, no flash).
const pending = new Map(); // modelId -> Promise<string | null>
const resolved = new Map(); // modelId -> template url, or null when none is uploaded
const load = (modelId) => {
  if (!pending.has(modelId)) {
    pending.set(
      modelId,
      getModelCovers(modelId, 1)
        .then((r) => {
          const t = r.template || null;
          resolved.set(modelId, t);
          return t;
        })
        .catch(() => {
          pending.delete(modelId); // allow a retry later
          return null;
        })
    );
  }
  return pending.get(modelId);
};

// The phone template (frame + camera cutout) of the product's first model.
// Uses product.template when the page already gives it; returns null while loading or if there is none.
export default function useModelTemplate(product, skip = false) {
  const useArtwork = !skip && !product?.primaryMainUrl;
  const modelId = product?.modelIds?.[0];
  const given = product?.template;
  const [fetched, setFetched] = useState(() => (modelId && resolved.has(modelId) ? resolved.get(modelId) : undefined)); // undefined = still loading, null = none uploaded
  useEffect(() => {
    if (!useArtwork || given !== undefined || !modelId) return;
    if (resolved.has(modelId)) return setFetched(resolved.get(modelId)); // answer already known: no request
    let live = true;
    load(modelId).then((t) => live && setFetched(t));
    return () => {
      live = false;
    };
  }, [useArtwork, given, modelId]);
  if (!useArtwork) return null;
  const known = fetched !== undefined ? fetched : modelId && resolved.has(modelId) ? resolved.get(modelId) : undefined;
  // No uploaded template for this model: its own generated one (never a shared or empty cover)
  return given ?? known ?? (modelId && (given !== undefined || known === null) ? generatedTemplate(modelId) : null);
}
