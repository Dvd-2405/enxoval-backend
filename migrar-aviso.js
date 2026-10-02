const db = require("./database");

db.prepare("ALTER TABLE itens ADD COLUMN aviso_enviado INTEGER DEFAULT 0").run();
console.log("Coluna criada");