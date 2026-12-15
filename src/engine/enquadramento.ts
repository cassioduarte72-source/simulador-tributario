import { findLc116, LC116_ITEMS, type Lc116Item } from "../data/lc116";
import {
  findProfession,
  type MeiRule,
  type Profession,
  type SimplesRule,
} from "../data/professions";

export interface CnaeHint {
  code: string;
  label: string;
}

export interface ServiceProfile {
  item: Lc116Item;
  /** Nome curto para o relatório do cliente. */
  plainName: string;
  displayName: string;
  issIncidence: string;
  regulated: boolean;
  council: string | null;
  intellectual: boolean;
  simples: SimplesRule;
  mei: MeiRule;
  reforma: Profession["reforma"];
  hospitalToggle: boolean;
  issFixoCategory: Profession["issFixoCategory"];
  reviews: string[];
  nanoQuarter: boolean;
  cnaes: CnaeHint[];
  sourceProfessionId: string | null;
}

const CAPUT = "LC nº 116/2003, art. 3º, caput: estabelecimento do prestador ou, na falta, o domicílio.";

/** Subitem → profissão curada que manda no cálculo. A primeira da lista de CNAE é a principal. */
const PROFILES: Record<string, string[]> = {
  "1.01": ["programador"],
  "1.02": ["programador"],
  "1.04": ["programador"],
  "1.05": ["programador"],
  "1.06": ["programador"],
  "1.07": ["tecnico-informatica"],
  "1.08": ["programador"],
  "4.01": ["medico"],
  "4.06": ["enfermeiro"],
  "4.08": ["fisioterapeuta", "fonoaudiologo"],
  "4.10": ["nutricionista"],
  "4.12": ["dentista"],
  "4.16": ["psicologo"],
  "5.01": ["veterinario"],
  "6.01": ["cabeleireiro", "barbeiro", "manicure"],
  "6.02": ["esteticista", "depilador", "maquiador"],
  "6.04": ["educacao-fisica"],
  "6.06": ["tatuador"],
  "7.01": ["engenheiro", "arquiteto"],
  "7.02": ["pedreiro", "encanador"],
  "7.05": ["pintor", "gesseiro", "azulejista", "vidraceiro"],
  "7.10": ["piscineiro"],
  "7.11": ["jardineiro"],
  "8.02": ["professor-particular", "instrutor-informatica", "instrutor-idiomas"],
  "10.01": ["corretor-seguros"],
  "10.05": ["corretor-imoveis"],
  "10.09": ["representante-comercial"],
  "13.02": ["editor-video"],
  "13.03": ["fotografo"],
  "14.01": ["mecanico", "eletricista", "chaveiro"],
  "14.04": ["borracheiro"],
  "14.06": ["soldador"],
  "14.09": ["costureira"],
  "16.02": ["motorista-app", "mototaxista"],
  "17.01": ["consultor"],
  "17.02": ["tradutor", "digitador"],
  "17.06": ["publicitario", "designer"],
  "17.14": ["advogado"],
  "17.19": ["contador"],
  "23.01": ["designer"],
  "24.01": ["chaveiro"],
  "26.01": ["motoboy"],
  "35.01": ["jornalista"],
};

const noMei = (reason: string): MeiRule => ({
  allowed: false,
  reason,
  cnaeSuggested: null,
  cnaeText: "Sem CNAE sugerido. Confira na CONCLA se for abrir CNPJ.",
});

const fatorReview = (basis: string): SimplesRule => ({ kind: "fator-r", basis, confidence: "review" });
const anexo3Review = (basis: string): SimplesRule => ({ kind: "anexo-iii", basis, confidence: "review" });
const anexo4Review = (basis: string): SimplesRule => ({ kind: "anexo-iv", basis, confidence: "review" });

const noneReforma: Profession["reforma"] = {
  reduction: 0,
  basis: "Este subitem não está na lista fechada do art. 127 da LC nº 214/2025, e a redução de 60% depende de NBS que não foi conferido aqui.",
  confidence: "review",
};

function cnaesOf(ids: string[]): CnaeHint[] {
  const seen = new Set<string>();
  const hints: CnaeHint[] = [];
  for (const id of ids) {
    const profession = findProfession(id);
    if (!profession) continue;
    const code = profession.mei.allowed ? profession.mei.cnae : profession.mei.cnaeSuggested;
    const label = profession.mei.cnaeText;
    if (!code || seen.has(code)) continue;
    seen.add(code);
    hints.push({ code, label });
  }
  return hints;
}

function plainName(description: string): string {
  const clean = description.replace(/\.$/, "").trim();
  if (clean.length <= 96) return clean;
  return `${clean.slice(0, 93).replace(/\s+\S*$/, "")}…`;
}

