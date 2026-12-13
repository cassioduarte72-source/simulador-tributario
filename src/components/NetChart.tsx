import type { ChartPoint, RegimeResult } from "../engine/simulate";
import { brl } from "../format";

const SERIES: { id: RegimeResult["id"]; label: string; color: string }[] = [
  { id: "pf", label: "Autônomo PF", color: "#9a3412" },
  { id: "mei", label: "MEI", color: "#0f766e" },
  { id: "simples", label: "Simples", color: "#1d4ed8" },
  { id: "lp", label: "Lucro Presumido", color: "#6d28d9" },
];

export function NetChart({
  points,
  currentRevenue,
  marks,
}: {
  points: ChartPoint[];
  currentRevenue: number;
  marks: { revenue: number; label: string }[];
}) {
  const width = 720;
  const height = 360;
  const pad = { l: 78, r: 18, t: 18, b: 36 };
  const values = points.flatMap((point) =>
    SERIES.map((series) => point.nets[series.id]).filter((value): value is number => value !== undefined),
  );
  if (!values.length) return <p>Sem pontos para o gráfico.</p>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x0 = 2000;
  const x1 = 50000;
  const xOf = (revenue: number) => pad.l + ((revenue - x0) / (x1 - x0)) * (width - pad.l - pad.r);
  const yOf = (value: number) => {
    const span = max - min || 1;
    return pad.t + (1 - (value - min) / span) * (height - pad.t - pad.b);
  };
  const yTicks = 4;

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Renda líquida mensal equivalente contra o faturamento">
        {Array.from({ length: yTicks + 1 }, (_, index) => {
          const value = min + ((max - min) * index) / yTicks;
          const y = yOf(value);
          return (
            <g key={value}>
              <line x1={pad.l} x2={width - pad.r} y1={y} y2={y} stroke="#eadfce" />
              <text x={pad.l - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#5c564c">
                {compact(value)}
              </text>
            </g>
          );
        })}
        {[2000, 10000, 20000, 30000, 40000, 50000].map((revenue) => (
          <text key={revenue} x={xOf(revenue)} y={height - 10} textAnchor="middle" fontSize="11" fill="#5c564c">
            {revenue / 1000} mil
          </text>
        ))}
        {SERIES.map((series) => {
          const d = points
            .filter((point) => point.nets[series.id] !== undefined)
            .map((point, index) => `${index === 0 ? "M" : "L"} ${xOf(point.revenue)} ${yOf(point.nets[series.id] as number)}`)
            .join(" ");
          if (!d) return null;
          return <path key={series.id} d={d} fill="none" stroke={series.color} strokeWidth="2.4" />;
        })}
        <line x1={xOf(currentRevenue)} x2={xOf(currentRevenue)} y1={pad.t} y2={height - pad.b} stroke="#0f4c5c" strokeDasharray="4 4" />
        {marks.map((mark) => (
          <circle key={mark.label} cx={xOf(mark.revenue)} cy={yOf(0)} r="0" />
        ))}
      </svg>
      <div className="legend">
        {SERIES.map((series) => (
          <span key={series.id}>
            <i className="swatch" style={{ background: series.color }} />
            {series.label}
          </span>
        ))}
        <span>Linha tracejada: faturamento informado ({brl(currentRevenue)})</span>
      </div>
      {marks.length > 0 ? (
        <p className="small">
          Onde o autônomo e o Simples se cruzam neste intervalo:{" "}
          {marks.map((mark) => `${mark.label}, com faturamento por volta de ${brl(mark.revenue)} por mês`).join("; ")}.
        </p>
      ) : (
        <p className="small">Entre R$ 2 mil e R$ 50 mil, as curvas do autônomo e do Simples não se cruzam. A ordem do ponto informado se mantém no intervalo em que os dois regimes existem.</p>
      )}
    </div>
  );
}

function compact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1000) return `${value < 0 ? "-" : ""}${(abs / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return value.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}
