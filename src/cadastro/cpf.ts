export function digitosCpf(valor: string): string {
  return valor.replace(/\D/g, "").slice(0, 11);
}

export function mascararCpf(valor: string): string {
  const digitos = digitosCpf(valor);
  if (digitos.length <= 3) return digitos;
  if (digitos.length <= 6) return `${digitos.slice(0, 3)}.${digitos.slice(3)}`;
  if (digitos.length <= 9) return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6)}`;
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
}

function digito(base: string): number {
  let soma = 0;
  for (let indice = 0; indice < base.length; indice += 1) {
    soma += Number(base[indice]) * (base.length + 1 - indice);
  }
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

/** Confere os dois dígitos verificadores. Sequências repetidas não passam. */
export function cpfValido(valor: string): boolean {
  const cpf = digitosCpf(valor);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  return digito(cpf.slice(0, 9)) === Number(cpf[9]) && digito(cpf.slice(0, 10)) === Number(cpf[10]);
}
