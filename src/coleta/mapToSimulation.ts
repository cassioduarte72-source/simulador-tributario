import { DEFAULT_ISS_PJ, REFERENCIA_IBS_CBS_ESTIMATE, TAX_YEAR } from "../data/constants";
import { findProfession } from "../data/professions";
import { MONTHS, roundMoney } from "../engine/money";
import { defaultCustom, simulate, suggestedIssFixo, type SimulationInput } from "../engine/simulate";
import type { ColetaDados, Enriquecimento, MapeamentoJson, RegimePrevia, ResultadoPreliminar, TodoMapeamento } from "./types";

export interface MapeamentoInterno {
  entrada: SimulationInput | null;
  todos: TodoMapeamento[];
  premissas: string[];
  bloqueios: string[];
}

function todo(campo: string, motivo: string): TodoMapeamento {
  return { marcacao: "TODO", campo, motivo };
}

/**
 * Traduz o JSON da coleta para `simulate`.
 * Não cria alíquota. O que o motor não pergunta fica em `todos`.
 */
export function mapearParaSimulador(dados: ColetaDados): MapeamentoInterno {
  const todos: TodoMapeamento[] = [];
  const premissas: string[] = [];
  const bloqueios: string[] = [];
  const municipio = `${dados.identificacao.cidade}/${dados.identificacao.uf}`;

  let cltGross = 0;
  if (dados.identificacao.vinculo === "clt") {
    cltGross = dados.identificacao.salarioBruto ?? 0;
  }
  if (dados.identificacao.vinculo === "servidor") {
    todos.push(
      todo(
        "identificacao.salarioBruto",
        "Salário de servidor não entrou em cltGross. O motor só tem INSS de empregado CLT (RGPS) e não calcula RPPS.",
      ),
    );
  }

  if (dados.identificacao.dependentesIr > 0) {
    todos.push(
      todo(
        "identificacao.dependentesIr",
        "O motor não calcula dependente, pensão nem despesa de instrução. Nenhuma dedução por dependente foi aplicada.",
      ),
    );
  }

  let pjClientPercent: number | null = null;
  if (dados.receita.origemPagador === "somente-pf") {
    pjClientPercent = 0;
  } else if (dados.receita.percentualReceitaPj == null) {
    bloqueios.push("A fatia da receita que vem de pessoa jurídica não foi informada. Sem esse percentual a prévia não roda.");
    todos.push(
      todo(
        "receita.percentualReceitaPj",
        "O motor precisa do percentual de clientes PJ para separar INSS de 20% e retenção de 11%. Não houve chute.",
      ),
    );
  } else {
    pjClientPercent = dados.receita.percentualReceitaPj;
    premissas.push(
      `Percentual de clientes PJ na prévia: ${pjClientPercent}%, que é a fatia escolhida no formulário, não uma alíquota.`,
    );
  }

  if (dados.receita.sazonalidade) {
    premissas.push("A receita foi marcada como sazonal. A prévia repete a média doze vezes, que é a hipótese do motor para o RBT12.");
  }

  todos.push(
    todo(
      "receita.expectativaMensal2027",
      "O motor é de 2026. A expectativa de 2027 fica só no JSON. O acréscimo de 2027 da LC nº 239/2026 não entra.",
    ),
  );

  let issFixoAnnual = 0;
  if (dados.tributacaoAtual.issOuInscricaoAutonomo === "sim") {
    const sugestao = suggestedIssFixo(dados.profissao.issFixoCategory, municipio);
    issFixoAnnual = sugestao.value;
    premissas.push(sugestao.note);
    if (sugestao.value === 0) {
      todos.push(
        todo(
          "tributacaoAtual.issOuInscricaoAutonomo",
          "A pessoa paga ISS de autônomo, mas o motor não tem o valor deste município. O campo ficou em zero até a prefeitura confirmar.",
        ),
      );
    } else if (sugestao.estimate) {
      todos.push(
        todo(
          "issFixoAnnual",
          "ISS fixo usado na prévia é a estimativa que o motor já marca para Salvador (Lei municipal nº 9.304/2017). A tabela de 2026 não foi confirmada.",
        ),
      );
    }
  } else if (dados.tributacaoAtual.issOuInscricaoAutonomo === "nao-sei") {
    todos.push(
      todo(
        "tributacaoAtual.issOuInscricaoAutonomo",
        "Não ficou claro se há ISS de autônomo. A prévia deixa o ISS fixo em zero.",
      ),
    );
  } else {
    premissas.push("ISS fixo ficou em zero porque a pessoa informou que não paga ISS nem tem inscrição de autônomo.");
  }

  premissas.push("A resposta sobre já recolher carnê-leão não altera a conta: no regime de pessoa física o motor estima o imposto do ano.");

  if (dados.tributacaoAtual.inssAutonomo.paga) {
    todos.push(
      todo(
        "tributacaoAtual.inssAutonomo.valorMensal",
        "O INSS que a pessoa já paga não substitui o cálculo do motor (20% para cliente pessoa física e 11% retido para cliente pessoa jurídica, no teto).",
      ),
    );
  }

  if (dados.tributacaoAtual.retencaoNoPagamento === "sim" || dados.tributacaoAtual.retencaoNoPagamento === "nao-sei") {
    todos.push(
      todo(
        "tributacaoAtual.retencaoNoPagamento",
        "Retenção de IRRF em RPA não é campo do motor. A retenção de INSS de 11% só entra pelo percentual de clientes pessoa jurídica.",
      ),
    );
  }

  if (dados.despesasMensais.total > 0) {
    premissas.push(
      "A soma das despesas mensais entrou em livroCaixaMonthly. O motor trata o valor como dedutível no carnê-leão. O contador confirma o que é despesa da atividade.",
    );
  }

  if (dados.equipe.funcionarioOuEstagiario !== "nao") {
    todos.push(
      todo(
        "equipe.funcionarioOuEstagiario",
        "O motor calcula o Fator R só com pró-labore, sem empregado, estagiário, FGTS nem CPP fora do DAS. A folha não entrou.",
      ),
    );
  }

  premissas.push("Abrir estúdio, contratar, financiamento e aposentadoria ficam só no JSON. Não são entradas do motor.");

  todos.push(
    todo(
      "councilAnnualPf",
      "Não há tabela de anuidade do conselho no motor. councilAnnualPf e councilAnnualPj ficam em zero. O número do registro foi guardado, a anuidade não.",
    ),
  );

  todos.push(
    todo(
      "issAliquotaPj",
      "A alíquota de ISS da empresa não foi perguntada. A entrada usa 5%, padrão editável do simulador, e precisa ser confirmada na prefeitura.",
    ),
  );

  todos.push(
    todo(
      "accountantMonthly",
      "O honorário do contador não foi perguntado. O campo fica em zero. O exemplo da tela do simulador usa outro valor, e esse valor não foi assumido aqui.",
    ),
  );

  premissas.push("Pró-labore no modo automático do motor.");
  premissas.push(
    "referenciaIbsCbs segue a premissa editável que o simulador já traz. Não é alíquota de lei e a prévia não mostra IBS nem CBS.",
  );
  premissas.push(
    `Enquadramento da prévia: profissão ${dados.profissao.professionId}, serviço ${dados.profissao.serviceCode}. Academia, estúdio ou personal não trocam o anexo.`,
  );

  const profissao = findProfession(dados.profissao.professionId);
  if (profissao?.hospitalToggle) {
    todos.push(
      todo(
        "hospitalEquivalence",
        "Esta profissão tem o interruptor de serviço hospitalar no motor, mas o formulário ainda não pergunta isso. A prévia deixa desligado.",
      ),
    );
  }

  if (bloqueios.length || pjClientPercent == null) {
    return { entrada: null, todos, premissas, bloqueios };
  }

  const entrada: SimulationInput = {
    professionId: dados.profissao.professionId,
    serviceCode: dados.profissao.serviceCode,
    custom: defaultCustom(),
    monthlyRevenue: dados.receita.mediaBrutaMensal12Meses,
    pjClientPercent,
    cltGross,
    municipality: municipio,
    issFixoAnnual,
    issAliquotaPj: DEFAULT_ISS_PJ,
    accountantMonthly: 0,
    councilAnnualPf: 0,
    councilAnnualPj: 0,
    proLabore: "auto",
    livroCaixaMonthly: dados.despesasMensais.total,
    hospitalEquivalence: false,
    referenciaIbsCbs: REFERENCIA_IBS_CBS_ESTIMATE,
  };

  return { entrada, todos, premissas, bloqueios };
}

