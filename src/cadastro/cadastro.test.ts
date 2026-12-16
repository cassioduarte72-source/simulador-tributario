import { describe, expect, it, vi } from "vitest";
import { rascunhoVazio, serializarRascunho, lerRascunho, type ArquivoGuardado } from "./armazen";
import { consultarCep } from "./cep";
import { exibirData, guardarData } from "./datas";
import { cpfValido, mascararCpf } from "./cpf";
import { entregarCadastro } from "./enviar";
import { extrairDados, extrairMock, mesclarCampos } from "./extracao";
import { montarPayload } from "./payload";
import { obterFicha } from "./profissoes";
import { educacaoFisica } from "../coleta/profissoes/educacao-fisica";
import { pedeCertidao, validarDocumentos, validarPerguntas, validarRevisao } from "./validacao";

describe("CPF e CEP", () => {
  it("confere o dígito verificador", () => {
    expect(cpfValido("529.982.247-25")).toBe(true);
    expect(mascararCpf("52998224725")).toBe("529.982.247-25");
    expect(cpfValido("529.982.247-26")).toBe(false);
    expect(cpfValido("111.111.111-11")).toBe(false);
    expect(cpfValido("123")).toBe(false);
    expect(exibirData("1992-08-15")).toBe("15/08/1992");
    expect(guardarData("15/08/1992")).toBe("1992-08-15");
  });

  it("completa o endereço pelo ViaCEP", async () => {
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) =>
      Response.json({ cep: "40020-000", logradouro: "Avenida da França", bairro: "Comércio", localidade: "Salvador", uf: "BA" }),
    );
    const endereco = await consultarCep("40020-000", fetchImpl);
    expect(endereco).toMatchObject({ logradouro: "Avenida da França", cidade: "Salvador", uf: "BA" });
    expect(String(fetchImpl.mock.calls[0]?.[0])).toBe("https://viacep.com.br/ws/40020000/json/");
    const vazio = await consultarCep("00000-000", vi.fn(async () => Response.json({ erro: "true" })));
    expect(vazio).toBeNull();
  });
});

describe("extração", () => {
  it("o mock preenche a identidade e não chama a rede", async () => {
    const fetchImpl = vi.fn();
    const arquivo = new File(["demo"], "rg.jpg", { type: "image/jpeg" });
    const lido = await extrairDados(arquivo, "identidade", { fetchImpl });
    expect(lido.provedor).toBe("mock");
    expect(lido.campos.cpf?.valor).toBe("529.982.247-25");
    expect(lido.campos.filiacao?.confianca).toBe("baixa");
    expect(cpfValido(lido.campos.cpf?.valor ?? "")).toBe(true);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("com URL, envia multipart sem autorização e não usa o mock se falhar", async () => {
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) =>
      Response.json({ campos: { nome: { valor: "Ana Real", confianca: "alta" } } }),
    );
    const arquivo = new File(["x"], "rg.pdf", { type: "application/pdf" });
    const lido = await extrairDados(arquivo, "identidade", { url: "https://painel.exemplo/extrair", fetchImpl });
    expect(lido.provedor).toBe("remoto");
    expect(lido.campos.nome?.valor).toBe("Ana Real");
    const init = fetchImpl.mock.calls[0]?.[1];
    expect(init?.credentials).toBe("omit");
    expect(init?.body).toBeInstanceOf(FormData);
    expect(new Headers(init?.headers).get("Authorization")).toBeNull();
    fetchImpl.mockRejectedValueOnce(new Error("rede"));
    await expect(extrairDados(arquivo, "identidade", { url: "https://painel.exemplo/extrair", fetchImpl })).rejects.toThrow("rede");
  });

  it("não cobre um campo que o cliente já corrigiu quando a leitura nova é fraca", () => {
    const junto = mesclarCampos(
      { nome: { valor: "Nome corrigido", confianca: "alta" } },
      extrairMock("identidade").campos,
    );
    expect(junto.nome?.valor).toBe("Maria Oliveira Demo");
    const protegido = mesclarCampos(
      { nome: { valor: "Nome corrigido", confianca: "alta" } },
      { filiacao: { valor: "outra", confianca: "baixa" } },
    );
    expect(protegido.nome?.valor).toBe("Nome corrigido");
    expect(protegido.filiacao?.confianca).toBe("baixa");
  });
});

