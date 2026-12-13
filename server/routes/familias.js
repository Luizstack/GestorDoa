import { Router } from "express";
import { pool } from "../db.js";
import { somenteCoordenador } from "../auth.js";
import { ErroValidacao, obrigatorio, inteiroPositivo, telefone, texto, id } from "../validacao.js";

const router = Router();
const POR_PAGINA = 20;

// GET /api/familias?busca=&status=ativas|inativas|todas&pagina=1
router.get("/", async (req, res) => {
  const busca = texto(req.query.busca);
  const status = texto(req.query.status) || "ativas";
  const pagina = Math.max(1, Number(req.query.pagina) || 1);

  const filtros = [];
  const params = [];
  if (status === "ativas") filtros.push("f.ativo = TRUE");
  if (status === "inativas") filtros.push("f.ativo = FALSE");
  if (busca) {
    const digitos = busca.replace(/\D/g, "");
    filtros.push(digitos ? "(f.nome_responsavel LIKE ? OR f.telefone LIKE ?)" : "f.nome_responsavel LIKE ?");
    params.push(`%${busca}%`);
    if (digitos) params.push(`%${digitos}%`);
  }
  const where = filtros.length ? `WHERE ${filtros.join(" AND ")}` : "";

  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM familia f ${where}`, params);
  const [itens] = await pool.query(
    `SELECT f.*,
            (SELECT MAX(e.data_entrega) FROM entrega e
              WHERE e.id_familia = f.id_familia AND e.status = 'entregue') AS ultima_entrega
       FROM familia f ${where}
      ORDER BY f.nome_responsavel
      LIMIT ? OFFSET ?`,
    [...params, POR_PAGINA, (pagina - 1) * POR_PAGINA],
  );
  res.json({ itens, total, pagina, por_pagina: POR_PAGINA });
});

router.get("/:id", async (req, res) => {
  const [linhas] = await pool.query("SELECT * FROM familia WHERE id_familia = ?", [id(req.params.id)]);
  if (!linhas[0]) throw new ErroValidacao("Família não encontrada.", 404);
  res.json(linhas[0]);
});

function lerFamilia(corpo) {
  return {
    nome_responsavel: obrigatorio(corpo.nome_responsavel, "nome do responsável"),
    telefone: telefone(corpo.telefone),
    bairro: obrigatorio(corpo.bairro, "bairro"),
    qtd_pessoas: inteiroPositivo(corpo.qtd_pessoas, "Pessoas na casa"),
  };
}

async function avisarTelefoneRepetido(tel, ignorarId = 0) {
  const [linhas] = await pool.query(
    "SELECT id_familia, nome_responsavel FROM familia WHERE telefone = ? AND id_familia <> ?",
    [tel, ignorarId],
  );
  if (linhas[0]) {
    throw new ErroValidacao(`Telefone já cadastrado para ${linhas[0].nome_responsavel}.`, 409, {
      id_familia: linhas[0].id_familia,
    });
  }
}

// POST /api/familias  (só coordenador)
router.post("/", somenteCoordenador, async (req, res) => {
  const f = lerFamilia(req.body || {});
  await avisarTelefoneRepetido(f.telefone);
  const [r] = await pool.query(
    "INSERT INTO familia (nome_responsavel, telefone, bairro, qtd_pessoas) VALUES (?, ?, ?, ?)",
    [f.nome_responsavel, f.telefone, f.bairro, f.qtd_pessoas],
  );
  const [linhas] = await pool.query("SELECT * FROM familia WHERE id_familia = ?", [r.insertId]);
  res.status(201).json(linhas[0]);
});

// PUT /api/familias/:id  (só coordenador)
router.put("/:id", somenteCoordenador, async (req, res) => {
  const idFamilia = id(req.params.id);
  const f = lerFamilia(req.body || {});
  const ativo = req.body?.ativo === undefined ? true : Boolean(req.body.ativo);
  await avisarTelefoneRepetido(f.telefone, idFamilia);
  const [r] = await pool.query(
    `UPDATE familia SET nome_responsavel = ?, telefone = ?, bairro = ?, qtd_pessoas = ?, ativo = ?
      WHERE id_familia = ?`,
    [f.nome_responsavel, f.telefone, f.bairro, f.qtd_pessoas, ativo, idFamilia],
  );
  if (!r.affectedRows) throw new ErroValidacao("Família não encontrada.", 404);
  const [linhas] = await pool.query("SELECT * FROM familia WHERE id_familia = ?", [idFamilia]);
  res.json(linhas[0]);
});

export default router;
