import jwt from "jsonwebtoken";

// Exige um token JWT válido no cabeçalho Authorization: Bearer <token>
export function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization || "").split(" ");
  if (tipo !== "Bearer" || !token) {
    return res.status(401).json({ erro: "Faça login para continuar." });
  }
  try {
    req.usuario = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (erro) {
    const expirou = erro.name === "TokenExpiredError";
    res.status(401).json({
      erro: expirou ? "Sua sessão expirou. Entre novamente." : "Token inválido. Entre novamente.",
    });
  }
}

// Libera a rota só para o perfil coordenador
export function somenteCoordenador(req, res, next) {
  if (req.usuario?.perfil !== "coordenador") {
    return res.status(403).json({ erro: "Apenas a coordenação pode fazer isso." });
  }
  next();
}
