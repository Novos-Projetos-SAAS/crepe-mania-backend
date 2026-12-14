import { catalogImageBaseUrl } from './015_imagens_produtos_crepe_mania.js';

const folder = '/images/produtos/crepes-no-copo-e-barcas/';

// Os IDs 70–72 são os copos originais; 73–75 e 76–78 são duas categorias de
// barcas com nomes repetidos. As fotos antigas ficam disponíveis para histórico.
export const CREPES_NO_PALITO = [
  { id: 70, categoria: 'crepes-no-copo-e-barcas', nomePrefixo: 'Crepe no Copo', arquivo: 'crepe-no-copo-p' },
  { id: 71, categoria: 'crepes-no-copo-e-barcas', nomePrefixo: 'Crepe no Copo', arquivo: 'crepe-no-copo-m' },
  { id: 72, categoria: 'crepes-no-copo-e-barcas', nomePrefixo: 'Crepe no Copo', arquivo: 'crepe-no-copo-g' },
  { id: 73, categoria: 'crepes-no-copo-e-barcas', nome: 'Barca P - Copo de Crepes', arquivo: 'barca-p' },
  { id: 74, categoria: 'crepes-no-copo-e-barcas', nome: 'Barca M - Copo de Crepes', arquivo: 'barca-m' },
  { id: 75, categoria: 'crepes-no-copo-e-barcas', nome: 'Barca G - Copo de Crepes', arquivo: 'barca-g' },
  { id: 76, categoria: 'barcas', nome: 'Barca P - Copo de Crepes', arquivo: 'barca-p' },
  { id: 77, categoria: 'barcas', nome: 'Barca M - Copo de Crepes', arquivo: 'barca-m' },
  { id: 78, categoria: 'barcas', nome: 'Barca G - Copo de Crepes', arquivo: 'barca-g' },
];

export async function apply(trx, { env = process.env } = {}) {
  const baseUrl = catalogImageBaseUrl(env);
  const categories = await trx('categorias_produtos').select('id', 'slug');
  const products = await trx('produtos').select('id', 'categoria_id', 'nome', 'imagem_url');
  const categoryBySlug = new Map(categories.map((row) => [row.slug, String(row.id)]));
  const problems = [];
  const targets = [];

  for (const image of CREPES_NO_PALITO) {
    const categoryId = categoryBySlug.get(image.categoria);
    const matches = products.filter((row) => String(row.id) === String(image.id));
    const product = matches[0];
    const nameMatches = image.nome ? product?.nome === image.nome : product?.nome?.startsWith(image.nomePrefixo);
    if (!categoryId || matches.length !== 1 || String(product?.categoria_id) !== categoryId || !nameMatches) {
      problems.push(`${image.id}: ${image.categoria} / ${image.nome || image.nomePrefixo}`);
      continue;
    }
    targets.push({ image, product });
  }

  if (problems.length) {
    console.warn(`[seed 017] Produtos ausentes ou divergentes: ${problems.join('; ')}`);
    throw new Error('Seed 017 não aplicada: confira os produtos acima antes de trocar imagens.');
  }

  let atualizados = 0;
  let preservados = 0;
  let inalterados = 0;
  for (const { image, product } of targets) {
    const antiga = new URL(`${folder}${image.arquivo}.webp`, baseUrl).href;
    const nova = new URL(`${folder}${image.arquivo}-palito.webp`, baseUrl).href;
    const atual = product.imagem_url?.trim() || '';
    if (atual === nova) {
      inalterados += 1;
      continue;
    }
    if (atual && atual !== antiga) {
      console.warn(`[seed 017] URL manual preservada no produto ${image.id}.`);
      preservados += 1;
      continue;
    }
    const changed = await trx('produtos').where({ id: product.id })
      .whereRaw("(NULLIF(BTRIM(imagem_url), '') IS NULL OR BTRIM(imagem_url) = ?)", [antiga])
      .update({ imagem_url: nova });
    if (changed) atualizados += changed;
    else {
      console.warn(`[seed 017] URL alterada simultaneamente no produto ${image.id}; preservada.`);
      preservados += 1;
    }
  }
  return { mapeados: CREPES_NO_PALITO.length, atualizados, preservados, inalterados };
}
