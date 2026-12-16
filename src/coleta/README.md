# Formulário de coleta — Foco Contabilidade Digital

Formulário em quatro passos para o site da Foco. O primeiro caso é o profissional de educação física (personal, academia, consultoria online, estúdio). Identificação, receita, tributos, despesas, planos e o consentimento LGPD são gerais. As perguntas da profissão ficam em `profissoes/`.

A tela final gera um JSON. Se `simular` estiver ligado, a prévia usa só a função `simulate` que já existe no repositório. Não há alíquota nova aqui.

## Rodar neste repositório

Na raiz:

```bash
npm install
npm test
npm run dev
```

Abra `http://localhost:5173/coleta.html`.

`npm run build` coloca o formulário em `dist/coleta.html`, ao lado do simulador.

## Integrar no site

O site da Foco é outro repositório. Copie estes arquivos para lá:

- `ColetaForm.tsx` e `ColetaForm.css`
- `types.ts`, `rascunho.ts`, `validacao.ts`, `payload.ts`, `reais.ts`, `whatsapp.ts`, `ufs.ts`, `enviar.ts`
- a pasta `profissoes/`

Não copie `mapToSimulation.ts` nem `ColetaPage.tsx` se o site não for embutir o motor. A prévia importa `src/engine` e `src/data`.

O componente não tem senha, token nem cabeçalho `Authorization`. O envio é opcional:

1. `onSubmit` — a função do painel.
2. `VITE_FOCO_WEBHOOK_URL` — um `POST` JSON. O modelo está em `.env.example`, na raiz. Vazio significa que nada é enviado e o JSON fica na tela.

