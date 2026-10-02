const { enviarEmail } = require("./email");

enviarEmail({
  para: process.env.EMAIL_NOIVOS,
  assunto: "Teste Enxoval",
  html: "<p>Funcionou!</p>",
});
