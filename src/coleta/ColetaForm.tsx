import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { entregarColeta, urlDeWebhook, type ResultadoEntrega } from "./enviar";
import { extrasMarcados, pedeRetencao, type ProfissaoColeta } from "./profissoes";
import {
  CAMPOS_DESPESA,
  FAIXAS_PJ,
  PASSOS,
  ROTULOS_DESPESA,
  rascunhoInicial,
  type CampoDespesa,
  type IndicePasso,
  type PlanosRascunho,
  type Rascunho,
} from "./rascunho";
import { formatarReais, mascararReais } from "./reais";
import { TEXTO_LGPD, type ColetaDados, type ColetaPayload, type Enriquecimento } from "./types";
import { UFS } from "./ufs";
import { primeiroPassoInvalido, validarPasso, validarTudo, type Erros } from "./validacao";
import { mascararWhatsapp } from "./whatsapp";
import { montarDados } from "./payload";
import "./ColetaForm.css";

export interface ColetaFormProps {
  profissao: ProfissaoColeta;
  /** Função do site. Opcional. Recebe o JSON já com a prévia, quando houver. */
  onSubmit?: (payload: ColetaPayload) => void | Promise<void>;
  /** Webhook. Vazio ou ausente: o formulário só mostra o JSON. Sem credencial no código. */
  webhookUrl?: string;
  /** Liga os campos ao `simulate` do repositório. Sem isso, o JSON sai sem prévia. */
  simular?: (dados: ColetaDados) => Enriquecimento;
  children?: ReactNode;
}

type Controle = {
  rascunho: Rascunho;
  erros: Erros;
  profissao: ProfissaoColeta;
  set: <K extends keyof Rascunho>(chave: K, valor: Rascunho[K]) => void;
  limpar: (...chaves: string[]) => void;
  setDespesa: (campo: CampoDespesa, valor: number | null) => void;
  setPlano: (campo: keyof PlanosRascunho) => void;
  toggleForma: (id: string) => void;
  setQtdAcademias: (valor: number | null) => void;
  setValorAcademia: (indice: number, valor: number | null) => void;
  ir: (passo: IndicePasso) => void;
};

function descritoPor(id: string, erro?: string, ajuda?: string): string | undefined {
  if (erro) return `${id}-erro`;
  if (ajuda) return `${id}-ajuda`;
  return undefined;
}

function apagar(erros: Erros, chaves: string[]): Erros {
  if (!chaves.some((chave) => erros[chave])) return erros;
  const proximo = { ...erros };
  for (const chave of chaves) delete proximo[chave];
  return proximo;
}

