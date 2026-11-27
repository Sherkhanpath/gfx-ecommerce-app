import { useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { ErrorState } from "../components/SectionState.jsx";
import { useToast } from "../components/Toast.jsx";
import { getModuleConfig, saveModuleConfig } from "../services/sectionService.js";

// Couple Case and Name Case are the navbar pages, so they are not listed here (the server keeps their settings as they are)
const NAVBAR_KEYS = ["coupleCase", "nameCase"];
const toRows = (modules) => modules.filter((m) => !NAVBAR_KEYS.includes(m.key)).map((m) => ({ ...m, limit: String(m.limit) }));

const inputCls = "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#E8731A]/40";

// Admin page "Customize": every module with its order, Visible / Hidden switch, English + Hindi title and product limit.
// New modules (+ Create New Section) show up here automatically. One Save button saves everything.
export default function SectionsTab() {
  const showToast = useToast();
  const [list, setList] = useState(null); // [{ key, defaultTitle, titleEn, titleHi, visible, limit }] in display order
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState(null); // key being dragged

  const load = useCallback(() => {
    setFailed(false);
    getModuleConfig()
      .then((r) => setList(toRows(r.modules)))
      .catch((ex) => (ex.handled ? null : setFailed(true)));
  }, []);
  useEffect(load, [load]);

  const change = (key, patch) => setList((l) => l.map((m) => (m.key === key ? { ...m, ...patch } : m)));
  const move = (from, to) =>
    setList((l) => {
      if (to < 0 || to >= l.length || from === to) return l;
      const next = [...l];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    });

  const save = async () => {
    const bad = list.find((m) => !/^\d+$/.test(String(m.limit).trim()) || Number(m.limit) < 1);
    if (bad) return showToast(`Product limit must be a whole number, 1 or more (${bad.defaultTitle})`, "error");
    setSaving(true);
    try {
      const r = await saveModuleConfig(list.map((m) => ({ key: m.key, titleEn: m.titleEn, titleHi: m.titleHi, visible: m.visible, limit: Number(m.limit) })));
      setList(toRows(r.modules));
      showToast("Customize saved");
    } catch (ex) {
      if (!ex.handled) showToast(ex.message || "Something went wrong", "error");
    }
    setSaving(false);
  };

  if (failed) return <ErrorState onRetry={load} />;
  if (!list) return <div className="skeleton h-64 rounded-lg" aria-hidden="true" />;

  return (
    <section className="rounded-lg bg-white p-5 shadow-sm">
      <p className="text-sm text-gray-600">Set the order (drag, or use the arrows), visibility, title and product limit of each module. Then press Save.</p>
      <ul className="mt-4 space-y-3">
        {list.map((m, i) => (
          <li
            key={m.key}
            draggable
            onDragStart={() => setDrag(m.key)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (drag) move(list.findIndex((x) => x.key === drag), i);
              setDrag(null);
            }}
            onDragEnd={() => setDrag(null)}
            className={`rounded-lg border border-gray-200 p-3 ${drag === m.key ? "opacity-50" : ""}`}
          >
            <div className="flex items-center gap-2">
              <GripVertical size={18} className="shrink-0 cursor-grab text-gray-400" aria-hidden="true" />
              <p className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-800">{m.defaultTitle}</p>
              <button type="button" aria-label={`Move ${m.defaultTitle} up`} disabled={i === 0} onClick={() => move(i, i - 1)} className="rounded p-1 text-gray-600 hover:bg-gray-100 disabled:opacity-30">
                <ChevronUp size={18} />
              </button>
              <button type="button" aria-label={`Move ${m.defaultTitle} down`} disabled={i === list.length - 1} onClick={() => move(i, i + 1)} className="rounded p-1 text-gray-600 hover:bg-gray-100 disabled:opacity-30">
                <ChevronDown size={18} />
              </button>
              {/* Toggle switch: green + knob right = visible, grey + knob left = hidden */}
              <span className={`w-14 text-right text-xs font-semibold ${m.visible ? "text-green-700" : "text-gray-500"}`}>{m.visible ? "Visible" : "Hidden"}</span>
              <button
                type="button"
                role="switch"
                aria-checked={m.visible}
                aria-label={`${m.defaultTitle}: ${m.visible ? "visible" : "hidden"}`}
                onClick={() => change(m.key, { visible: !m.visible })}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${m.visible ? "bg-green-600" : "bg-gray-400"}`}
              >
                <span className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${m.visible ? "translate-x-5" : "translate-x-0"}`} />
              </button>
            </div>
            {m.key !== "reels" && (
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_6rem]">
                <label className="text-xs font-medium text-gray-600">
                  Title (English)
                  <input className={`${inputCls} mt-1`} value={m.titleEn} maxLength={80} onChange={(e) => change(m.key, { titleEn: e.target.value })} />
                </label>
                <label className="text-xs font-medium text-gray-600">
                  Title (Hindi)
                  <input className={`${inputCls} mt-1`} value={m.titleHi} maxLength={80} onChange={(e) => change(m.key, { titleHi: e.target.value })} />
                </label>
                <label className="text-xs font-medium text-gray-600">
                  Product limit
                  <input type="number" min="1" step="1" className={`${inputCls} mt-1`} value={m.limit} onChange={(e) => change(m.key, { limit: e.target.value })} />
                </label>
              </div>
            )}
          </li>
        ))}
      </ul>
      <button type="button" disabled={saving} onClick={save} className="mt-5 rounded-lg bg-[#E8731A] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
        {saving ? "Saving..." : "Save"}
      </button>
    </section>
  );
}
