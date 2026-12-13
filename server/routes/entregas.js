import { Router } from "express";
import { pool } from "../db.js";
import { somenteCoordenador } from "../auth.js";
import { ErroValidacao, inteiroPositivo, data, texto, id } from "../validacao.js";

const router = Router();

// Última entrega (não cancelada) da família no mesmo mês da data informada
async function entregaNoMes(conexao, idFamilia, dataEntrega) {
  const [linhas] = await conexao.query(
    `SELECT id_entrega, data_entrega FROM entrega
      WHERE id_familia = ? AND status <> 'cancelada'
        AND YEAR(data_entrega) = YEAR(?) AND MONTH(data_entrega) = MONTH(?)
      ORDER BY data_entrega DESC LIMIT 1`,
    [idFamilia, dataEntrega, dataEntrega],
  );
  return linhas[0] || null;
}

// GET /api/entregas?de=AAAA-MM-DD&ate=AAAA-MM-DD&status=
router.get("/", async (req, res) => {
  const filtros = [];
  const params = [];
  if (texto(req.query.de)) { filtros.push("e.data_entrega >= ?"); params.push(data(req.query.de, "De")); }
  if (texto(req.query.ate)) { filtros.push("e.data_entrega <= ?"); params.push(data(req.query.ate, "Até")); }
  const status = texto(req.query.status);
  if (["agendada", "entregue", "cancelada"].includes(status)) { filtros.push("e.status = ?"); params.push(status); }
  const where = filtros.length ? `WHERE ${filtros.join(" AND ")}` : "";

  const [itens] = await pool.query(
    `SELECT e.id_entrega, e.data_entrega, e.status, e.observacao,
            f.id_familia, f.nome_responsavel, f.bairro, u.nome AS registrado_por,
            COUNT(ea.id_alimento) AS qtd_itens
       FROM entrega e
       JOIN familia f ON f.id_familia = e.id_familia
       JOIN usuario u ON u.id_usuario = e.id_usuario
       LEFT JOIN entrega_alimento ea ON ea.id_entrega = e.id_entrega
       ${where}
      GROUP BY e.id_entrega
      ORDER BY e.data_entrega DESC, e.id_entrega DESC`,
    params,
  );
  const entregues = itens.filter((e) => e.status === "entregue");
  res.json({
    itens,
    resumo: {
      entregues: entregues.length,
      familias: new Set(entregues.map((e) => e.id_familia)).size,
      canceladas: itens.filter((e) => e.status === "cancelada").length,
    },
  });
});

// GET /api/entregas/verificar?id_familia=&data=  -> aviso de entrega no mês (RF5)
router.get("/verificar", async (req, res) => {
  const ultima = await entregaNoMes(pool, id(req.query.id_familia), data(req.query.data, "Data"));
  res.json({ ja_recebeu: Boolean(ultima), ultima });
});

// GET /api/entregas/:id  -> entrega com os alimentos da cesta
router.get("/:id", async (req, res) => {
  const idEntrega = id(req.params.id);
  const [linhas] = await pool.query(
    `SELECT e.*, f.nome_responsavel, f.telefone, f.bairro, u.nome AS registrado_por
       FROM entrega e
       JOIN familia f ON f.id_familia = e.id_familia
       JOIN usuario u ON u.id_usuario = e.id_usuario
      WHERE e.id_entrega = ?`,
    [idEntrega],
  );
  if (!linhas[0]) throw new ErroValidacao("Entrega não encontrada.", 404);
  const [itens] = await pool.query(
    `SELECT ea.id_alimento, a.nome, a.unidade, ea.quantidade
       FROM entrega_alimento ea JOIN alimento a ON a.id_alimento = ea.id_alimento
      WHERE ea.id_entrega = ? ORDER BY a.nome`,
    [idEntrega],
  );
  res.json({ ...linhas[0], itens });
});

