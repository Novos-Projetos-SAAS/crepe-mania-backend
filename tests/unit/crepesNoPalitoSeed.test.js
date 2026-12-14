import { describe, expect, it, vi } from 'vitest';
import { CREPES_NO_PALITO, apply } from '../../src/database/seeds/versions/017_crepes_no_palito.js';

const base = 'https://crepe-mania.vercel.app/images/produtos/crepes-no-copo-e-barcas/';

function catalog({ change } = {}) {
  const categories = [
    { id: 1, slug: 'crepes-no-copo-e-barcas' },
    { id: 2, slug: 'barcas' },
  ];
  const products = CREPES_NO_PALITO.map((image) => ({
    id: image.id,
    categoria_id: image.categoria === 'barcas' ? 2 : 1,
    nome: image.nome || `Crepe no Copo ${image.id}`,
    imagem_url: image.id >= 73 && image.id <= 75 ? null : `${base}${image.arquivo}.webp`,
  }));
  change?.(products);
  const updates = [];
  const trx = (table) => {
    if (table === 'categorias_produtos') return { select: async () => categories };
    if (table !== 'produtos') throw new Error(`Tabela inesperada: ${table}`);
    return {
      select: async () => products,
      where({ id }) {
        return {
          whereRaw(clause, bindings) {
            expect(clause).toBe("(NULLIF(BTRIM(imagem_url), '') IS NULL OR BTRIM(imagem_url) = ?)");
            return {
              async update(patch) {
                expect(Object.keys(patch)).toEqual(['imagem_url']);
                const row = products.find((item) => item.id === id);
                if (row.imagem_url?.trim() && row.imagem_url.trim() !== bindings[0]) return 0;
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

describe('seed 017 de crepes no palito', () => {
  it('mapeia nove IDs e distingue barcas homônimas em categorias diferentes', () => {
    expect(CREPES_NO_PALITO.map(({ id }) => id)).toEqual([70, 71, 72, 73, 74, 75, 76, 77, 78]);
    expect(CREPES_NO_PALITO.find(({ id }) => id === 73).categoria).not.toBe(CREPES_NO_PALITO.find(({ id }) => id === 76).categoria);
  });

  it('troca apenas URLs antigas ou vazias, respeita foto manual e é idempotente', async () => {
    const db = catalog({ change: (products) => {
      products.find(({ id }) => id === 72).imagem_url = 'https://cliente.example.com/copo.webp';
      products.find(({ id }) => id === 76).imagem_url = `${base}barca-p-palito.webp`;
    } });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(await apply(db.trx, { env: {} })).toEqual({ mapeados: 9, atualizados: 7, preservados: 1, inalterados: 1 });
      expect(db.updates).toHaveLength(7);
      expect(db.updates.find(({ id }) => id === 71).url).toBe(`${base}crepe-no-copo-m-palito.webp`);
      expect(db.updates.find(({ id }) => id === 73).url).toBe(`${base}barca-p-palito.webp`);
      expect(db.updates.find(({ id }) => id === 77).url).toBe(`${base}barca-m-palito.webp`);
      expect(db.products.find(({ id }) => id === 72).imagem_url).toBe('https://cliente.example.com/copo.webp');
      expect(await apply(db.trx, { env: {} })).toEqual({ mapeados: 9, atualizados: 0, preservados: 1, inalterados: 8 });
      expect(db.updates).toHaveLength(7);
    } finally {
      warn.mockRestore();
    }
  });

  it('não grava nada se ID, categoria ou nome não corresponderem', async () => {
    const db = catalog({ change: (products) => {
      products.find(({ id }) => id === 73).categoria_id = 2;
      products.find(({ id }) => id === 74).nome = 'Outro produto';
    } });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await expect(apply(db.trx, { env: {} })).rejects.toThrow('Seed 017 não aplicada');
      expect(db.updates).toHaveLength(0);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('73:'));
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('74:'));
    } finally {
      warn.mockRestore();
    }
  });
});