```tsx
import { ColetaForm } from "./coleta/ColetaForm";
import { educacaoFisica } from "./coleta/profissoes/educacao-fisica";

export function PaginaEducacaoFisica() {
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

Para mostrar a prévia também neste outro site, copie o motor e passe `simular={previaDoSimulador}` (exportado por `mapToSimulation.ts`). Sem isso, `mapeamento` e `resultadoPreliminar` saem `null`.

O webhook precisa ser `http` ou `https`. No navegador, a origem do site tem de estar liberada no CORS do painel. O `fetch` usa `credentials: "omit"` e espera no máximo 15 segundos. Resposta que não seja 2xx deixa o JSON na tela e mostra o status, sem o corpo da resposta.

A classe `.foco-coleta` pinta o fundo sálvia e o verde-floresta. Não há logo de terceiro. `pagina.css` só zera a margem do `body` na página avulsa deste repositório; no site da Foco ele não é necessário.

## Outra profissão

1. Crie `profissoes/medico.ts` (ou `criador-conteudo.ts`) no formato de `educacao-fisica.ts`: nome, registro no conselho, `professionId`, `serviceCode` e a lista `atuacoes`.
2. Registre o objeto em `profissoes/index.ts`.
3. Se a pergunta ainda não existe, acrescente um valor em `ExtraAtuacao` (`profissoes/types.ts`) e o bloco no passo de atuação de `ColetaForm.tsx`.
4. Em `payload.ts`, monte o `especifico` dessa profissão. Enquanto isso não existir, `montarDados` recusa o id.
5. A página avulsa lê `?profissao=`. Um id sem ficha explica que o caso ainda não entrou.

`aulas-academia` usa os extras `academias` e a pergunta de retenção. `personal` usa `alunos-particulares`. Consultoria online e estúdio próprio não abrem bloco extra.

## O que a prévia usa

| Resposta | Campo de `simulate` |
| --- | --- |
| Média bruta dos últimos 12 meses | `monthlyRevenue` |
| CLT e salário bruto | `cltGross` |
| Só pessoa física, ou a fatia escolhida (25, 50, 75, 100) | `pjClientPercent` |
| Cidade/UF | `municipality`, no formato `Cidade/UF` |
| Paga ISS, em Salvador | `issFixoAnnual` com a estimativa que o motor já tem |
| Soma de aluguel, equipamentos, transporte, cursos, anúncios e apps | `livroCaixaMonthly` |
| Profissão e serviço da ficha | `professionId` e `serviceCode` (`educacao-fisica`, `6.04`) |
| Pró-labore | `"auto"` |

Ficam de fora, com `"marcacao": "TODO"`:

- salário de servidor (o motor só tem INSS de empregado CLT; o bruto continua no JSON, fora de `cltGross`);
- dependentes no IR;
- expectativa de 2027 (o motor é de 2026);
- valor de INSS que a pessoa já paga;
- retenção de IRRF em RPA;
- funcionário ou estagiário no Fator R;
- anuidade do CREF (`councilAnnualPf` e `councilAnnualPj` ficam em zero);
- honorário do contador (`accountantMonthly` fica em zero; o exemplo da tela do simulador não é copiado);
- alíquota de ISS da empresa (entra 5%, o padrão já editável do simulador, para confirmar na prefeitura).

`referenciaIbsCbs` vai na entrada porque `simulate` pede o campo. É a premissa que o simulador já traz, não é alíquota de lei, e a prévia não mostra IBS nem CBS. Se a pessoa marca “não sei” na fatia vinda de empresa, `entrada` fica `null` e não há recomendação.

## Formato do JSON

`versao` é `"1"`. `origem` é `"foco-coleta-cliente"`. `protocolo` é um UUID. Valores em reais são números, não texto.

```json
{
  "versao": "1",
  "origem": "foco-coleta-cliente",
  "protocolo": "7d6c1c2a-4b3e-4f0a-9c1d-2e5a6b7c8d9e",
  "enviadoEm": "2026-12-16T13:00:00.000Z",
  "profissao": {
    "id": "educacao-fisica",
    "nome": "Profissional de educação física",
    "professionId": "educacao-fisica",
    "serviceCode": "6.04",
    "issFixoCategory": "liberal"
  },
  "identificacao": {
    "nome": "Ana Souza",
    "whatsapp": "+5571988887777",
    "whatsappFormatado": "(71) 98888-7777",
    "email": "ana@exemplo.com",
    "cidade": "Salvador",
    "uf": "BA",
    "conselho": "CREF",
    "registroConselho": "012345-G/BA",
    "vinculo": "clt",
    "salarioBruto": 2500,
    "dependentesIr": 0
  },
  "especifico": {
    "profissaoId": "educacao-fisica",
    "formas": ["personal", "aulas-academia"],
    "academias": {
      "quantidade": 1,
      "valoresMensais": [2000],
      "documento": "rpa"
    },
    "alunosParticulares": {
      "quantidade": 8,
      "ticketMedio": 400
    }
  },
  "receita": {
    "mediaBrutaMensal12Meses": 6000,
    "sazonalidade": false,
    "expectativaMensal2027": 7000,
    "origemPagador": "somente-pf",
    "percentualReceitaPj": 0
  },
  "tributacaoAtual": {
    "carneLeao": "nao",
    "inssAutonomo": { "paga": false, "valorMensal": null },
    "issOuInscricaoAutonomo": "sim",
    "retencaoNoPagamento": "nao"
  },
  "despesasMensais": {
    "aluguelEstudio": 0,
    "equipamentos": 0,
    "transporte": 0,
    "cursos": 0,
    "anuncios": 0,
    "aplicativos": 0,
    "total": 0
  },
  "equipe": { "funcionarioOuEstagiario": "nao" },
  "planos": {
    "abrirEstudio": false,
    "contratarProfissionais": false,
    "financiamentoComprovacaoRenda": false,
    "aposentadoriaComprovacaoRenda": false
  },
  "consentimento": {
    "lgpd": true,
    "texto": "Autorizo a Foco Contabilidade Digital a usar estes dados somente para a análise de pessoa física e pessoa jurídica. Eles não serão usados para outra finalidade.",
    "aceitoEm": "2026-12-16T13:00:00.000Z"
  },
  "mapeamento": {
    "motor": "simulate",
    "entrada": {},
    "todos": [
      {
        "marcacao": "TODO",
        "campo": "receita.expectativaMensal2027",
        "motivo": "O motor é de 2026. A expectativa de 2027 fica só no JSON."
      }
    ],
    "premissas": [],
    "bloqueios": []
  },
  "resultadoPreliminar": {
    "calculado": true,
    "anoReferencia": 2026,
    "avisos": [],
    "recomendacao": { "id": "simples", "titulo": "ME no Simples (Anexo III)", "texto": "..." },
    "regimes": [],
    "enquadramento": { "anexo": "III", "proLaboreMensal": 1680, "fatorR": 0.28 }
  }
}
```

`entrada` no envio real é o objeto do motor (`monthlyRevenue`, `cltGross`, `pjClientPercent`, `municipality`, `issFixoAnnual`, `issAliquotaPj`, `accountantMonthly`, `livroCaixaMonthly`, `proLabore` e os demais campos de `SimulationInput`), não um objeto vazio. `vinculo` aceita `nenhum`, `clt` ou `servidor`. `origemPagador` aceita `somente-pf` ou `tambem-pj`. `documento` da academia aceita `nf`, `rpa`, `varia` ou `nao-sei`. `retencaoNoPagamento` aceita `sim`, `nao`, `nao-sei` ou `nao-se-aplica`. `funcionarioOuEstagiario` aceita `nao`, `tem` ou `pretende`.

`percentualReceitaPj` é `0` quando o pagamento é só de pessoa física, o número escolhido (25, 50, 75 ou 100) quando também há empresa, e `null` quando a pessoa não soube dizer. Nesse último caso `mapeamento.entrada` vem `null`, `resultadoPreliminar.calculado` vem `false` e `bloqueios` explica o motivo.
