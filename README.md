# Simulador Tributário para Autônomos

Aplicação estática, em português, para uma conversa de planejamento: a pessoa informa a profissão e os números e recebe um relatório comparando, nas regras de **2026**,

- autônomo (pessoa física, carnê-leão);
- MEI, quando a ocupação está no Anexo XI;
- microempresa no Simples Nacional (Anexos III, IV ou V, com Fator R);
- Lucro Presumido.

Há uma seção à parte da Reforma Tributária (EC nº 132/2023 e LC nº 214/2025). O relatório imprime em PDF pelo navegador.

O material é uma **estimativa**. Não substitui o contador, não faz lançamento e não esgota o caso concreto.

Responsável pelo uso com clientes: Cassio Duarte, contador em Salvador-BA.

## Como rodar

```bash
npm install
npm test
npm run dev
```

O cálculo mora em `src/engine`. `npm test` cobre IRPF, INSS, Simples, MEI, lucro presumido, dividendos, o exemplo pré-carregado (personal trainer, CLT de R$ 2.500, faturamento de R$ 6.000, Salvador, só clientes pessoa física) e o formulário de coleta.

`npm run build` gera a pasta `dist`, com o simulador em `index.html` e o formulário em `coleta.html`.

## Formulário de coleta da Foco

Página à parte, em `coleta.html`, para o site da Foco Contabilidade Digital. O cliente responde em quatro passos. No fim, a tela gera um JSON e, com os campos que o motor já sabe calcular, mostra uma prévia de pessoa física × CNPJ. O primeiro caso é o profissional de educação física. Médico e criador de conteúdo ainda não têm ficha: a pasta `src/coleta/profissoes/` separa as perguntas da profissão das perguntas gerais.

Com o `npm run dev` acima, abra `http://localhost:5173/coleta.html`. O simulador continua em `http://localhost:5173/`.

A prévia chama `simulate` em `src/engine/simulate.ts`. Não há alíquota nova neste formulário. O que o motor não pergunta fica no JSON com `"marcacao": "TODO"`. Dependente no IR, salário de servidor (RPPS), expectativa de 2027, valor de INSS que a pessoa já paga, IRRF de RPA, folha de funcionário ou estagiário, anuidade do CREF e honorário do contador estão nesse grupo. O ISS da empresa entra como o padrão já editável do simulador (5%), também marcado para confirmar na prefeitura. Fora de Salvador, o ISS fixo do autônomo continua em zero, como no restante do app.

Se a pessoa recebe de empresa e não informa a fatia, a prévia não roda. O formulário não chuta o percentual.

### Integrar no site

O componente não traz login, senha nem token. Há dois ganchos, e os dois podem ficar vazios: nesse caso o JSON só aparece na tela.

- `onSubmit(payload)` — função do site do Marcelo.
- `VITE_FOCO_WEBHOOK_URL` — `POST` com `Content-Type: application/json` e `credentials: "omit"`. O modelo está em `.env.example`. Se o formulário roda no navegador, o endereço precisa aceitar a origem do site (CORS).

```tsx
import { ColetaForm } from "./coleta/ColetaForm";
import { educacaoFisica } from "./coleta/profissoes/educacao-fisica";

export function Pagina() {
  return (
    <ColetaForm
      profissao={educacaoFisica}
      webhookUrl={import.meta.env.VITE_FOCO_WEBHOOK_URL}
      onSubmit={async (payload) => {
        await salvarNoPainel(payload);
      }}
    />
  );
}
```

Para copiar sem o motor, leve a pasta `src/coleta` exceto `mapToSimulation.ts`, `ColetaPage.tsx`, `main.tsx` e `pagina.css`, e não passe `simular`. A prévia puxa `src/engine` e `src/data`. O guia de cópia, o passo a passo de uma profissão nova e o exemplo de JSON estão em `src/coleta/README.md`.

O objeto enviado tem `versao: "1"` e `origem: "foco-coleta-cliente"`. Em volta dos dados do cliente ficam `mapeamento` (entrada do `simulate`, ou `null`) e `resultadoPreliminar`. Os blocos gerais são `identificacao`, `receita`, `tributacaoAtual`, `despesasMensais`, `equipe`, `planos` e `consentimento`. As perguntas de educação física ficam em `especifico` (`formas`, `academias`, `alunosParticulares`). `receita.percentualReceitaPj` vai de 0 a 100; `null` significa que a pessoa não soube estimar.

No fim da análise há o botão **Quero abrir meu CNPJ**, que abre `cadastro.html`. Essa página é o cadastro de quem vai constituir a empresa: documentos, perguntas curtas e revisão do que a leitura extraiu. O guia está em `src/cadastro/README.md`.

## Publicar no GitHub Pages

O workflow está em `.github/workflows/pages.yml`. Ele roda os testes, faz o build e publica o `dist` quando há push na branch `main`.

No repositório, em **Settings → Pages → Build and deployment**, escolha **Source: GitHub Actions**. O primeiro deploy acontece no push seguinte para `main` (em geral, ao fazer o merge deste trabalho). A URL fica em `https://<usuário>.github.io/simulador-tributario/`.

O `base` do Vite é `./`, para o site funcionar como projeto do GitHub Pages sem prefixo fixo.