describe("cadastro", () => {
  it("reaproveita as modalidades da ficha de educação física e separa o dentista", () => {
    const fisica = obterFicha("educacao-fisica");
    const odonto = obterFicha("dentista");
    expect(fisica?.conselho).toBe("CREF");
    expect(fisica?.perguntas.find((item) => item.id === "modalidades")?.opcoes.map((item) => item.id)).toEqual(
      educacaoFisica.atuacoes.map((item) => item.id),
    );
    expect(odonto?.conselho).toBe("CRO");
    expect(odonto?.perguntas.map((item) => item.id)).toEqual(["raioX", "aulas"]);
    expect(obterFicha("medico")).toBeUndefined();
  });

  it("pede certidão só de quem é casado e monta o JSON versão 1", () => {
    expect(pedeCertidao("casado")).toBe(true);
    expect(pedeCertidao("uniao-estavel")).toBe(false);
    const ficha = obterFicha("educacao-fisica");
    if (!ficha) throw new Error("ficha");
    const rascunho = rascunhoVazio("educacao-fisica");
    rascunho.locais = ["proprio", "online"];
    rascunho.faturamentoFaixa = "5-10";
    rascunho.funcionarios = "nenhum";
    rascunho.nomesEmpresa = ["Estúdio Norte", "Norte Treino", "Ana Treina"];
    rascunho.banco = "nubank";
    rascunho.capitalSocial = 7500;
    rascunho.email = "Ana@Exemplo.com";
    rascunho.estadoCivil = "casado";
    rascunho.regimeBens = "comunhao-parcial";
    rascunho.especifico = { modalidades: ["personal"], estudioEquipamentos: "sim" };
    rascunho.lgpd = true;
    rascunho.campos = {
      nome: { valor: "Maria Oliveira Demo", confianca: "alta" },
      cpf: { valor: "52998224725", confianca: "alta" },
      rg: { valor: "1234567-8", confianca: "alta" },
      orgaoEmissor: { valor: "SSP/BA", confianca: "baixa" },
      dataNascimento: { valor: "1992-08-15", confianca: "alta" },
      cep: { valor: "40020-000", confianca: "alta" },
      logradouro: { valor: "Avenida da França", confianca: "alta" },
      numero: { valor: "100", confianca: "baixa" },
      cidade: { valor: "Salvador", confianca: "alta" },
      uf: { valor: "BA", confianca: "alta" },
      conselhoNumero: { valor: "012345", confianca: "alta" },
      conselhoUf: { valor: "BA", confianca: "alta" },
      inscricaoImobiliaria: { valor: "123.456-7", confianca: "baixa" },
    };
    expect(validarPerguntas(rascunho, ficha)).toEqual({});
    expect(validarRevisao(rascunho, ["iptu-ou-contrato"])).toEqual({});
    expect(validarDocumentos(["identidade", "conselho", "comprovante-residencia"], rascunho)["iptu-ou-contrato"]).toBeTruthy();
    expect(validarDocumentos(["identidade", "conselho", "comprovante-residencia"], rascunho)["certidao-casamento"]).toBeTruthy();

    const arquivos: ArquivoGuardado[] = [
      { tipo: "identidade", nome: "rg.jpg", mime: "image/jpeg", tamanho: 10, blob: new Blob(["a"]) },
    ];
    const payload = montarPayload(rascunho, ficha, arquivos, {
      agora: new Date("2026-12-16T15:00:00.000Z"),
      protocolo: "cad-1",
      provedor: "mock",
      cepEncontrado: true,
    });
    expect(payload.versao).toBe("1");
    expect(payload.origem).toBe("foco-cadastro-empresa");
    expect(payload.perguntas.email).toBe("ana@exemplo.com");
    expect(payload.perguntas.capitalSocial).toBe(7500);
    expect(payload.revisao.cpf).toBe("529.982.247-25");
    expect(payload.revisao.confianca.numero).toBe("baixa");
    expect(payload.especifico.modalidades).toEqual(["personal"]);
    expect(payload.profissao.serviceCode).toBe("6.04");
    const ida = lerRascunho(serializarRascunho(rascunho));
    expect(ida?.nomesEmpresa[0]).toBe("Estúdio Norte");
  });

  it("envia os arquivos em multipart sem credencial", async () => {
    const fetchImpl = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(null, { status: 204 }));
    const ficha = obterFicha("dentista");
    if (!ficha) throw new Error("ficha");
    const rascunho = rascunhoVazio("dentista");
    const payload = montarPayload(rascunho, ficha, [], { protocolo: "cad-2", provedor: "mock", cepEncontrado: false });
    const arquivo: ArquivoGuardado = { tipo: "conselho", nome: "cro.pdf", mime: "application/pdf", tamanho: 4, blob: new Blob(["pdf"]) };
    const entrega = await entregarCadastro(payload, [arquivo], { cadastroUrl: "https://painel.exemplo/cadastro", fetchImpl });
    expect(entrega.destino).toBe("webhook");
    const init = fetchImpl.mock.calls[0]?.[1];
    expect(init?.credentials).toBe("omit");
    expect(init?.body).toBeInstanceOf(FormData);
    const corpo = init?.body as FormData;
    expect(JSON.parse(String(corpo.get("dados"))).protocolo).toBe("cad-2");
    expect(corpo.get("arquivo_conselho")).toBeTruthy();
  });
});