function avisosDe(dados: ColetaDados, calculado: boolean, bloqueios: string[]): string[] {
  if (!calculado) return bloqueios;
  const avisos = [
    `Prévia com as regras de ${TAX_YEAR} do simulador. A Foco revisa antes de orientar.`,
    "Há premissas marcadas como TODO no detalhe, entre elas o ISS da empresa (padrão de 5% do simulador) e o honorário do contador (zero, porque não foi perguntado).",
  ];
  if (dados.identificacao.vinculo === "servidor") {
    avisos.push("O salário de servidor não entrou na conta. O simulador não calcula a contribuição de servidor público.");
  }
  if (dados.identificacao.dependentesIr > 0) {
    avisos.push("Os dependentes do IR não foram descontados.");
  }
  if (dados.receita.sazonalidade) {
    avisos.push("A receita foi marcada como variável. A conta repete a média em todos os meses.");
  }
  if (dados.equipe.funcionarioOuEstagiario !== "nao") {
    avisos.push("Funcionário ou estagiário não entra nesta conta.");
  }
  return avisos;
}

function comoJson(valor: unknown): Record<string, unknown> | null {
  if (valor == null) return null;
  return JSON.parse(JSON.stringify(valor)) as Record<string, unknown>;
}

/** Roda `simulate` quando o mapeamento tem entrada. O resultado preliminar sai só daí. */
export function previaDoSimulador(dados: ColetaDados): Enriquecimento {
  const mapa = mapearParaSimulador(dados);
  const mapeamento: MapeamentoJson = {
    motor: "simulate",
    entrada: comoJson(mapa.entrada),
    todos: mapa.todos,
    premissas: mapa.premissas,
    bloqueios: mapa.bloqueios,
  };
  if (!mapa.entrada) {
    const resultado: ResultadoPreliminar = {
      calculado: false,
      anoReferencia: TAX_YEAR,
      avisos: avisosDe(dados, false, mapa.bloqueios),
      recomendacao: null,
      regimes: [],
      enquadramento: null,
    };
    return { mapeamento, resultadoPreliminar: resultado };
  }

  const resultadoMotor = simulate(mapa.entrada);
  const regimes: RegimePrevia[] = resultadoMotor.regimes.map((regime) => ({
    id: regime.id,
    titulo: regime.title,
    disponivel: regime.available,
    motivo: regime.reason,
    liquidoAnual: regime.netAnnual,
    liquidoMensal: roundMoney(regime.netAnnual / MONTHS),
  }));
  const recomendacao = resultadoMotor.recommendation
    ? {
        id: resultadoMotor.recommendation.id,
        titulo: resultadoMotor.recommendation.title,
        texto: resultadoMotor.recommendation.text,
      }
    : null;

  return {
    mapeamento,
    resultadoPreliminar: {
      calculado: true,
      anoReferencia: TAX_YEAR,
      avisos: avisosDe(dados, true, mapa.bloqueios),
      recomendacao,
      regimes,
      enquadramento: {
        anexo: resultadoMotor.annex,
        proLaboreMensal: resultadoMotor.proLaboreUsed,
        fatorR: resultadoMotor.fatorR,
      },
    },
  };
}
