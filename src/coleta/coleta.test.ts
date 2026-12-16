import { describe, expect, it, vi } from "vitest";
import { REFERENCIA_IBS_CBS_ESTIMATE, SALVADOR_ISS_FIXO, TAX_YEAR } from "../data/constants";
import { simulate } from "../engine/simulate";
import { entregarColeta } from "./enviar";
import { mapearParaSimulador, previaDoSimulador } from "./mapToSimulation";
import { montarDados } from "./payload";
import { obterProfissao } from "./profissoes";
import { mascararReais, somarReais } from "./reais";
import { rascunhoInicial, type Rascunho } from "./rascunho";
import { TEXTO_LGPD } from "./types";
import { primeiroPassoInvalido, validarEmail, validarPasso, validarTudo } from "./validacao";
import { mascararWhatsapp, validarWhatsapp, whatsappE164 } from "./whatsapp";

const profissao = obterProfissao("educacao-fisica");
if (!profissao) throw new Error("Ficha de educação física ausente.");

function completo(parcial: Partial<Rascunho> = {}): Rascunho {
  return {
    ...rascunhoInicial(),
    nome: "Ana Souza",
    whatsapp: "(71) 98888-7777",
    email: "Ana@Exemplo.com",
    cidade: "Salvador",
    uf: "BA",
    registro: "012345-G/BA",
    vinculo: "clt",
    salario: 2500,
    dependentes: 0,
    formas: ["personal"],
    alunosQtd: 8,
    ticket: 750,
    pagador: "somente-pf",
    receitaMedia: 6000,
    sazonalidade: "nao",
    expectativa2027: 7000,
    carneLeao: "nao",
    pagaInss: "nao",
    iss: "sim",
    despesas: {
      aluguelEstudio: 0,
      equipamentos: 0,
      transporte: 0,
      cursos: 0,
      anuncios: 0,
      aplicativos: 0,
    },
    equipe: "nao",
    planos: {
      abrirEstudio: false,
      contratarProfissionais: false,
      financiamentoComprovacaoRenda: false,
      aposentadoriaComprovacaoRenda: false,
      nenhum: true,
    },
    lgpd: true,
    ...parcial,
  };
}

describe("validação", () => {
  it("aceita celular brasileiro e recusa fixo, DDD inexistente e e-mail sem domínio", () => {
    expect(validarWhatsapp("(71) 98888-7777")).toBeNull();
    expect(validarWhatsapp("+55 11 98888-7777")).toBeNull();
    expect(whatsappE164("71988887777")).toBe("+5571988887777");
    expect(mascararWhatsapp("+55 (71) 98888-7777")).toBe("(71) 98888-7777");
    expect(mascararWhatsapp("7133334444")).toBe("(71) 3333-4444");
    expect(validarWhatsapp("(55) 99999-9999")).toBeNull();
    expect(validarWhatsapp("(71) 3333-4444")).not.toBeNull();
    expect(validarWhatsapp("(71) 33333-4444")).not.toBeNull();
    expect(validarWhatsapp("(00) 99999-9999")).not.toBeNull();
    expect(validarEmail("ana@exemplo.com")).toBeNull();
    expect(validarEmail("ana@")).not.toBeNull();
    expect(validarEmail("anaexemplo.com")).not.toBeNull();
  });

  it("pede os campos do primeiro passo e libera salário só quando há vínculo", () => {
    const erros = validarPasso(rascunhoInicial(), 0, profissao);
    expect(erros.nome).toBeTruthy();
    expect(erros.whatsapp).toBeTruthy();
    expect(erros.email).toBeTruthy();
    expect(erros.cidade).toBeTruthy();
    expect(erros.uf).toBeTruthy();
    expect(erros.registro).toBeTruthy();
    expect(erros.vinculo).toBeTruthy();
    expect(erros.dependentes).toBeTruthy();
    expect(erros.salario).toBeUndefined();
    expect(validarPasso(completo({ salario: null }), 0, profissao).salario).toBeTruthy();
    expect(validarTudo(completo(), profissao)).toEqual({});
    expect(primeiroPassoInvalido(completo(), profissao)).toBeNull();
  });

  it("exige academia, alunos e fatia de PJ só quando a resposta pede", () => {
    const base = completo({ formas: ["aulas-academia", "personal"], pagador: "tambem-pj", percentualPj: "" });
    const erros = validarPasso(base, 1, profissao);
    expect(erros.academiasQtd).toBeTruthy();
    expect(erros.documentoAcademia).toBeTruthy();
    expect(erros.percentualPj).toBeTruthy();
    expect(validarPasso(completo({ formas: ["consultoria-online"], alunosQtd: null, ticket: null }), 1, profissao)).toEqual({});
  });

  it("mascara reais com milhar e centavos, e distingue vazio de zero", () => {
    expect(mascararReais("")).toEqual({ texto: "", valor: null });
    expect(mascararReais("0").valor).toBe(0);
    expect(mascararReais("6000")).toMatchObject({ valor: 6000 });
    expect(mascararReais("6000").texto).toBe("R$ 6.000");
    expect(mascararReais("R$ 6.000,50").valor).toBe(6000.5);
    expect(somarReais([100, 0.2, 0.1])).toBe(100.3);
  });
});

