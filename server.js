const express = require("express");
const cors = require("cors");
const { pool, iniciar } = require("./database");
const { enviarEmail } = require("./email");
const rateLimit = require("express-rate-limit");

const app = express();
app.set("trust proxy", 1);
app.use(express.json());
const ORIGENS = [process.env.SITE_URL, "http://localhost:5173"].filter(Boolean);
app.use(cors({ origin: ORIGENS }));
const PORT = process.env.PORT || 3000;

const DIAS_EXPIRACAO = 30;
const DIAS_AVISO = 3;
const DIA_MS = 24 * 60 * 60 * 1000;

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

function normalizar(texto) {
  return String(texto || "").trim().toLowerCase();
}

const EMAIL_NOIVOS = (process.env.EMAIL_NOIVOS || "")
  .split(",")
  .map((e) => e.trim())
  .filter(Boolean);

const rota = (fn) => (req, res) =>
  Promise.resolve(fn(req, res)).catch((e) => {
    console.error(e);
    res.status(500).json({ erro: "Erro interno" });
  });

const LIBERAR = `
  status = 'disponivel', reservado_por = NULL, parentesco = NULL,
  contato_email = NULL, data_reserva = NULL, aviso_enviado = 0
`;

async function expirarReservasVencidas() {
  const limite = new Date(Date.now() - DIAS_EXPIRACAO * DIA_MS).toISOString();
  await pool.query(
    `UPDATE itens SET ${LIBERAR} WHERE status = 'reservado' AND data_reserva < $1`,
    [limite],
  );
}

async function avisarReservasProximasDeExpirar() {
  try {
    const limite = new Date(
      Date.now() - (DIAS_EXPIRACAO - DIAS_AVISO) * DIA_MS,
    ).toISOString();
    const { rows } = await pool.query(
      `SELECT * FROM itens
       WHERE status = 'reservado' AND aviso_enviado = 0 AND data_reserva < $1`,
      [limite],
    );

    for (const item of rows) {
      const prazo = new Date(
        new Date(item.data_reserva).getTime() + DIAS_EXPIRACAO * DIA_MS,
      ).toLocaleDateString("pt-BR");

      enviarEmail({
        para: item.contato_email,
        assunto: `Sua reserva vence em breve: ${item.nome}`,
        html: `<p>Olá, ${escaparHtml(item.reservado_por)}!</p><p>Sua reserva de <b>${item.nome}</b> vence em <b>${prazo}</b>. Se já comprou, volte ao site, abra o item e clique em <b>"Já comprei"</b>. Se não, o item volta pra lista depois dessa data.</p>`,
      });

      await pool.query("UPDATE itens SET aviso_enviado = 1 WHERE id = $1", [
        item.id,
      ]);
    }
  } catch (e) {
    console.error("Erro no aviso de vencimento:", e);
  }
}

app.get(
  "/itens",
  rota(async (req, res) => {
    await expirarReservasVencidas();
    const { rows } = await pool.query("SELECT * FROM itens");
    res.json(rows.map(publico));
  }),
);

app.get(
  "/itens/:comodo",
  rota(async (req, res) => {
    await expirarReservasVencidas();
    const { rows } = await pool.query("SELECT * FROM itens WHERE comodo = $1", [
      req.params.comodo,
    ]);
    res.json(rows.map(publico));
  }),
);

app.post(
  "/itens/:id/reservar",
  rota(async (req, res) => {
    const id = Number(req.params.id);
    const { reservado_por: nome, parentesco, contato_email } = req.body;
    if (!nome || !parentesco || !contato_email)
      return res
        .status(400)
        .json({ erro: "Preencha nome, parentesco e e-mail" });

    const { rows } = await pool.query(
      `UPDATE itens
       SET status = 'reservado', reservado_por = $1, parentesco = $2,
           contato_email = $3, data_reserva = $4
       WHERE id = $5 AND status = 'disponivel'
       RETURNING *`,
      [nome, parentesco, contato_email, new Date().toISOString(), id],
    );

    if (!rows.length) {
      const existe = await pool.query("SELECT 1 FROM itens WHERE id = $1", [id]);
      return existe.rowCount
        ? res.status(400).json({ erro: "Item não está disponível" })
        : res.status(404).json({ erro: "Item não encontrado" });
    }

    const item = rows[0];
    const prazo = new Date(Date.now() + DIAS_EXPIRACAO * DIA_MS).toLocaleDateString(
      "pt-BR",
    );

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

    res.json(publico(item));
  }),
);

