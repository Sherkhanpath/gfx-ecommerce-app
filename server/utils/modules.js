import Setting from "../models/Setting.js";
import { isTShirtCategory, TSHIRT_CATEGORY } from "./tshirt.js";

export const BUILTIN_SECTIONS = ["top", "nameVibe", "deal", "coupleCase", "nameCase"];

// Admin-created modules: [{ key, title }]
export async function customModules() {
  const doc = await Setting.findOne();
  return (doc?.customModules || []).map((m) => ({ key: m.key, title: m.title }));
}

export async function allSectionKeys() {
  return [...BUILTIN_SECTIONS, ...(await customModules()).map((m) => m.key)];
}

const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

// Returns the module for this title, creating it when it does not exist yet (case-insensitive match)
export async function ensureModule(rawTitle) {
  const title = String(rawTitle || "").trim().replace(/\s+/g, " ").slice(0, 60);
  if (!title) return null;
  const doc = await Setting.findOne().lean();
  const list = doc?.customModules || [];
  if (isTShirtCategory(title)) {
    const configured = list.find(({ key }) => {
      const saved = doc?.moduleConfig?.find((m) => m.key === key);
      return isTShirtCategory(saved?.titleEn) || isTShirtCategory(saved?.titleHi);
    });
    const existing = list.find((m) => m.title.trim().replace(/\s+/g, " ").toLowerCase() === title.toLowerCase())
      || list.find((m) => m.title === TSHIRT_CATEGORY)
      || configured || list.find((m) => isTShirtCategory(m.title));
    if (existing) return existing;

    const base = `m_${slug(TSHIRT_CATEGORY)}`;
    let key = base;
    for (let suffix = 2; list.some((m) => m.key === key); suffix++) key = `${base}-${suffix}`;
    const mod = { key, title: TSHIRT_CATEGORY };
    await Setting.findOneAndUpdate({}, { $addToSet: { customModules: mod } }, { upsert: true });
    return mod;
  }
  const found = list.find((m) => m.title.toLowerCase() === title.toLowerCase());
  if (found) return found;
  const builtin = ["Top Selling Products", "Your Name, Your Vibe", "Exclusive Deal Of The Week", "Couple Case", "Name Case", "All Products"];
  if (builtin.some((b) => b.toLowerCase() === title.toLowerCase())) return { error: "A module with this name already exists" };
  let key = `m_${slug(title) || Date.now().toString(36)}`;
  if (list.some((m) => m.key === key)) key += `-${Date.now().toString(36)}`;
  const mod = { key, title };
  await Setting.findOneAndUpdate({}, { $addToSet: { customModules: mod }, $set: { [`sections.${key}`]: true } }, { upsert: true, new: true });
  return mod;
}
