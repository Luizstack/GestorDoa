import mysql from "mysql2/promise";

const host = process.env.DB_HOST || "127.0.0.1";
const local = ["127.0.0.1", "localhost", "::1"].includes(host);

// Pool de conexões com o MySQL, configurado pelo .env
export const pool = mysql.createPool({
  host,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "gestordoa",
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true, // datas voltam como texto 'AAAA-MM-DD', sem fuso horário
  // O MySQL 8+ usa caching_sha2_password, que pede a chave pública do servidor
  // no primeiro login. Em um MySQL na própria máquina não há rede no meio,
  // então liberamos isso só para conexões locais.
  allowPublicKeyRetrieval: local,
});
