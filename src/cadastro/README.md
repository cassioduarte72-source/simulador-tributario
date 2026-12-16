# Abrir minha empresa

Página `/cadastro.html` da Foco Contabilidade Digital. O cliente fotografa ou envia os documentos, a leitura preenche os campos e ele só revisa. Educação física (CREF) e dentista (CRO) já têm ficha. Médico (CRM) entra depois, no mesmo formato.

O visual é o mesmo da coleta: fundo sálvia e verde-floresta. Não há logo de terceiro.

## Rodar

Na raiz do repositório:

```bash
npm install
npm test
npm run dev
```

Abra `http://localhost:5173/cadastro.html`.

Sem `VITE_FOCO_EXTRACAO_URL`, a leitura é de demonstração: os campos saem de um exemplo fixo (CPF válido, CEP 40010-000) para você ver a revisão. A faixa “Confira” marca o que a leitura tratou com pouca confiança.

O rascunho (respostas e campos) fica no `localStorage`, uma chave por profissão. Os arquivos ficam no IndexedDB do navegador, porque foto e PDF passam do limite do `localStorage`. Os dois sobrevivem a um refresh. “Começar de novo” apaga os dois deste aparelho.

## Três passos

1. **Documentos.** CNH ou RG, carteira do conselho, comprovante de endereço. IPTU ou contrato do local é obrigatório só se o atendimento for em local próprio. Certidão de casamento só se o estado civil for casado. Cada um aceita foto da câmera ou arquivo (imagem ou PDF), com pré-visualização.
2. **Perguntas.** Quase tudo é clique: onde atende, faixa de faturamento, funcionários, banco, capital social (sugestão de R$ 5.000 a R$ 10.000), e-mail do certificado A1, estado civil e regime de bens. Três nomes da empresa são digitados. As perguntas da profissão vêm da ficha: modalidades da educação física (as mesmas da coleta) e estúdio com equipamentos; raio-x e aulas do dentista.
3. **Revisar.** Nome, CPF, RG, órgão emissor, nascimento, filiação, naturalidade, endereço, número e UF do conselho e inscrição imobiliária. Tudo editável. O CPF passa pelo dígito verificador. O CEP consulta o ViaCEP e completa logradouro, bairro, cidade e UF. O número da porta não vem dessa consulta.

## Extração

```ts
extrairDados(arquivo, tipoDocumento, { url })
```

- URL vazia: provedor `mock`.
- `VITE_FOCO_EXTRACAO_URL`: `POST` multipart com `arquivo` e `tipoDocumento`. Sem cabeçalho de autenticação e com `credentials: "omit"`. A resposta esperada é:

```json
{ "campos": { "nome": { "valor": "Ana Souza", "confianca": "alta" } } }
```

`confianca` é `"alta"` ou `"baixa"`. Se a URL estiver configurada e a leitura falhar, a tela mostra o erro. Ela não troca pelo exemplo.

Não há chave de API no front-end.

## Envio

O JSON vai em `onSubmit(payload, arquivos)` e, se existir, em `VITE_FOCO_CADASTRO_URL`.

O webhook recebe `multipart/form-data`:

- `dados`: o JSON em texto
- `arquivo_identidade`, `arquivo_conselho`, `arquivo_comprovante-residencia`, `arquivo_iptu-ou-contrato`, `arquivo_certidao-casamento`: só os que foram enviados

Sem senha e sem token. Os dois destinos vazios deixam o JSON na tela. Os arquivos continuam no aparelho até “Começar de novo”.

```tsx
import { CadastroForm } from "./cadastro/CadastroForm";

export function Pagina() {
  return (
    <CadastroForm
      profissaoId="educacao-fisica"
      extracaoUrl={import.meta.env.VITE_FOCO_EXTRACAO_URL}
      cadastroUrl={import.meta.env.VITE_FOCO_CADASTRO_URL}
      onSubmit={async (payload, arquivos) => {
        await salvarNoPainel(payload, arquivos);
      }}
    />
  );
}
```

Para copiar ao site, leve `src/cadastro` e as fichas `src/coleta/profissoes/educacao-fisica.ts`, `dentista.ts` e `types.ts`. O modelo das variáveis está em `.env.example`.

A coleta termina com o botão **Quero abrir meu CNPJ**, que abre `cadastro.html?profissao=educacao-fisica`.

## Outra profissão

1. Crie a ficha em `src/coleta/profissoes/`, no formato de `dentista.ts` (nome, conselho, serviço).
2. Registre em `src/cadastro/profissoes.ts`, com as perguntas que só ela tem.
3. O miolo (documentos, endereço, capital, banco, LGPD) não muda.

## JSON (versão 1)

`origem` é `"foco-cadastro-empresa"`. Valores de dinheiro são números. O CPF sai mascarado.

```json
{
  "versao": "1",
  "origem": "foco-cadastro-empresa",
  "protocolo": "7d6c1c2a-4b3e-4f0a-9c1d-2e5a6b7c8d9e",
  "enviadoEm": "2026-12-16T15:00:00.000Z",
  "profissao": {
    "id": "educacao-fisica",
    "nome": "Profissional de educação física",
    "conselho": "CREF",
    "professionId": "educacao-fisica",
    "serviceCode": "6.04"
  },
  "documentos": [
    { "tipo": "identidade", "nome": "rg.jpg", "mime": "image/jpeg", "tamanho": 120000, "provedor": "mock" }
  ],
  "revisao": {
    "nome": "Maria Oliveira Demo",
    "cpf": "529.982.247-25",
    "rg": "1234567-8",
    "orgaoEmissor": "SSP/BA",
    "dataNascimento": "1992-08-15",
    "filiacao": "Ana Demo e João Demo",
    "naturalidade": "Salvador/BA",
    "endereco": {
      "cep": "40010-000",
      "logradouro": "Avenida da França",
      "numero": "100",
      "complemento": "",
      "bairro": "Comércio",
      "cidade": "Salvador",
      "uf": "BA"
    },
    "conselho": { "numero": "012345", "uf": "BA" },
    "inscricaoImobiliaria": "",
    "confianca": { "filiacao": "baixa", "numero": "baixa" }
  },
  "viacep": { "consultado": true, "cep": "40010-000", "encontrado": true },
  "perguntas": {
    "locais": ["terceiros", "online"],
    "faturamentoFaixa": "5-10",
    "funcionarios": "nenhum",
    "nomesEmpresa": ["Estúdio Norte", "Norte Treino", "Ana Treina"],
    "nomeFantasia": null,
    "banco": "nubank",
    "bancoOutro": null,
    "capitalSocial": 7500,
    "email": "ana@exemplo.com",
    "estadoCivil": "solteiro",
    "regimeBens": null
  },
  "especifico": {
    "modalidades": ["personal", "estudio-proprio"],
    "estudioEquipamentos": "sim"
  },
  "consentimento": {
    "lgpd": true,
    "texto": "Autorizo a Foco Contabilidade Digital a usar estes dados e documentos somente para abrir e regularizar a empresa. Eles não serão usados para outra finalidade.",
    "aceitoEm": "2026-12-16T15:00:00.000Z"
  },
  "extracao": { "urlConfigurada": false, "provedor": "mock" }
}
```

`estadoCivil` aceita `solteiro`, `casado`, `uniao-estavel`, `divorciado` ou `viuvo`. `regimeBens` entra para casado e união estável: `comunhao-parcial`, `comunhao-universal`, `separacao-total` ou `participacao-final`. No dentista, `especifico` traz `raioX` (`sim` ou `nao`) e `aulas` (`clt`, `prestadora` ou `nao`).
