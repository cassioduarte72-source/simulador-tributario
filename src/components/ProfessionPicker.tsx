import { useEffect, useId, useRef, useState } from "react";
import { PROFESSIONS, findProfession } from "../data/professions";

export function ProfessionPicker({ id, onChange }: { id: string; onChange: (id: string) => void }) {
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = id === "outra" ? undefined : findProfession(id);
  const needle = query.trim().toLowerCase();
  const filtered = PROFESSIONS.filter((item) => {
    if (!needle) return true;
    return (
      item.name.toLowerCase().includes(needle) ||
      item.group.toLowerCase().includes(needle) ||
      item.search.includes(needle)
    );
  });

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="combo" ref={box}>
      <label htmlFor={`${listId}-input`}>Profissão</label>
      <input
        id={`${listId}-input`}
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder="Busque: personal, dentista, pedreiro..."
        value={open ? query : selected?.name ?? (id === "outra" ? "Outra profissão" : "")}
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
          {filtered.map((item) => (
            <button
              type="button"
              key={item.id}
              role="option"
              aria-selected={item.id === id}
              onClick={() => {
                onChange(item.id);
                setOpen(false);
                setQuery("");
              }}
            >
              {item.name}
              <small>{item.group}</small>
            </button>
          ))}
          {filtered.length === 0 && <p className="small muted">Nenhuma profissão com esse texto. Use “Outra profissão”.</p>}
          <button
            type="button"
            role="option"
            aria-selected={id === "outra"}
            onClick={() => {
              onChange("outra");
              setOpen(false);
            }}
          >
            Outra profissão
            <small>Você informa conselho, Fator R, item da LC 116 e se cabe MEI</small>
          </button>
        </div>
      )}
    </div>
  );
}
