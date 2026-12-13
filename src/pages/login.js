import { api, salvarSessao } from "../api.js";
import { mensagem } from "../ui.js";

export function paginaLogin(raiz) {
  const aviso = sessionStorage.getItem("gestordoa.aviso");
  sessionStorage.removeItem("gestordoa.aviso");

  raiz.innerHTML = `
    <main class="login">
      <form class="login-card" novalidate>
        <div class="marca">GestorDoa</div>
        <p class="login-sub">Associação Mesa Solidária</p>
        <div id="msg"></div>
        <label for="email">E-mail *</label>
        <input id="email" type="email" autocomplete="username" required placeholder="usuario@mesasolidaria.org">
        <label for="senha">Senha *</label>
        <input id="senha" type="password" autocomplete="current-password" required>
        <button class="btn btn-primario btn-largo" type="submit">Entrar</button>
        <p class="login-ajuda">Esqueceu a senha? Fale com a coordenação.</p>
      </form>
    </main>`;

  const form = raiz.querySelector("form");
  const msg = raiz.querySelector("#msg");
  if (aviso) mensagem(msg, aviso, "info");
  raiz.querySelector("#email").focus();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = form.email.value.trim();
    const senha = form.senha.value;
    if (!email || !senha) return mensagem(msg, "Preencha e-mail e senha.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return mensagem(msg, "Informe um e-mail válido.");

    const botao = form.querySelector("button");
    botao.disabled = true;
    try {
      const dados = await api("/auth/login", { method: "POST", body: { email, senha } });
      salvarSessao(dados);
      location.hash = "#/entregas";
    } catch (erro) {
      mensagem(msg, erro.message);
      botao.disabled = false;
    }
  });
}
