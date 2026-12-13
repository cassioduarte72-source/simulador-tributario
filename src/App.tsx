import { useMemo, useState } from "react";
import { SALVADOR_ISS_FIXO } from "./data/constants";
import { ProfessionPicker } from "./components/ProfessionPicker";
import { ReportView } from "./components/ReportView";
import {
  chartSeries,
  crossings,
  defaultCustom,
  exampleInput,
  simulate,
  suggestedIssFixo,
  type CustomAnswers,
  type SimulationInput,
} from "./engine/simulate";

export function App() {
  const seed = exampleInput();
  const [professionId, setProfessionId] = useState(seed.professionId);
  const [custom, setCustom] = useState<CustomAnswers>(seed.custom);
  const [monthlyRevenue, setMonthlyRevenue] = useState(seed.monthlyRevenue);
  const [pjClientPercent, setPjClientPercent] = useState(seed.pjClientPercent);
  const [cltGross, setCltGross] = useState(seed.cltGross);
  const [municipality, setMunicipality] = useState(seed.municipality);
  const [issFixoAnnual, setIssFixoAnnual] = useState(seed.issFixoAnnual);
  const [issDirty, setIssDirty] = useState(false);
  const [issAliquotaPercent, setIssAliquotaPercent] = useState(5);
  const [accountantMonthly, setAccountantMonthly] = useState(seed.accountantMonthly);
  const [councilAnnualPf, setCouncilAnnualPf] = useState(0);
  const [councilAnnualPj, setCouncilAnnualPj] = useState(0);
  const [proLaboreAuto, setProLaboreAuto] = useState(true);
  const [proLaboreManual, setProLaboreManual] = useState(1680);
  const [livroCaixaMonthly, setLivroCaixaMonthly] = useState(0);
  const [hospitalEquivalence, setHospitalEquivalence] = useState(false);
  const [referenciaPercent, setReferenciaPercent] = useState(26.5);

  const input: SimulationInput = useMemo(
    () => ({
      professionId,
      custom,
      monthlyRevenue,
      pjClientPercent,
      cltGross,
      municipality,
      issFixoAnnual,
      issAliquotaPj: issAliquotaPercent / 100,
      accountantMonthly,
      councilAnnualPf,
      councilAnnualPj,
      proLabore: proLaboreAuto ? "auto" : proLaboreManual,
      livroCaixaMonthly,
      hospitalEquivalence,
      referenciaIbsCbs: referenciaPercent / 100,
    }),
    [
      professionId,
      custom,
      monthlyRevenue,
      pjClientPercent,
      cltGross,
      municipality,
      issFixoAnnual,
      issAliquotaPercent,
      accountantMonthly,
      councilAnnualPf,
      councilAnnualPj,
      proLaboreAuto,
      proLaboreManual,
      livroCaixaMonthly,
      hospitalEquivalence,
      referenciaPercent,
    ],
  );

  const result = useMemo(() => simulate(input), [input]);
  const chart = useMemo(() => chartSeries(input), [input]);
  const pfSimples = useMemo(() => crossings(chart, "pf", "simples"), [chart]);
  const suggestion = suggestedIssFixo(result.activity.issFixoCategory, municipality);
  const issIsEstimate = suggestion.estimate && Math.abs(issFixoAnnual - suggestion.value) < 0.02;

  function applySuggestion(nextProfession: string, nextCity: string, nextCustom: CustomAnswers) {
    const preview = simulate({
      ...input,
      professionId: nextProfession,
      municipality: nextCity,
      custom: nextCustom,
    });
    const next = suggestedIssFixo(preview.activity.issFixoCategory, nextCity);
    setIssFixoAnnual(next.value);
    setIssDirty(false);
  }

  function restoreExample() {
    const fresh = exampleInput();
    setProfessionId(fresh.professionId);
    setCustom(defaultCustom());
    setMonthlyRevenue(fresh.monthlyRevenue);
    setPjClientPercent(0);
    setCltGross(fresh.cltGross);
    setMunicipality(fresh.municipality);
    setIssFixoAnnual(fresh.issFixoAnnual);
    setIssDirty(false);
    setIssAliquotaPercent(5);
    setAccountantMonthly(300);
    setCouncilAnnualPf(0);
    setCouncilAnnualPj(0);
    setProLaboreAuto(true);
    setLivroCaixaMonthly(0);
    setHospitalEquivalence(false);
    setReferenciaPercent(26.5);
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <div className="brand">Cassio Duarte · Contabilidade · Salvador-BA</div>
          <h1>Simulador Tributário para Autônomos</h1>
          <p className="lede">
            A pessoa informa a profissão e os números. O relatório responde, com as regras de 2026, se vale a pena abrir CNPJ — e o que a Reforma Tributária muda nesse desenho.
          </p>
        </div>
        <button className="btn no-print" type="button" onClick={() => window.print()}>
          Salvar relatório em PDF
        </button>
      </header>

      <p className="disclaimer">
        <strong>Estimativa para conversa com o contador.</strong> Não é lançamento, não substitui consulta e não considera o caso concreto inteiro (despesa, dependente, contrato, município, NBS). Valores marcados como estimativa estão editáveis de propósito.
      </p>

      <div className="layout">
        <form
          className="card form-card no-print"
          onSubmit={(event) => event.preventDefault()}
        >
          <h2>Dados</h2>
          <ProfessionPicker
            id={professionId}
            onChange={(next) => {
              setProfessionId(next);
              setHospitalEquivalence(false);
              if (!issDirty) applySuggestion(next, municipality, custom);
            }}
          />

          {professionId === "outra" && (
            <fieldset>
              <legend>Outra profissão</legend>
              <label className="check">
                <input
                  type="checkbox"
                  checked={custom.regulated}
                  onChange={(event) => setCustom({ ...custom, regulated: event.target.checked })}
                />
                Profissão regulamentada, com conselho
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={custom.intellectual}
                  onChange={(event) => setCustom({ ...custom, intellectual: event.target.checked })}
                />
                Atividade intelectual, técnica, científica ou artística
              </label>
              <label htmlFor="annex">Enquadramento no Simples que você quer testar</label>
              <select
                id="annex"
                value={custom.annexChoice}
                onChange={(event) =>
                  setCustom({ ...custom, annexChoice: event.target.value as CustomAnswers["annexChoice"] })
                }
              >
                <option value="fator-r">Sujeita a Fator R (Anexos III ou V)</option>
                <option value="anexo-iii">Anexo III, sem Fator R</option>
                <option value="anexo-iv">Anexo IV (CPP por fora) — obra ou advocacia</option>
              </select>
              <label htmlFor="lc116">Item da lista da LC nº 116/2003</label>
              <input
                id="lc116"
                value={custom.lc116Item}
                placeholder="Ex.: 17.01"
                onChange={(event) => setCustom({ ...custom, lc116Item: event.target.value })}
              />
              <label className="check">
                <input
                  type="checkbox"
                  checked={custom.meiListed}
                  onChange={(event) => setCustom({ ...custom, meiListed: event.target.checked })}
                />
                A ocupação consta do Anexo XI da Resolução CGSN nº 140/2018
              </label>
              <label htmlFor="reforma">Redução de IBS/CBS que você confirma</label>
              <select
                id="reforma"
                value={custom.reforma}
                onChange={(event) => setCustom({ ...custom, reforma: event.target.value as CustomAnswers["reforma"] })}
              >
                <option value="none">Nenhuma, até conferir</option>
                <option value="30">30% — art. 127, se a profissão estiver na lista</option>
                <option value="60">60% — art. 130, se o NBS estiver no anexo de saúde</option>
              </select>
              <label htmlFor="isscat">Faixa do ISS fixo, se o município usar</label>
              <select
                id="isscat"
                value={custom.issCategory}
                onChange={(event) => {
                  const issCategory = event.target.value as CustomAnswers["issCategory"];
                  const next = { ...custom, issCategory };
                  setCustom(next);
                  if (!issDirty) applySuggestion(professionId, municipality, next);
                }}
              >
                <option value="liberal">Nível superior / profissional liberal</option>
                <option value="nao-superior">Nível não superior</option>
              </select>
            </fieldset>
          )}

          <div className="row">
            <div>
              <label htmlFor="fat">Faturamento mensal da atividade</label>
              <input id="fat" type="number" min={0} step={100} value={monthlyRevenue} onChange={(event) => setMonthlyRevenue(Number(event.target.value))} />
            </div>
            <div>
              <label htmlFor="pj">Clientes pessoa jurídica (%)</label>
              <input id="pj" type="number" min={0} max={100} step={1} value={pjClientPercent} onChange={(event) => setPjClientPercent(Number(event.target.value))} />
              <span className="hint">O resto é cliente pessoa física. No autônomo, PJ retém 11% de INSS.</span>
            </div>
          </div>

          <label htmlFor="clt">Salário bruto CLT (0 se não houver)</label>
          <input id="clt" type="number" min={0} step={50} value={cltGross} onChange={(event) => setCltGross(Number(event.target.value))} />

          <label htmlFor="city">Município</label>
          <input
            id="city"
            value={municipality}
            onChange={(event) => {
              const next = event.target.value;
              setMunicipality(next);
              if (!issDirty) applySuggestion(professionId, next, custom);
            }}
          />

          <label htmlFor="issfixo">
            ISS fixo anual do autônomo {issIsEstimate && <span className="badge est">Estimativa</span>}
          </label>
          <input
            id="issfixo"
            type="number"
            min={0}
            step={0.01}
            value={issFixoAnnual}
            onChange={(event) => {
              setIssDirty(true);
              setIssFixoAnnual(Number(event.target.value));
            }}
          />
          <span className="hint">{suggestion.note}</span>

          <div className="row">
            <div>
              <label htmlFor="isspj">ISS da PJ (%)</label>
              <input id="isspj" type="number" min={0} max={5} step={0.01} value={issAliquotaPercent} onChange={(event) => setIssAliquotaPercent(Number(event.target.value))} />
              <span className="hint">LC nº 116, em regra entre 2% e 5%. Padrão 5%.</span>
            </div>
            <div>
              <label htmlFor="cont">Contador (R$/mês)</label>
              <input id="cont" type="number" min={0} step={10} value={accountantMonthly} onChange={(event) => setAccountantMonthly(Number(event.target.value))} />
              <span className="hint">Entra no Simples e no Lucro Presumido. Não entra no MEI nem na PF.</span>
            </div>
          </div>

          <div className="row">
            <div>
              <label htmlFor="cpf">Anuidade do conselho — PF</label>
              <input id="cpf" type="number" min={0} step={10} value={councilAnnualPf} onChange={(event) => setCouncilAnnualPf(Number(event.target.value))} />
            </div>
            <div>
              <label htmlFor="cpj">Anuidade do conselho — PJ</label>
              <input id="cpj" type="number" min={0} step={10} value={councilAnnualPj} onChange={(event) => setCouncilAnnualPj(Number(event.target.value))} />
            </div>
          </div>
          <span className="hint">Não há tabela embutida de anuidade. Informe o boleto do conselho. Zero significa “não informado”.</span>

          <label className="check">
            <input type="checkbox" checked={proLaboreAuto} onChange={(event) => setProLaboreAuto(event.target.checked)} />
            Pró-labore automático: 28% da receita quando há Fator R, ou um salário mínimo quando não há
          </label>
          <label htmlFor="pro">Pró-labore mensal</label>
          <input
            id="pro"
            type="number"
            min={0}
            step={10}
            disabled={proLaboreAuto}
            value={proLaboreAuto ? result.proLaboreUsed : proLaboreManual}
            onChange={(event) => setProLaboreManual(Number(event.target.value))}
          />
          <span className="hint">
            Usado neste cálculo: R$ {result.proLaboreUsed.toLocaleString("pt-BR")}. INSS do sócio: 11%, limitado ao teto junto com o CLT.
          </span>

          <label htmlFor="livro">Livro-caixa mensal (despesa dedutível da PF)</label>
          <input id="livro" type="number" min={0} step={50} value={livroCaixaMonthly} onChange={(event) => setLivroCaixaMonthly(Number(event.target.value))} />

          {result.activity.hospitalToggle && (
            <label className="check">
              <input
                type="checkbox"
                checked={hospitalEquivalence}
                onChange={(event) => setHospitalEquivalence(event.target.checked)}
              />
              A PJ cumpre os requisitos de serviço hospitalar (presunção de 8% no IRPJ e 12% na CSLL). Consultório comum fica em 32%.
            </label>
          )}

          <label htmlFor="ref">
            Alíquota de referência IBS + CBS (%) <span className="badge est">Estimativa</span>
          </label>
          <input
            id="ref"
            type="number"
            min={0}
            max={40}
            step={0.1}
            value={referenciaPercent}
            onChange={(event) => setReferenciaPercent(Number(event.target.value))}
          />
          <span className="hint">
            Não está fixada em lei. O ADCT, art. 130, manda o Senado resolver. 26,5% é só a premissa deste cenário.
          </span>

          <div className="actions">
            <button className="btn secondary" type="button" onClick={restoreExample}>
              Voltar ao exemplo
            </button>
            <button className="btn ghost" type="button" onClick={() => document.getElementById("relatorio")?.scrollIntoView({ behavior: "smooth" })}>
              Ver relatório
            </button>
          </div>
          <p className="small muted">ISS liberal de Salvador na lei de 2017: R$ {SALVADOR_ISS_FIXO.liberalAnnual.toLocaleString("pt-BR")}. A tabela de 2026 pode ter sido reajustada.</p>
        </form>

        <ReportView result={result} chart={chart} crossings={pfSimples} issEstimate={issIsEstimate} input={input} />
      </div>
    </div>
  );
}
