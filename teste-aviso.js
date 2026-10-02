require("dotenv").config();
const db = require("./database");

const antiga = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString();

const r = db.prepare(`
  UPDATE itens
  SET data_reserva = ?, aviso_enviado = 0, contato_email = ?
  WHERE nome LIKE 'Aparelho de Jantar e Chá%' AND status = 'reservado'
`).run(antiga, process.env.EMAIL_NOIVOS);

console.log("Linhas alteradas:", r.changes);