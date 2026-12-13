// Ajudantes de interface usados pelas páginas

// Escapa texto vindo do banco antes de colocar no HTML
export function esc(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// 2026-12-09 -> 09/12/2026
export const dataBR = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

// 11987654321 -> (11) 9 8765-4321
export function telefoneBR(t) {
  const d = String(t || "").replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d[2]} ${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t || "";
}

export const numero = (n) => Number(n || 0).toLocaleString("pt-BR");

// Data de hoje no fuso do navegador, no formato AAAA-MM-DD
export function hoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function mensagem(el, texto, tipo = "erro") {
  el.innerHTML = texto ? `<div class="aviso aviso-${tipo}" role="status">${esc(texto)}</div>` : "";
}

export function pill(status) {
  const nomes = { entregue: "Entregue", agendada: "Agendada", cancelada: "Cancelada", ativa: "Ativa", inativa: "Inativa" };
  return `<span class="pill pill-${status}">${nomes[status] || esc(status)}</span>`;
}

export function debounce(fn, ms = 300) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
