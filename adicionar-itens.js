const { pool, iniciar } = require("./database");

const novos = [
  // ===== COZINHA =====
  {
    comodo: "cozinha",
    nome: "Multiprocessador Moedor de Carne e Alimentos Elétrico 3L Inox 220V",
    preco: 169.0,
    link: "https://m.magazineluiza.com.br/multiprocessador-moedor-carne-e-alimentos-eletrico-220v-descascador-3l-moedor-220v/p/ccf9c4k46d/ep/prsa/",
    imagem:
      "https://a-static.mlcdn.com.br/420x420/multiprocessador-moedor-carne-e-alimentos-eletrico-220v-descascador-3l-moedor-220v/tresirmaoscomercio/220vnovomoedor2/56360da78ff3d567015161230d8e2a28.jpeg",
  },

  // ===== QUARTO =====
  {
    comodo: "quarto",
    nome: "Edredom Casal 170 Fios Dupla Face Estampado com Viés",
    preco: 59.79,
    link: "https://m.magazineluiza.com.br/edredom-casal-170-fios-dupla-face-estampado-avulso-com-vies-essencia-divina-home/p/bdk5dj0956/cm/kenx/",
    imagem:
      "https://m.magazineluiza.com.br/a-static/420x420/edredom-casal-170-fios-dupla-face-estampado-avulso-com-vies-essencia-divina-home/essenciadivinahome/cc-geometrico/273d0396101b148cf3544a24c16bf8e8.jpeg",
  },
  {
    comodo: "quarto",
    nome: "Jogo de Lençol Teka Crystal 120 Fios 100% Algodão Casal 3 Peças",
    preco: 124.98,
    link: "https://m.magazineluiza.com.br/jogo-de-lencol-teka-100-algodao-crystal-120-fios-solteiro-casal-queen-king-3-pecas/p/ke5akg4g7f/cm/cjct/",
    imagem:
      "https://m.magazineluiza.com.br/a-static/420x420/jogo-de-lencol-teka-100-algodao-crystal-120-fios-solteiro-casal-queen-king-3-pecas/algoester/2023/ea944fc917b60585e55cbfb4b79d0691.jpeg",
  },
  {
    comodo: "quarto",
    nome: "Jogo de Lençol Casal Teka 3 Peças 150 Fios 100% Algodão",
    preco: 144.0,
    link: "https://m.magazineluiza.com.br/jogo-de-lencol-casal-teka-3-pecas-150-fios-100-algodao/p/kb6eede473/cm/cjct/",
    imagem:
      "https://m.magazineluiza.com.br/a-static/420x420/jogo-de-lencol-casal-teka-3-pecas-150-fios-100-algodao/ncasa/mgl003/bfb556bb0b76ece903b4f8e4583f58ad.jpeg",
  },
  {
    comodo: "quarto",
    nome: "Jogo de Cama Lençol 4 Peças Percal 100% Algodão Queen Estampado Alfa Enxovais",
    preco: 175.9,
    link: "https://m.magazineluiza.com.br/jogo-de-cama-lencol-4-pecas-percal-100-algodao-queen-estampado-alfa-enxovais/p/ce1k0h669j/cm/lenc/",
    imagem:
      "https://m.magazineluiza.com.br/a-static/420x420/jogo-de-cama-lencol-4-pecas-percal-100-algodao-queen-estampado-alfa-enxovais/enxovaislb/tulipa-queen/50268cfe8c2b7acca6865e23dc05cdab.jpeg",
  },

  // ===== SALA =====
  {
    comodo: "sala",
    nome: "Robô Aspirador Wap W96 30w Super Slim Varre e Aspira Preto",
    preco: 451.58,
    link: "https://www.mercadolivre.com.br/robo-aspirador-wap-w96-30w-super-slim-varre-e-aspira-cor-preto/p/MLB39063027?pdp_filters=item_id%3AMLB5125958519",
    imagem:
      "https://http2.mlstatic.com/D_NQ_NP_2X_608785-MLA99555214216_122025-F.webp",
  },
  {
    comodo: "sala",
    nome: "Britânia BAS1295P Aspirador de Pó 2 em 1 1250W Preto",
    preco: 156.84,
    link: "https://www.mercadolivre.com.br/britania-bas1295p-aspirador-de-po-2-em-1-1250w-preto/p/MLB25860033?pdp_filters=item_id%3AMLB4031071250",
    imagem:
      "https://http2.mlstatic.com/D_NQ_NP_2X_866250-MLA99535827666_122025-F.webp",
  },
  {
    comodo: "sala",
    nome: "4 Capas de Almofadas Boho Chic Elegante Estilo Rústico",
    preco: 68.9,
    link: "https://shopee.com.br/product/824236063/20699178512",
    imagem:
      "https://down-br.img.susercontent.com/file/br-11134207-81z1k-mghz4t0pydxj64@resize_w900_nl.webp",
  },

  // ===== BANHEIRO =====
  {
    comodo: "banheiro",
    nome: "Kit 3 Peças Jogo de Banheiro Tapete em Crochê 100% Algodão",
    preco: 72.9,
    link: "https://shopee.com.br/product/1478319658/22798224450",
    imagem:
      "https://down-br.img.susercontent.com/file/br-11134207-7r98o-m7jhqnmupglm21@resize_w900_nl.webp",
  },
];

async function main() {
  await iniciar();
  let inseridos = 0;
  for (const item of novos) {
    const existe = await pool.query(
      "SELECT 1 FROM itens WHERE comodo = $1 AND nome = $2",
      [item.comodo, item.nome],
    );
    if (existe.rowCount > 0) {
      console.log(`Já existe, pulei: ${item.nome}`);
      continue;
    }
    await pool.query(
      `INSERT INTO itens (comodo, nome, preco, status, link, imagem)
       VALUES ($1, $2, $3, 'disponivel', $4, $5)`,
      [item.comodo, item.nome, item.preco, item.link, item.imagem],
    );
    inseridos++;
  }
  console.log(`${inseridos} itens novos inseridos (de ${novos.length}).`);
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