function fromProfession(item: Lc116Item, ids: string[]): ServiceProfile {
  const primary = findProfession(ids[0]);
  if (!primary) throw new Error(`Profissão ausente para ${item.code}`);
  const exact = primary.lc116.item === item.code;
  const reviews: string[] = [];
  if (!exact) {
    reviews.push("O cálculo usa o enquadramento de um serviço parecido desta lista. Confirme o anexo no PGDAS.");
  }
  if (primary.simples.kind !== "blocked" && primary.simples.kind !== "simples-vedado" && primary.simples.confidence === "review") {
    reviews.push("Anexo do Simples marcado para confirmação.");
  }
  if (primary.reforma.confidence === "review") reviews.push("Redução da reforma marcada para confirmação.");
  if (item.code === "7.02") {
    reviews.push("O subitem 7.02 é obra. Reparo avulso de instalação costuma ser o 14.01, no Anexo III.");
  }
  if (item.code === "16.02") {
    reviews.push("No MEI, motorista de aplicativo paga ISS e ICMS; mototáxi paga só ISS. O cálculo usa os dois.");
  }
  return {
    item,
    plainName: plainName(item.description),
    displayName: `${item.code} – ${item.description}`,
    issIncidence: primary.issIncidence,
    regulated: primary.regulated,
    council: ids.includes("arquiteto") && ids.includes("engenheiro") ? "CREA ou CAU" : primary.council,
    intellectual: primary.intellectual,
    simples: primary.simples,
    mei: primary.mei,
    reforma: primary.reforma,
    hospitalToggle: primary.hospitalToggle,
    issFixoCategory: primary.issFixoCategory,
    reviews,
    nanoQuarter: ids.includes("motorista-app") || ids.includes("motoboy"),
    cnaes: cnaesOf(ids),
    sourceProfessionId: primary.id,
  };
}

