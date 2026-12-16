import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { formatarReais, mascararReais } from "../coleta/reais";
import {
  apagarArquivos,
  apagarRascunho,
  carregarRascunho,
  guardarArquivo,
  lerArquivos,
  rascunhoVazio,
  salvarRascunho,
  type ArquivoGuardado,
  type RascunhoPersistido,
} from "./armazen";
import { consultarCep, digitosCep, mascararCep } from "./cep";
import { exibirData, guardarData } from "./datas";
import { mascararCpf } from "./cpf";
import { entregarCadastro, urlHttp, type ResultadoCadastro } from "./enviar";
import { extrairDados, mesclarCampos, provedorDe } from "./extracao";
import { montarPayload } from "./payload";
import {
  BANCOS,
  ESTADOS_CIVIS,
  FAIXAS_FATURAMENTO,
  FAIXAS_FUNCIONARIOS,
  LOCAIS,
  REGIMES,
  SUGESTOES_CAPITAL,
  obterFicha,
} from "./profissoes";
import {
  TEXTO_LGPD_CADASTRO,
  type CadastroPayload,
  type CamposExtraidos,
  type ChaveCampo,
  type FichaCadastro,
  type TipoDocumento,
} from "./types";
import { pedeCertidao, pedeLocalProprio, pedeRegime, validarDocumentos, validarPerguntas, validarRevisao, type Erros } from "./validacao";
import "./CadastroForm.css";

const PASSOS = ["Documentos", "Perguntas", "Revisar"] as const;
const LIMITE_ARQUIVO = 10 * 1024 * 1024;

const DOCUMENTOS: { tipo: TipoDocumento; titulo: string; ajuda: string }[] = [
  { tipo: "identidade", titulo: "Documento de identidade", ajuda: "CNH ou RG, aberto e legível." },
  { tipo: "conselho", titulo: "Carteira do conselho", ajuda: "A carteira profissional, frente e verso se for preciso." },
  { tipo: "comprovante-residencia", titulo: "Comprovante de endereço", ajuda: "Conta da sua casa, em seu nome ou de familiar." },
  { tipo: "iptu-ou-contrato", titulo: "IPTU ou contrato do local", ajuda: "Opcional se você não tem sala ou estúdio próprio." },
];

export interface CadastroFormProps {
  profissaoId: string;
  extracaoUrl?: string;
  cadastroUrl?: string;
  onSubmit?: (payload: CadastroPayload, arquivos: ArquivoGuardado[]) => void | Promise<void>;
  onTrocarProfissao?: (id: string) => void;
}

