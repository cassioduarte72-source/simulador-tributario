/**
 * DDDs em uso no Brasil (Anatel). 55 é Rio Grande do Sul e também o DDI do país:
 * o DDI só é removido quando o número colado tem mais de 11 dígitos.
 */
const DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47,
  48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87,
  88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

export function digitosWhatsapp(bruto: string): string {
  const digitos = bruto.replace(/\D/g, "");
  if (digitos.startsWith("55") && digitos.length > 11) return digitos.slice(2, 13);
  return digitos.slice(0, 11);
}

export function mascararWhatsapp(bruto: string): string {
  const digitos = digitosWhatsapp(bruto);
  if (!digitos) return "";
  if (digitos.length < 3) return `(${digitos}`;
  const ddd = digitos.slice(0, 2);
  const resto = digitos.slice(2);
  const corte = resto.startsWith("9") ? 5 : 4;
  if (resto.length <= corte) return `(${ddd}) ${resto}`;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte, corte + 4)}`;
}

/** Mensagem de erro, ou null quando o celular é válido. */
export function validarWhatsapp(bruto: string): string | null {
  const digitos = digitosWhatsapp(bruto);
  if (!digitos) return "Informe o WhatsApp com DDD.";
  if (digitos.length < 11) return "Falta dígito. Use DDD e o 9 do celular. Ex.: (71) 99999-9999.";
  const ddd = Number(digitos.slice(0, 2));
  if (!DDDS.has(ddd)) return "Esse DDD não existe no Brasil.";
  if (digitos[2] !== "9") return "WhatsApp precisa ser celular, com o 9 depois do DDD.";
  return null;
}

export function whatsappE164(bruto: string): string | null {
  if (validarWhatsapp(bruto)) return null;
  return `+55${digitosWhatsapp(bruto)}`;
}