export function ColetaForm({ profissao, onSubmit, webhookUrl, simular, children }: ColetaFormProps) {
  const [rascunho, setRascunho] = useState(rascunhoInicial);
  const [passo, setPasso] = useState<IndicePasso>(0);
  const [erros, setErros] = useState<Erros>({});
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState("");
  const [pronto, setPronto] = useState<{ payload: ColetaPayload; entrega: ResultadoEntrega } | null>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const montou = useRef(false);

  useEffect(() => {
    if (!montou.current) {
      montou.current = true;
      return;
    }
    tituloRef.current?.focus();
  }, [passo, pronto]);

  function limpar(...chaves: string[]) {
    setErros((atual) => apagar(atual, chaves));
  }

  const controle: Controle = {
    rascunho,
    erros,
    profissao,
    limpar,
    set(chave, valor) {
      setRascunho((atual) => ({ ...atual, [chave]: valor }));
      limpar(String(chave));
    },
    setDespesa(campo, valor) {
      setRascunho((atual) => ({ ...atual, despesas: { ...atual.despesas, [campo]: valor } }));
      limpar(`despesa-${campo}`);
    },
    setPlano(campo) {
      setRascunho((atual) => {
        const planos = { ...atual.planos };
        if (campo === "nenhum") {
          const marcado = !planos.nenhum;
          return {
            ...atual,
            planos: {
              abrirEstudio: false,
              contratarProfissionais: false,
              financiamentoComprovacaoRenda: false,
              aposentadoriaComprovacaoRenda: false,
              nenhum: marcado,
            },
          };
        }
        planos.nenhum = false;
        planos[campo] = !planos[campo];
        return { ...atual, planos };
      });
      limpar("planos");
    },
    toggleForma(id) {
      setRascunho((atual) => {
        const formas = atual.formas.includes(id) ? atual.formas.filter((item) => item !== id) : [...atual.formas, id];
        return { ...atual, formas };
      });
      limpar("formas", "retem");
    },
    setQtdAcademias(valor) {
      setRascunho((atual) => {
        if (valor == null) return { ...atual, academiasQtd: null, academiaValores: [] };
        const valores = atual.academiaValores.slice(0, valor);
        while (valores.length < valor) valores.push(null);
        return { ...atual, academiasQtd: valor, academiaValores: valores };
      });
      limpar("academiasQtd");
    },
    setValorAcademia(indice, valor) {
      setRascunho((atual) => {
        const valores = atual.academiaValores.slice();
        valores[indice] = valor;
        return { ...atual, academiaValores: valores };
      });
      limpar(`academiaValor-${indice}`);
    },
    ir(proximo) {
      setPasso(proximo);
      setErros({});
    },
  };

  function focar(lista: Erros) {
    const chave = Object.keys(lista)[0];
    if (!chave) return;
    window.setTimeout(() => {
      const alvo = document.getElementById(chave);
      alvo?.focus();
      alvo?.scrollIntoView({ block: "center" });
    }, 0);
  }

  function avancar() {
    const lista = validarPasso(rascunho, passo, profissao);
    if (Object.keys(lista).length) {
      setErros(lista);
      focar(lista);
      return;
    }
    setErros({});
    setPasso((atual) => Math.min(3, atual + 1) as IndicePasso);
  }

  async function concluir() {
    const lista = validarTudo(rascunho, profissao);
    if (Object.keys(lista).length) {
      const destino = primeiroPassoInvalido(rascunho, profissao) ?? 0;
      setPasso(destino);
      setErros(lista);
      focar(lista);
      return;
    }
    setEnviando(true);
    setFalha("");
    try {
      const dados = montarDados(rascunho, profissao);
      let extra: Enriquecimento = { mapeamento: null, resultadoPreliminar: null };
      if (simular) {
        try {
          extra = simular(dados);
        } catch {
          extra = {
            mapeamento: {
              motor: "simulate",
              entrada: null,
              todos: [
                {
                  marcacao: "TODO",
                  campo: "simulate",
                  motivo: "A prévia falhou ao rodar. Os dados do formulário foram mantidos.",
                },
              ],
              premissas: [],
              bloqueios: ["Não foi possível calcular a prévia."],
            },
            resultadoPreliminar: {
              calculado: false,
              anoReferencia: 0,
              avisos: ["Não foi possível calcular a prévia. Os dados seguem no JSON."],
              recomendacao: null,
              regimes: [],
              enquadramento: null,
            },
          };
        }
      }
      const payload: ColetaPayload = {
        ...dados,
        mapeamento: extra.mapeamento,
        resultadoPreliminar: extra.resultadoPreliminar,
      };
      const entrega = await entregarColeta(payload, { onSubmit, webhookUrl });
      setPronto({ payload, entrega });
      window.scrollTo({ top: 0 });
    } catch (erro) {
      setFalha(erro instanceof Error && erro.message ? erro.message : "Não foi possível montar os dados.");
    } finally {
      setEnviando(false);
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    if (passo < 3) avancar();
    else void concluir();
  }

  const temDestino = Boolean(onSubmit || urlDeWebhook(webhookUrl));
  const rotuloEnvio = temDestino ? "Enviar para a Foco" : "Concluir e ver a prévia";

  return (
    <div className="foco-coleta">
      <div className="miolo">
        <header className="cabeca">
          <p className="marca">Foco Contabilidade Digital</p>
          <h1>Vale a pena abrir CNPJ?</h1>
          <p className="apoio">
            {profissao.nome}. {profissao.resumo} As respostas alimentam a análise de pessoa física e pessoa jurídica.
          </p>
        </header>

        {pronto ? (
          <Resultado
            tituloRef={tituloRef}
            payload={pronto.payload}
            entrega={pronto.entrega}
            onEditar={() => {
              setPronto(null);
              setPasso(3);
            }}
          />
        ) : (
          <>
            <div
              className="trilho"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={PASSOS.length}
              aria-valuenow={passo + 1}
              aria-valuetext={`Passo ${passo + 1} de ${PASSOS.length}: ${PASSOS[passo].titulo}`}
            >
              <span style={{ width: `${((passo + 1) / PASSOS.length) * 100}%` }} />
            </div>
            <ol className="migalhas">
              {PASSOS.map((item, indice) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={indice === passo ? "atual" : indice < passo ? "feito" : ""}
                    aria-current={indice === passo ? "step" : undefined}
                    disabled={indice > passo}
                    onClick={() => indice < passo && controle.ir(indice as IndicePasso)}
                  >
                    <span>{indice + 1}</span>
                    {item.titulo}
                  </button>
                </li>
              ))}
            </ol>

            <form className="cartao" noValidate onSubmit={enviar}>
              <h2 ref={tituloRef} tabIndex={-1}>
                {PASSOS[passo].titulo}
              </h2>
              <p className="obrigatorios">Campos com * são obrigatórios.</p>
              {Object.keys(erros).length > 0 && (
                <p className="aviso-erro" role="alert">
                  Revise os campos marcados para continuar.
                </p>
              )}
              {falha && (
                <p className="aviso-erro" role="alert">
                  {falha}
                </p>
              )}
              {passo === 0 && <PassoIdentificacao c={controle} />}
              {passo === 1 && <PassoAtuacao c={controle} />}
              {passo === 2 && <PassoReceita c={controle} />}
              {passo === 3 && <PassoFecho c={controle} />}
              <div className="acoes">
                {passo > 0 && (
                  <button className="secundario" type="button" onClick={() => controle.ir((passo - 1) as IndicePasso)}>
                    Voltar
                  </button>
                )}
                <button className="primario" type="submit" disabled={enviando}>
                  {enviando ? "Enviando…" : passo < 3 ? "Continuar" : rotuloEnvio}
                </button>
              </div>
            </form>
          </>
        )}
        {children}
      </div>
    </div>
  );
}

