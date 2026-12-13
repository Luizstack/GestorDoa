import { api, ehCoordenador } from "../api.js";
import { esc, mensagem, numero } from "../ui.js";

// Alimentos e estoque (WF07 / UC04)
export async function paginaAlimentos(conteudo) {
  const coord = ehCoordenador();
  conteudo.innerHTML = `
    <div class="cabecalho"><h1>Alimentos em estoque</h1></div>
    <div id="msg"></div>
    <div id="alerta"></div>
    <div class="filtros">
      <input id="busca" type="search" placeholder="Buscar alimento" aria-label="Buscar alimento">
      <select id="tipo" aria-label="Tipo"><option value="">Todos os tipos</option></select>
    </div>
    <div id="lista"></div>
    <div class="paineis">
      <form class="painel" id="form-entrada" novalidate>
        <h2>Registrar entrada de doação</h2>
        <div class="linha">
          <div><label for="entrada-alimento">Alimento *</label><select id="entrada-alimento"></select></div>
          <div><label for="entrada-qtd">Quantidade *</label><input id="entrada-qtd" type="number" min="1"></div>
        </div>
        <button class="btn btn-primario" type="submit">Somar ao estoque</button>
      </form>
      ${coord ? `
      <form class="painel" id="form-novo" novalidate>
        <h2>Cadastrar novo alimento</h2>
        <label for="novo-nome">Nome *</label><input id="novo-nome" maxlength="150">
        <div class="linha">
          <div><label for="novo-tipo">Tipo *</label><select id="novo-tipo"></select></div>
          <div><label for="novo-unidade">Unidade *</label>
            <select id="novo-unidade"><option value="kg">kg</option><option value="l">l</option><option value="un" selected>un</option><option value="pct">pct</option></select></div>
          <div><label for="novo-minimo">Estoque mínimo</label><input id="novo-minimo" type="number" min="0" value="0"></div>
        </div>
        <button class="btn btn-sec" type="submit">Cadastrar alimento</button>
      </form>` : ""}
    </div>`;

  const msg = conteudo.querySelector("#msg");
  let alimentos = [];

  try {
    const tipos = await api("/alimentos/tipos");
    const opcoes = tipos.map((t) => `<option value="${t.id_tipo}">${esc(t.nome)}</option>`).join("");
    conteudo.querySelector("#tipo").innerHTML += opcoes;
    if (coord) conteudo.querySelector("#novo-tipo").innerHTML = opcoes;
  } catch (erro) {
    mensagem(msg, erro.message);
  }

  async function carregar() {
    const busca = conteudo.querySelector("#busca").value.trim();
    const tipo = conteudo.querySelector("#tipo").value;
    try {
      const todos = await api("/alimentos");
      alimentos = await api(`/alimentos?busca=${encodeURIComponent(busca)}&tipo=${tipo}`);
      const baixos = todos.filter((a) => a.abaixo_minimo);
      conteudo.querySelector("#alerta").innerHTML = baixos.length
        ? `<div class="aviso aviso-alerta">⚠ ${baixos.length} alimento(s) abaixo do estoque mínimo: ${baixos.map((a) => esc(a.nome)).join(", ")}</div>`
        : "";
      const sel = conteudo.querySelector("#entrada-alimento");
      const atual = sel.value;
      sel.innerHTML = '<option value="">Selecionar</option>' +
        todos.map((a) => `<option value="${a.id_alimento}">${esc(a.nome)} (${a.unidade})</option>`).join("");
      sel.value = atual;
      conteudo.querySelector("#lista").innerHTML = alimentos.length ? `
        <table class="tabela">
          <thead><tr><th>Alimento</th><th>Tipo</th><th>Unid.</th><th class="num">Em estoque</th><th class="num">Mínimo</th><th>Alerta</th></tr></thead>
          <tbody>${alimentos.map((a) => `
            <tr class="${a.abaixo_minimo ? "linha-alerta" : ""}">
              <td data-rotulo="Alimento"><strong>${esc(a.nome)}</strong></td>
              <td data-rotulo="Tipo">${esc(a.tipo)}</td>
              <td data-rotulo="Unid.">${a.unidade}</td>
              <td data-rotulo="Em estoque" class="num">${numero(a.quantidade_estoque)}</td>
              <td data-rotulo="Mínimo" class="num">${numero(a.estoque_minimo)}</td>
              <td data-rotulo="Alerta">${a.abaixo_minimo ? "⚠ abaixo do mínimo" : "—"}</td>
            </tr>`).join("")}
          </tbody>
        </table>` : '<p class="vazio">Nenhum alimento encontrado.</p>';
    } catch (erro) {
      mensagem(msg, erro.message);
    }
  }

  let espera;
  conteudo.querySelector("#busca").addEventListener("input", () => { clearTimeout(espera); espera = setTimeout(carregar, 300); });
  conteudo.querySelector("#tipo").addEventListener("change", carregar);

  conteudo.querySelector("#form-entrada").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = Number(conteudo.querySelector("#entrada-alimento").value);
    const qtd = Number(conteudo.querySelector("#entrada-qtd").value);
    if (!id) return mensagem(msg, "Selecione o alimento recebido.");
    if (!Number.isInteger(qtd) || qtd < 1) return mensagem(msg, "A quantidade deve ser um número inteiro maior que zero.");
    try {
      const a = await api(`/alimentos/${id}/entrada`, { method: "POST", body: { quantidade: qtd } });
      mensagem(msg, `Entrada registrada: ${a.nome} agora tem ${numero(a.quantidade_estoque)} ${a.unidade} em estoque.`, "ok");
      conteudo.querySelector("#entrada-qtd").value = "";
      carregar();
    } catch (erro) {
      mensagem(msg, erro.message);
    }
  });

  conteudo.querySelector("#form-novo")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nome = conteudo.querySelector("#novo-nome").value.trim();
    if (!nome) return mensagem(msg, "Informe o nome do alimento.");
    try {
      await api("/alimentos", {
        method: "POST",
        body: {
          nome,
          id_tipo: Number(conteudo.querySelector("#novo-tipo").value),
          unidade: conteudo.querySelector("#novo-unidade").value,
          estoque_minimo: Number(conteudo.querySelector("#novo-minimo").value || 0),
        },
      });
      mensagem(msg, `${nome} cadastrado. Registre a entrada para somar ao estoque.`, "ok");
      conteudo.querySelector("#novo-nome").value = "";
      carregar();
    } catch (erro) {
      mensagem(msg, erro.status === 409 ? "Esse alimento já está cadastrado nessa unidade." : erro.message);
    }
  });

  carregar();
}
