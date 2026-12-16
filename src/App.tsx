import { useMemo, useState } from "react";
import { Combo, type ComboItem } from "./components/Combo";
import { MoneyField } from "./components/MoneyField";
import { ReportView } from "./components/ReportView";
import { LC116_ITEMS, lc116Label } from "./data/lc116";
import { MUNICIPIOS, municipioLabel } from "./data/municipios";
import { profileForService } from "./engine/enquadramento";
import {
  chartSeries,
  crossings,
  exampleInput,
  simulate,
  suggestedIssFixo,
  type SimulationInput,
} from "./engine/simulate";

const INITIAL = exampleInput();

const serviceItems: ComboItem[] = LC116_ITEMS.map((item) => ({
  id: item.code,
  label: lc116Label(item),
  search: `${item.code} ${item.description} ${item.groupTitle}`.toLowerCase(),
  hint: item.groupTitle,
}));

const cityItems: ComboItem[] = MUNICIPIOS.map((city) => ({
  id: String(city.id),
  label: municipioLabel(city),
  search: `${city.nome} ${city.uf}`.toLowerCase(),
}));

export function App() {
  const [serviceCode, setServiceCode] = useState(INITIAL.serviceCode ?? "6.04");
  const [monthlyRevenue, setMonthlyRevenue] = useState(INITIAL.monthlyRevenue);
  const [pjClientPercent, setPjClientPercent] = useState(INITIAL.pjClientPercent);
  const [cltGross, setCltGross] = useState(INITIAL.cltGross);
  const [municipality, setMunicipality] = useState(INITIAL.municipality);
  const [issFixoAnnual, setIssFixoAnnual] = useState(INITIAL.issFixoAnnual);
  const [issAliquotaPercent, setIssAliquotaPercent] = useState(5);
  const [accountantMonthly, setAccountantMonthly] = useState(INITIAL.accountantMonthly);
  const [councilAnnualPf, setCouncilAnnualPf] = useState(0);
  const [councilAnnualPj, setCouncilAnnualPj] = useState(0);
  const [proLaboreAuto, setProLaboreAuto] = useState(true);
  const [proLaboreManual, setProLaboreManual] = useState(1680);
  const [livroCaixaMonthly, setLivroCaixaMonthly] = useState(0);
  const [hospitalEquivalence, setHospitalEquivalence] = useState(false);
  const [referenciaPercent, setReferenciaPercent] = useState(26.5);

  const profile = profileForService(serviceCode);
  const issSuggestion = suggestedIssFixo(profile?.issFixoCategory ?? "nao-superior", municipality);

  const input: SimulationInput = useMemo(
    () => ({
      professionId: profile?.sourceProfessionId ?? "educacao-fisica",
      serviceCode,
      custom: INITIAL.custom,
      monthlyRevenue,
      pjClientPercent,
      cltGross,
      municipality,
      issFixoAnnual,
      issAliquotaPj: Math.min(0.05, Math.max(0, issAliquotaPercent / 100)),
      accountantMonthly,
      councilAnnualPf,
      councilAnnualPj,
      proLabore: proLaboreAuto ? "auto" : proLaboreManual,
      livroCaixaMonthly,
      hospitalEquivalence: Boolean(profile?.hospitalToggle && hospitalEquivalence),
      referenciaIbsCbs: referenciaPercent / 100,
    }),
    [
      profile?.sourceProfessionId,
      profile?.hospitalToggle,
      serviceCode,
      INITIAL.custom,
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
  const marks = useMemo(
    () =>
      crossings(chart, "pf", "simples").map((item) => ({
        revenue: item.revenue,
        label: `empate com sobra de ${item.netMonthly.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`,
      })),
    [chart],
  );

  function chooseService(code: string) {
    setServiceCode(code);
    setHospitalEquivalence(false);
    const next = profileForService(code);
    setIssFixoAnnual(suggestedIssFixo(next?.issFixoCategory ?? "nao-superior", municipality).value);
  }

  function chooseCity(id: string) {
    const city = MUNICIPIOS.find((item) => String(item.id) === id);
    if (!city) return;
    const label = municipioLabel(city);
    setMunicipality(label);
    const next = profileForService(serviceCode);
    setIssFixoAnnual(suggestedIssFixo(next?.issFixoCategory ?? "nao-superior", label).value);
  }

  function restore() {
    const fresh = exampleInput();
    setServiceCode(fresh.serviceCode ?? "6.04");
    setMonthlyRevenue(fresh.monthlyRevenue);
    setPjClientPercent(0);
    setCltGross(fresh.cltGross);
    setMunicipality(fresh.municipality);
    setIssFixoAnnual(fresh.issFixoAnnual);
    setIssAliquotaPercent(5);
    setAccountantMonthly(300);
    setCouncilAnnualPf(0);
    setCouncilAnnualPj(0);
    setProLaboreAuto(true);
    setLivroCaixaMonthly(0);
    setHospitalEquivalence(false);
    setReferenciaPercent(26.5);
  }

  const selectedService = LC116_ITEMS.find((item) => item.code === serviceCode);
  const cnaeLine = result.activity.cnaes.length
    ? `CNAE sugerido: ${result.activity.cnaes.map((item) => item.code).join(", ")}. Confirme na CONCLA antes de usar no CNPJ.`
    : "Não há CNAE sugerido para este subitem. O contador confere na CONCLA.";

  return (
    <div className="app">
      <header className="top no-print">
        <div>
          <div className="brand">Cassio Duarte · Contabilidade · Salvador-BA</div>
          <h1>Simulador Tributário para Autônomos</h1>
          <p className="lede">Escolha o serviço e os valores. O relatório diz se vale a pena abrir CNPJ.</p>
          <p className="small">
            <a href="coleta.html">Formulário de coleta da Foco</a>
          </p>
        </div>
      </header>

      <form className="card no-print" onSubmit={(event) => event.preventDefault()}>
        <div className="fields">
          <Combo
            label="Serviço (lista da LC nº 116/2003)"
            placeholder="Busque por código ou nome, ex.: 4.01 medicina"
            selected={selectedService ? `${selectedService.code} – ${selectedService.description}` : ""}
            items={serviceItems}
            onSelect={chooseService}
            empty="Nenhum subitem com esse texto."
            limit={LC116_ITEMS.length}
          />
          <Combo
            label="Município"
            placeholder="Digite a cidade ou a UF"
            selected={municipality}
            items={cityItems}
            onSelect={chooseCity}
            empty="Nenhum município encontrado."
            minChars={2}
          />
          <MoneyField id="fat" label="Faturamento mensal" value={monthlyRevenue} onChange={setMonthlyRevenue} />
          <MoneyField id="clt" label="Salário CLT (0 se não houver)" value={cltGross} onChange={setCltGross} />
          <div>
            <label htmlFor="pj">Clientes empresa (%)</label>
            <input
              id="pj"
              type="number"
              min={0}
              max={100}
              value={pjClientPercent}
              onChange={(event) => setPjClientPercent(Number(event.target.value))}
            />
            <span className="hint">O resto é cliente pessoa física.</span>
          </div>
          <MoneyField
            id="issfixo"
            label="ISS fixo do autônomo, por ano"
            value={issFixoAnnual}
            onChange={setIssFixoAnnual}
            badge={issSuggestion.estimate ? "Confira na prefeitura" : undefined}
            hint={issSuggestion.note}
          />
          <div>
            <label htmlFor="isspj">ISS da empresa (%)</label>
            <input
              id="isspj"
              type="number"
              min={0}
              max={5}
              step={0.1}
              value={issAliquotaPercent}
              onChange={(event) => setIssAliquotaPercent(Number(event.target.value))}
            />
            <span className="hint">Padrão 5%. Confirme a alíquota com a prefeitura. A lei geral fica entre 2% e 5%.</span>
          </div>
          <MoneyField id="cont" label="Contador por mês" value={accountantMonthly} onChange={setAccountantMonthly} hint="Entra no Simples e no lucro presumido. Não entra no MEI." />
        </div>
        <p className="small cnae-line">{cnaeLine}</p>
        <details className="more">
          <summary>Ajustar pró-labore, conselho e outros</summary>
          <div className="fields">
            <label className="check">
              <input type="checkbox" checked={proLaboreAuto} onChange={(event) => setProLaboreAuto(event.target.checked)} />
              Calcular o pró-labore sozinho (28% quando o serviço usa Fator R)
            </label>
            <MoneyField
              id="pro"
              label="Pró-labore mensal"
              value={proLaboreAuto ? result.proLaboreUsed : proLaboreManual}
              onChange={(value) => {
                setProLaboreAuto(false);
                setProLaboreManual(value);
              }}
            />
            <MoneyField id="cpf" label="Anuidade do conselho, pessoa física" value={councilAnnualPf} onChange={setCouncilAnnualPf} />
            <MoneyField id="cpj" label="Anuidade do conselho, empresa" value={councilAnnualPj} onChange={setCouncilAnnualPj} />
            <MoneyField id="livro" label="Despesas do livro-caixa, por mês" value={livroCaixaMonthly} onChange={setLivroCaixaMonthly} />
            <div>
              <label htmlFor="ref">
                Alíquota estimada de IBS + CBS (%) <span className="badge est">Estimativa</span>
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
              <span className="hint">Não é alíquota de lei. Serve só para o cenário da reforma, nos detalhes.</span>
            </div>
          </div>
          {profile?.hospitalToggle && (
            <label className="check">
              <input type="checkbox" checked={hospitalEquivalence} onChange={(event) => setHospitalEquivalence(event.target.checked)} />
              A empresa atende aos requisitos de serviço hospitalar (presunção menor). Consultório comum não marca isto.
            </label>
          )}
        </details>
        <div className="actions">
          <button className="btn secondary" type="button" onClick={restore}>
            Voltar ao exemplo
          </button>
        </div>
      </form>

      <ReportView result={result} chart={chart} input={input} issNote={issSuggestion.note} marks={marks} />
    </div>
  );
}