function PassoIdentificacao({ c }: { c: Controle }) {
  const r = c.rascunho;
  return (
    <>
      <Campo id="nome" label="Nome completo" ajuda="Como no documento." erro={c.erros.nome}>
        <input
          id="nome"
          name="name"
          autoComplete="name"
          maxLength={120}
          aria-invalid={c.erros.nome ? true : undefined}
          aria-describedby={descritoPor("nome", c.erros.nome, "Como no documento.")}
          value={r.nome}
          onChange={(evento) => c.set("nome", evento.target.value)}
        />
      </Campo>
      <Campo id="whatsapp" label="WhatsApp" ajuda="Com DDD. Ex.: (71) 99999-9999." erro={c.erros.whatsapp}>
        <input
          id="whatsapp"
          name="tel"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="(00) 90000-0000"
          aria-invalid={c.erros.whatsapp ? true : undefined}
          aria-describedby={descritoPor("whatsapp", c.erros.whatsapp, "Com DDD.")}
          value={r.whatsapp}
          onChange={(evento) => c.set("whatsapp", mascararWhatsapp(evento.target.value))}
        />
      </Campo>
      <Campo id="email" label="E-mail" ajuda="Para a Foco devolver a análise." erro={c.erros.email}>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={160}
          aria-invalid={c.erros.email ? true : undefined}
          aria-describedby={descritoPor("email", c.erros.email, "Para a Foco devolver a análise.")}
          value={r.email}
          onChange={(evento) => c.set("email", evento.target.value)}
        />
      </Campo>
      <div className="grade">
        <Campo id="cidade" label="Cidade de atendimento" ajuda="Onde você atende a maior parte dos alunos." erro={c.erros.cidade}>
          <input
            id="cidade"
            name="city"
            autoComplete="address-level2"
            maxLength={80}
            aria-invalid={c.erros.cidade ? true : undefined}
            aria-describedby={descritoPor("cidade", c.erros.cidade, "Onde você atende.")}
            value={r.cidade}
            onChange={(evento) => c.set("cidade", evento.target.value)}
          />
        </Campo>
        <Campo id="uf" label="UF" erro={c.erros.uf}>
          <select
            id="uf"
            name="state"
            autoComplete="address-level1"
            aria-invalid={c.erros.uf ? true : undefined}
            aria-describedby={descritoPor("uf", c.erros.uf)}
            value={r.uf}
            onChange={(evento) => c.set("uf", evento.target.value)}
          >
            <option value="">Escolha</option>
            {UFS.map((uf) => (
              <option key={uf.sigla} value={uf.sigla}>
                {uf.sigla} — {uf.nome}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <Campo id="registro" label={c.profissao.registro.label} ajuda={c.profissao.registro.ajuda} erro={c.erros.registro}>
        <input
          id="registro"
          autoComplete="off"
          spellCheck={false}
          maxLength={24}
          placeholder="012345-G/BA"
          aria-invalid={c.erros.registro ? true : undefined}
          aria-describedby={descritoPor("registro", c.erros.registro, c.profissao.registro.ajuda)}
          value={r.registro}
          onChange={(evento) => c.set("registro", evento.target.value)}
        />
      </Campo>
      <Grupo id="vinculo" titulo="Vínculo de emprego" ajuda="CLT e cargo público mudam a conta do imposto." erro={c.erros.vinculo}>
        <div className="opcoes">
          <Opcao tipo="radio" name="vinculo" marcado={r.vinculo === "nenhum"} onChange={() => c.set("vinculo", "nenhum")}>
            Não tenho CLT nem cargo público
          </Opcao>
          <Opcao tipo="radio" name="vinculo" marcado={r.vinculo === "clt"} onChange={() => c.set("vinculo", "clt")}>
            Tenho carteira assinada (CLT)
          </Opcao>
          <Opcao tipo="radio" name="vinculo" marcado={r.vinculo === "servidor"} onChange={() => c.set("vinculo", "servidor")}>
            Sou servidor público
          </Opcao>
        </div>
      </Grupo>
      {(r.vinculo === "clt" || r.vinculo === "servidor") && (
        <CampoReais
          id="salario"
          label="Salário bruto mensal"
          ajuda={
            r.vinculo === "servidor"
              ? "O bruto do cargo. A prévia não aplica a tabela de INSS de CLT nesse valor."
              : "O valor do contracheque, antes dos descontos."
          }
          valor={r.salario}
          erro={c.erros.salario}
          onChange={(valor) => c.set("salario", valor)}
        />
      )}
      <CampoInteiro
        id="dependentes"
        label="Dependentes no IR"
        ajuda="Quem entra na sua declaração. A prévia ainda não desconta dependente."
        valor={r.dependentes}
        min={0}
        max={20}
        erro={c.erros.dependentes}
        onChange={(valor) => c.set("dependentes", valor)}
      />
    </>
  );
}

function PassoAtuacao({ c }: { c: Controle }) {
  const r = c.rascunho;
  const extras = extrasMarcados(c.profissao, r.formas);
  return (
    <>
      <Grupo id="formas" titulo="Como você atua" ajuda="Pode marcar mais de uma." erro={c.erros.formas}>
        <div className="opcoes">
          {c.profissao.atuacoes.map((opcao) => (
            <Opcao
              key={opcao.id}
              tipo="checkbox"
              marcado={r.formas.includes(opcao.id)}
              onChange={() => c.toggleForma(opcao.id)}
              ajuda={opcao.ajuda}
            >
              {opcao.label}
            </Opcao>
          ))}
        </div>
      </Grupo>

      {extras.has("academias") && (
        <div className="bloco">
          <CampoInteiro
            id="academiasQtd"
            label="Quantas academias"
            ajuda="Conte cada academia que paga por você no mês."
            valor={r.academiasQtd}
            min={1}
            max={12}
            erro={c.erros.academiasQtd}
            onChange={c.setQtdAcademias}
          />
          {r.academiaValores.map((valor, indice) => (
            <CampoReais
              key={indice}
              id={`academiaValor-${indice}`}
              label={`Valor mensal da academia ${indice + 1}`}
              ajuda="O que essa academia paga a você por mês, em média."
              valor={valor}
              erro={c.erros[`academiaValor-${indice}`]}
              onChange={(proximo) => c.setValorAcademia(indice, proximo)}
            />
          ))}
          <Grupo
            id="documentoAcademia"
            titulo="O que a academia pede"
            ajuda="Nota fiscal é de empresa ou de autônomo inscrito. RPA é recibo de autônomo."
            erro={c.erros.documentoAcademia}
          >
            <div className="opcoes">
              <Opcao tipo="radio" name="documento" marcado={r.documentoAcademia === "nf"} onChange={() => c.set("documentoAcademia", "nf")}>
                Pedem nota fiscal
              </Opcao>
              <Opcao tipo="radio" name="documento" marcado={r.documentoAcademia === "rpa"} onChange={() => c.set("documentoAcademia", "rpa")}>
                Pagam por RPA
              </Opcao>
              <Opcao tipo="radio" name="documento" marcado={r.documentoAcademia === "varia"} onChange={() => c.set("documentoAcademia", "varia")}>
                Depende da academia
              </Opcao>
              <Opcao tipo="radio" name="documento" marcado={r.documentoAcademia === "nao-sei"} onChange={() => c.set("documentoAcademia", "nao-sei")}>
                Não sei dizer
              </Opcao>
            </div>
          </Grupo>
        </div>
      )}

      {extras.has("alunos-particulares") && (
        <div className="bloco">
          <CampoInteiro
            id="alunosQtd"
            label="Alunos particulares"
            ajuda="Quantidade atual de alunos seus, fora a academia."
            valor={r.alunosQtd}
            min={1}
            max={500}
            erro={c.erros.alunosQtd}
            onChange={(valor) => c.set("alunosQtd", valor)}
          />
          <CampoReais
            id="ticket"
            label="Ticket médio"
            ajuda="O que cada aluno paga por mês, em média."
            valor={r.ticket}
            erro={c.erros.ticket}
            onChange={(valor) => c.set("ticket", valor)}
          />
        </div>
      )}

      <Grupo
        id="pagador"
        titulo="Quem paga você"
        ajuda="Empresa é academia, plataforma ou outro CNPJ. Pessoa física é o aluno."
        erro={c.erros.pagador}
      >
        <div className="opcoes">
          <Opcao tipo="radio" name="pagador" marcado={r.pagador === "somente-pf"} onChange={() => c.set("pagador", "somente-pf")}>
            Só pessoa física
          </Opcao>
          <Opcao tipo="radio" name="pagador" marcado={r.pagador === "tambem-pj"} onChange={() => c.set("pagador", "tambem-pj")}>
            Também recebo de empresa (PJ)
          </Opcao>
        </div>
      </Grupo>
      {r.pagador === "tambem-pj" && (
        <Grupo
          id="percentualPj"
          titulo="Fatia da receita que vem de empresa"
          ajuda="Escolha o número mais próximo. Se não souber, a prévia não chuta esse percentual."
          erro={c.erros.percentualPj}
        >
          <div className="faixas">
            {FAIXAS_PJ.map((faixa) => (
              <Opcao
                key={faixa.id}
                tipo="radio"
                name="percentualPj"
                marcado={r.percentualPj === faixa.id}
                onChange={() => c.set("percentualPj", faixa.id)}
              >
                {faixa.label}
              </Opcao>
            ))}
          </div>
        </Grupo>
      )}
    </>
  );
}

function PassoReceita({ c }: { c: Controle }) {
  const r = c.rascunho;
  return (
    <>
      <CampoReais
        id="receitaMedia"
        label="Média bruta mensal dos últimos 12 meses"
        ajuda="Tudo o que entrou da atividade, antes de imposto e despesa."
        valor={r.receitaMedia}
        erro={c.erros.receitaMedia}
        onChange={(valor) => c.set("receitaMedia", valor)}
      />
      <Grupo id="sazonalidade" titulo="A receita varia muito ao longo do ano?" ajuda="Meses bem mais fortes, como férias ou início de ano." erro={c.erros.sazonalidade}>
        <div className="opcoes duas">
          <Opcao tipo="radio" name="sazonalidade" marcado={r.sazonalidade === "sim"} onChange={() => c.set("sazonalidade", "sim")}>
            Sim, varia bastante
          </Opcao>
          <Opcao tipo="radio" name="sazonalidade" marcado={r.sazonalidade === "nao"} onChange={() => c.set("sazonalidade", "nao")}>
            Não, fica parecida
          </Opcao>
        </div>
      </Grupo>
      <CampoReais
        id="expectativa2027"
        label="Expectativa mensal para 2027"
        ajuda="Uma média do que você espera faturar por mês. Não entra na conta de 2026."
        valor={r.expectativa2027}
        erro={c.erros.expectativa2027}
        onChange={(valor) => c.set("expectativa2027", valor)}
      />
      <Grupo id="carneLeao" titulo="Recolhe carnê-leão?" ajuda="Imposto de renda mensal de autônomo, pago em DARF." erro={c.erros.carneLeao}>
        <Tri nome="carneLeao" valor={r.carneLeao} onChange={(valor) => c.set("carneLeao", valor)} />
      </Grupo>
      <Grupo id="pagaInss" titulo="Paga INSS de autônomo?" ajuda="GPS ou carnê, além de um eventual desconto de CLT." erro={c.erros.pagaInss}>
        <div className="opcoes duas">
          <Opcao tipo="radio" name="pagaInss" marcado={r.pagaInss === "sim"} onChange={() => c.set("pagaInss", "sim")}>
            Sim
          </Opcao>
          <Opcao tipo="radio" name="pagaInss" marcado={r.pagaInss === "nao"} onChange={() => c.set("pagaInss", "nao")}>
            Não
          </Opcao>
        </div>
      </Grupo>
      {r.pagaInss === "sim" && (
        <CampoReais
          id="inssValor"
          label="Valor mensal do INSS de autônomo"
          ajuda="O que você paga hoje. A prévia recalcula pelo simulador e não usa este número como alíquota."
          valor={r.inssValor}
          erro={c.erros.inssValor}
          onChange={(valor) => c.set("inssValor", valor)}
        />
      )}
      <Grupo
        id="iss"
        titulo="Paga ISS ou tem inscrição de autônomo?"
        ajuda="Inscrição na prefeitura e o ISS fixo, se a cidade cobra."
        erro={c.erros.iss}
      >
        <Tri nome="iss" valor={r.iss} onChange={(valor) => c.set("iss", valor)} />
      </Grupo>
      {pedeRetencao(c.profissao, r.formas) && (
        <Grupo id="retem" titulo="A academia retém imposto?" ajuda="Desconto no pagamento, em nota ou em RPA." erro={c.erros.retem}>
          <Tri nome="retem" valor={r.retem} onChange={(valor) => c.set("retem", valor)} />
        </Grupo>
      )}
    </>
  );
}

function PassoFecho({ c }: { c: Controle }) {
  const r = c.rascunho;
  const faltam = CAMPOS_DESPESA.some((campo) => r.despesas[campo] == null);
  return (
    <>
      <div className="resumo">
        <p>Confira o que já foi dito. Dá para voltar e corrigir.</p>
        <ul>
          <li>
            <button type="button" onClick={() => c.ir(0)}>
              Identificação
            </button>
            {r.nome.trim() || "Nome em branco"} · {r.cidade.trim() || "cidade"}/{r.uf || "UF"}
          </li>
          <li>
            <button type="button" onClick={() => c.ir(1)}>
              Atuação
            </button>
            {rotuloFormas(c.profissao, r.formas)}
          </li>
          <li>
            <button type="button" onClick={() => c.ir(2)}>
              Receita
            </button>
            {r.receitaMedia == null ? "média em branco" : `${formatarReais(r.receitaMedia)} por mês`}
          </li>
        </ul>
      </div>

      <h3 className="sub">Despesas mensais da atividade</h3>
      <p className="ajuda">Use R$ 0,00 quando o gasto não existir. A soma entra como despesa do livro-caixa na prévia, e o contador confirma o que é dedutível.</p>
      {faltam && (
        <button
          className="atalho"
          type="button"
          onClick={() => {
            for (const campo of CAMPOS_DESPESA) {
              if (r.despesas[campo] == null) c.setDespesa(campo, 0);
            }
          }}
        >
          Marcar o restante como R$ 0,00
        </button>
      )}
      {CAMPOS_DESPESA.map((campo) => (
        <CampoReais
          key={campo}
          id={`despesa-${campo}`}
          label={ROTULOS_DESPESA[campo].label}
          ajuda={ROTULOS_DESPESA[campo].ajuda}
          valor={r.despesas[campo]}
          erro={c.erros[`despesa-${campo}`]}
          onChange={(valor) => c.setDespesa(campo, valor)}
        />
      ))}

      <Grupo id="equipe" titulo="Funcionário ou estagiário" ajuda="Estagiário também conta. A prévia ainda não soma essa folha." erro={c.erros.equipe}>
        <div className="opcoes">
          <Opcao tipo="radio" name="equipe" marcado={r.equipe === "nao"} onChange={() => c.set("equipe", "nao")}>
            Não tenho e não pretendo agora
          </Opcao>
          <Opcao tipo="radio" name="equipe" marcado={r.equipe === "tem"} onChange={() => c.set("equipe", "tem")}>
            Já tenho
          </Opcao>
          <Opcao tipo="radio" name="equipe" marcado={r.equipe === "pretende"} onChange={() => c.set("equipe", "pretende")}>
            Pretendo ter
          </Opcao>
        </div>
      </Grupo>

      <Grupo
        id="planos"
        titulo="Planos em que a forma jurídica importa"
        ajuda="Isso muda a conversa com a Foco. Não entra no cálculo automático."
        erro={c.erros.planos}
      >
        <div className="opcoes">
          <Opcao tipo="checkbox" marcado={r.planos.abrirEstudio} onChange={() => c.setPlano("abrirEstudio")}>
            Abrir estúdio
          </Opcao>
          <Opcao tipo="checkbox" marcado={r.planos.contratarProfissionais} onChange={() => c.setPlano("contratarProfissionais")}>
            Contratar profissionais
          </Opcao>
          <Opcao tipo="checkbox" marcado={r.planos.financiamentoComprovacaoRenda} onChange={() => c.setPlano("financiamentoComprovacaoRenda")}>
            Financiamento em que a comprovação de renda importa
          </Opcao>
          <Opcao tipo="checkbox" marcado={r.planos.aposentadoriaComprovacaoRenda} onChange={() => c.setPlano("aposentadoriaComprovacaoRenda")}>
            Aposentadoria em que a comprovação de renda importa
          </Opcao>
          <Opcao tipo="checkbox" marcado={r.planos.nenhum} onChange={() => c.setPlano("nenhum")}>
            Nenhum destes por enquanto
          </Opcao>
        </div>
      </Grupo>

      <h3 className="sub">Autorização *</h3>
      <div className={`consentimento ${c.erros.lgpd ? "invalido" : ""}`}>
        <label>
          <input
            id="lgpd"
            type="checkbox"
            checked={r.lgpd}
            aria-invalid={c.erros.lgpd ? true : undefined}
            aria-describedby={c.erros.lgpd ? "lgpd-erro" : undefined}
            onChange={(evento) => c.set("lgpd", evento.target.checked)}
          />
          <span>{TEXTO_LGPD}</span>
        </label>
        {c.erros.lgpd && (
          <p id="lgpd-erro" className="erro">
            {c.erros.lgpd}
          </p>
        )}
      </div>
    </>
  );
}

function Resultado({
  tituloRef,
  payload,
  entrega,
  onEditar,
}: {
  tituloRef: RefObject<HTMLHeadingElement | null>;
  payload: ColetaPayload;
  entrega: ResultadoEntrega;
  onEditar: () => void;
}) {
  const [copiado, setCopiado] = useState(false);
  const [falhaCopia, setFalhaCopia] = useState(false);
  const previa = payload.resultadoPreliminar;
  const json = JSON.stringify(payload, null, 2);
  const status =
    entrega.erros.length > 0
      ? null
      : entrega.destino === "nenhum"
        ? "Nenhum destino foi configurado. O JSON abaixo está pronto para o painel da Foco."
        : "Enviado para a Foco. O JSON também fica nesta tela.";

  async function copiar() {
    try {
      await navigator.clipboard.writeText(json);
      setCopiado(true);
      setFalhaCopia(false);
    } catch {
      setCopiado(false);
      setFalhaCopia(true);
    }
  }

  return (
    <section className="cartao resultado" aria-live="polite">
      <h2 ref={tituloRef} tabIndex={-1}>
        Respostas prontas
      </h2>
      <p className="apoio-curto">
        {payload.identificacao.nome}, protocolo {payload.protocolo.slice(0, 8)}.
      </p>
      {status && <p className="status">{status}</p>}
      {entrega.erros.map((erro) => (
        <p key={erro} className="aviso-erro" role="alert">
          {erro}
        </p>
      ))}

      {previa ? (
        <div className="previa">
          <h3>{previa.anoReferencia > 0 ? `Prévia ${previa.anoReferencia}` : "Prévia"}</h3>
          {previa.avisos.map((aviso) => (
            <p key={aviso} className="aviso">
              {aviso}
            </p>
          ))}
          {previa.recomendacao ? (
            <div className="recomendacao">
              <p className="selo-leitura">Leitura automática, sujeita a revisão</p>
              {previa.recomendacao.texto.split("\n").map((linha, indice) => (
                <p key={`${indice}-${linha}`}>{linha}</p>
              ))}
            </div>
          ) : (
            <p>O simulador não fechou uma recomendação com estes dados.</p>
          )}
          {previa.regimes.length > 0 && (
            <ul className="regimes">
              {previa.regimes.map((regime) => (
                <li key={regime.id} className={regime.id === previa.recomendacao?.id ? "destaque" : ""}>
                  <strong>{regime.titulo}</strong>
                  {regime.disponivel ? (
                    <span>
                      {formatarReais(regime.liquidoMensal)} por mês · {formatarReais(regime.liquidoAnual)} no ano
                    </span>
                  ) : (
                    <span>{regime.motivo}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <details className="detalhe" open>
            <summary>O que ficou de fora e as premissas</summary>
            {previa.enquadramento && (
              <p>
                Anexo {previa.enquadramento.anexo ?? "—"} · pró-labore automático {formatarReais(previa.enquadramento.proLaboreMensal)}
                {previa.enquadramento.fatorR != null
                  ? ` · Fator R ${(previa.enquadramento.fatorR * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`
                  : ""}
              </p>
            )}
            <ul>
              {payload.mapeamento?.todos.map((item) => (
                <li key={item.campo}>
                  <span className="selo">TODO</span> {item.motivo}
                </li>
              ))}
            </ul>
            {payload.mapeamento?.premissas.length ? (
              <ul className="premissas">
                {payload.mapeamento.premissas.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </details>
        </div>
      ) : (
        <p className="aviso">Este envio não calculou prévia. O JSON leva só as respostas.</p>
      )}

      <div className="acoes">
        <button className="secundario" type="button" onClick={onEditar}>
          Corrigir respostas
        </button>
        <button className="primario" type="button" onClick={() => void copiar()}>
          {copiado ? "JSON copiado" : "Copiar JSON"}
        </button>
        <a className="primario link-cadastro" href={`cadastro.html?profissao=${encodeURIComponent(payload.profissao.id)}`}>
          Quero abrir meu CNPJ
        </a>
      </div>
      {falhaCopia && <p className="erro">Não foi possível copiar. Selecione o JSON abaixo.</p>}
      <details className="json" open>
        <summary>JSON para o painel da Foco</summary>
        <pre tabIndex={0}>{json}</pre>
      </details>
    </section>
  );
}

function rotuloFormas(profissao: ProfissaoColeta, formas: string[]): string {
  const nomes = profissao.atuacoes.filter((opcao) => formas.includes(opcao.id)).map((opcao) => opcao.label);
  return nomes.length ? nomes.join(", ") : "atuação em branco";
}

function Tri({
  nome,
  valor,
  onChange,
}: {
  nome: string;
  valor: "" | "sim" | "nao" | "nao-sei";
  onChange: (valor: "sim" | "nao" | "nao-sei") => void;
}) {
  return (
    <div className="opcoes tres">
      <Opcao tipo="radio" name={nome} marcado={valor === "sim"} onChange={() => onChange("sim")}>
        Sim
      </Opcao>
      <Opcao tipo="radio" name={nome} marcado={valor === "nao"} onChange={() => onChange("nao")}>
        Não
      </Opcao>
      <Opcao tipo="radio" name={nome} marcado={valor === "nao-sei"} onChange={() => onChange("nao-sei")}>
        Não sei
      </Opcao>
    </div>
  );
}

function Grupo({
  id,
  titulo,
  ajuda,
  erro,
  obrigatorio = true,
  children,
}: {
  id: string;
  titulo: string;
  ajuda?: string;
  erro?: string;
  obrigatorio?: boolean;
  children: ReactNode;
}) {
  const descrito = erro ? `${id}-erro` : ajuda ? `${id}-ajuda` : undefined;
  return (
    <fieldset id={id} tabIndex={-1} className={erro ? "invalido" : undefined} aria-invalid={erro ? true : undefined} aria-describedby={descrito}>
      <legend>
        {titulo}
        {obrigatorio ? " *" : ""}
      </legend>
      {children}
      {ajuda && !erro ? (
        <p id={`${id}-ajuda`} className="ajuda">
          {ajuda}
        </p>
      ) : null}
      {erro ? (
        <p id={`${id}-erro`} className="erro">
          {erro}
        </p>
      ) : null}
    </fieldset>
  );
}

function Campo({
  id,
  label,
  ajuda,
  erro,
  obrigatorio = true,
  children,
}: {
  id: string;
  label: string;
  ajuda?: string;
  erro?: string;
  obrigatorio?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={erro ? "campo invalido" : "campo"}>
      <label htmlFor={id}>
        {label}
        {obrigatorio ? " *" : ""}
      </label>
      {children}
      {ajuda && !erro ? (
        <p id={`${id}-ajuda`} className="ajuda">
          {ajuda}
        </p>
      ) : null}
      {erro ? (
        <p id={`${id}-erro`} className="erro">
          {erro}
        </p>
      ) : null}
    </div>
  );
}

function CampoReais({
  id,
  label,
  ajuda,
  valor,
  erro,
  onChange,
}: {
  id: string;
  label: string;
  ajuda?: string;
  valor: number | null;
  erro?: string;
  onChange: (valor: number | null) => void;
}) {
  const [texto, setTexto] = useState(() => (valor == null ? "" : formatarReais(valor)));
  const [focado, setFocado] = useState(false);
  const descrito = erro ? `${id}-erro` : ajuda ? `${id}-ajuda` : undefined;

  useEffect(() => {
    if (!focado) setTexto(valor == null ? "" : formatarReais(valor));
  }, [valor, focado]);

  return (
    <Campo id={id} label={label} erro={erro}>
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        placeholder="R$ 0,00"
        aria-invalid={erro ? true : undefined}
        aria-describedby={descrito}
        value={texto}
        onFocus={(evento) => {
          setFocado(true);
          evento.currentTarget.select();
        }}
        onBlur={() => {
          setFocado(false);
          setTexto(valor == null ? "" : formatarReais(valor));
        }}
        onChange={(evento) => {
          const proximo = mascararReais(evento.target.value);
          setTexto(proximo.texto);
          onChange(proximo.valor);
        }}
      />
      {ajuda && !erro ? (
        <p id={`${id}-ajuda`} className="ajuda">
          {ajuda}
        </p>
      ) : null}
    </Campo>
  );
}

function CampoInteiro({
  id,
  label,
  ajuda,
  valor,
  min,
  max,
  erro,
  onChange,
}: {
  id: string;
  label: string;
  ajuda?: string;
  valor: number | null;
  min: number;
  max: number;
  erro?: string;
  onChange: (valor: number | null) => void;
}) {
  const descrito = erro ? `${id}-erro` : ajuda ? `${id}-ajuda` : undefined;
  return (
    <Campo id={id} label={label} erro={erro}>
      <div className="inteiro">
        <button type="button" aria-label={`Diminuir ${label}`} onClick={() => onChange(valor == null ? min : Math.max(min, valor - 1))}>
          −
        </button>
        <input
          id={id}
          inputMode="numeric"
          aria-invalid={erro ? true : undefined}
          aria-describedby={descrito}
          value={valor ?? ""}
          onChange={(evento) => {
            const texto = evento.target.value.replace(/\D/g, "");
            if (!texto) onChange(null);
            else onChange(Math.min(max, Number(texto)));
          }}
        />
        <button
          type="button"
          aria-label={`Aumentar ${label}`}
          onClick={() => onChange(valor == null ? Math.max(min, min === 0 ? 1 : min) : Math.min(max, valor + 1))}
        >
          +
        </button>
      </div>
      {ajuda && !erro ? (
        <p id={`${id}-ajuda`} className="ajuda">
          {ajuda}
        </p>
      ) : null}
    </Campo>
  );
}

function Opcao({
  tipo,
  name,
  marcado,
  onChange,
  ajuda,
  children,
}: {
  tipo: "radio" | "checkbox";
  name?: string;
  marcado: boolean;
  onChange: () => void;
  ajuda?: string;
  children: ReactNode;
}) {
  return (
    <label className={marcado ? "opcao ativa" : "opcao"}>
      <input type={tipo} name={name} checked={marcado} onChange={onChange} />
      <span>
        {children}
        {ajuda ? <small>{ajuda}</small> : null}
      </span>
    </label>
  );
}
