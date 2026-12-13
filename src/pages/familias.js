import { api, ehCoordenador } from "../api.js";
import { esc, dataBR, telefoneBR, pill, mensagem, debounce } from "../ui.js";

// Listagem de famílias com busca (WF02)
export function paginaFamilias(conteudo) {
  const coord = ehCoordenador();
  conteudo.innerHTML = `
    <div class="cabecalho">
      <h1>Famílias atendidas</h1>
      ${coord ? '<a class="btn btn-primario" href="#/familias/nova">+ Nova família</a>' : ""}
    </div>
    <div class="filtros">
      <input id="busca" type="search" placeholder="Buscar por nome do responsável ou telefone" aria-label="Buscar">
      <select id="status" aria-label="Status">
        <option value="ativas">Ativas</option><option value="inativas">Inativas</option><option value="todas">Todas</option>
      </select>
    </div>
    <div id="msg"></div>
    <div id="lista"></div>
    <div id="paginacao" class="paginacao"></div>`;

  let pagina = 1;
  const lista = conteudo.querySelector("#lista");

  async function carregar() {
    const busca = conteudo.querySelector("#busca").value.trim();
    const status = conteudo.querySelector("#status").value;
    lista.innerHTML = '<p class="carregando">Carregando...</p>';
    try {
      const d = await api(`/familias?busca=${encodeURIComponent(busca)}&status=${status}&pagina=${pagina}`);
      if (!d.itens.length) {
        lista.innerHTML = '<p class="vazio">Nenhuma família encontrada.</p>';
      } else {
        lista.innerHTML = `
          <table class="tabela">
            <thead><tr><th>Responsável</th><th>Telefone</th><th>Bairro</th><th class="num">Pessoas</th><th>Última cesta</th><th>Status</th>${coord ? "<th></th>" : ""}</tr></thead>
            <tbody>${d.itens.map((f) => `
              <tr>
                <td data-rotulo="Responsável"><strong>${esc(f.nome_responsavel)}</strong></td>
                <td data-rotulo="Telefone">${telefoneBR(f.telefone)}</td>
                <td data-rotulo="Bairro">${esc(f.bairro)}</td>
                <td data-rotulo="Pessoas" class="num">${f.qtd_pessoas}</td>
                <td data-rotulo="Última cesta">${dataBR(f.ultima_entrega)}</td>
                <td data-rotulo="Status">${pill(f.ativo ? "ativa" : "inativa")}</td>
                ${coord ? `<td><a class="link" href="#/familias/${f.id_familia}">Editar</a></td>` : ""}
              </tr>`).join("")}
            </tbody>
          </table>`;
      }
      const paginas = Math.max(1, Math.ceil(d.total / d.por_pagina));
      conteudo.querySelector("#paginacao").innerHTML = `
        <span>${d.total} família(s)</span>
        <span>
          <button class="btn btn-sec" data-ir="-1" ${pagina <= 1 ? "disabled" : ""}>‹ Anterior</button>
          Página ${pagina} de ${paginas}
          <button class="btn btn-sec" data-ir="1" ${pagina >= paginas ? "disabled" : ""}>Próxima ›</button>
        </span>`;
    } catch (erro) {
      lista.innerHTML = "";
      mensagem(conteudo.querySelector("#msg"), erro.message);
    }
  }

  conteudo.querySelector("#busca").addEventListener("input", debounce(() => { pagina = 1; carregar(); }));
  conteudo.querySelector("#status").addEventListener("change", () => { pagina = 1; carregar(); });
  conteudo.querySelector("#paginacao").addEventListener("click", (e) => {
    const ir = e.target.closest("[data-ir]");
    if (ir) { pagina += Number(ir.dataset.ir); carregar(); }
  });
  carregar();
}

// Cadastro e edição de família (WF06) — só coordenador
export async function paginaFamiliaForm(conteudo, idFamilia) {
  const editando = Boolean(idFamilia);
  conteudo.innerHTML = `
    <div class="cabecalho"><h1>${editando ? "Editar família" : "Nova família"}</h1></div>
    <form class="formulario" novalidate>
      <div id="msg"></div>
      <label for="nome_responsavel">Nome do responsável *</label>
      <input id="nome_responsavel" required maxlength="150" placeholder="Nome de quem retira a cesta">
      <div class="linha">
        <div><label for="telefone">Telefone *</label><input id="telefone" type="tel" inputmode="numeric" required placeholder="(11) 9 0000-0000"></div>
        <div><label for="bairro">Bairro *</label><input id="bairro" required maxlength="80" list="bairros"></div>
      </div>
      <datalist id="bairros"><option>Itaquera</option><option>Guaianases</option><option>Cidade Tiradentes</option><option>José Bonifácio</option></datalist>
      <div class="linha">
        <div><label for="qtd_pessoas">Pessoas na casa *</label><input id="qtd_pessoas" type="number" min="1" value="1" required></div>
        <div id="campo-ativo" ${editando ? "" : "hidden"}><label><input id="ativo" type="checkbox" checked> Família ativa</label></div>
      </div>
      <p class="nota">Não pedimos CPF nem endereço: a cesta é retirada na sede (LGPD).</p>
      <div class="acoes">
        <a class="btn btn-sec" href="#/familias">Cancelar</a>
        <button class="btn btn-primario" type="submit">Salvar família</button>
      </div>
    </form>`;

  const form = conteudo.querySelector("form");
  const msg = conteudo.querySelector("#msg");

  if (editando) {
    try {
      const f = await api(`/familias/${idFamilia}`);
      form.nome_responsavel.value = f.nome_responsavel;
      form.telefone.value = telefoneBR(f.telefone);
      form.bairro.value = f.bairro;
      form.qtd_pessoas.value = f.qtd_pessoas;
      form.ativo.checked = Boolean(f.ativo);
    } catch (erro) {
      return mensagem(msg, erro.message);
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    form.querySelectorAll(".invalido").forEach((el) => el.classList.remove("invalido"));
    const vazios = ["nome_responsavel", "telefone", "bairro"].filter((c) => !form[c].value.trim());
    const pessoas = Number(form.qtd_pessoas.value);
    if (!Number.isInteger(pessoas) || pessoas < 1) vazios.push("qtd_pessoas");
    if (vazios.length) {
      vazios.forEach((c) => form[c].classList.add("invalido"));
      return mensagem(msg, "Preencha os campos destacados. Pessoas na casa deve ser 1 ou mais.");
    }

    const corpo = {
      nome_responsavel: form.nome_responsavel.value.trim(),
      telefone: form.telefone.value,
      bairro: form.bairro.value.trim(),
      qtd_pessoas: pessoas,
      ativo: form.ativo.checked,
    };
    try {
      await api(editando ? `/familias/${idFamilia}` : "/familias", { method: editando ? "PUT" : "POST", body: corpo });
      sessionStorage.setItem("gestordoa.ok", editando ? "Família atualizada." : "Família cadastrada.");
      location.hash = "#/familias";
    } catch (erro) {
      if (erro.status === 409 && erro.dados.id_familia) {
        form.telefone.classList.add("invalido");
        msg.innerHTML = `<div class="aviso aviso-erro">${esc(erro.message)} <a class="link" href="#/familias/${erro.dados.id_familia}">Abrir cadastro existente</a></div>`;
      } else {
        mensagem(msg, erro.message);
      }
    }
  });
}
