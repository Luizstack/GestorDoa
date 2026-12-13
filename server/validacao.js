// Pequenos ajudantes de validação usados pelas rotas
export class ErroValidacao extends Error {
  constructor(mensagem, status = 400, extra = {}) {
    super(mensagem);
    this.status = status;
    this.extra = extra;
  }
}

export const texto = (valor) => String(valor ?? "").trim();

export function obrigatorio(valor, campo) {
  const v = texto(valor);
  if (!v) throw new ErroValidacao(`O campo ${campo} é obrigatório.`);
  return v;
}

export function inteiroPositivo(valor, campo) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1) throw new ErroValidacao(`${campo} deve ser um número inteiro maior que zero.`);
  return n;
}

export function inteiroNaoNegativo(valor, campo) {
  const n = Number(valor ?? 0);
  if (!Number.isInteger(n) || n < 0) throw new ErroValidacao(`${campo} deve ser um número inteiro maior ou igual a zero.`);
  return n;
}

export function data(valor, campo) {
  const v = texto(valor);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) {
    throw new ErroValidacao(`${campo} deve ser uma data válida (AAAA-MM-DD).`);
  }
  return v;
}

// Guarda o telefone só com dígitos: (11) 9 8765-4321 -> 11987654321
export function telefone(valor) {
  const digitos = texto(valor).replace(/\D/g, "");
  if (digitos.length < 10 || digitos.length > 11) {
    throw new ErroValidacao("Telefone deve ter DDD e 8 ou 9 dígitos.");
  }
  return digitos;
}

export function id(valor) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1) throw new ErroValidacao("Identificador inválido.", 404);
  return n;
}
