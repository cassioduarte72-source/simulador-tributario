import { educacaoFisica } from "./educacao-fisica";
import type { ProfissaoColeta } from "./types";

export type { ExtraAtuacao, OpcaoAtuacao, ProfissaoColeta } from "./types";
export { extrasMarcados, pedeRetencao } from "./types";
export { educacaoFisica } from "./educacao-fisica";

/**
 * Registro das profissões com ficha pronta.
 * Para incluir médico ou criador de conteúdo: crie a ficha, registre aqui
 * e, se a pergunta ainda não existir, acrescente um valor em ExtraAtuacao
 * e o bloco correspondente no passo de atuação.
 */
export const PROFISSOES_COLETA: Record<string, ProfissaoColeta> = {
  "educacao-fisica": educacaoFisica,
};

export function obterProfissao(id: string): ProfissaoColeta | undefined {
  return PROFISSOES_COLETA[id];
}