## Como a pessoa usa

O serviço é escolhido na lista anexa à LC nº 116/2003 (código e descrição oficiais, em `src/data/lc116.json`). O município vem da lista do IBGE (`src/data/municipios.json`). O CNAE, quando existe, é sugestão e precisa ser conferido na CONCLA. Fora de Salvador não há ISS fixo embutido: o campo fica em zero e o texto pede confirmação na prefeitura. A alíquota de ISS da empresa começa em 5% e também deve ser confirmada.

O relatório na tela e no PDF fica em paisagem, com a recomendação, a comparação e os próximos passos. A base legal fica em “Detalhes para o contador”.

## Exemplo que já vem na tela

Profissional de educação física (personal trainer), com salário CLT de vigilante de R$ 2.500, faturamento de R$ 6.000 por mês, 100% de clientes pessoa física, em Salvador. O pró-labore começa no mínimo do Fator R (28%). O MEI não entra: a ocupação não está no Anexo XI da Resolução CGSN nº 140/2018.

O botão **Voltar ao exemplo** restaura esses números.

## Onde estão os números

| Arquivo | Conteúdo |
| --- | --- |
| `src/data/constants.ts` | Salário mínimo, teto e faixas do INSS, tabelas do IRPF, redutor da Lei nº 15.270/2025, anexos do Simples, DAS-MEI, presunção, ISS de Salvador, premissa de IBS/CBS |
| `src/data/professions.ts` | Profissões, item da LC nº 116/2003, CNAE, MEI, anexo e redução da reforma |
| `src/engine/` | Motor. Não misture alíquota nova direto no componente |

Cada constante cita a fonte no comentário. Célula com `estimate: true`, `confidence: "review"` ou `TODO` aparece na tela como **Estimativa** ou **Conferir** e, quando é número do cliente, fica editável.

## O que revisar todo ano

Abra `src/data/constants.ts` e confira, na fonte oficial, antes de usar o simulador num ano novo:

1. Salário mínimo e, com ele, o INSS do DAS-MEI (5% do mínimo) e o piso de pró-labore.
2. Teto do INSS e as quatro faixas do empregado (portaria interministerial de janeiro).
3. Tabela progressiva mensal e anual do IRPF, desconto simplificado e redutor da Lei nº 15.270/2025, se houver atualização.
4. Limite do MEI (R$ 81.000 em 2026; a LC nº 238/2026 prevê aumento depois, condicionado à lei orçamentária).
5. Tabelas dos Anexos III, IV e V se uma lei complementar mudar alíquota ou parcela a deduzir. A LC nº 227/2026 reescreve a partilha na transição do IBS/CBS; o DAS de 2026 deste motor ainda usa a partilha com PIS/COFINS.
6. ISS fixo do autônomo em Salvador. A base usada é a da Lei municipal nº 9.304/2017. A SEFAZ informa atualização para 2026 pelo Decreto nº 41.304/2025, e esse valor **não foi confirmado** aqui. Por isso o campo entra como estimativa.
7. Acréscimo da presunção do lucro presumido. Em 2026 é 10% acima de R$ 5 milhões (LC nº 224/2025). A LC nº 239/2026 sobe para 20% em 2027.
8. Alíquota de referência de IBS + CBS. **26,5% não é lei.** É premissa editável. O ADCT, art. 130, manda o Senado fixar a alíquota por resolução.
9. Anuidades de conselho. Não há tabela embutida: o campo começa em zero.

CNAE de profissão que não está no Anexo XI é sugestão. Confira na CONCLA/IBGE antes de usar no CNPJ.

## O que o cálculo assume

- Os doze meses repetem o mês informado. RBT12 e Fator R usam isso. Início de atividade tem outra regra.
- O 13º do CLT fica de fora do ajuste anual (tributado só na fonte).
- Não há dependente, pensão nem despesa de instrução. O livro-caixa é o único custo dedutível da pessoa física, e começa em zero.
- No autônomo, cliente pessoa jurídica retém 11%; cliente pessoa física gera GPS de 20%. Os dois respeitam o teto que sobra depois do salário CLT. O complemento de 9% não entra.
- Pró-labore do sócio: INSS de 11%, no teto restante. No Anexo IV e no Lucro Presumido há CPP patronal de 20% por fora. Nos Anexos III e V a CPP está no DAS.
- Fator R = pró-labore ÷ receita, porque não há empregado, FGTS nem CPP fora do DAS nesse desenho.
- Dividendos até R$ 50.000 no mês, da mesma PJ para a mesma pessoa, ficam isentos. Acima disso, a retenção de 10% incide sobre o **total** do mês (Lei nº 15.270/2025). A tributação mínima anual (art. 16-A) só é mostrada antes do redutor do art. 16-B, e não entra no líquido.
- O teste de 2026 (0,9% de CBS e 0,1% de IBS) não entra na comparação: ele se compensa e o Simples não recolhe.
- Marmita, confeitaria e doce, no Anexo XI, são ICMS. O motor não aplica anexo de serviço nem presunção de 32% a essas ocupações.

## Imprimir

No relatório, **Salvar relatório em PDF** chama a impressão do navegador. O CSS de impressão esconde o formulário.
