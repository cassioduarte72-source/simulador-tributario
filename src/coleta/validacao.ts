import { extrasMarcados, pedeRetencao, type ProfissaoColeta } from "./profissoes";
import { CAMPOS_DESPESA, type IndicePasso, type Rascunho } from "./rascunho";
import { ufValida } from "./ufs";
import { validarWhatsapp } from "./whatsapp";

export type Erros = Record<string, string>;

const EMAIL =
  /^[A-Za-z0-9._%+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export function validarEmail(valor: string): string | null {
  const email = valor.trim();
  if (!email) return "Informe o e-mail.";
  if (email.length > 160 || email.includes("..") || !EMAIL.test(email)) {
    return "Esse e-mail não parece válido. Ex.: nome@provedor.com.";
  }
  return null;
}

export function validarNome(valor: string): string | null {
  const nome = valor.trim().replace(/\s+/g, " ");
  if (nome.length < 3 || !/[A-Za-zÀ-ÿ]/.test(nome)) return "Informe o nome completo.";
  if (!nome.includes(" ")) return "Informe nome e sobrenome.";
  if (nome.length > 120) return "Encurte o nome.";
  return null;
}

export function validarRegistro(valor: string, obrigatorio: boolean): string | null {
  const texto = valor.trim();
  if (!texto) return obrigatorio ? "Informe o número do registro." : null;
  if (texto.length < 4 || texto.length > 24 || !/^[\dA-Za-z./\- ]+$/.test(texto) || !/\d/.test(texto)) {
    return "Confira o número do registro. Ex.: 012345-G/BA.";
  }
  return null;
}

function apontar(erros: Erros, chave: string, mensagem: string | null) {
  if (mensagem) erros[chave] = mensagem;
}

function exigirNumero(valor: number | null, vazio: string): string | null {
  if (valor == null || Number.isNaN(valor)) return vazio;
  if (valor < 0) return "O valor não pode ser negativo.";
  return null;
}

function validarIdentificacao(rascunho: Rascunho, profissao: ProfissaoColeta): Erros {
  const erros: Erros = {};
  apontar(erros, "nome", validarNome(rascunho.nome));
  apontar(erros, "whatsapp", validarWhatsapp(rascunho.whatsapp));
  apontar(erros, "email", validarEmail(rascunho.email));
  const cidade = rascunho.cidade.trim();
  apontar(
    erros,
    "cidade",
    cidade.length < 2 || !/[A-Za-zÀ-ÿ]/.test(cidade) ? "Informe a cidade onde você atende." : cidade.length > 80 ? "Encurte o nome da cidade." : null,
  );
  apontar(erros, "uf", ufValida(rascunho.uf) ? null : "Escolha a UF.");
  apontar(erros, "registro", validarRegistro(rascunho.registro, profissao.registro.obrigatorio));
  apontar(erros, "vinculo", rascunho.vinculo ? null : "Informe se há CLT ou cargo público.");
  if (rascunho.vinculo === "clt" || rascunho.vinculo === "servidor") {
    const salario = exigirNumero(rascunho.salario, "Informe o salário bruto.");
    apontar(erros, "salario", salario ?? (rascunho.salario === 0 ? "Informe o salário bruto." : null));
  }
  const dependentes = rascunho.dependentes;
  apontar(
    erros,
    "dependentes",
    dependentes == null || !Number.isInteger(dependentes) || dependentes < 0 || dependentes > 20
      ? "Informe quantos dependentes entram no IR. Se não houver, use 0."
      : null,
  );
  return erros;
}

function validarAtuacao(rascunho: Rascunho, profissao: ProfissaoColeta): Erros {
  const erros: Erros = {};
  const conhecidas = new Set(profissao.atuacoes.map((opcao) => opcao.id));
  const formas = rascunho.formas.filter((id) => conhecidas.has(id));
  apontar(erros, "formas", formas.length ? null : "Marque pelo menos uma forma de atuação.");
  const extras = extrasMarcados(profissao, formas);

  if (extras.has("academias")) {
    const quantidade = rascunho.academiasQtd;
    apontar(
      erros,
      "academiasQtd",
      quantidade == null || !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 12
        ? "Informe quantas academias, de 1 a 12."
        : null,
    );
    if (quantidade != null && quantidade >= 1 && quantidade <= 12) {
      for (let indice = 0; indice < quantidade; indice += 1) {
        const valor = rascunho.academiaValores[indice];
        apontar(
          erros,
          `academiaValor-${indice}`,
          valor == null || valor <= 0 ? "Informe o valor mensal dessa academia." : null,
        );
      }
    }
    apontar(erros, "documentoAcademia", rascunho.documentoAcademia ? null : "Informe se pedem nota fiscal ou RPA.");
  }

  if (extras.has("alunos-particulares")) {
    const quantidade = rascunho.alunosQtd;
    apontar(
      erros,
      "alunosQtd",
      quantidade == null || !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 500
        ? "Informe quantos alunos particulares."
        : null,
    );
    apontar(erros, "ticket", rascunho.ticket == null || rascunho.ticket <= 0 ? "Informe o ticket médio." : null);
  }

  apontar(erros, "pagador", rascunho.pagador ? null : "Informe se o pagamento vem só de pessoa física ou também de empresa.");
  if (rascunho.pagador === "tambem-pj") {
    apontar(erros, "percentualPj", rascunho.percentualPj ? null : "Escolha a fatia que vem de empresa, ou marque que não sabe.");
  }
  return erros;
}

function validarReceita(rascunho: Rascunho, profissao: ProfissaoColeta): Erros {
  const erros: Erros = {};
  apontar(erros, "receitaMedia", exigirNumero(rascunho.receitaMedia, "Informe a média mensal. Se ainda não houve receita, use R$ 0,00."));
  apontar(erros, "sazonalidade", rascunho.sazonalidade ? null : "Informe se a receita varia ao longo do ano.");
  apontar(erros, "expectativa2027", exigirNumero(rascunho.expectativa2027, "Informe a expectativa para 2027. Pode ser R$ 0,00."));
  apontar(erros, "carneLeao", rascunho.carneLeao ? null : "Informe se recolhe carnê-leão.");
  apontar(erros, "pagaInss", rascunho.pagaInss ? null : "Informe se paga INSS de autônomo.");
  if (rascunho.pagaInss === "sim") {
    apontar(erros, "inssValor", rascunho.inssValor == null || rascunho.inssValor <= 0 ? "Informe o valor mensal do INSS." : null);
  }
  apontar(erros, "iss", rascunho.iss ? null : "Informe se paga ISS ou tem inscrição de autônomo.");
  if (pedeRetencao(profissao, rascunho.formas)) {
    apontar(erros, "retem", rascunho.retem ? null : "Informe se a academia retém imposto.");
  }
  return erros;
}

function validarFecho(rascunho: Rascunho): Erros {
  const erros: Erros = {};
  for (const campo of CAMPOS_DESPESA) {
    apontar(erros, `despesa-${campo}`, exigirNumero(rascunho.despesas[campo], "Informe o valor mensal, ou R$ 0,00 se não houver."));
  }
  apontar(erros, "equipe", rascunho.equipe ? null : "Informe se há ou se pretende ter funcionário ou estagiário.");
  const planos = rascunho.planos;
  const algum =
    planos.abrirEstudio ||
    planos.contratarProfissionais ||
    planos.financiamentoComprovacaoRenda ||
    planos.aposentadoriaComprovacaoRenda ||
    planos.nenhum;
  apontar(erros, "planos", algum ? null : "Marque um plano, ou escolha nenhum destes por enquanto.");
  apontar(erros, "lgpd", rascunho.lgpd ? null : "É preciso autorizar o uso dos dados para a análise.");
  return erros;
}

export function validarPasso(rascunho: Rascunho, passo: IndicePasso, profissao: ProfissaoColeta): Erros {
  if (passo === 0) return validarIdentificacao(rascunho, profissao);
  if (passo === 1) return validarAtuacao(rascunho, profissao);
  if (passo === 2) return validarReceita(rascunho, profissao);
  return validarFecho(rascunho);
}

export function validarTudo(rascunho: Rascunho, profissao: ProfissaoColeta): Erros {
  return {
    ...validarPasso(rascunho, 0, profissao),
    ...validarPasso(rascunho, 1, profissao),
    ...validarPasso(rascunho, 2, profissao),
    ...validarPasso(rascunho, 3, profissao),
  };
}

export function primeiroPassoInvalido(rascunho: Rascunho, profissao: ProfissaoColeta): IndicePasso | null {
  for (const passo of [0, 1, 2, 3] as const) {
    if (Object.keys(validarPasso(rascunho, passo, profissao)).length) return passo;
  }
  return null;
}