// POST /api/entregas  { id_familia, data_entrega, observacao, itens: [{ id_alimento, quantidade }], confirmar_repeticao }
router.post("/", async (req, res) => {
  const corpo = req.body || {};
  const idFamilia = inteiroPositivo(corpo.id_familia, "Família");
  const dataEntrega = data(corpo.data_entrega, "Data da entrega");
  const observacao = texto(corpo.observacao).slice(0, 255) || null;

  if (!Array.isArray(corpo.itens) || corpo.itens.length === 0) {
    throw new ErroValidacao("Adicione pelo menos um alimento à cesta.");
  }
  const itens = corpo.itens.map((i) => ({
    id_alimento: inteiroPositivo(i.id_alimento, "Alimento"),
    quantidade: inteiroPositivo(i.quantidade, "Quantidade"),
  }));
  if (new Set(itens.map((i) => i.id_alimento)).size !== itens.length) {
    throw new ErroValidacao("O mesmo alimento aparece duas vezes na cesta.");
  }

  const conexao = await pool.getConnection();
  try {
    await conexao.beginTransaction();

    const [familias] = await conexao.query("SELECT ativo FROM familia WHERE id_familia = ?", [idFamilia]);
    if (!familias[0]) throw new ErroValidacao("Família não encontrada.", 404);
    if (!familias[0].ativo) throw new ErroValidacao("Esta família está inativa.");

    // Uma cesta por família por mês; só a coordenação pode liberar outra
    const ultima = await entregaNoMes(conexao, idFamilia, dataEntrega);
    if (ultima && !(req.usuario.perfil === "coordenador" && corpo.confirmar_repeticao === true)) {
      throw new ErroValidacao(
        `Esta família já recebeu cesta em ${ultima.data_entrega.split("-").reverse().join("/")}.` +
          (req.usuario.perfil === "coordenador" ? " Confirme para registrar outra." : " Só a coordenação pode registrar outra este mês."),
        409,
        { codigo: "ENTREGA_NO_MES", ultima },
      );
    }

    // Trava as linhas dos alimentos para conferir e baixar o estoque com segurança
    const [estoque] = await conexao.query(
      "SELECT id_alimento, nome, unidade, quantidade_estoque FROM alimento WHERE id_alimento IN (?) AND ativo = TRUE FOR UPDATE",
      [itens.map((i) => i.id_alimento)],
    );
    const porId = new Map(estoque.map((a) => [a.id_alimento, a]));
    for (const item of itens) {
      const alimento = porId.get(item.id_alimento);
      if (!alimento) throw new ErroValidacao("Um dos alimentos não foi encontrado.");
      if (item.quantidade > alimento.quantidade_estoque) {
        throw new ErroValidacao(
          `Estoque insuficiente de ${alimento.nome}: disponível ${alimento.quantidade_estoque} ${alimento.unidade}.`,
          400,
          { id_alimento: alimento.id_alimento, disponivel: alimento.quantidade_estoque },
        );
      }
    }

    const [r] = await conexao.query(
      "INSERT INTO entrega (id_familia, id_usuario, data_entrega, status, observacao) VALUES (?, ?, ?, 'entregue', ?)",
      [idFamilia, req.usuario.id, dataEntrega, observacao],
    );
    for (const item of itens) {
      await conexao.query("INSERT INTO entrega_alimento (id_entrega, id_alimento, quantidade) VALUES (?, ?, ?)", [
        r.insertId, item.id_alimento, item.quantidade,
      ]);
      await conexao.query("UPDATE alimento SET quantidade_estoque = quantidade_estoque - ? WHERE id_alimento = ?", [
        item.quantidade, item.id_alimento,
      ]);
    }

    await conexao.commit();
    res.status(201).json({ id_entrega: r.insertId, status: "entregue" });
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
});

// PATCH /api/entregas/:id/cancelar  (só coordenador) -> devolve os alimentos ao estoque
router.patch("/:id/cancelar", somenteCoordenador, async (req, res) => {
  const idEntrega = id(req.params.id);
  const conexao = await pool.getConnection();
  try {
    await conexao.beginTransaction();
    const [linhas] = await conexao.query("SELECT status FROM entrega WHERE id_entrega = ? FOR UPDATE", [idEntrega]);
    if (!linhas[0]) throw new ErroValidacao("Entrega não encontrada.", 404);
    if (linhas[0].status === "cancelada") throw new ErroValidacao("Esta entrega já está cancelada.");

    if (linhas[0].status === "entregue") {
      await conexao.query(
        `UPDATE alimento a JOIN entrega_alimento ea ON ea.id_alimento = a.id_alimento
            SET a.quantidade_estoque = a.quantidade_estoque + ea.quantidade
          WHERE ea.id_entrega = ?`,
        [idEntrega],
      );
    }
    await conexao.query("UPDATE entrega SET status = 'cancelada' WHERE id_entrega = ?", [idEntrega]);
    await conexao.commit();
    res.json({ id_entrega: idEntrega, status: "cancelada" });
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
});

export default router;
