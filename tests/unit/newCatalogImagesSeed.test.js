import { describe, expect, it, vi } from 'vitest';
import { NEW_IMAGE_PRODUCTS, apply } from '../../src/database/seeds/versions/016_imagens_novos_produtos.js';

function catalog({ change } = {}) {
  const slugs = [...new Set(NEW_IMAGE_PRODUCTS.map(({ categoria }) => categoria))];
  const categories = slugs.map((slug, index) => ({ id: index + 1, slug }));
  const products = NEW_IMAGE_PRODUCTS.map((image) => ({
    id: image.id,
    categoria_id: categories.find(({ slug }) => slug === image.categoria).id,
    nome: image.nome,
    imagem_url: null,
  }));
  products.push(
    { id: 6, categoria_id: categories.find(({ slug }) => slug === 'crepes-salgados').id, nome: 'Costela Desfiada', imagem_url: 'https://cliente.example.com/historica-6.webp' },
    { id: 21, categoria_id: categories.find(({ slug }) => slug === 'pasteis-salgados').id, nome: 'Costela Desfiada', imagem_url: 'https://cliente.example.com/historica-21.webp' },
    { id: 22, categoria_id: categories.find(({ slug }) => slug === 'pasteis-salgados').id, nome: 'Carne Louca', imagem_url: 'https://cliente.example.com/historica-22.webp' },
  );
  change?.({ categories, products });
  const updates = [];
  const trx = (table) => {
    if (table === 'categorias_produtos') return { select: async () => categories };
    if (table !== 'produtos') throw new Error(`Tabela inesperada: ${table}`);
    return {
      select: async () => products,
      where({ id }) {
        return {
          whereRaw(clause) {
            expect(clause).toBe("NULLIF(BTRIM(imagem_url), '') IS NULL");
            return {
              async update(patch) {
                expect(Object.keys(patch)).toEqual(['imagem_url']);
                const row = products.find((item) => item.id === id);
                if (row.imagem_url?.trim()) return 0;
                row.imagem_url = patch.imagem_url;
                updates.push({ id, url: patch.imagem_url });
                return 1;
              },
            };
          },
        };
      },
    };
  };
  return { trx, products, updates };
}

describe('seed 016 de imagens dos novos produtos', () => {
  it('mapeia 13 IDs únicos e distingue nomes repetidos por categoria', () => {
    expect(NEW_IMAGE_PRODUCTS).toHaveLength(13);
    expect(new Set(NEW_IMAGE_PRODUCTS.map(({ id }) => id)).size).toBe(13);
    expect(NEW_IMAGE_PRODUCTS.map(({ id }) => id)).toEqual(Array.from({ length: 13 }, (_, index) => index + 76));
    expect(NEW_IMAGE_PRODUCTS.find(({ id }) => id === 82).path)
      .not.toBe(NEW_IMAGE_PRODUCTS.find(({ id }) => id === 84).path);
    expect(NEW_IMAGE_PRODUCTS.find(({ id }) => id === 83).path)
      .not.toBe(NEW_IMAGE_PRODUCTS.find(({ id }) => id === 85).path);
  });

  it('preenche apenas URLs vazias e preserva a fotografia manual em reexecuções', async () => {
    const db = catalog({ change: ({ products }) => {
      products.find(({ id }) => id === 82).imagem_url = 'https://cliente.example.com/carne.webp';
    } });
    const first = await apply(db.trx, { env: {} });
    expect(first).toEqual({ mapeados: 13, atualizados: 12, jaPreenchidos: 1, naoEncontrados: [] });
    expect(db.updates).toHaveLength(12);
    expect(db.products.filter(({ id }) => [6, 21, 22].includes(id)).every(({ imagem_url }) => imagem_url.startsWith('https://cliente.example.com/historica-'))).toBe(true);
    expect(db.updates.find(({ id }) => id === 86).url)
      .toBe('https://crepe-mania.vercel.app/images/produtos/crepes-salgados/pizza-86.webp');
    expect(db.products.find(({ id }) => id === 82).imagem_url).toBe('https://cliente.example.com/carne.webp');
    const second = await apply(db.trx, { env: {} });
    expect(second.atualizados).toBe(0);
    expect(db.updates).toHaveLength(12);
  });

  it('não grava nada se houver ID divergente ou categoria errada', async () => {
    const db = catalog({ change: ({ products }) => {
      products.find(({ id }) => id === 84).id = 999;
      products.find(({ id }) => id === 85).categoria_id = 999;
    } });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await expect(apply(db.trx, { env: {} })).rejects.toThrow('Seed 016 não aplicada');
      expect(db.updates).toHaveLength(0);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('84: crepes-salgados / Carne Louca'));
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('85: crepes-salgados / Costela Desfiada'));
    } finally {
      warn.mockRestore();
    }
  });
});
