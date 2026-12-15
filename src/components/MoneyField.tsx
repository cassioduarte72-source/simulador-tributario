import { useEffect, useState } from "react";
import { brl, parseBrl } from "../format";

export function MoneyField({
  id,
  label,
  value,
  onChange,
  hint,
  badge,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  hint?: string;
  badge?: string;
}) {
  const [text, setText] = useState(() => brl(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(brl(value));
  }, [value, focused]);

  return (
    <div>
      <label htmlFor={id}>
        {label} {badge && <span className="badge est">{badge}</span>}
      </label>
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        placeholder="R$ 0,00"
        value={text}
        onFocus={(event) => {
          setFocused(true);
          event.currentTarget.select();
        }}
        onBlur={() => {
          setFocused(false);
          setText(brl(value));
        }}
        onChange={(event) => {
          const next = maskReais(event.target.value);
          setText(next.text);
          onChange(next.value);
        }}
      />
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function maskReais(raw: string): { text: string; value: number } {
  const cleaned = raw.replace(/[^\d,]/g, "");
  if (!cleaned) return { text: "", value: 0 };
  const commaAt = cleaned.indexOf(",");
  const intDigits = (commaAt >= 0 ? cleaned.slice(0, commaAt) : cleaned).replace(/^0+(?=\d)/, "");
  const decimals = commaAt >= 0 ? cleaned.slice(commaAt + 1).slice(0, 2) : "";
  const shownInt = (intDigits || (commaAt >= 0 ? "0" : "")).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const text = commaAt >= 0 ? `R$ ${shownInt},${decimals}` : shownInt ? `R$ ${shownInt}` : "";
  return { text, value: parseBrl(text) };
}