describe("JSON e motor", () => {
  const agora = new Date("2026-12-16T13:00:00.000Z");

  it("monta o exemplo de Salvador nos campos que o motor já calcula", () => {
    const dados = montarDados(completo(), profissao, { agora, protocolo: "proto-1" });
    expect(dados.versao).toBe("1");
    expect(dados.origem).toBe("foco-coleta-cliente");
    expect(dados.consentimento).toEqual({ lgpd: true, texto: TEXTO_LGPD, aceitoEm: agora.toISOString() });
    expect(dados.identificacao.whatsapp).toBe("+5571988887777");
    expect(dados.identificacao.email).toBe("ana@exemplo.com");
    expect(dados.receita.expectativaMensal2027).toBe(7000);
    expect(dados.especifico.alunosParticulares).toEqual({ quantidade: 8, ticketMedio: 750 });
    expect(dados.especifico.academias).toBeNull();
    expect(dados.tributacaoAtual.retencaoNoPagamento).toBe("nao-se-aplica");

    const mapa = mapearParaSimulador(dados);
    expect(mapa.bloqueios).toEqual([]);
    expect(mapa.entrada).toMatchObject({
      professionId: "educacao-fisica",
      serviceCode: "6.04",
      monthlyRevenue: 6000,
      pjClientPercent: 0,
      cltGross: 2500,
      municipality: "Salvador/BA",
      issFixoAnnual: SALVADOR_ISS_FIXO.liberalAnnual,
      issAliquotaPj: 0.05,
      accountantMonthly: 0,
      councilAnnualPf: 0,
      councilAnnualPj: 0,
      proLabore: "auto",
      livroCaixaMonthly: 0,
      hospitalEquivalence: false,
      referenciaIbsCbs: REFERENCIA_IBS_CBS_ESTIMATE,
    });
    expect(mapa.entrada && "dependentesIr" in mapa.entrada).toBe(false);
    expect(mapa.todos.some((item) => item.campo === "receita.expectativaMensal2027" && item.marcacao === "TODO")).toBe(true);
    expect(mapa.todos.some((item) => item.campo === "accountantMonthly")).toBe(true);

    const resultado = simulate(mapa.entrada!);
    const pf = resultado.regimes.find((item) => item.id === "pf");
    const simples = resultado.regimes.find((item) => item.id === "simples");
    expect(resultado.regimes.find((item) => item.id === "mei")?.available).toBe(false);
    expect(pf?.netAnnual).toBe(72028.07);
    expect(simples?.netAnnual).toBe(93054.12);
    expect(resultado.recommendation?.id).toBe("simples");

    const previa = previaDoSimulador(dados);
    expect(previa.resultadoPreliminar?.calculado).toBe(true);
    expect(previa.resultadoPreliminar?.anoReferencia).toBe(TAX_YEAR);
    expect(previa.resultadoPreliminar?.recomendacao?.id).toBe("simples");
    expect(previa.resultadoPreliminar && "pfIbsCbsAnnual" in previa.resultadoPreliminar).toBe(false);
  });

  it("não coloca salário de servidor no INSS de CLT e não chuta percentual de PJ", () => {
    const servidor = montarDados(
      completo({ vinculo: "servidor", salario: 8000, dependentes: 2, formas: ["consultoria-online"], alunosQtd: null, ticket: null }),
      profissao,
      { agora, protocolo: "proto-2" },
    );
    const mapa = mapearParaSimulador(servidor);
    expect(mapa.entrada?.cltGross).toBe(0);
    expect(mapa.entrada?.monthlyRevenue).toBe(6000);
    expect(servidor.identificacao.salarioBruto).toBe(8000);
    expect(mapa.todos.some((item) => item.campo === "identificacao.salarioBruto")).toBe(true);
    expect(mapa.todos.some((item) => item.campo === "identificacao.dependentesIr")).toBe(true);

    const semFatia = montarDados(
      completo({ pagador: "tambem-pj", percentualPj: "nao-sei", formas: ["aulas-academia"], academiasQtd: 1, academiaValores: [2000], documentoAcademia: "rpa", alunosQtd: null, ticket: null, retem: "sim" }),
      profissao,
      { agora, protocolo: "proto-3" },
    );
    expect(semFatia.receita.percentualReceitaPj).toBeNull();
    expect(semFatia.especifico.academias?.valoresMensais).toEqual([2000]);
    expect(semFatia.tributacaoAtual.retencaoNoPagamento).toBe("sim");
    const bloqueado = previaDoSimulador(semFatia);
    expect(bloqueado.mapeamento?.entrada).toBeNull();
    expect(bloqueado.resultadoPreliminar?.calculado).toBe(false);
    expect(bloqueado.resultadoPreliminar?.recomendacao).toBeNull();
    expect(bloqueado.mapeamento?.todos.some((item) => item.campo === "tributacaoAtual.retencaoNoPagamento")).toBe(true);
  });

  it("soma as despesas no livro-caixa e guarda a fatia de PJ escolhida", () => {
    const dados = montarDados(
      completo({
        despesas: { aluguelEstudio: 1000, equipamentos: 100.1, transporte: 50, cursos: 0, anuncios: 20, aplicativos: 30.2 },
        pagador: "tambem-pj",
        percentualPj: "50",
        pagaInss: "sim",
        inssValor: 250,
        equipe: "pretende",
      }),
      profissao,
      { agora, protocolo: "proto-4" },
    );
    expect(dados.despesasMensais.total).toBe(1200.3);
    expect(dados.tributacaoAtual.inssAutonomo).toEqual({ paga: true, valorMensal: 250 });
    const mapa = mapearParaSimulador(dados);
    expect(mapa.entrada?.livroCaixaMonthly).toBe(1200.3);
    expect(mapa.entrada?.pjClientPercent).toBe(50);
    expect(mapa.entrada?.accountantMonthly).toBe(0);
    expect(mapa.todos.some((item) => item.campo === "tributacaoAtual.inssAutonomo.valorMensal")).toBe(true);
    expect(mapa.todos.some((item) => item.campo === "equipe.funcionarioOuEstagiario")).toBe(true);
  });
});

