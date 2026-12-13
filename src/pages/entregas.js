import { api, ehCoordenador } from "../api.js";
import { esc, dataBR, telefoneBR, pill, mensagem, hoje, debounce, numero } from "../ui.js";

// Listagem de entregas com filtros (WF04)
export function paginaEntregas(conteudo) {
  const h = hoje();
  conteudo.innerHTML = `
    <div class="cabecalho">
      <h1>Entregas de cestas</h1>
      <a class="btn btn-primario" href="#/entregas/nova">+ Nova entrega</a>
    </div>
    <form class="filtros" id="filtros">
      <label>De <input id="de" type="date" value="${h.slice(0, 8)}01"></label>
      <label>Até <input id="ate" type="date" value="${h}"></label>
      <label>Status
        <select id="status"><option value="">Todos</option><option value="entregue">Entregue</option><option value="agendada">Agendada</option><option value="cancelada">Cancelada</option></select>
      </label>
      <button class="btn btn-sec" type="submit">Filtrar</button>
    </form>
    <div id="msg"></div>
    <div id="resumo"></div>
    <div id="lista"></div>`;

  const ok = sessionStorage.getItem("gestordoa.ok");
  sessionStorage.removeItem("gestordoa.ok");
  if (ok) mensagem(conteudo.querySelector("#msg"), ok, "ok");

  async function carregar() {
    const f = conteudo.querySelector("#filtros");
    const lista = conteudo.querySelector("#lista");
    lista.innerHTML = '<p class="carregando">Carregando...</p>';
    try {
      const d = await api(`/entregas?de=${f.de.value}&ate=${f.ate.value}&status=${f.status.value}`);
      conteudo.querySelector("#resumo").innerHTML = `
        <div class="resumo"><strong>Resumo do período:</strong> ${d.resumo.entregues} cestas entregues ·
        ${d.resumo.familias} famílias · ${d.resumo.canceladas} canceladas</div>`;
      lista.innerHTML = d.itens.length ? `
        <table class="tabela">
          <thead><tr><th>Nº</th><th>Data</th><th>Família</th><th>Bairro</th><th class="num">Itens</th><th>Status</th><th></th></tr></thead>
          <tbody>${d.itens.map((e) => `
            <tr>
              <td data-rotulo="Nº">${String(e.id_entrega).padStart(4, "0")}</td>
              <td data-rotulo="Data">${dataBR(e.data_entrega)}</td>
              <td data-rotulo="Família"><strong>${esc(e.nome_responsavel)}</strong></td>
              <td data-rotulo="Bairro">${esc(e.bairro)}</td>
              <td data-rotulo="Itens" class="num">${e.qtd_itens}</td>
              <td data-rotulo="Status">${pill(e.status)}</td>
              <td><a class="link" href="#/entregas/${e.id_entrega}">Ver</a></td>
            </tr>`).join("")}
          </tbody>
        </table>` : '<p class="vazio">Nenhuma entrega no período.</p>';
    } catch (erro) {
      lista.innerHTML = "";
      mensagem(conteudo.querySelector("#msg"), erro.message);
    }
  }

  conteudo.querySelector("#filtros").addEventListener("submit", (e) => { e.preventDefault(); carregar(); });
  carregar();
}

