import { SOURCES, TAX_YEAR } from "../data/constants";
import type { ChartPoint, RegimeResult, SimulationInput, SimulationResult } from "../engine/simulate";
import { brl } from "../format";
import { NetChart } from "./NetChart";

const ORDER: RegimeResult["id"][] = ["pf", "mei", "simples", "lp"];

export function ReportView({
  result,
  chart,
  input,
  issNote,
  marks,
}: {
  result: SimulationResult;
  chart: ChartPoint[];
  input: SimulationInput;
  issNote: string;
  marks: { revenue: number; label: string }[];
}) {
  const activity = result.activity;
  const paragraphs = (result.recommendation?.text ?? "Informe o faturamento para ver a comparação.")
    .split("\n")
    .filter((line) => line && !line.startsWith("Há ponto"));
  const winner = result.recommendation?.id;

  return (
    <div>
      <article className="sheet" id="relatorio">
        <header className="sheet-head">
          <div>
            <p className="brand">Cassio Duarte · Contabilidade · Salvador-BA</p>
            <h2>Vale a pena abrir CNPJ?</h2>
            <p className="muted">
              {activity.plainName} · {input.municipality || "município não informado"} · regras de {TAX_YEAR}
            </p>
          </div>
          <button className="btn no-print" type="button" onClick={() => window.print()}>
            Salvar em PDF
          </button>
        </header>

        <div className="sheet-grid">
          <section>
            {paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            <h3>Próximos passos</h3>
            <ol className="steps">
              {nextSteps(winner, input.municipality).map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
          <section>
            <h3>Comparação</h3>
            <p className="small muted">
              Faturamento {brl(input.monthlyRevenue)} por mês
              {input.cltGross > 0 ? `, mais salário de ${brl(input.cltGross)}` : ""}. A sobra por mês já inclui o imposto do ano inteiro.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Caminho</th>
                  <th className="num">Tributos no ano</th>
                  <th className="num">Sobra no ano</th>
                  <th className="num">Sobra por mês</th>
                </tr>
              </thead>
              <tbody>
                {ORDER.map((id) => result.regimes.find((item) => item.id === id))
                  .filter((item): item is RegimeResult => Boolean(item))
                  .map((regime) => (
                    <tr key={regime.id} className={!regime.available ? "off" : winner === regime.id ? "winner" : ""}>
                      <td>
                        {shortTitle(regime)}
                        {!regime.available && <div className="small">Não se aplica</div>}
                      </td>
                      <td className="num">{regime.available ? brl(regime.taxesAnnual) : "—"}</td>
                      <td className="num">{regime.available ? brl(regime.netAnnual) : "—"}</td>
                      <td className="num">{regime.available ? brl(regime.netAnnual / 12) : "—"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <p className="small muted">Estimativa para conversar com o contador. Não é lançamento e não substitui a consulta.</p>
          </section>
        </div>
      </article>

      <details className="card tech no-print">
        <summary>Detalhes para o contador</summary>
        <div className="tech-body">
          <h3>Serviço escolhido</h3>
          <p>
            <strong>{activity.lc116Item}</strong> — {activity.lc116Text}
          </p>
          <p>
            CNAE sugerido, a confirmar na CONCLA:{" "}
            {activity.cnaes.length
              ? activity.cnaes.map((item) => `${item.code} (${item.label})`).join("; ")
              : "nenhum código foi sugerido para este subitem."}
          </p>
          <p>{activity.issIncidence}</p>
          <p>
            {activity.simples.kind === "blocked" || activity.simples.kind === "simples-vedado"
              ? activity.simples.reason
              : activity.simples.basis}{" "}
            {result.fatorR !== null && `Fator R deste mês: ${(result.fatorR * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%. Anexo ${result.annex}.`}
            {result.annex && result.fatorR === null && activity.simples.kind !== "blocked" && activity.simples.kind !== "simples-vedado" && ` Anexo ${result.annex}.`}
          </p>
          <p>
            MEI: {activity.mei.allowed ? `permitido (${activity.mei.allowed ? activity.mei.occupation : ""}).` : activity.mei.reason}
          </p>
          <p>
            Reforma: {activity.reformaReduction === 0 ? "sem redução automática. " : `redução de ${(activity.reformaReduction * 100).toLocaleString("pt-BR")}% no cenário estimado. `}
            {activity.reformaBasis}
          </p>
          <p>{issNote}</p>
          {activity.reviews.length > 0 && (
            <ul>
              {activity.reviews.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}

          <h3>Como a conta foi feita</h3>
          <ul>
            {result.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
            <li>Contrato CLT com exclusividade pode impedir o trabalho por fora.</li>
            <li>CNPJ com renda pode afetar o seguro-desemprego.</li>
            <li>Registro no conselho da pessoa física não vale para a empresa, e o contrário também não.</li>
          </ul>

          <h3>Reforma, em uma linha do tempo</h3>
          <p className="small">
            2026: teste de CBS 0,9% e IBS 0,1%, que não entrou na comparação. 2027: CBS no lugar de PIS e COFINS. 2029 a 2032: ISS e ICMS vão caindo. 2033: os dois acabam. Nanoempreendedor em 2026: receita abaixo de R$ 40.500 no ano, sem MEI.
            {result.reforma.nano ? " Nesta receita a pessoa física fica abaixo desse corte." : " Nesta receita a pessoa física fica acima desse corte."}
          </p>

          <h3>Renda conforme o faturamento</h3>
          <NetChart points={chart} currentRevenue={input.monthlyRevenue} marks={marks} />

          <h3>Fontes</h3>
          <ul className="sources">
            {SOURCES.map((source) => (
              <li key={source.href}>
                <a href={source.href}>{source.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </div>
  );
}

function shortTitle(regime: RegimeResult): string {
  if (regime.id === "pf") return "Sem CNPJ";
  if (regime.id === "mei") return "MEI";
  if (regime.id === "simples") return "Simples Nacional";
  if (regime.id === "lp") return "Lucro presumido";
  return regime.title;
}

function nextSteps(winner: RegimeResult["id"] | undefined, city: string): string[] {
  const place = city ? ` de ${city}` : "";
  const confirm = `Confirme o ISS com a prefeitura${place} antes de decidir.`;
  if (winner === "mei") {
    return [
      "Dá para começar como MEI, se a ocupação estiver na lista oficial e o ano não passar de R$ 81 mil.",
      confirm,
      "Leve este papel ao contador. A conta é uma estimativa.",
    ];
  }
  if (winner === "pf") {
    return [
      "Por estes números, seguir sem CNPJ pesa menos. Se o faturamento subir, refaça a conta.",
      confirm,
      "Leve este papel ao contador. A conta é uma estimativa.",
    ];
  }
  if (winner === "lp") {
    return [
      "O caminho sugerido é uma empresa no lucro presumido. O contador confirma a presunção e o pró-labore.",
      confirm,
      "Leve este papel ao contador. A conta é uma estimativa.",
    ];
  }
  return [
    "O caminho sugerido é abrir uma microempresa no Simples e definir o pró-labore com o contador.",
    confirm,
    "Leve este papel ao contador. A conta é uma estimativa.",
  ];
}