describe("envio", () => {
  it("não chama a rede quando não há destino", async () => {
    const fetchImpl = vi.fn();
    const dados = montarDados(completo(), profissao, { protocolo: "proto-5" });
    const payload = { ...dados, mapeamento: null, resultadoPreliminar: null };
    const entrega = await entregarColeta(payload, { webhookUrl: "  ", fetchImpl });
    expect(entrega).toEqual({ destino: "nenhum", erros: [] });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("faz POST do JSON sem cabeçalho de autenticação", async () => {
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(null, { status: 204 }));
    const dados = montarDados(completo(), profissao, { protocolo: "proto-6" });
    const payload = { ...dados, mapeamento: null, resultadoPreliminar: null };
    const entrega = await entregarColeta(payload, { webhookUrl: "https://painel.exemplo/coleta", fetchImpl });
    expect(entrega.destino).toBe("webhook");
    expect(entrega.erros).toEqual([]);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe("https://painel.exemplo/coleta");
    const headers = new Headers(init?.headers);
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("Authorization")).toBeNull();
    expect(init?.credentials).toBe("omit");
    expect(JSON.parse(String(init?.body))).toMatchObject({ protocolo: "proto-6", versao: "1" });
  });

  it("mantém o JSON utilizável quando o webhook falha ou a URL é inválida", async () => {
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response("nao", { status: 500 }));
    const dados = montarDados(completo(), profissao, { protocolo: "proto-7" });
    const payload = { ...dados, mapeamento: null, resultadoPreliminar: null };
    const falha = await entregarColeta(payload, { webhookUrl: "https://painel.exemplo/coleta", fetchImpl });
    expect(falha.destino).toBe("nenhum");
    expect(falha.erros[0]).toContain("500");
    const invalida = await entregarColeta(payload, { webhookUrl: "ftp://arquivos", fetchImpl });
    expect(invalida.erros[0]).toContain("não é um endereço");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("registra profissão futura como ausente", () => {
    expect(obterProfissao("medico")).toBeUndefined();
    expect(obterProfissao("criador-conteudo")).toBeUndefined();
    expect(obterProfissao("educacao-fisica")?.registro.conselho).toBe("CREF");
  });
});
