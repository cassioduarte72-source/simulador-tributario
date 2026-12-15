import { SOURCES, TAX_YEAR } from "../data/constants";
import type { ChartPoint, RegimeResult, SimulationInput, SimulationResult } from "../engine/simulate";
import { brl, num, pct } from "../format";
import { NetChart } from "./NetChart";

const COLORS: Record<RegimeResult["id"], string> = {
  pf: "#9a3412",
  mei: "#0f766e",
  simples: "#1d4ed8",
  lp: "#6d28d9",
};

export function ReportView({
  result,
  chart,
  crossings,
  issEstimate,
  input,
}: {
  result: SimulationResult;
  chart: ChartPoint[];
  crossings: { revenue: number; netMonthly: number }[];
  issEstimate: boolean;
  input: SimulationInput;
}) {
  const activity = result.activity;
  const available = result.regimes.filter((item) => item.available);
  const maxNet = Math.max(...available.map((item) => item.netAnnual), 1);
  const pf = result.regimes.find((item) => item.id === "pf");

  return (
    <section id="relatorio">
      <div className="callout">
        <h2>{result.recommendation ? "Vale a pena abrir CNPJ?" : "Informe um faturamento"}</h2>
        {(result.recommendation?.text ?? "Com faturamento zero não há o que comparar.")
          .split("\n")
          .map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
      </div>

      {pf && pf.adjustmentAnnual > 1 && (
        <div className="adjust">
          <strong>O mês mente quando há duas rendas.</strong> O carnê-leão e o contracheque aplicam a redução da Lei nº 15.270 em cada fonte. No ajuste anual as rendas se somam. Neste caso o complemento de IR é {brl(pf.adjustmentAnnual)} no ano. A coluna anual já inclui esse valor. A coluna de caixa do mês, não.
        </div>
      )}

      <article className="card">
        <h2>Enquadramento</h2>
        <p>
          <strong>{activity.name}</strong>{" "}
          {activity.reviews.length > 0 ? <span className="badge warn">Conferir</span> : <span className="badge ok">Base conferida</span>}
        </p>
        <dl className="facts">
          <div>
            <dt>Item da LC nº 116/2003</dt>
            <dd>
              {activity.lc116Item} — {activity.lc116Text}{" "}
              <Badge confidence={activity.lc116Confidence} />
            </dd>
          </div>
          <div>
            <dt>Onde o ISS é devido</dt>
            <dd>{activity.issIncidence}</dd>
          </div>
          <div>
            <dt>CNAE</dt>
            <dd>
              {activity.mei.allowed ? (
                <>
                  {activity.mei.cnae} — {activity.mei.cnaeText} <span className="badge ok">Anexo XI</span>
                </>
              ) : (
                <>
                  {activity.mei.cnaeSuggested ?? "não sugerido"} — {activity.mei.cnaeText}{" "}
                  {activity.mei.cnaeSuggested && <span className="badge warn">Sugerido</span>}
                </>
              )}
            </dd>
          </div>
          <div>
            <dt>MEI</dt>
            <dd>
              {activity.mei.allowed ? (
                <>
                  Permitido: {activity.mei.occupation}. DAS com {activity.mei.iss ? "ISS" : "sem ISS"} e {activity.mei.icms ? "ICMS" : "sem ICMS"}.
                </>
              ) : (
                <>Não permitido. {activity.mei.reason}</>
              )}
            </dd>
          </div>
          <div>
            <dt>Simples Nacional</dt>
            <dd>
              {activity.simples.kind === "blocked" ? (
                activity.simples.reason
              ) : (
                <>
                  {activity.simples.basis}{" "}
                  <Badge confidence={activity.simples.confidence} />
                  {result.fatorR !== null && (
                    <> Fator R deste mês: {pct(result.fatorR)}. Anexo usado: {result.annex}.</>
                  )}
                  {result.annex && result.fatorR === null && <> Anexo usado: {result.annex}.</>}
                </>
              )}
            </dd>
          </div>
          <div>
            <dt>Conselho</dt>
            <dd>
              {activity.regulated
                ? `Profissão regulamentada${activity.council ? ` (${activity.council})` : ""}. Registro de PF e de PJ são atos diferentes.`
                : "Sem conselho profissional nesta ficha."}
            </dd>
          </div>
          <div>
            <dt>Reforma — redução</dt>
            <dd>
              {activity.reformaReduction === 0 ? "Nenhuma aplicada automaticamente. " : `Redução de ${pct(activity.reformaReduction, 0)} no cenário estimado. `}
              {activity.reformaBasis} <Badge confidence={activity.reformaConfidence} />
            </dd>
          </div>
          <div>
            <dt>Lucro presumido</dt>
            <dd>
              {activity.simples.kind === "blocked"
                ? "Não calculado: a atividade foi tratada como mercadoria, e a presunção de comércio não está neste motor."
                : input.hospitalEquivalence && activity.hospitalToggle
                  ? "8% de IRPJ e 12% de CSLL, porque você marcou o enquadramento hospitalar."
                  : "32% de IRPJ e 32% de CSLL para serviços em geral. Hospitalar (8%/12%) só com os requisitos da Lei nº 9.249/1995 e o interruptor ligado."}
            </dd>
          </div>
        </dl>
        {activity.reviews.length > 0 && (
          <ul className="small">
            {activity.reviews.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </article>

      <article className="card">
        <h2>Comparação em {TAX_YEAR}</h2>
        <p className="small muted">
          Família: salário CLT de {brl(input.cltGross)} mais faturamento de {brl(input.monthlyRevenue)} ({100 - input.pjClientPercent}% pessoa física, {input.pjClientPercent}% pessoa jurídica). Município: {input.municipality}. ISS fixo anual {brl(input.issFixoAnnual)}
          {issEstimate ? " (estimativa)" : ""}. Pró-labore {brl(result.proLaboreUsed)}.
        </p>
        <table>
          <thead>
            <tr>
              <th>Regime</th>
              <th className="num">Tributos no ano</th>
              <th className="num">Custos fixos no ano</th>
              <th className="num">Líquido no ano</th>
              <th className="num">Caixa no mês</th>
            </tr>
          </thead>
          <tbody>
            {result.regimes.map((regime) => (
              <tr key={regime.id} className={!regime.available ? "off" : result.recommendation?.id === regime.id ? "winner" : ""}>
                <td>
                  {regime.title}
                  {!regime.available && <div className="small">{regime.reason}</div>}
                </td>
                <td className="num">{regime.available ? brl(regime.taxesAnnual) : "—"}</td>
                <td className="num">{regime.available ? brl(regime.fixedAnnual) : "—"}</td>
                <td className="num">{regime.available ? brl(regime.netAnnual) : "—"}</td>
                <td className="num">{regime.available ? brl(regime.netMonthlyCash) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="bars" aria-hidden="true">
          {available.map((regime) => (
            <div className="bar-row" key={regime.id}>
              <span>{regime.title}</span>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${Math.max(4, (regime.netAnnual / maxNet) * 100)}%`, background: COLORS[regime.id] }} />
              </div>
              <strong>{brl(regime.netAnnual)}</strong>
            </div>
          ))}
        </div>
        <p className="small muted">Caixa no mês é o que sobra antes do ajuste anual. O líquido do ano já cobra ou devolve essa diferença.</p>
      </article>

      <article className="card">
        <h2>Renda líquida conforme o faturamento</h2>
        <p className="small">
          Eixo vertical: líquido mensal equivalente (ano ÷ 12), com o ajuste do IR. De R$ 2 mil a R$ 50 mil de faturamento.
          {input.proLabore === "auto"
            ? " O pró-labore acompanha o Fator R em cada ponto."
            : " O pró-labore fica travado no valor que você digitou, então o Fator R cai quando a receita sobe."}
        </p>
        <NetChart
          points={chart}
          currentRevenue={input.monthlyRevenue}
          marks={crossings.map((item) => ({ revenue: item.revenue, label: `empate perto de ${brl(item.netMonthly)} líquidos` }))}
        />
      </article>

      {result.regimes.map((regime) => (
        <article className="card" key={regime.id}>
          <h3>{regime.title}</h3>
          <p className="small">{regime.reason}</p>
          {regime.available && (
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="num">No mês</th>
                  <th className="num">No ano</th>
                </tr>
              </thead>
              <tbody>
                {regime.lines.map((line) => (
                  <tr key={line.label}>
                    <td>
                      {line.label}
                      {line.hint && <div className="hint">{line.hint}</div>}
                    </td>
                    <td className="num">{brl(line.monthly)}</td>
                    <td className="num">{brl(line.annual)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {regime.notes.length > 0 && (
            <ul className="small">
              {regime.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
        </article>
      ))}

      <article className="card page-break">
        <h2>Reforma Tributária</h2>
        <div className="timeline">
          <div className="step"><div className="year">2026</div><div>Teste: CBS 0,9% e IBS 0,1% (ADCT, art. 125). Compensa com PIS/COFINS. Quem cumpre a obrigação acessória pode ser dispensado de recolher. Simples não recolhe o teste. Não entrou na conta de cima.</div></div>
          <div className="step"><div className="year">2027</div><div>CBS passa a valer de verdade e PIS/COFINS se extinguem (art. 126). Em 2027 e 2028 o IBS fica em 0,05% + 0,05%, e a CBS de referência perde 0,1 ponto (art. 127).</div></div>
          <div className="step"><div className="year">2029</div><div>Até 2032, ICMS e ISS caem para 90%, 80%, 70% e 60% das alíquotas (art. 128), enquanto o IBS sobe.</div></div>
          <div className="step"><div className="year">2033</div><div>ICMS e ISS se extinguem (art. 129). IBS e CBS ficam no regime pleno.</div></div>
        </div>
        <h3>Nanoempreendedor e o cenário estimado</h3>
        <p>
          Receita considerada para o corte: {brl(result.reforma.nanoRevenueConsidered)} no ano.
          Limite de 2026: {brl(result.reforma.nanoLimit)} (50% de R$ 81.000, LC nº 214/2025, art. 26, IV).
          {activity.nanoQuarter && " Nesta atividade o art. 26, § 10, manda contar 25% do bruto."}
        </p>
        <p>
          {result.reforma.nano
            ? "Abaixo do corte e fora do MEI: não contribuinte de IBS e CBS."
            : `Acima do corte: a pessoa física pode ser contribuinte. Com a premissa de ${pct(result.reforma.referenceRate, 1)} e redução de ${pct(result.reforma.reduction, 0)}, o IBS/CBS ilustrativo sobre a receita, sem crédito de entrada, fica em ${brl(result.reforma.pfIbsCbsAnnual)} no ano.`}
          {" "}<span className="badge est">Estimativa — alíquota não fixada</span>
        </p>
        <ul className="small">
          {result.reforma.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        {result.minimumTaxIncome > 600000 && (
          <p className="adjust">
            A soma de rendimentos usada na tributação mínima passa de R$ 600.000 ({brl(result.minimumTaxIncome)}).
            Antes do redutor do art. 16-B, o art. 16-A apontaria {brl(result.minimumTaxBeforeReducer)}. Esse valor não entrou no líquido: o redutor depende das demonstrações da empresa e pode baixá-lo. Confira com o contador.
          </p>
        )}
      </article>

      <article className="card">
        <h2>Pontos de atenção</h2>
        <ul>
          <li>Contrato CLT com cláusula de exclusividade pode impedir a atividade por fora, com ou sem CNPJ.</li>
          <li>CNPJ ativo com renda pode atrapalhar seguro-desemprego. O recebimento depende das regras do benefício e do fato de haver renda própria.</li>
          <li>Conselho profissional: a inscrição da pessoa física não cobre a pessoa jurídica, e o inverso também não. Anuidades são campos editáveis porque não há tabela única aqui.</li>
          <li>Confirme alíquota de ISS, valor do carnê de autônomo e CNAE na prefeitura, na Receita e na CONCLA antes de abrir o CNPJ.</li>
          <li>Sociedade uniprofissional às vezes paga ISS fixo (Decreto-Lei nº 406/1968, art. 9º). Muitos municípios cobram ISS variável. Este relatório usa a alíquota que você informou na PJ.</li>
          <li>Dividendos de resultados apurados até 2025, com distribuição aprovada até 31/12/2025, ficam fora da retenção de 10% (Lei nº 15.270/2025).</li>
          {result.assumptions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </article>

      <article className="card">
        <h2>Fontes</h2>
        <ul className="sources">
          {SOURCES.map((source) => (
            <li key={source.href}>
              <a href={source.href}>{source.label}</a>
            </li>
          ))}
        </ul>
        <p className="footer-note">
          Cassio Duarte · Contador · Salvador-BA. Regras de {TAX_YEAR}. Documento gerado pelo simulador em {new Date().toLocaleDateString("pt-BR")}. Estimativa: não substitui o contador.
          {issEstimate && " O ISS fixo de Salvador usado aqui repete a base da Lei municipal nº 9.304/2017 e pode estar desatualizado frente ao Decreto nº 41.304/2025."}
        </p>
        <p className="small muted">Números de referência deste cenário: Fator R {result.fatorR === null ? "não se aplica" : num(result.fatorR * 100) + "%"}, pró-labore {brl(result.proLaboreUsed)}.</p>
      </article>
    </section>
  );
}

function Badge({ confidence }: { confidence: "verified" | "review" }) {
  return confidence === "verified" ? <span className="badge ok">Verificado</span> : <span className="badge warn">Conferir</span>;
}
