export type ExtraAtuacao = "academias" | "alunos-particulares";

export interface OpcaoAtuacao {
  id: string;
  label: string;
  ajuda: string;
  /** Blocos que só aparecem quando a opção está marcada. */
  extras?: readonly ExtraAtuacao[];
  /** No passo de tributos, pergunta se esse pagador retém imposto. */
  perguntaRetencao?: boolean;
}

/**
 * Ficha de uma profissão no formulário.
 * O miolo (identificação, receita, despesas, planos, LGPD) é comum.
 * O que muda é o registro no conselho e as opções de atuação.
 */
export interface ProfissaoColeta {
  id: string;
  nome: string;
  resumo: string;
  professionId: string;
  serviceCode: string;
  issFixoCategory: "liberal" | "nao-superior" | "mercadoria";
  registro: {
    conselho: string;
    label: string;
    ajuda: string;
    obrigatorio: boolean;
  };
  atuacoes: readonly OpcaoAtuacao[];
}

export function extrasMarcados(profissao: ProfissaoColeta, formas: readonly string[]): Set<ExtraAtuacao> {
  const extras = new Set<ExtraAtuacao>();
  for (const opcao of profissao.atuacoes) {
    if (!formas.includes(opcao.id)) continue;
    for (const extra of opcao.extras ?? []) extras.add(extra);
  }
  return extras;
}

export function pedeRetencao(profissao: ProfissaoColeta, formas: readonly string[]): boolean {
  return profissao.atuacoes.some((opcao) => formas.includes(opcao.id) && opcao.perguntaRetencao);
}
