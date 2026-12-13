import { Router } from "express";
import { pool } from "../db.js";
import { somenteCoordenador } from "../auth.js";
import { ErroValidacao, obrigatorio, inteiroPositivo, inteiroNaoNegativo, texto, id } from "../validacao.js";

const router = Router();
const UNIDADES = ["kg", "l", "un", "pct"];

// GET /api/alimentos/tipos
router.get("/tipos", async (req, res) => {
  const [tipos] = await pool.query("SELECT id_tipo, nome FROM tipo_alimento ORDER BY nome");
  res.json(tipos);
});

// GET /api/alimentos?busca=&tipo=
router.get("/", async (req, res) => {
  const filtros = ["a.ativo = TRUE"];
  const params = [];
  if (texto(req.query.busca)) {
    filtros.push("a.nome LIKE ?");
    params.push(`%${texto(req.query.busca)}%`);
  }
  if (Number(req.query.tipo)) {
    filtros.push("a.id_tipo = ?");
    params.push(Number(req.query.tipo));
  }
  const [itens] = await pool.query(
    `SELECT a.id_alimento, a.nome, a.unidade, a.quantidade_estoque, a.estoque_minimo,
            a.id_tipo, t.nome AS tipo,
            (a.quantidade_estoque < a.estoque_minimo) AS abaixo_minimo
       FROM alimento a JOIN tipo_alimento t ON t.id_tipo = a.id_tipo
      WHERE ${filtros.join(" AND ")}
      ORDER BY abaixo_minimo DESC, a.nome`,
    params,
  );
  res.json(itens.map((a) => ({ ...a, abaixo_minimo: Boolean(a.abaixo_minimo) })));
});

// POST /api/alimentos  (só coordenador)  { nome, id_tipo, unidade, estoque_minimo }
router.post("/", somenteCoordenador, async (req, res) => {
  const corpo = req.body || {};
  const nome = obrigatorio(corpo.nome, "nome");
  const idTipo = inteiroPositivo(corpo.id_tipo, "Tipo");
  const unidade = texto(corpo.unidade) || "un";
  if (!UNIDADES.includes(unidade)) throw new ErroValidacao("Unidade deve ser kg, l, un ou pct.");
  const minimo = inteiroNaoNegativo(corpo.estoque_minimo, "Estoque mínimo");

  const [r] = await pool.query(
    "INSERT INTO alimento (nome, id_tipo, unidade, estoque_minimo) VALUES (?, ?, ?, ?)",
    [nome, idTipo, unidade, minimo],
  );
  res.status(201).json({ id_alimento: r.insertId, nome, id_tipo: idTipo, unidade, estoque_minimo: minimo, quantidade_estoque: 0 });
});

// POST /api/alimentos/:id/entrada  { quantidade }  -> soma ao estoque (RF6)
router.post("/:id/entrada", async (req, res) => {
  const idAlimento = id(req.params.id);
  const quantidade = inteiroPositivo(req.body?.quantidade, "Quantidade");
  const [r] = await pool.query(
    "UPDATE alimento SET quantidade_estoque = quantidade_estoque + ? WHERE id_alimento = ? AND ativo = TRUE",
    [quantidade, idAlimento],
  );
  if (!r.affectedRows) throw new ErroValidacao("Alimento não encontrado.", 404);
  const [linhas] = await pool.query(
    "SELECT id_alimento, nome, unidade, quantidade_estoque, estoque_minimo FROM alimento WHERE id_alimento = ?",
    [idAlimento],
  );
  res.json(linhas[0]);
});

export default router;
