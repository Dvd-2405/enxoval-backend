require("dotenv").config();
const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);

async function enviarEmail({ para, assunto, html }) {
  try {
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: Array.isArray(para) ? para : String(para).split(","),
      subject: assunto,
      html,
    });
    if (error) console.error("Erro Resend:", error);
  } catch (e) {
    console.error("Falha ao enviar e-mail:", e);
  }
}

module.exports = { enviarEmail };
