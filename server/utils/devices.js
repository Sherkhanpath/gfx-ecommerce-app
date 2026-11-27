import { readFileSync } from "node:fs";

// Device list (brands -> models) shared by the cover and template code
export const DEVICES = JSON.parse(readFileSync(new URL("../data/devices.json", import.meta.url), "utf8"));
export const MODEL_IDS = DEVICES.brands.flatMap((b) => b.models.map((m) => m.id));
const MODEL_SET = new Set(MODEL_IDS);

export const isModelId = (id) => MODEL_SET.has(id);

export const brandIdOf = (modelId) => DEVICES.brands.find((b) => b.models.some((m) => m.id === modelId))?.id || "";

// "Apple iPhone 11", without repeating a shared word ("Oppo Reno 14", "Google Pixel 10")
export function modelFullName(modelId) {
  const b = DEVICES.brands.find((x) => x.models.some((m) => m.id === modelId));
  if (!b) return modelId;
  const name = b.models.find((m) => m.id === modelId).name;
  const bw = b.name.split(" ");
  const mw = name.split(" ");
  for (let k = Math.min(bw.length, mw.length); k > 0; k--) {
    if (bw.slice(-k).join(" ").toLowerCase() === mw.slice(0, k).join(" ").toLowerCase()) return [...bw.slice(0, -k), ...mw].join(" ");
  }
  return `${b.name} ${name}`;
}
