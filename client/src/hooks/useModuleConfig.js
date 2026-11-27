import { useEffect, useState } from "react";
import { getModuleConfig } from "../services/sectionService.js";

// The home page modules in the admin's order: [{ key, titleEn, titleHi, visible, limit }].
// null until loaded. If the request fails the current defaults are used (current order, visible, limit 8).
const DEFAULTS = ["top", "all", "nameVibe", "deal"];
const TITLES = { top: "Top Selling Products", all: "All Products", nameVibe: "Your Name, Your Vibe", deal: "Exclusive Deal Of The Week" };

export default function useModuleConfig(customModules, customLoaded) {
  const [config, setConfig] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    getModuleConfig()
      .then((r) => setConfig(r.modules))
      .catch(() => setFailed(true));
  }, []);
  if (config) return config;
  if (!failed || !customLoaded) return null;
  return [
    ...DEFAULTS.map((key) => ({ key, titleEn: TITLES[key], titleHi: "", visible: true, limit: 8 })),
    ...customModules.map((m) => ({ key: m.key, titleEn: m.title, titleHi: "", visible: true, limit: 8 })),
    { key: "reels", titleEn: "Instagram Reels", titleHi: "", visible: true, limit: 8 },
  ];
}
