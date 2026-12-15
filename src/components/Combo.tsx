import { useEffect, useId, useMemo, useRef, useState } from "react";

export interface ComboItem {
  id: string;
  label: string;
  search: string;
  hint?: string;
}

export function Combo({
  label,
  placeholder,
  selected,
  items,
  onSelect,
  empty,
  minChars = 0,
  limit = 40,
}: {
  label: string;
  placeholder: string;
  selected: string;
  items: ComboItem[];
  onSelect: (id: string) => void;
  empty: string;
  minChars?: number;
  limit?: number;
}) {
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    if (needle.length < minChars) return [];
    const found = needle ? items.filter((item) => item.search.includes(needle) || item.label.toLowerCase().includes(needle)) : items;
    return found.slice(0, limit);
  }, [items, needle, minChars, limit]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="combo" ref={box}>
      <label htmlFor={`${listId}-input`}>{label}</label>
      <input
        id={`${listId}-input`}
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder={placeholder}
        value={open ? query : selected}
        onFocus={() => {
          setQuery("");
          setOpen(true);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
      />
      {open && (
        <div className="combo-list" id={listId} role="listbox">
          {needle.length < minChars && <p className="small muted">Digite pelo menos {minChars} letras.</p>}
          {visible.map((item) => (
            <button
              type="button"
              key={item.id}
              role="option"
              aria-selected={item.label === selected}
              onClick={() => {
                onSelect(item.id);
                setOpen(false);
                setQuery("");
              }}
            >
              {item.label}
              {item.hint && <small>{item.hint}</small>}
            </button>
          ))}
          {needle.length >= minChars && visible.length === 0 && <p className="small muted">{empty}</p>}
        </div>
      )}
    </div>
  );
}
