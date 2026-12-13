import { Router } from "express";
import { pool } from "../db.js";
import { ErroValidacao } from "../validacao.js";

const router = Router();

// GET /api/relatorios/mensal?mes=11&ano=2026  (só coordenador, RF9)
router.get("/mensal", async (req, res) => {
  const mes = Number(req.query.mes);
  const ano = Number(req.query.ano);
  if (!Number.isInteger(mes) || mes < 1 || mes > 12 || !Number.isInteger(ano) || ano < 2000) {
    throw new ErroValidacao("Informe mês (1 a 12) e ano válidos.");
  }
  const inicio = `${ano}-${String(mes).padStart(2, "0")}-01`;
  const periodo = "e.status = 'entregue' AND e.data_entrega >= ? AND e.data_entrega < DATE_ADD(?, INTERVAL 1 MONTH)";

  const [[totais]] = await pool.query(
    `SELECT COUNT(*) AS cestas, COUNT(DISTINCT e.id_familia) AS familias FROM entrega e WHERE ${periodo}`,
    [inicio, inicio],
  );
  const [[pessoas]] = await pool.query(
    `SELECT COALESCE(SUM(f.qtd_pessoas), 0) AS pessoas FROM familia f
      WHERE f.id_familia IN (SELECT e.id_familia FROM entrega e WHERE ${periodo})`,
    [inicio, inicio],
  );
  const [porTipo] = await pool.query(
    `SELECT t.nome AS tipo, SUM(ea.quantidade) AS quantidade
       FROM entrega e
       JOIN entrega_alimento ea ON ea.id_entrega = e.id_entrega
       JOIN alimento a ON a.id_alimento = ea.id_alimento
       JOIN tipo_alimento t ON t.id_tipo = a.id_tipo
      WHERE ${periodo}
      GROUP BY t.id_tipo
      ORDER BY quantidade DESC`,
    [inicio, inicio],
  );
  const tipos = porTipo.map((t) => ({ tipo: t.tipo, quantidade: Number(t.quantidade) }));
  res.json({
    mes, ano,
    cestas: totais.cestas,
    familias: totais.familias,
    pessoas: Number(pessoas.pessoas),
    itens: tipos.reduce((s, t) => s + t.quantidade, 0),
    por_tipo: tipos,
  });
});

export default router;
