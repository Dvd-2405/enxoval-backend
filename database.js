require("dotenv").config();
const { Pool } = require("pg");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function iniciar() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS itens (
      id SERIAL PRIMARY KEY,
      comodo TEXT NOT NULL,
      nome TEXT NOT NULL,
      preco DOUBLE PRECISION NOT NULL,
      status TEXT NOT NULL DEFAULT 'disponivel',
      link TEXT,
      imagem TEXT,
      reservado_por TEXT,
      parentesco TEXT,
      contato_email TEXT,
      data_reserva TEXT,
      aviso_enviado INTEGER NOT NULL DEFAULT 0
    )
  `);
}

module.exports = { pool, iniciar };