// Comunicação com a API e sessão do usuário (token guardado no navegador)
const CHAVE = "gestordoa.sessao";

export function sessao() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE));
  } catch {
    return null;
  }
}

export function salvarSessao(dados) {
  localStorage.setItem(CHAVE, JSON.stringify(dados));
}

export function sair(mensagem) {
  localStorage.removeItem(CHAVE);
  if (mensagem) sessionStorage.setItem("gestordoa.aviso", mensagem);
  location.hash = "#/login";
}

export const ehCoordenador = () => sessao()?.usuario?.perfil === "coordenador";

export class ErroApi extends Error {
  constructor(status, dados) {
    super(dados?.erro || `Erro ${status}`);
    this.status = status;
    this.dados = dados || {};
  }
}

// api("/familias"), api("/familias", { method: "POST", body: {...} })
export async function api(caminho, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = sessao()?.token;
  if (token) headers.Authorization = `Bearer ${token}`;

  let resposta;
  try {
    resposta = await fetch(`/api${caminho}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ErroApi(0, { erro: "Não foi possível falar com a API. Ela está rodando (npm run api)?" });
  }
  const dados = await resposta.json().catch(() => ({}));

  // Token ausente, inválido ou expirado: volta para o login com a mensagem da API
  if (resposta.status === 401 && caminho !== "/auth/login") {
    sair(dados.erro || "Sua sessão expirou. Entre novamente.");
    throw new ErroApi(401, dados);
  }
  if (!resposta.ok) throw new ErroApi(resposta.status, dados);
  return dados;
}
