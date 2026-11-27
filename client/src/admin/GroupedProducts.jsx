import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { SECTION_LIST, sectionKey } from "../data/productCards.js";
import { getModuleConfig } from "../services/sectionService.js";

const NONE = "__none__";

// All Products tab: one collapsible section per module (Customize order), then "No module".
// `items` are the products already matching the search; `renderList(items)` draws the normal product rows.
export default function GroupedProducts({ items, modules, titleOf, filtering, renderList }) {
  const [order, setOrder] = useState(null); // module keys in the Customize order (null until loaded / on failure)
  const [closed, setClosed] = useState({}); // key -> true when collapsed (expanded by default)
  useEffect(() => {
    getModuleConfig().then((r) => setOrder(r.modules.map((m) => m.key))).catch(() => {});
  }, []);

  const known = [...SECTION_LIST.map((s) => s.key), ...modules.map((m) => m.key)];
  const keys = order ? [...order.filter((k) => known.includes(k)), ...known.filter((k) => !order.includes(k))] : known;
  const groups = [...keys, NONE].map((key) => ({
    key,
    title: key === NONE ? "No module" : titleOf(key),
    list: items.filter((p) => {
      const k = sectionKey(p.section);
      return key === NONE ? !keys.includes(k) : k === key;
    }),
  }));

  return (
    <div className="space-y-5">
      {groups.map((g) => {
        if (filtering && !g.list.length) return null;
        const open = !closed[g.key];
        return (
          <section key={g.key}>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setClosed((c) => ({ ...c, [g.key]: open }))}
              className="mb-3 flex w-full items-center gap-2 text-left text-base font-semibold text-[#4A0E1E]"
            >
              {open ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
              {g.title} ({g.list.length})
            </button>
            {open && renderList(g.list)}
          </section>
        );
      })}
    </div>
  );
}
