import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../db.js";

const router = Router();

// POST /api/auth/login  { email, senha }  ->  { token, usuario }
router.post("/login", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const senha = String(req.body?.senha || "");
  if (!email || !senha) {
    return res.status(400).json({ erro: "Informe e-mail e senha." });
  }

  const [linhas] = await pool.query(
    "SELECT id_usuario, nome, email, senha_hash, perfil FROM usuario WHERE email = ? AND ativo = TRUE",
    [email],
  );
  const usuario = linhas[0];
  // Mesma mensagem para e-mail ou senha errados, sem dizer qual dos dois
  if (!usuario || !(await bcrypt.compare(senha, usuario.senha_hash))) {
    return res.status(401).json({ erro: "E-mail ou senha incorretos." });
  }

  const dados = { id: usuario.id_usuario, nome: usuario.nome, perfil: usuario.perfil };
  const token = jwt.sign(dados, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "8h",
  });
  res.json({ token, usuario: dados });
});

export default router;