// Detalhe de uma entrega, com cancelamento para a coordenação
export async function paginaEntregaDetalhe(conteudo, idEntrega) {
  conteudo.innerHTML = '<p class="carregando">Carregando...</p>';
  let e;
  try {
    e = await api(`/entregas/${idEntrega}`);
  } catch (erro) {
    conteudo.innerHTML = '<div id="msg"></div><a class="btn btn-sec" href="#/entregas">Voltar</a>';
    return mensagem(conteudo.querySelector("#msg"), erro.message);
  }
  const podeCancelar = ehCoordenador() && e.status !== "cancelada";
  conteudo.innerHTML = `
    <div class="cabecalho"><h1>Entrega nº ${String(e.id_entrega).padStart(4, "0")}</h1>${pill(e.status)}</div>
    <div id="msg"></div>
    <dl class="detalhes">
      <dt>Família</dt><dd>${esc(e.nome_responsavel)} · ${telefoneBR(e.telefone)} · ${esc(e.bairro)}</dd>
      <dt>Data da entrega</dt><dd>${dataBR(e.data_entrega)}</dd>
      <dt>Registrada por</dt><dd>${esc(e.registrado_por)}</dd>
      ${e.observacao ? `<dt>Observação</dt><dd>${esc(e.observacao)}</dd>` : ""}
    </dl>
    <h2>Alimentos da cesta</h2>
    <table class="tabela">
      <thead><tr><th>Alimento</th><th class="num">Quantidade</th><th>Unidade</th></tr></thead>
      <tbody>${e.itens.map((i) => `<tr><td data-rotulo="Alimento">${esc(i.nome)}</td><td data-rotulo="Quantidade" class="num">${numero(i.quantidade)}</td><td data-rotulo="Unidade">${i.unidade}</td></tr>`).join("")}</tbody>
    </table>
    <div class="acoes">
      <a class="btn btn-sec" href="#/entregas">Voltar</a>
      ${podeCancelar ? '<button class="btn btn-perigo" id="cancelar">Cancelar entrega</button>' : ""}
    </div>`;

  const botao = conteudo.querySelector("#cancelar");
  if (!botao) return;
  botao.addEventListener("click", async () => {
    // Primeiro clique pede confirmação; o segundo cancela
    if (!botao.dataset.confirmar) {
      botao.dataset.confirmar = "1";
      botao.textContent = "Confirmar cancelamento";
      mensagem(conteudo.querySelector("#msg"), "Os alimentos desta cesta voltarão para o estoque. Clique de novo para confirmar.", "info");
      return;
    }
    botao.disabled = true;
    try {
      await api(`/entregas/${idEntrega}/cancelar`, { method: "PATCH" });
      paginaEntregaDetalhe(conteudo, idEntrega);
    } catch (erro) {
      mensagem(conteudo.querySelector("#msg"), erro.message);
      botao.disabled = false;
    }
  });
}

