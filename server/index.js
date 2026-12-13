import "dotenv/config";
import express from "express";
import { autenticar, somenteCoordenador } from "./auth.js";
import authRoutes from "./routes/auth.js";
import familiasRoutes from "./routes/familias.js";
import alimentosRoutes from "./routes/alimentos.js";
import entregasRoutes from "./routes/entregas.js";
import relatoriosRoutes from "./routes/relatorios.js";

if (!process.env.JWT_SECRET) {
  console.error("Defina JWT_SECRET no arquivo .env antes de iniciar a API.");
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Rota de verificação: indica se a API está no ar (pública)
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Login é público; todas as outras rotas exigem token (401 sem token)
app.use("/api/auth", authRoutes);
app.use("/api/familias", autenticar, familiasRoutes);
app.use("/api/alimentos", autenticar, alimentosRoutes);
app.use("/api/entregas", autenticar, entregasRoutes);
app.use("/api/relatorios", autenticar, somenteCoordenador, relatoriosRoutes);

app.use("/api", (req, res) => res.status(404).json({ erro: "Rota não encontrada." }));

// Tratamento central de erros: mensagens claras em vez de erro 500 genérico
app.use((erro, req, res, _next) => {
  if (erro.type === "entity.parse.failed") return res.status(400).json({ erro: "JSON inválido." });
  if (erro.status) return res.status(erro.status).json({ erro: erro.message, ...erro.extra });
  if (erro.code === "ER_DUP_ENTRY") return res.status(409).json({ erro: "Já existe um registro com esses dados." });
  if (erro.code === "ER_NO_REFERENCED_ROW_2") return res.status(400).json({ erro: "Registro relacionado não encontrado." });
  if (erro.code === "ER_CHECK_CONSTRAINT_VIOLATED" || erro.errno === 3819) {
    return res.status(400).json({ erro: "Valor fora das regras do banco." });
  }
  if (["ECONNREFUSED", "ER_ACCESS_DENIED_ERROR", "ER_BAD_DB_ERROR", "PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED"].includes(erro.code)) {
    console.error("Erro de conexão com o MySQL:", erro.code);
    return res.status(503).json({ erro: "Banco de dados indisponível. Confira o MySQL e o .env." });
  }
  console.error(erro);
  res.status(500).json({ erro: "Erro interno no servidor." });
});

app.listen(PORT, () => {
  console.log(`API rodando em http://localhost:${PORT}`);
});
