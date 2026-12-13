import "./style.css";
import { sessao, sair, ehCoordenador } from "./api.js";
import { esc } from "./ui.js";
import { paginaLogin } from "./pages/login.js";
import { paginaFamilias, paginaFamiliaForm } from "./pages/familias.js";
import { paginaEntregas, paginaEntregaNova, paginaEntregaDetalhe } from "./pages/entregas.js";
import { paginaAlimentos } from "./pages/alimentos.js";
import { paginaRelatorio } from "./pages/relatorio.js";

const app = document.querySelector("#app");

// Rotas: [padrão do hash, página, só coordenador?]
const ROTAS = [
  [/^#\/familias$/, paginaFamilias],
  [/^#\/familias\/nova$/, (c) => paginaFamiliaForm(c), true],
  [/^#\/familias\/(\d+)$/, (c, id) => paginaFamiliaForm(c, id), true],
  [/^#\/entregas$/, paginaEntregas],
  [/^#\/entregas\/nova$/, paginaEntregaNova],
  [/^#\/entregas\/(\d+)$/, (c, id) => paginaEntregaDetalhe(c, id)],
  [/^#\/alimentos$/, paginaAlimentos],
  [/^#\/relatorio$/, paginaRelatorio, true],
];

const MENU = [
  ["#/entregas", "Entregas"],
  ["#/familias", "Famílias"],
  ["#/alimentos", "Alimentos"],
  ["#/relatorio", "Relatório", true],
];

function layout() {
  const { usuario } = sessao();
  const coord = ehCoordenador();
  app.innerHTML = `
    <div class="app">
      <header class="topo">
        <button class="menu-botao" aria-label="Abrir menu" aria-expanded="false">☰</button>
        <span class="marca">GestorDoa</span>
      </header>
      <nav class="lateral">
        <div class="marca">GestorDoa</div>
        <div class="usuario">${esc(usuario.nome)}<small>${coord ? "Coordenação" : "Voluntário(a)"}</small></div>
        ${MENU.filter(([, , soCoord]) => !soCoord || coord).map(([href, nome]) => `<a href="${href}">${nome}</a>`).join("")}
        <button class="sair" type="button">Sair</button>
      </nav>
      <main class="conteudo" id="conteudo"></main>
    </div>`;
  app.querySelector(".sair").addEventListener("click", () => sair("Você saiu do sistema."));
  const lateral = app.querySelector(".lateral");
  const botao = app.querySelector(".menu-botao");
  botao.addEventListener("click", () => {
    const aberto = lateral.classList.toggle("aberta");
    botao.setAttribute("aria-expanded", String(aberto));
  });
  lateral.addEventListener("click", (e) => { if (e.target.closest("a")) lateral.classList.remove("aberta"); });
}

function rotear() {
  const hash = location.hash || "#/entregas";
  if (!sessao()?.token) {
    if (hash !== "#/login") location.hash = "#/login";
    else paginaLogin(app);
    return;
  }
  if (hash === "#/login") {
    location.hash = "#/entregas";
    return;
  }
  if (!app.querySelector("#conteudo")) layout();

  const conteudo = app.querySelector("#conteudo");
  app.querySelectorAll(".lateral a").forEach((a) => a.classList.toggle("ativo", hash.startsWith(a.getAttribute("href"))));

  for (const [padrao, pagina, soCoord] of ROTAS) {
    const achou = hash.match(padrao);
    if (!achou) continue;
    if (soCoord && !ehCoordenador()) {
      conteudo.innerHTML = '<div class="aviso aviso-erro">Apenas a coordenação pode acessar esta tela.</div>';
      return;
    }
    pagina(conteudo, achou[1]);
    window.scrollTo(0, 0);
    return;
  }
  location.hash = "#/entregas";
}

window.addEventListener("hashchange", rotear);
rotear();
