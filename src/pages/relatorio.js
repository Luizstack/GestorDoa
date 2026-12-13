import { api } from "../api.js";
import { esc, mensagem, numero, MESES } from "../ui.js";

// Relatório mensal (WF05 / UC03) — só coordenador
export function paginaRelatorio(conteudo) {
  const agora = new Date();
  // Padrão: mês anterior
  const ref = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
  const anos = [];
  for (let a = agora.getFullYear(); a >= agora.getFullYear() - 3; a--) anos.push(a);

  conteudo.innerHTML = `
    <div class="cabecalho"><h1>Relatório mensal</h1></div>
    <form class="filtros" id="filtros">
      <select id="mes" aria-label="Mês">${MESES.map((m, i) => `<option value="${i + 1}" ${i === ref.getMonth() ? "selected" : ""}>${m}</option>`).join("")}</select>
      <select id="ano" aria-label="Ano">${anos.map((a) => `<option ${a === ref.getFullYear() ? "selected" : ""}>${a}</option>`).join("")}</select>
      <button class="btn btn-primario" type="submit">Gerar</button>
    </form>
    <div id="msg"></div>
    <div id="resultado"></div>`;

  async function gerar() {
    const f = conteudo.querySelector("#filtros");
    const area = conteudo.querySelector("#resultado");
    mensagem(conteudo.querySelector("#msg"), "");
    try {
      const r = await api(`/relatorios/mensal?mes=${f.mes.value}&ano=${f.ano.value}`);
      if (!r.cestas) {
        area.innerHTML = '<p class="vazio">Nenhuma entrega registrada neste período.</p>';
        return;
      }
      const maior = Math.max(...r.por_tipo.map((t) => t.quantidade));
      area.innerHTML = `
        <h2>${MESES[r.mes - 1]} de ${r.ano}</h2>
        <div class="kpis">
          <div class="kpi"><span>Cestas entregues</span><strong>${numero(r.cestas)}</strong></div>
          <div class="kpi"><span>Famílias atendidas</span><strong>${numero(r.familias)}</strong></div>
          <div class="kpi"><span>Pessoas alcançadas</span><strong>${numero(r.pessoas)}</strong></div>
          <div class="kpi"><span>Itens distribuídos</span><strong>${numero(r.itens)}</strong></div>
        </div>
        <h2>Alimentos distribuídos por tipo</h2>
        <div class="barras">
          ${r.por_tipo.map((t) => `
            <div class="barra">
              <span class="barra-rotulo">${esc(t.tipo)}</span>
              <span class="barra-trilho"><span class="barra-valor" style="width:${(t.quantidade / maior) * 100}%"></span></span>
              <span class="barra-num">${numero(t.quantidade)}</span>
            </div>`).join("")}
        </div>
        <p class="nota">Quantidades somadas nas unidades de cada alimento (kg, l, un, pct). Só entram entregas com status Entregue.</p>`;
    } catch (erro) {
      area.innerHTML = "";
      mensagem(conteudo.querySelector("#msg"), erro.message);
    }
  }

  conteudo.querySelector("#filtros").addEventListener("submit", (e) => { e.preventDefault(); gerar(); });
  gerar();
}
