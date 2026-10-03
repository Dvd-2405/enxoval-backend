const express = require("express");
const app = express();
const cors = require("cors");

app.use(express.json());
app.use(cors());
const PORT = 3000;

const db = require("./database");
const { enviarEmail } = require("./email");

const DIAS_EXPIRACAO = 30;
function publico({ contato_email, ...resto }) {
  return resto;
}
function escaparHtml(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
const EMAIL_NOIVOS = (process.env.EMAIL_NOIVOS || "")
  .split(",")
  .map((e) => e.trim())
  .filter(Boolean);

function expirarReservasVencidas() {
  const limite = new Date();
  limite.setDate(limite.getDate() - DIAS_EXPIRACAO);
  const limiteISO = limite.toISOString();

  db.prepare(
    `
    UPDATE itens SET status = 'disponivel', reservado_por = NULL, parentesco = NULL, contato_email = NULL, data_reserva = NULL, aviso_enviado = 0
    WHERE status = 'reservado' AND data_reserva < ?
  `,
  ).run(limiteISO);
}
const DIAS_AVISO = 3;

function avisarReservasProximasDeExpirar() {
  const limite = new Date();
  limite.setDate(limite.getDate() - (DIAS_EXPIRACAO - DIAS_AVISO));
  const limiteISO = limite.toISOString();

  const itens = db
    .prepare(
      `
    SELECT * FROM itens
    WHERE status = 'reservado' AND aviso_enviado = 0 AND data_reserva < ?
  `,
    )
    .all(limiteISO);

  for (const item of itens) {
    const prazo = new Date(
      new Date(item.data_reserva).getTime() +
        DIAS_EXPIRACAO * 24 * 60 * 60 * 1000,
    ).toLocaleDateString("pt-BR");

    enviarEmail({
      para: item.contato_email,
      assunto: `Sua reserva vence em breve: ${item.nome}`,
      html: `<p>Olá, ${escaparHtml(item.reservado_por)}!</p><p>Sua reserva de <b>${item.nome}</b> vence em <b>${prazo}</b>. Se já comprou, volte ao site, abra o item e clique em <b>"Já comprei"</b>. Se não, o item volta pra lista depois dessa data.</p>`,
    });

    db.prepare("UPDATE itens SET aviso_enviado = 1 WHERE id = ?").run(item.id);
  }
}
app.get("/itens", (req, res) => {
  expirarReservasVencidas();
  const itens = db.prepare("SELECT * FROM itens").all();
  res.json(itens.map(publico));
});

app.get("/itens/:comodo", (req, res) => {
  expirarReservasVencidas();
  const comodo = req.params.comodo;
  const filtrados = db
    .prepare("SELECT * FROM itens WHERE comodo = ?")
    .all(comodo);
  res.json(filtrados.map(publico));
});

app.post("/itens/:id/reservar", (req, res) => {
  const id = Number(req.params.id);
  const { reservado_por: nome, parentesco, contato_email } = req.body;
  if (!nome || !parentesco || !contato_email)
    return res.status(400).json({ erro: "Preencha nome, parentesco e e-mail" });
  const item = db.prepare("SELECT * FROM itens WHERE id = ?").get(id);

  if (!item) return res.status(404).json({ erro: "Item não encontrado" });
  if (item.status !== "disponivel")
    return res.status(400).json({ erro: "Item não está disponível" });

  const dataReserva = new Date().toISOString();

  db.prepare(
    `
    UPDATE itens
    SET status = ?, reservado_por = ?, parentesco = ?, contato_email = ?, data_reserva = ?
    WHERE id = ?
  `,
  ).run("reservado", nome, parentesco, contato_email, dataReserva, id);

  const itemAtualizado = db.prepare("SELECT * FROM itens WHERE id = ?").get(id);
avisarReservasProximasDeExpirar();
  const prazo = new Date(
    Date.now() + DIAS_EXPIRACAO * 24 * 60 * 60 * 1000,
  ).toLocaleDateString("pt-BR");

  enviarEmail({
    para: contato_email,
    assunto: `Reserva confirmada: ${item.nome}`,
    html: `<p>Olá, ${escaparHtml(nome)}!</p><p>Sua reserva de <b>${item.nome}</b> foi confirmada e vale até <b>${prazo}</b>.</p><p><b>Importante:</b> Ao efetuar a compra, volte ao site, abra o item e clique em <b>"Já comprei"</b> para marcar como comprado. Assim os noivos sabem que ele já foi presenteado.</p>`,
  });

  enviarEmail({
    para: EMAIL_NOIVOS,
    assunto: `Novo item reservado: ${item.nome}`,
    html: `<p><b>${escaparHtml(nome)}</b> (${escaparHtml(parentesco)}) reservou <b>${item.nome}</b>.</p><p>Contato: ${escaparHtml(contato_email)}</p>`,
  });

  res.json(publico(itemAtualizado));
});

app.post("/itens/:id/cancelar", (req, res) => {
  const id = Number(req.params.id);
  const email = String(req.body.contato_email || "")
    .trim()
    .toLowerCase();
  const item = db.prepare("SELECT * FROM itens WHERE id = ?").get(id);

  if (!item) return res.status(404).json({ erro: "Item não encontrado" });
  if (item.status !== "reservado")
    return res.status(400).json({ erro: "Item não está reservado" });
  if (
    !email ||
    email !==
      String(item.contato_email || "")
        .trim()
        .toLowerCase()
  )
    return res
      .status(403)
      .json({ erro: "E-mail não confere com o da reserva" });

  db.prepare(
    `UPDATE itens
     SET status = ?, reservado_por = NULL, parentesco = NULL, contato_email = NULL, data_reserva = NULL, aviso_enviado = 0
     WHERE id = ?`,
  ).run("disponivel", id);

  res.json(publico(db.prepare("SELECT * FROM itens WHERE id = ?").get(id)));
});
app.post("/itens/:id/comprei", (req, res) => {
  const id = Number(req.params.id);
  const email = String(req.body.contato_email || "")
    .trim()
    .toLowerCase();
  const item = db.prepare("SELECT * FROM itens WHERE id = ?").get(id);

  if (!item) return res.status(404).json({ erro: "Item não encontrado" });
  if (item.status !== "reservado")
    return res.status(400).json({ erro: "Item não está reservado" });
  if (
    !email ||
    email !==
      String(item.contato_email || "")
        .trim()
        .toLowerCase()
  )
    return res
      .status(403)
      .json({ erro: "E-mail não confere com o da reserva" });

  db.prepare("UPDATE itens SET status = ? WHERE id = ?").run("comprado", id);

  enviarEmail({
    para: EMAIL_NOIVOS,
    assunto: `Item comprado: ${item.nome}`,
    html: `<p><b>${escaparHtml(item.reservado_por)}</b> marcou <b>${item.nome}</b> como comprado.</p>`,
  });

  res.json(publico(db.prepare("SELECT * FROM itens WHERE id = ?").get(id)));
});

app.post("/itens/:id/comprar", (req, res) => {
  if (req.headers["x-chave"] !== process.env.CHAVE_ADMIN)
    return res.status(401).json({ erro: "Não autorizado" });
  const id = Number(req.params.id);
  const item = db.prepare("SELECT * FROM itens WHERE id = ?").get(id);

  if (!item) {
    return res.status(404).json({ erro: "Item não encontrado" });
  }

  db.prepare("UPDATE itens SET status = ? WHERE id = ?").run("comprado", id);
  res.json({ ...item, status: "comprado" });
});

function exigirAdmin(req, res, next) {
  if (
    !process.env.CHAVE_ADMIN ||
    req.headers["x-chave"] !== process.env.CHAVE_ADMIN
  )
    return res.status(401).json({ erro: "Não autorizado" });
  next();
}

app.get("/admin/itens", exigirAdmin, (req, res) => {
  res.json(db.prepare("SELECT * FROM itens ORDER BY comodo, nome").all());
});

app.post("/admin/itens/:id/liberar", exigirAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare(
    `UPDATE itens
     SET status = 'disponivel', reservado_por = NULL, parentesco = NULL, contato_email = NULL, data_reserva = NULL, aviso_enviado = 0
     WHERE id = ?`,
  ).run(id);
  res.json({ ok: true });
});

app.post("/admin/itens/:id/comprado", exigirAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare("UPDATE itens SET status = 'comprado' WHERE id = ?").run(id);
  res.json({ ok: true });
});

avisarReservasProximasDeExpirar();
setInterval(avisarReservasProximasDeExpirar, 6 * 60 * 60 * 1000);

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
