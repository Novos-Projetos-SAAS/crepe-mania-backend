import { catalogImageBaseUrl } from './015_imagens_produtos_crepe_mania.js';

// IDs e nomes conferidos no Neon em 2026-12-02. O caminho diferencia produtos
// homônimos e reaproveita as fotos aprovadas das três barcas.
export const NEW_IMAGE_PRODUCTS = [
  { id: 76, categoria: 'barcas', nome: 'Barca P - Copo de Crepes', path: '/images/produtos/crepes-no-copo-e-barcas/barca-p.webp' },
  { id: 77, categoria: 'barcas', nome: 'Barca M - Copo de Crepes', path: '/images/produtos/crepes-no-copo-e-barcas/barca-m.webp' },
  { id: 78, categoria: 'barcas', nome: 'Barca G - Copo de Crepes', path: '/images/produtos/crepes-no-copo-e-barcas/barca-g.webp' },
  { id: 79, categoria: 'pasteis-salgados', nome: 'Hot Dog', path: '/images/produtos/pasteis-salgados/pastel-de-hot-dog.webp' },
  { id: 80, categoria: 'pasteis-salgados', nome: 'X-Tudo', path: '/images/produtos/pasteis-salgados/pastel-de-x-tudo.webp' },
  { id: 81, categoria: 'pasteis-salgados', nome: 'Para seus enroladinho', path: '/images/produtos/pasteis-salgados/para-seus-enroladinho-81.webp' },
  { id: 82, categoria: 'pasteis-salgados', nome: 'Carne Louca', path: '/images/produtos/pasteis-salgados/carne-louca-82.webp' },
  { id: 83, categoria: 'pasteis-salgados', nome: 'Costela Desfiada', path: '/images/produtos/pasteis-salgados/costela-desfiada-83.webp' },
  { id: 84, categoria: 'crepes-salgados', nome: 'Carne Louca', path: '/images/produtos/crepes-salgados/carne-louca-84.webp' },
  { id: 85, categoria: 'crepes-salgados', nome: 'Costela Desfiada', path: '/images/produtos/crepes-salgados/costela-desfiada-85.webp' },
  { id: 86, categoria: 'crepes-salgados', nome: 'Pizza', path: '/images/produtos/crepes-salgados/pizza-86.webp' },
  { id: 87, categoria: 'crepes-salgados', nome: 'Carne com Queijo Catupiry', path: '/images/produtos/crepes-salgados/carne-com-queijo-catupiry-87.webp' },
  { id: 88, categoria: 'crepes-doces', nome: 'Nutella com banana', path: '/images/produtos/crepes-doces/nutella-com-banana-88.webp' },
];

export async function apply(trx, { env = process.env } = {}) {
  const baseUrl = catalogImageBaseUrl(env);
  const categories = await trx('categorias_produtos').select('id', 'slug');
  const products = await trx('produtos').select('id', 'categoria_id', 'nome', 'imagem_url');
  const categoryBySlug = new Map(categories.map((row) => [row.slug, String(row.id)]));
  const problems = [];
  const targets = [];

  for (const image of NEW_IMAGE_PRODUCTS) {
    const categoryId = categoryBySlug.get(image.categoria);
    const named = products.filter((row) => String(row.categoria_id) === categoryId && row.nome === image.nome);
    const matches = named.filter((row) => String(row.id) === String(image.id));
    if (!categoryId || matches.length !== 1) {
      problems.push(`${image.id}: ${image.categoria} / ${image.nome} (ID ausente, duplicado ou cadastro divergente)`);
      continue;
    }
    targets.push({ image, product: matches[0] });
  }

  if (problems.length) {
    console.warn(`[seed 016] Produtos ausentes, duplicados ou com ID divergente: ${problems.join('; ')}`);
    throw new Error('Seed 016 não aplicada: confira os produtos acima antes de vincular imagens.');
  }

  let atualizados = 0;
  let jaPreenchidos = 0;
  for (const { image, product } of targets) {
    if (product.imagem_url?.trim()) {
      jaPreenchidos += 1;
      continue;
    }
    const imagem_url = new URL(image.path, baseUrl).href;
    atualizados += await trx('produtos').where({ id: product.id })
      .whereRaw("NULLIF(BTRIM(imagem_url), '') IS NULL")
      .update({ imagem_url });
  }
  return { mapeados: NEW_IMAGE_PRODUCTS.length, atualizados, jaPreenchidos, naoEncontrados: [] };
}
