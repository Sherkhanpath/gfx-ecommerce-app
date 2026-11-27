import { useEffect, useState } from "react";
import { getDeviceModels } from "../services/coverService.js";

// GET /api/device/models is loaded once and kept in memory: { modelId: { hasTemplate, coverCount } }
let cache = null;
let pending = null;

const flatten = (res) =>
  Object.fromEntries(res.brands.flatMap((b) => b.models.map((m) => [m.id, { hasTemplate: m.hasTemplate, coverCount: m.coverCount }])));

// Returns { stats, loaded }. A failed request just leaves stats empty (the dropdowns still work).
export default function useDeviceModels() {
  const [stats, setStats] = useState(cache || {});
  const [loaded, setLoaded] = useState(Boolean(cache));

  useEffect(() => {
    if (cache) return;
    pending ||= getDeviceModels().then((res) => (cache = flatten(res)));
    let live = true;
    pending
      .then((c) => live && (setStats(c), setLoaded(true)))
      .catch(() => {
        pending = null; // try again next time
        if (live) setLoaded(true);
      });
    return () => {
      live = false;
    };
  }, []);

  return { stats, loaded };
}