app.post(
  "/itens/:id/cancelar",
  rota(async (req, res) => {
    const id = Number(req.params.id);
    const email = normalizar(req.body.contato_email);
    const { rows } = await pool.query("SELECT * FROM itens WHERE id = $1", [id]);
    const item = rows[0];

    if (!item) return res.status(404).json({ erro: "Item não encontrado" });
    if (item.status !== "reservado")
      return res.status(400).json({ erro: "Item não está reservado" });
    if (!email || email !== normalizar(item.contato_email))
      return res
        .status(403)
        .json({ erro: "E-mail não confere com o da reserva" });

    const atualizado = await pool.query(
      `UPDATE itens SET ${LIBERAR} WHERE id = $1 RETURNING *`,
      [id],
    );
    res.json(publico(atualizado.rows[0]));
  }),
);

app.post(
  "/itens/:id/comprei",
  rota(async (req, res) => {
    const id = Number(req.params.id);
    const email = normalizar(req.body.contato_email);
    const { rows } = await pool.query("SELECT * FROM itens WHERE id = $1", [id]);
    const item = rows[0];

    if (!item) return res.status(404).json({ erro: "Item não encontrado" });
    if (item.status !== "reservado")
      return res.status(400).json({ erro: "Item não está reservado" });
    if (!email || email !== normalizar(item.contato_email))
      return res
        .status(403)
        .json({ erro: "E-mail não confere com o da reserva" });

    const atualizado = await pool.query(
      "UPDATE itens SET status = 'comprado' WHERE id = $1 RETURNING *",
      [id],
    );

    enviarEmail({
      para: EMAIL_NOIVOS,
      assunto: `Item comprado: ${item.nome}`,
      html: `<p><b>${escaparHtml(item.reservado_por)}</b> marcou <b>${item.nome}</b> como comprado.</p>`,
    });

    res.json(publico(atualizado.rows[0]));
  }),
);

function exigirAdmin(req, res, next) {
  if (
    !process.env.CHAVE_ADMIN ||
    req.headers["x-chave"] !== process.env.CHAVE_ADMIN
  )
    return res.status(401).json({ erro: "Não autorizado" });
  next();
}
app.use(
  "/admin",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { erro: "Muitas tentativas. Tente de novo em 15 minutos." },
  }),
);

app.get(
  "/admin/itens",
  exigirAdmin,
  rota(async (req, res) => {
    const { rows } = await pool.query(
      "SELECT * FROM itens ORDER BY comodo, nome",
    );
    res.json(rows);
  }),
);

app.post(
  "/admin/itens/:id/liberar",
  exigirAdmin,
  rota(async (req, res) => {
    await pool.query(`UPDATE itens SET ${LIBERAR} WHERE id = $1`, [
      Number(req.params.id),
    ]);
    res.json({ ok: true });
  }),
);

app.post(
  "/admin/itens/:id/comprado",
  exigirAdmin,
  rota(async (req, res) => {
    await pool.query("UPDATE itens SET status = 'comprado' WHERE id = $1", [
      Number(req.params.id),
    ]);
    res.json({ ok: true });
  }),
);

iniciar()
  .then(() => {
    avisarReservasProximasDeExpirar();
    setInterval(avisarReservasProximasDeExpirar, 6 * 60 * 60 * 1000);
    app.listen(PORT, () => {
      console.log(`Servidor rodando em http://localhost:${PORT}`);
    });
  })
  .catch((e) => {
    console.error("Falha ao conectar no banco:", e.message);
    process.exit(1);
  });