export function CadastroForm({ profissaoId, extracaoUrl, cadastroUrl, onSubmit, onTrocarProfissao }: CadastroFormProps) {
  const fichaInicial = obterFicha(profissaoId);
  const [rascunho, setRascunho] = useState<RascunhoPersistido | null>(null);
  const [arquivos, setArquivos] = useState<Partial<Record<TipoDocumento, ArquivoGuardado>>>({});
  const [erros, setErros] = useState<Erros>({});
  const [lendo, setLendo] = useState<Partial<Record<TipoDocumento, boolean>>>({});
  const [falhaLeitura, setFalhaLeitura] = useState<Partial<Record<TipoDocumento, string>>>({});
  const [avisoCep, setAvisoCep] = useState("");
  const [cepEncontrado, setCepEncontrado] = useState(false);
  const [restaurado, setRestaurado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState<{ payload: CadastroPayload; entrega: ResultadoCadastro } | null>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const pulouFoco = useRef(false);

  useEffect(() => {
    let ativo = true;
    const salvo = carregarRascunho(profissaoId);
    const base = salvo ?? rascunhoVazio(profissaoId);
    setRestaurado(Boolean(salvo));
    setRascunho(base);
    void lerArquivos()
      .then((lista) => {
        if (!ativo) return;
        const mapa: Partial<Record<TipoDocumento, ArquivoGuardado>> = {};
        for (const arquivo of lista) mapa[arquivo.tipo] = arquivo;
        setArquivos(mapa);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [profissaoId]);

  useEffect(() => {
    if (!rascunho) return;
    salvarRascunho(rascunho);
  }, [rascunho]);

  useEffect(() => {
    if (!rascunho) return;
    if (!pulouFoco.current) {
      pulouFoco.current = true;
      return;
    }
    tituloRef.current?.focus();
  }, [rascunho?.passo, pronto]);

  if (!fichaInicial || !rascunho) {
    return (
      <div className="foco-cadastro">
        <div className="miolo">
          <p className="marca">Foco Contabilidade Digital</p>
          <h1>Esta profissão ainda não abre empresa por aqui</h1>
          <p className="apoio">Os casos prontos são educação física e odontologia. Médico entra depois, com a carteira do CRM.</p>
        </div>
      </div>
    );
  }

  const dados = rascunho;
  const ficha = obterFicha(dados.profissaoId) ?? fichaInicial;
  const passo = dados.passo;
  const presentes = (Object.keys(arquivos) as TipoDocumento[]).filter((tipo) => arquivos[tipo]);

  function patch(parcial: Partial<RascunhoPersistido>) {
    setRascunho((atual) => (atual ? { ...atual, ...parcial } : atual));
  }

  function limparErro(...chaves: string[]) {
    setErros((atual) => {
      const proximo = { ...atual };
      for (const chave of chaves) delete proximo[chave];
      return proximo;
    });
  }

  function editarCampo(chave: ChaveCampo, valorCampo: string) {
    setRascunho((atual) => {
      if (!atual) return atual;
      return {
        ...atual,
        editados: atual.editados.includes(chave) ? atual.editados : [...atual.editados, chave],
        campos: { ...atual.campos, [chave]: { valor: valorCampo, confianca: "alta" } },
      };
    });
    limparErro(chave);
  }

  async function completarCep(cep: string) {
    if (digitosCep(cep).length !== 8) return;
    setAvisoCep("Consultando o CEP…");
    try {
      const endereco = await consultarCep(cep);
      if (!endereco) {
        setCepEncontrado(false);
        setAvisoCep("CEP não encontrado. Complete o endereço à mão.");
        return;
      }
      setCepEncontrado(true);
      setAvisoCep(`${endereco.logradouro ? `${endereco.logradouro}, ` : ""}${endereco.bairro} · ${endereco.cidade}/${endereco.uf}`);
      setRascunho((atual) => {
        if (!atual) return atual;
        const campos = { ...atual.campos };
        const preencher = (chave: ChaveCampo, valorCampo: string) => {
          if (!valorCampo || atual.editados.includes(chave)) return;
          campos[chave] = { valor: valorCampo, confianca: "alta" };
        };
        preencher("logradouro", endereco.logradouro);
        preencher("bairro", endereco.bairro);
        preencher("cidade", endereco.cidade);
        preencher("uf", endereco.uf);
        return { ...atual, campos, cepConsultado: endereco.cep };
      });
    } catch {
      setCepEncontrado(false);
      setAvisoCep("Não consegui consultar o CEP. Complete o endereço à mão.");
    }
  }

  async function receberArquivo(tipo: TipoDocumento, lista: FileList | null) {
    const arquivo = lista?.[0];
    if (!arquivo) return;
    if (arquivo.size > LIMITE_ARQUIVO) {
      setFalhaLeitura((atual) => ({ ...atual, [tipo]: "O arquivo passa de 10 MB. Envie uma foto ou PDF menor." }));
      return;
    }
    const nome = arquivo.name.toLowerCase();
    const tipoAceito =
      arquivo.type.startsWith("image/") ||
      arquivo.type === "application/pdf" ||
      /\.(jpe?g|png|webp|heic|pdf)$/.test(nome);
    if (!tipoAceito) {
      setFalhaLeitura((atual) => ({ ...atual, [tipo]: "Envie uma imagem ou um PDF." }));
      return;
    }
    const guardado: ArquivoGuardado = { tipo, nome: arquivo.name, mime: arquivo.type, tamanho: arquivo.size, blob: arquivo };
    await guardarArquivo(guardado);
    setArquivos((atual) => ({ ...atual, [tipo]: guardado }));
    limparErro(tipo);
    setLendo((atual) => ({ ...atual, [tipo]: true }));
    setFalhaLeitura((atual) => ({ ...atual, [tipo]: "" }));
    try {
      const lido = await extrairDados(arquivo, tipo, { url: extracaoUrl });
      setRascunho((atual) => {
        if (!atual) return atual;
        const filtrado: CamposExtraidos = {};
        for (const chave of Object.keys(lido.campos) as ChaveCampo[]) {
          if (!atual.editados.includes(chave)) filtrado[chave] = lido.campos[chave];
        }
        return { ...atual, campos: mesclarCampos(atual.campos, filtrado) };
      });
      const cep = lido.campos.cep?.valor;
      if (cep) await completarCep(cep);
    } catch (erro) {
      setFalhaLeitura((atual) => ({
        ...atual,
        [tipo]: erro instanceof Error && erro.message ? erro.message : "Não foi possível ler este documento.",
      }));
    } finally {
      setLendo((atual) => ({ ...atual, [tipo]: false }));
    }
  }

  function focar(lista: Erros) {
    const chave = Object.keys(lista)[0];
    window.setTimeout(() => document.getElementById(chave ?? "")?.focus(), 0);
  }

  function ir(proximo: 0 | 1 | 2) {
    patch({ passo: proximo });
    setErros({});
    window.scrollTo({ top: 0 });
  }

  function continuar() {
    const lista = passo === 0 ? validarDocumentos(presentes, dados) : validarPerguntas(dados, ficha);
    const documentosNoPasso2 = passo === 1 ? validarDocumentos(presentes, dados) : {};
    const juntos = { ...lista, ...documentosNoPasso2 };
    if (Object.keys(juntos).length) {
      setErros(juntos);
      focar(juntos);
      return;
    }
    ir((passo + 1) as 0 | 1 | 2);
  }

  async function confirmar() {
    const documentos = validarDocumentos(presentes, dados);
    const perguntas = validarPerguntas(dados, ficha);
    const revisao = validarRevisao(dados, presentes);
    const lista = { ...documentos, ...perguntas, ...revisao };
    if (Object.keys(lista).length) {
      const destino = Object.keys(documentos).length ? 0 : Object.keys(perguntas).length ? 1 : 2;
      patch({ passo: destino as 0 | 1 | 2 });
      setErros(lista);
      focar(lista);
      return;
    }
    setEnviando(true);
    try {
      const payload = montarPayload(dados, ficha, Object.values(arquivos).filter((item): item is ArquivoGuardado => Boolean(item)), {
        urlExtracao: extracaoUrl,
        provedor: provedorDe(extracaoUrl),
        cepEncontrado,
      });
      const entrega = await entregarCadastro(payload, Object.values(arquivos).filter((item): item is ArquivoGuardado => Boolean(item)), {
        onSubmit,
        cadastroUrl,
      });
      setPronto({ payload, entrega });
      window.scrollTo({ top: 0 });
    } finally {
      setEnviando(false);
    }
  }

  async function recomeçar() {
    apagarRascunho(ficha.id);
    await apagarArquivos();
    setArquivos({});
    setPronto(null);
    setRestaurado(false);
    setCepEncontrado(false);
    setAvisoCep("");
    setRascunho(rascunhoVazio(ficha.id));
  }

  function enviarFormulario(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    if (passo < 2) continuar();
    else void confirmar();
  }

  const temDestino = Boolean(onSubmit || urlHttp(cadastroUrl));

  return (
    <div className="foco-cadastro">
      <div className="miolo">
        <header className="cabeca">
          <p className="marca">Foco Contabilidade Digital</p>
          <h1>Abrir minha empresa</h1>
          <p className="apoio">Envie os documentos. A leitura preenche os dados e você só confere.</p>
          <div className="profissoes" role="group" aria-label="Profissão">
            {(["educacao-fisica", "dentista"] as const).map((id) => (
              <button
                key={id}
                type="button"
                className={ficha.id === id ? "ativa" : ""}
                onClick={() => onTrocarProfissao?.(id)}
              >
                {id === "dentista" ? "Dentista" : "Educação física"}
              </button>
            ))}
          </div>
        </header>

        {restaurado && !pronto && <p className="aviso">Continuamos de onde você parou neste aparelho.</p>}
        {provedorDe(extracaoUrl) === "mock" && !pronto && (
          <p className="aviso">Demonstração: a leitura local preenche um exemplo. O Marcelo troca isso pelo endpoint de IA. Confira cada campo.</p>
        )}

        {pronto ? (
          <Resultado tituloRef={tituloRef} payload={pronto.payload} entrega={pronto.entrega} onRecomecar={() => void recomeçar()} />
        ) : (
          <>
            <div
              className="trilho"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={3}
              aria-valuenow={passo + 1}
              aria-valuetext={`Passo ${passo + 1} de 3: ${PASSOS[passo]}`}
            >
              <span style={{ width: `${((passo + 1) / 3) * 100}%` }} />
            </div>
            <ol className="migalhas">
              {PASSOS.map((titulo, indice) => (
                <li key={titulo}>
                  <button
                    type="button"
                    className={indice === passo ? "atual" : indice < passo ? "feito" : ""}
                    aria-current={indice === passo ? "step" : undefined}
                    disabled={indice > passo}
                    onClick={() => indice < passo && ir(indice as 0 | 1 | 2)}
                  >
                    <span>{indice + 1}</span>
                    {titulo}
                  </button>
                </li>
              ))}
            </ol>
            <form className="cartao" noValidate onSubmit={enviarFormulario}>
              <h2 ref={tituloRef} tabIndex={-1}>
                {PASSOS[passo]}
              </h2>
              {Object.keys(erros).length > 0 && (
                <p className="aviso-erro" role="alert">
                  Revise o que está marcado.
                </p>
              )}
              {passo === 0 && (
                <PassoDocumentos
                  ficha={ficha}
                  rascunho={rascunho}
                  arquivos={arquivos}
                  erros={erros}
                  lendo={lendo}
                  falhaLeitura={falhaLeitura}
                  onArquivo={(tipo, lista) => void receberArquivo(tipo, lista)}
                />
              )}
              {passo === 1 && (
                <PassoPerguntas
                  ficha={ficha}
                  rascunho={rascunho}
                  arquivos={arquivos}
                  erros={erros}
                  lendo={lendo}
                  falhaLeitura={falhaLeitura}
                  onPatch={patch}
                  onLimpar={limparErro}
                  onArquivo={(tipo, lista) => void receberArquivo(tipo, lista)}
                />
              )}
              {passo === 2 && (
                <PassoRevisao
                  ficha={ficha}
                  rascunho={rascunho}
                  erros={erros}
                  avisoCep={avisoCep}
                  onEditar={editarCampo}
                  onCep={(cep) => void completarCep(cep)}
                  onLgpd={(marcado) => {
                    patch({ lgpd: marcado });
                    limparErro("lgpd");
                  }}
                />
              )}
              <div className="acoes">
                {passo > 0 && (
                  <button className="secundario" type="button" onClick={() => ir((passo - 1) as 0 | 1 | 2)}>
                    Voltar
                  </button>
                )}
                <button className="primario" type="submit" disabled={enviando}>
                  {enviando ? "Enviando…" : passo < 2 ? "Continuar" : temDestino ? "Confirmar e enviar" : "Confirmar e gerar JSON"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function PassoDocumentos({
  ficha,
  rascunho,
  arquivos,
  erros,
  lendo,
  falhaLeitura,
  onArquivo,
}: {
  ficha: FichaCadastro;
  rascunho: RascunhoPersistido;
  arquivos: Partial<Record<TipoDocumento, ArquivoGuardado>>;
  erros: Erros;
  lendo: Partial<Record<TipoDocumento, boolean>>;
  falhaLeitura: Partial<Record<TipoDocumento, string>>;
  onArquivo: (tipo: TipoDocumento, lista: FileList | null) => void;
}) {
  return (
    <>
      {DOCUMENTOS.map((documento) => (
        <SlotDocumento
          key={documento.tipo}
          tipo={documento.tipo}
          titulo={documento.tipo === "conselho" ? `Carteira do ${ficha.conselho}` : documento.titulo}
          ajuda={documento.tipo === "conselho" ? `${ficha.registroLabel}. ${documento.ajuda}` : documento.ajuda}
          arquivo={arquivos[documento.tipo]}
          erro={erros[documento.tipo] || falhaLeitura[documento.tipo]}
          lendo={lendo[documento.tipo]}
          onArquivo={(lista) => onArquivo(documento.tipo, lista)}
        />
      ))}
      {pedeCertidao(rascunho.estadoCivil) && (
        <SlotDocumento
          tipo="certidao-casamento"
          titulo="Certidão de casamento"
          ajuda="Foto ou PDF da certidão."
          arquivo={arquivos["certidao-casamento"]}
          erro={erros["certidao-casamento"] || falhaLeitura["certidao-casamento"]}
          lendo={lendo["certidao-casamento"]}
          onArquivo={(lista) => onArquivo("certidao-casamento", lista)}
        />
      )}
      {!pedeCertidao(rascunho.estadoCivil) && <p className="ajuda">A certidão de casamento só entra se você marcar casado nas perguntas.</p>}
    </>
  );
}

function PassoPerguntas({
  ficha,
  rascunho,
  arquivos,
  erros,
  lendo,
  falhaLeitura,
  onPatch,
  onLimpar,
  onArquivo,
}: {
  ficha: FichaCadastro;
  rascunho: RascunhoPersistido;
  arquivos: Partial<Record<TipoDocumento, ArquivoGuardado>>;
  erros: Erros;
  lendo: Partial<Record<TipoDocumento, boolean>>;
  falhaLeitura: Partial<Record<TipoDocumento, string>>;
  onPatch: (parcial: Partial<RascunhoPersistido>) => void;
  onLimpar: (...chaves: string[]) => void;
  onArquivo: (tipo: TipoDocumento, lista: FileList | null) => void;
}) {
  const capitalFora =
    rascunho.capitalSocial != null && (rascunho.capitalSocial < 5000 || rascunho.capitalSocial > 10000);
  return (
    <>
      <Grupo id="locais" titulo="Onde você atende" ajuda="Pode marcar mais de um." erro={erros.locais}>
        <div className="opcoes">
          {LOCAIS.map((local) => (
            <Opcao
              key={local.id}
              tipo="checkbox"
              marcado={rascunho.locais.includes(local.id)}
              ajuda={local.ajuda}
              onChange={() => {
                const locais = rascunho.locais.includes(local.id)
                  ? rascunho.locais.filter((item) => item !== local.id)
                  : [...rascunho.locais, local.id];
                onPatch({ locais });
                onLimpar("locais", "iptu-ou-contrato");
              }}
            >
              {local.label}
            </Opcao>
          ))}
        </div>
      </Grupo>
      {pedeLocalProprio(rascunho.locais) && (
        <SlotDocumento
          tipo="iptu-ou-contrato"
          titulo="IPTU ou contrato do local"
          ajuda="Obrigatório porque o atendimento é em local próprio."
          arquivo={arquivos["iptu-ou-contrato"]}
          erro={erros["iptu-ou-contrato"] || falhaLeitura["iptu-ou-contrato"]}
          lendo={lendo["iptu-ou-contrato"]}
          onArquivo={(lista) => onArquivo("iptu-ou-contrato", lista)}
        />
      )}
      <Grupo id="faturamento" titulo="Faturamento mensal previsto" erro={erros.faturamento}>
        <div className="opcoes">
          {FAIXAS_FATURAMENTO.map((faixa) => (
            <Opcao key={faixa.id} tipo="radio" name="faturamento" marcado={rascunho.faturamentoFaixa === faixa.id} onChange={() => { onPatch({ faturamentoFaixa: faixa.id }); onLimpar("faturamento"); }}>
              {faixa.label}
            </Opcao>
          ))}
        </div>
      </Grupo>
      <Grupo id="funcionarios" titulo="Funcionários" erro={erros.funcionarios}>
        <div className="opcoes tres">
          {FAIXAS_FUNCIONARIOS.map((faixa) => (
            <Opcao key={faixa.id} tipo="radio" name="funcionarios" marcado={rascunho.funcionarios === faixa.id} onChange={() => { onPatch({ funcionarios: faixa.id }); onLimpar("funcionarios"); }}>
              {faixa.label}
            </Opcao>
          ))}
        </div>
      </Grupo>
      <fieldset className="grupo">
        <legend>Três opções de nome para a empresa *</legend>
        {rascunho.nomesEmpresa.map((nome, indice) => (
          <Campo key={indice} id={`nome-${indice}`} label={`Opção ${indice + 1}`} erro={erros[`nome-${indice}`]}>
            <input id={`nome-${indice}`} value={nome} maxLength={80} onChange={(evento) => {
              const nomes = [...rascunho.nomesEmpresa] as [string, string, string];
              nomes[indice] = evento.target.value;
              onPatch({ nomesEmpresa: nomes });
              onLimpar(`nome-${indice}`);
            }} />
          </Campo>
        ))}
        <Campo id="fantasia" label="Nome fantasia" obrigatorio={false} ajuda="Opcional. É o nome que o cliente vê.">
          <input id="fantasia" value={rascunho.nomeFantasia} maxLength={80} onChange={(evento) => onPatch({ nomeFantasia: evento.target.value })} />
        </Campo>
      </fieldset>
      <Grupo id="banco" titulo="Banco da conta PJ" erro={erros.banco}>
        <div className="opcoes duas">
          {BANCOS.map((banco) => (
            <Opcao key={banco.id} tipo="radio" name="banco" marcado={rascunho.banco === banco.id} onChange={() => { onPatch({ banco: banco.id }); onLimpar("banco"); }}>
              {banco.label}
            </Opcao>
          ))}
        </div>
      </Grupo>
      {rascunho.banco === "outro" && (
        <Campo id="bancoOutro" label="Qual banco" erro={erros.bancoOutro}>
          <input id="bancoOutro" value={rascunho.bancoOutro} onChange={(evento) => { onPatch({ bancoOutro: evento.target.value }); onLimpar("bancoOutro"); }} />
        </Campo>
      )}
      <Grupo id="capital" titulo="Capital social" ajuda="Sugestão da Foco: entre R$ 5.000 e R$ 10.000." erro={erros.capital}>
        <div className="faixas">
          {SUGESTOES_CAPITAL.map((valor) => (
            <button key={valor} type="button" className={rascunho.capitalSocial === valor ? "chip ativo" : "chip"} onClick={() => { onPatch({ capitalSocial: valor }); onLimpar("capital"); }}>
              {formatarReais(valor)}
            </button>
          ))}
        </div>
        <input
          id="capital-valor"
          aria-label="Outro valor de capital social"
          inputMode="numeric"
          placeholder="Outro valor"
          aria-invalid={erros.capital ? true : undefined}
          value={rascunho.capitalSocial == null ? "" : formatarReais(rascunho.capitalSocial)}
          onChange={(evento) => {
            onPatch({ capitalSocial: mascararReais(evento.target.value).valor });
            onLimpar("capital");
          }}
        />
        {capitalFora && <p className="ajuda">Fora da faixa sugerida. A Foco confirma se este valor serve para o seu caso.</p>}
      </Grupo>
      <Campo id="email" label="E-mail que você usa sempre" ajuda="O certificado digital A1 chega neste e-mail." erro={erros.email}>
        <input id="email" type="email" inputMode="email" autoComplete="email" value={rascunho.email} onChange={(evento) => { onPatch({ email: evento.target.value }); onLimpar("email"); }} />
      </Campo>
      <Grupo id="estadoCivil" titulo="Estado civil" erro={erros.estadoCivil}>
        <div className="opcoes">
          {ESTADOS_CIVIS.map((item) => (
            <Opcao key={item.id} tipo="radio" name="estadoCivil" marcado={rascunho.estadoCivil === item.id} onChange={() => { onPatch({ estadoCivil: item.id, regimeBens: pedeRegime(item.id) ? rascunho.regimeBens : "" }); onLimpar("estadoCivil", "regimeBens"); }}>
              {item.label}
            </Opcao>
          ))}
        </div>
      </Grupo>
      {pedeRegime(rascunho.estadoCivil) && (
        <Grupo id="regimeBens" titulo="Regime de bens" erro={erros.regimeBens}>
          <div className="opcoes">
            {REGIMES.map((item) => (
              <Opcao key={item.id} tipo="radio" name="regime" marcado={rascunho.regimeBens === item.id} onChange={() => { onPatch({ regimeBens: item.id }); onLimpar("regimeBens"); }}>
                {item.label}
              </Opcao>
            ))}
          </div>
        </Grupo>
      )}
      {pedeCertidao(rascunho.estadoCivil) && (
        <SlotDocumento
          tipo="certidao-casamento"
          titulo="Certidão de casamento"
          ajuda="Foto ou PDF. Este documento só aparece porque você é casado."
          arquivo={arquivos["certidao-casamento"]}
          erro={erros["certidao-casamento"] || falhaLeitura["certidao-casamento"]}
          lendo={lendo["certidao-casamento"]}
          onArquivo={(lista) => onArquivo("certidao-casamento", lista)}
        />
      )}
      {ficha.perguntas.map((pergunta) => (
        <Grupo key={pergunta.id} id={pergunta.id} titulo={pergunta.titulo} ajuda={pergunta.ajuda} erro={erros[pergunta.id]}>
          <div className="opcoes">
            {pergunta.opcoes.map((opcao) => {
              const atual = rascunho.especifico[pergunta.id];
              const marcado = Array.isArray(atual) ? atual.includes(opcao.id) : atual === opcao.id;
              return (
                <Opcao
                  key={opcao.id}
                  tipo={pergunta.tipo === "multipla" ? "checkbox" : "radio"}
                  name={pergunta.id}
                  marcado={marcado}
                  ajuda={opcao.ajuda}
                  onChange={() => {
                    const especifico = { ...rascunho.especifico };
                    if (pergunta.tipo === "multipla") {
                      const lista = Array.isArray(atual) ? atual : [];
                      especifico[pergunta.id] = lista.includes(opcao.id) ? lista.filter((item) => item !== opcao.id) : [...lista, opcao.id];
                    } else {
                      especifico[pergunta.id] = opcao.id;
                    }
                    onPatch({ especifico });
                    onLimpar(pergunta.id);
                  }}
                >
                  {opcao.label}
                </Opcao>
              );
            })}
          </div>
        </Grupo>
      ))}
    </>
  );
}

function PassoRevisao({
  ficha,
  rascunho,
  erros,
  avisoCep,
  onEditar,
  onCep,
  onLgpd,
}: {
  ficha: FichaCadastro;
  rascunho: RascunhoPersistido;
  erros: Erros;
  avisoCep: string;
  onEditar: (chave: ChaveCampo, valor: string) => void;
  onCep: (cep: string) => void;
  onLgpd: (marcado: boolean) => void;
}) {
  const valor = (chave: ChaveCampo) => rascunho.campos[chave]?.valor ?? "";
  const baixa = (chave: ChaveCampo) => rascunho.campos[chave]?.confianca === "baixa";
  return (
    <>
      <p className="ajuda">Campos com a marca “Confira” saíram com leitura fraca. Todos podem ser editados.</p>
      <CampoRevisao id="nome" label="Nome" valor={valor("nome")} baixa={baixa("nome")} erro={erros.nome} onChange={(texto) => onEditar("nome", texto)} />
      <CampoRevisao id="cpf" label="CPF" valor={mascararCpf(valor("cpf"))} baixa={baixa("cpf")} erro={erros.cpf} onChange={(texto) => onEditar("cpf", mascararCpf(texto))} />
      <CampoRevisao id="rg" label="RG" valor={valor("rg")} baixa={baixa("rg")} erro={erros.rg} onChange={(texto) => onEditar("rg", texto)} />
      <CampoRevisao id="orgaoEmissor" label="Órgão emissor" valor={valor("orgaoEmissor")} baixa={baixa("orgaoEmissor")} erro={erros.orgaoEmissor} onChange={(texto) => onEditar("orgaoEmissor", texto)} />
      <CampoRevisao
        id="dataNascimento"
        label="Data de nascimento"
        valor={exibirData(valor("dataNascimento"))}
        baixa={baixa("dataNascimento")}
        erro={erros.dataNascimento}
        onChange={(texto) => onEditar("dataNascimento", guardarData(texto))}
      />
      <CampoRevisao id="filiacao" label="Filiação" valor={valor("filiacao")} baixa={baixa("filiacao")} erro={erros.filiacao} onChange={(texto) => onEditar("filiacao", texto)} />
      <CampoRevisao id="naturalidade" label="Naturalidade" valor={valor("naturalidade")} baixa={baixa("naturalidade")} erro={erros.naturalidade} onChange={(texto) => onEditar("naturalidade", texto)} />
      <h3 className="sub">Endereço</h3>
      <CampoRevisao
        id="cep"
        label="CEP"
        valor={mascararCep(valor("cep"))}
        baixa={baixa("cep")}
        erro={erros.cep}
        onChange={(texto) => {
          const mascarado = mascararCep(texto);
          onEditar("cep", mascarado);
          if (digitosCep(mascarado).length === 8) onCep(mascarado);
        }}
      />
      {avisoCep && <p className="ajuda">{avisoCep}</p>}
      <CampoRevisao id="logradouro" label="Logradouro" valor={valor("logradouro")} baixa={baixa("logradouro")} erro={erros.logradouro} onChange={(texto) => onEditar("logradouro", texto)} />
      <div className="grade">
        <CampoRevisao id="numero" label="Número" valor={valor("numero")} baixa={baixa("numero")} erro={erros.numero} onChange={(texto) => onEditar("numero", texto)} />
        <CampoRevisao id="complemento" label="Complemento" obrigatorio={false} valor={valor("complemento")} baixa={baixa("complemento")} onChange={(texto) => onEditar("complemento", texto)} />
      </div>
      <CampoRevisao id="bairro" label="Bairro" obrigatorio={false} valor={valor("bairro")} baixa={baixa("bairro")} onChange={(texto) => onEditar("bairro", texto)} />
      <div className="grade">
        <CampoRevisao id="cidade" label="Cidade" valor={valor("cidade")} baixa={baixa("cidade")} erro={erros.cidade} onChange={(texto) => onEditar("cidade", texto)} />
        <CampoRevisao id="uf" label="UF" valor={valor("uf")} baixa={baixa("uf")} erro={erros.uf} onChange={(texto) => onEditar("uf", texto.toUpperCase().slice(0, 2))} />
      </div>
      <h3 className="sub">{ficha.conselho}</h3>
      <div className="grade">
        <CampoRevisao id="conselhoNumero" label={ficha.registroLabel} valor={valor("conselhoNumero")} baixa={baixa("conselhoNumero")} erro={erros.conselhoNumero} onChange={(texto) => onEditar("conselhoNumero", texto)} />
        <CampoRevisao id="conselhoUf" label="UF do conselho" valor={valor("conselhoUf")} baixa={baixa("conselhoUf")} erro={erros.conselhoUf} onChange={(texto) => onEditar("conselhoUf", texto.toUpperCase().slice(0, 2))} />
      </div>
      <CampoRevisao id="inscricaoImobiliaria" label="Inscrição imobiliária" obrigatorio={pedeLocalProprio(rascunho.locais)} valor={valor("inscricaoImobiliaria")} baixa={baixa("inscricaoImobiliaria")} erro={erros.inscricaoImobiliaria} onChange={(texto) => onEditar("inscricaoImobiliaria", texto)} />
      <div className={erros.lgpd ? "consentimento invalido" : "consentimento"}>
        <label>
          <input id="lgpd" type="checkbox" checked={rascunho.lgpd} aria-invalid={erros.lgpd ? true : undefined} onChange={(evento) => onLgpd(evento.target.checked)} />
          <span>{TEXTO_LGPD_CADASTRO}</span>
        </label>
        {erros.lgpd && <p className="erro">{erros.lgpd}</p>}
      </div>
    </>
  );
}

function SlotDocumento({
  tipo,
  titulo,
  ajuda,
  arquivo,
  erro,
  lendo,
  onArquivo,
}: {
  tipo: TipoDocumento;
  titulo: string;
  ajuda: string;
  arquivo?: ArquivoGuardado;
  erro?: string;
  lendo?: boolean;
  onArquivo: (lista: FileList | null) => void;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const disco = useRef<HTMLInputElement>(null);
  return (
    <fieldset id={tipo} tabIndex={-1} className={erro ? "slot invalido" : "slot"}>
      <legend>{titulo}</legend>
      <p className="ajuda">{ajuda}</p>
      {arquivo && <Previa blob={arquivo.blob} mime={arquivo.mime} nome={arquivo.nome} />}
      <div className="botoes-arquivo">
        <button type="button" className="secundario" onClick={() => camera.current?.click()}>
          Tirar foto
        </button>
        <button type="button" className="secundario" onClick={() => disco.current?.click()}>
          Escolher arquivo
        </button>
      </div>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(evento) => { onArquivo(evento.target.files); evento.target.value = ""; }} />
      <input ref={disco} type="file" accept="image/*,application/pdf" hidden onChange={(evento) => { onArquivo(evento.target.files); evento.target.value = ""; }} />
      {lendo && <p className="ajuda">Lendo o documento…</p>}
      {arquivo && !lendo && <p className="ajuda">{arquivo.nome}</p>}
      {erro && <p className="erro">{erro}</p>}
    </fieldset>
  );
}

function Previa({ blob, mime, nome }: { blob: Blob; mime: string; nome: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const criado = URL.createObjectURL(blob);
    setUrl(criado);
    return () => URL.revokeObjectURL(criado);
  }, [blob]);
  if (!url) return null;
  if (mime.startsWith("image/")) return <img className="previa" src={url} alt={`Pré-visualização de ${nome}`} />;
  return <iframe className="previa pdf" title={`Pré-visualização de ${nome}`} src={url} />;
}

function Resultado({
  tituloRef,
  payload,
  entrega,
  onRecomecar,
}: {
  tituloRef: React.RefObject<HTMLHeadingElement | null>;
  payload: CadastroPayload;
  entrega: ResultadoCadastro;
  onRecomecar: () => void;
}) {
  const json = JSON.stringify(payload, null, 2);
  const [copiado, setCopiado] = useState(false);
  return (
    <section className="cartao" aria-live="polite">
      <h2 ref={tituloRef} tabIndex={-1}>Cadastro pronto</h2>
      <p className="apoio-curto">{payload.revisao.nome}. Protocolo {payload.protocolo.slice(0, 8)}.</p>
      {entrega.erros.length === 0 && (
        <p className="status">
          {entrega.destino === "nenhum"
            ? "Nenhum destino foi configurado. O JSON abaixo está pronto para o painel da Foco. Os arquivos continuam neste aparelho."
            : "Enviado para a Foco. O JSON também fica nesta tela."}
        </p>
      )}
      {entrega.erros.map((erro) => (
        <p key={erro} className="aviso-erro" role="alert">{erro}</p>
      ))}
      <ul className="resumo-doc">
        {payload.documentos.map((documento) => (
          <li key={documento.tipo}>{documento.tipo}: {documento.nome}</li>
        ))}
      </ul>
      <div className="acoes">
        <button className="secundario" type="button" onClick={onRecomecar}>Começar de novo</button>
        <button className="primario" type="button" onClick={() => void navigator.clipboard.writeText(json).then(() => setCopiado(true)).catch(() => setCopiado(false))}>
          {copiado ? "JSON copiado" : "Copiar JSON"}
        </button>
      </div>
      <details className="json" open>
        <summary>JSON para o painel da Foco</summary>
        <pre>{json}</pre>
      </details>
    </section>
  );
}

function CampoRevisao({
  id,
  label,
  valor,
  baixa,
  erro,
  obrigatorio = true,
  onChange,
}: {
  id: string;
  label: string;
  valor: string;
  baixa?: boolean;
  erro?: string;
  obrigatorio?: boolean;
  onChange: (valor: string) => void;
}) {
  return (
    <Campo id={id} label={label} erro={erro} baixa={baixa} obrigatorio={obrigatorio}>
      <input id={id} value={valor} aria-invalid={erro ? true : undefined} onChange={(evento) => onChange(evento.target.value)} />
    </Campo>
  );
}

function Campo({
  id,
  label,
  ajuda,
  erro,
  baixa,
  obrigatorio = true,
  children,
}: {
  id: string;
  label: string;
  ajuda?: string;
  erro?: string;
  baixa?: boolean;
  obrigatorio?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={erro ? "campo invalido" : baixa ? "campo baixa" : "campo"}>
      <label htmlFor={id}>
        {label}
        {obrigatorio ? " *" : ""}
        {baixa && <span className="selo">Confira</span>}
      </label>
      {children}
      {ajuda && !erro && <p className="ajuda">{ajuda}</p>}
      {erro && <p className="erro">{erro}</p>}
    </div>
  );
}

function Grupo({ id, titulo, ajuda, erro, children }: { id: string; titulo: string; ajuda?: string; erro?: string; children: ReactNode }) {
  return (
    <fieldset id={id} tabIndex={-1} className={erro ? "invalido" : undefined}>
      <legend>{titulo} *</legend>
      {children}
      {ajuda && !erro && <p className="ajuda">{ajuda}</p>}
      {erro && <p className="erro">{erro}</p>}
    </fieldset>
  );
}

function Opcao({
  tipo,
  name,
  marcado,
  ajuda,
  onChange,
  children,
}: {
  tipo: "radio" | "checkbox";
  name?: string;
  marcado: boolean;
  ajuda?: string;
  onChange: () => void;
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