function generic(item: Lc116Item): ServiceProfile {
  const group = item.group;
  let simples: SimplesRule = anexo3Review(
    "Serviço não nomeado nos parágrafos do art. 18 da LC nº 123/2006. A regra geral do § 5º-F aponta o Anexo III, sem Fator R. Confirme no PGDAS.",
  );
  let intellectual = false;
  let regulated = false;
  let hospitalToggle = false;
  let issFixoCategory: Profession["issFixoCategory"] = "nao-superior";
  let reforma = noneReforma;
  let issIncidence = CAPUT;
  const reviews = ["Este subitem não tem ficha própria. O anexo é a regra geral e precisa de confirmação."];

  if (group === "1") {
    simples = fatorReview(
      "Serviço de informática. Elaboração de programas e páginas (art. 18, § 5º-D) e consultoria (§ 5º-I) usam Fator R. Confirme qual inciso é o do contrato.",
    );
    intellectual = true;
    issFixoCategory = "liberal";
  } else if (group === "4") {
    simples = fatorReview(
      "Serviço de saúde. Os itens nomeados no art. 18, §§ 5º-B e 5º-D, passam ao Anexo V se o Fator R ficar abaixo de 28%. Confirme o inciso.",
    );
    intellectual = true;
    regulated = true;
    issFixoCategory = "liberal";
    hospitalToggle = ["4.02", "4.03", "4.11", "4.18"].includes(item.code);
    reforma = {
      reduction: 0.6,
      basis: "LC nº 214/2025, art. 130: 60% se o serviço estiver no Anexo III da lei (NBS). Não conferido código a código. Vale para PF e PJ que fornecem o serviço.",
      confidence: "review",
    };
  } else if (group === "5") {
    simples = fatorReview("Medicina veterinária nomeada fica no art. 18, § 5º-I, II, com Fator R. Os demais subitens do item 5 pedem confirmação.");
    intellectual = true;
    issFixoCategory = "liberal";
  } else if (group === "6") {
    simples = anexo3Review("Cuidado pessoal não nomeado no art. 18. Regra geral do § 5º-F: Anexo III, sem Fator R.");
  } else if (group === "7" && ["7.02", "7.04", "7.05", "7.09", "7.17", "7.18"].includes(item.code)) {
    simples = anexo4Review("Obra e serviço congênere: art. 18, § 5º-C, I (Anexo IV, CPP por fora).");
    issIncidence = "Obra (subitens 7.02 e 7.05): ISS no local da execução, art. 3º, III e V.";
  } else if (group === "7" && ["7.10", "7.13"].includes(item.code)) {
    simples = anexo4Review("Limpeza, conservação ou dedetização tende ao art. 18, § 5º-C, VI (Anexo IV, CPP por fora). Confirme se é só manutenção pontual.");
  } else if (group === "7" && ["7.01", "7.03", "7.19", "7.20"].includes(item.code)) {
    simples = fatorReview("Serviço técnico de engenharia e afins: art. 18, § 5º-I, VI, com Fator R. Obra em si é o § 5º-C, I.");
    intellectual = true;
    regulated = true;
    issFixoCategory = "liberal";
  } else if (group === "8") {
    simples = anexo3Review("Ensino e curso: art. 18, § 5º-B, I, Anexo III sem Fator R, quando há estabelecimento de ensino. Aula avulsa: confirme.");
    intellectual = true;
    issFixoCategory = "liberal";
  } else if (group === "10") {
    simples = fatorReview("Intermediação: art. 18, § 5º-I, VII, com Fator R. Corretagem de seguros é exceção e fica no Anexo III (§ 5º-B, XVII).");
    intellectual = true;
    issFixoCategory = "liberal";
  } else if (group === "11" && (item.code === "11.02" || item.code === "11.03")) {
    simples = anexo4Review("Vigilância e escolta: art. 18, § 5º-C, VI (Anexo IV, CPP por fora).");
  } else if (group === "12" || group === "37") {
    simples = anexo3Review("Produção artística e espetáculo tendem ao art. 18, § 5º-B, XV (Anexo III, sem Fator R).");
    intellectual = true;
  } else if (group === "14") {
    simples = anexo3Review("Manutenção e reparo: art. 18, § 5º-B, IX (Anexo III, sem Fator R). Peça empregada na oficina pode ser ICMS.");
  } else if (group === "15") {
    simples = {
      kind: "simples-vedado",
      reason:
        "O item 15 descreve serviços do mercado financeiro. Instituição financeira não opta pelo Simples (LC nº 123/2006, art. 17). Se a atividade concreta for outra, o contador escolhe o anexo.",
    };
    intellectual = true;
    issFixoCategory = "liberal";
    reviews.push("Simples não foi calculado para este item.");
  } else if (group === "16") {
    simples = anexo3Review("Transporte municipal de passageiros: art. 18, § 5º-B, XIII (Anexo III). Confirme se o serviço é este ou o 16.02.");
  } else if (group === "17" && item.code !== "17.05" && item.code !== "17.11" && item.code !== "17.14" && item.code !== "17.19") {
    simples = fatorReview(
      "Apoio técnico, consultoria, perícia ou atividade intelectual: caminho usual do art. 18, § 5º-I, com Fator R. Advocacia (17.14) e contabilidade (17.19) têm regra própria.",
    );
    intellectual = true;
    issFixoCategory = "liberal";
  } else if (item.code === "29.01" || item.code === "38.01" || item.code === "30.01" || item.code === "32.01") {
    simples = fatorReview("Atividade intelectual técnica. Se não houver inciso específico, o art. 18, § 5º-I, XII, usa Fator R.");
    intellectual = true;
    regulated = item.code !== "32.01";
    issFixoCategory = "liberal";
    if (item.code === "29.01" || item.code === "38.01") {
      reforma = {
        reduction: 0.3,
        basis:
          item.code === "29.01"
            ? "Bibliotecário está no art. 127, V, da LC nº 214/2025. A redução vale se o serviço estiver vinculado à habilitação."
            : "Museólogo está no art. 127, XIV. A redução vale se o serviço estiver vinculado à habilitação.",
        confidence: "review",
      };
    }
    if (item.code === "30.01") {
      reforma = {
        reduction: 0.3,
        basis: "Biólogo e químico estão no art. 127 (VI e XV). O subitem mistura biotecnologia. Confirme se o serviço é da profissão listada.",
        confidence: "review",
      };
    }
  }

  return {
    item,
    plainName: plainName(item.description),
    displayName: `${item.code} – ${item.description}`,
    issIncidence,
    regulated,
    council: null,
    intellectual,
    simples,
    mei: noMei("Este subitem não foi ligado a uma ocupação do Anexo XI da Resolução CGSN nº 140/2018. Confira no Portal do Empreendedor antes de abrir MEI."),
    reforma,
    hospitalToggle,
    issFixoCategory,
    reviews,
    nanoQuarter: false,
    cnaes: [],
    sourceProfessionId: null,
  };
}

export function profileForService(code: string): ServiceProfile | undefined {
  const item = findLc116(code);
  if (!item) return undefined;
  const ids = PROFILES[code];
  if (ids?.length) return fromProfession(item, ids);
  return generic(item);
}

export function defaultServiceCode(): string {
  return "6.04";
}

export { LC116_ITEMS };
