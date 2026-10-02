const Database = require('better-sqlite3');

const db = new Database('enxoval.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS itens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    comodo TEXT NOT NULL,
    nome TEXT NOT NULL,
    preco REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'disponivel',
    link TEXT,
    imagem TEXT
  )
`);

const colunasReserva = [
  { nome: "reservado_por", tipo: "TEXT" },
  { nome: "parentesco", tipo: "TEXT" },
  { nome: "contato_email", tipo: "TEXT" },
  { nome: "data_reserva", tipo: "TEXT" },
];

colunasReserva.forEach(({ nome, tipo }) => {
  try {
    db.exec(`ALTER TABLE itens ADD COLUMN ${nome} ${tipo}`);
  } catch (e) {
  
  }
});

module.exports = db;