// Registrar entrega de cesta (WF03 / UC02)
export async function paginaEntregaNova(conteudo) {
  const coord = ehCoordenador();
  conteudo.innerHTML = `
    <div class="cabecalho"><h1>Nova entrega de cesta</h1></div>
    <form class="formulario largo" novalidate>
      <div id="msg"></div>
      <div class="linha">
        <div class="busca-familia">
          <label for="busca">Família *</label>
          <input id="busca" type="search" autocomplete="off" placeholder="Buscar por nome ou telefone">
          <div id="resultados" class="resultados"></div>
          <div id="familia-escolhida"></div>
        </div>
        <div><label for="data">Data da entrega *</label><input id="data" type="date" value="${hoje()}" required></div>
      </div>
      <div id="aviso-mes"></div>
      <label>Alimentos da cesta *</label>
      <div class="linha add-item">
        <select id="alimento" aria-label="Alimento"><option value="">Selecionar alimento</option></select>
        <input id="qtd" type="number" min="1" placeholder="Qtd." aria-label="Quantidade">
        <button type="button" class="btn btn-sec" id="adicionar">Adicionar</button>
      </div>
      <div id="itens"></div>
      <label for="observacao">Observação</label>
      <input id="observacao" maxlength="255" placeholder="Opcional">
      <div class="acoes">
        <a class="btn btn-sec" href="#/entregas">Cancelar</a>
        <button class="btn btn-primario" type="submit">Registrar entrega</button>
      </div>
    </form>`;

  const form = conteudo.querySelector("form");
  const msg = conteudo.querySelector("#msg");
  let familia = null;
  let jaRecebeu = null;
  let alimentos = [];
  const itens = []; // { id_alimento, quantidade }

  try {
    alimentos = await api("/alimentos");
    form.alimento.innerHTML += alimentos.map((a) =>
      `<option value="${a.id_alimento}">${esc(a.nome)} (${a.unidade}) · estoque ${a.quantidade_estoque}${a.abaixo_minimo ? " ⚠" : ""}</option>`).join("");
  } catch (erro) {
    mensagem(msg, erro.message);
  }

  // Busca de família por nome ou telefone
  const resultados = conteudo.querySelector("#resultados");
  form.busca.addEventListener("input", debounce(async () => {
    const termo = form.busca.value.trim();
    if (termo.length < 2) return (resultados.innerHTML = "");
    let d;
    try {
      d = await api(`/familias?busca=${encodeURIComponent(termo)}&status=ativas`);
    } catch (erro) {
      return mensagem(msg, erro.message);
    }
    resultados.innerHTML = d.itens.length
      ? d.itens.slice(0, 6).map((f) => `<button type="button" data-id="${f.id_familia}">${esc(f.nome_responsavel)} — ${telefoneBR(f.telefone)}</button>`).join("")
      : `<p class="vazio">Nenhuma família ativa encontrada.${coord ? ' <a class="link" href="#/familias/nova">Cadastrar família</a>' : ""}</p>`;
    resultados._dados = d.itens;
  }));
  resultados.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-id]");
    if (!b) return;
    familia = resultados._dados.find((f) => f.id_familia === Number(b.dataset.id));
    resultados.innerHTML = "";
    form.busca.value = "";
    conteudo.querySelector("#familia-escolhida").innerHTML =
      `<div class="escolhida">${esc(familia.nome_responsavel)} · ${telefoneBR(familia.telefone)} · ${esc(familia.bairro)} · ${familia.qtd_pessoas} pessoa(s)</div>`;
    verificarMes();
  });
  form.data.addEventListener("change", verificarMes);

  // Avisa se a família já recebeu cesta no mês (RF5)
  async function verificarMes() {
    const area = conteudo.querySelector("#aviso-mes");
    jaRecebeu = null;
    area.innerHTML = "";
    if (!familia || !form.data.value) return;
    let v;
    try {
      v = await api(`/entregas/verificar?id_familia=${familia.id_familia}&data=${form.data.value}`);
    } catch (erro) {
      return mensagem(msg, erro.message);
    }
    if (!v.ja_recebeu) return;
    jaRecebeu = v.ultima;
    area.innerHTML = `<div class="aviso aviso-alerta">⚠ Esta família já recebeu cesta em ${dataBR(v.ultima.data_entrega)}.
      ${coord ? '<label class="confirmar"><input type="checkbox" id="confirmar"> Registrar outra cesta mesmo assim</label>'
              : "Só a coordenação pode registrar outra este mês."}</div>`;
  }

  function desenharItens() {
    const area = conteudo.querySelector("#itens");
    if (!itens.length) return (area.innerHTML = '<p class="vazio">Nenhum alimento adicionado.</p>');
    area.innerHTML = `
      <table class="tabela">
        <thead><tr><th>Alimento</th><th>Unid.</th><th class="num">Quantidade</th><th class="num">Em estoque</th><th></th></tr></thead>
        <tbody>${itens.map((i, n) => {
          const a = alimentos.find((x) => x.id_alimento === i.id_alimento);
          return `<tr><td data-rotulo="Alimento">${esc(a.nome)}</td><td data-rotulo="Unid.">${a.unidade}</td>
            <td data-rotulo="Quantidade" class="num">${i.quantidade}</td>
            <td data-rotulo="Em estoque" class="num">${a.quantidade_estoque}${a.abaixo_minimo ? " ⚠" : ""}</td>
            <td><button type="button" class="link" data-remover="${n}" aria-label="Remover">Remover</button></td></tr>`;
        }).join("")}</tbody>
      </table>`;
  }
  desenharItens();

  conteudo.querySelector("#adicionar").addEventListener("click", () => {
    const id = Number(form.alimento.value);
    const qtd = Number(form.qtd.value);
    const a = alimentos.find((x) => x.id_alimento === id);
    if (!a) return mensagem(msg, "Selecione um alimento.");
    if (!Number.isInteger(qtd) || qtd < 1) return mensagem(msg, "Informe uma quantidade inteira maior que zero.");
    const existente = itens.find((i) => i.id_alimento === id);
    const total = qtd + (existente?.quantidade || 0);
    if (total > a.quantidade_estoque) return mensagem(msg, `Estoque insuficiente de ${a.nome}: disponível ${a.quantidade_estoque} ${a.unidade}.`);
    if (existente) existente.quantidade = total; else itens.push({ id_alimento: id, quantidade: qtd });
    mensagem(msg, "");
    form.alimento.value = "";
    form.qtd.value = "";
    desenharItens();
  });
  conteudo.querySelector("#itens").addEventListener("click", (e) => {
    const b = e.target.closest("[data-remover]");
    if (b) { itens.splice(Number(b.dataset.remover), 1); desenharItens(); }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!familia) return mensagem(msg, "Escolha a família.");
    if (!form.data.value) return mensagem(msg, "Informe a data da entrega.");
    if (!itens.length) return mensagem(msg, "Adicione pelo menos um alimento à cesta.");
    const confirmar = conteudo.querySelector("#confirmar")?.checked === true;
    if (jaRecebeu && !confirmar) {
      return mensagem(msg, coord ? "Marque a confirmação para registrar outra cesta neste mês." : "Esta família já recebeu cesta neste mês.");
    }
    const botao = form.querySelector('button[type="submit"]');
    botao.disabled = true;
    try {
      const r = await api("/entregas", {
        method: "POST",
        body: { id_familia: familia.id_familia, data_entrega: form.data.value, observacao: form.observacao.value, itens, confirmar_repeticao: confirmar },
      });
      sessionStorage.setItem("gestordoa.ok", `Entrega nº ${String(r.id_entrega).padStart(4, "0")} registrada e estoque atualizado.`);
      location.hash = "#/entregas";
    } catch (erro) {
      mensagem(msg, erro.message);
      botao.disabled = false;
    }
  });
}
