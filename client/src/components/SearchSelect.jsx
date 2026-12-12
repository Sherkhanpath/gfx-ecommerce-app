import { useEffect, useMemo, useRef, useState } from "react";

const field =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold disabled:cursor-not-allowed disabled:opacity-50";
const MAX_SHOWN = 80; // rows rendered at once; the rest appear as you type

// Searchable dropdown: type to filter (debounced), arrows + Enter, scrollable list.
// options: [{ value, label, note? }]  note = small grey text after the label, e.g. "(No covers yet)"
export default function SearchSelect({ id, value, onChange, options, placeholder = "Select", disabled = false, ariaLabel }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(""); // what is typed
  const [query, setQuery] = useState(""); // debounced text used for filtering
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  // Debounce typing so a long list stays fast on phones
  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim().toLowerCase()), 120);
    return () => clearTimeout(t);
  }, [text]);

  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(
    () => (query ? options.filter((o) => o.label.toLowerCase().includes(query)) : options),
    [options, query]
  );
  const shown = filtered.slice(0, MAX_SHOWN);

  // Keep the highlighted row in view while using the arrow keys
  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (o) => {
    onChange(o.value);
    setOpen(false);
  };
  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") (e.preventDefault(), setOpen(true), setActive((i) => Math.min(i + 1, shown.length - 1)));
    else if (e.key === "ArrowUp") (e.preventDefault(), setActive((i) => Math.max(i - 1, 0)));
    else if (e.key === "Enter" && open && shown[active]) (e.preventDefault(), choose(shown[active]));
    else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className="relative">
      <input
        id={id}
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        autoComplete="off"
        disabled={disabled}
        placeholder={placeholder}
        // While open show what is typed; otherwise the chosen label
        value={open ? text : selected?.label || ""}
        onFocus={() => (setText(""), setQuery(""), setActive(0), setOpen(true))}
        onBlur={() => setOpen(false)}
        onChange={(e) => (setText(e.target.value), setActive(0), setOpen(true))}
        onKeyDown={onKeyDown}
        className={field}
      />
      {open && !disabled && (
        <ul ref={listRef} role="listbox" className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-xl">
          {shown.length === 0 && <li className="px-3 py-2 text-sm text-gray-500">No match</li>}
          {shown.map((o, i) => (
            <li
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              // mousedown (not click) so the input blur does not close the list first
              onMouseDown={(e) => (e.preventDefault(), choose(o))}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 text-sm ${i === active ? "bg-gray-100" : ""} ${o.value === value ? "font-semibold" : ""}`}
            >
              {o.label}
              {o.note && <span className="ml-1 text-xs font-normal text-gray-500">{o.note}</span>}
            </li>
          ))}
          {filtered.length > shown.length && <li className="px-3 py-2 text-xs text-gray-500">Keep typing to narrow {filtered.length - shown.length} more</li>}
        </ul>
      )}
    </div>
  );
}
