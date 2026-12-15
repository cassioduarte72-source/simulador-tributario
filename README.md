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

O cálculo mora em `src/engine`. `npm test` cobre IRPF, INSS, Simples, MEI, lucro presumido, dividendos e o exemplo pré-carregado (personal trainer, CLT de R$ 2.500, faturamento de R$ 6.000, Salvador, só clientes pessoa física).

`npm run build` gera a pasta `dist`, pronta para qualquer hospedagem estática.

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
