import { describe, expect, it } from 'vitest';
import { formatHtmlReceipt, formatTextReceipt } from '../../src/printing/receiptFormatter.js';

const order = {
  id: '42',
  criado_em: new Date('2026-11-29T14:00:00.000Z'),
  cliente_nome: 'Cliente',
  cliente_telefone: '14999999999',
  tipo_entrega: 'RETIRADA',
  subtotal: '30.00',
  taxa_entrega: '0.00',
  total: '30.00',
  metodo_pagamento_nome_snapshot: 'Pix',
  itens: [
    { quantidade: 2, produto_nome_snapshot: 'Calabresa', categoria_nome_snapshot: 'Crepes salgados', tipo_produto_snapshot: 'CREPE', subtotal: '20.00', adicionais: [] },
    { quantidade: 1, produto_nome_snapshot: 'Calabresa', categoria_nome_snapshot: 'Pizzas salgadas', tipo_produto_snapshot: 'PIZZA', subtotal: '10.00', adicionais: [] },
  ],
};

describe('categoria nos itens da comanda', () => {
  it.each([32, 48])('identifica categorias de produtos homonimos em bobina de %i colunas', (columns) => {
    const text = formatTextReceipt(order, { columns });
    const unwrapped = text.replace(/\s+/g, ' ');
    expect(unwrapped).toContain('2x Crepes salgados - Calabresa R$ 20,00');
    expect(unwrapped).toContain('1x Pizzas salgadas - Calabresa R$ 10,00');
  });

  it('preserva tipo como alternativa em snapshot antigo sem nome de categoria', () => {
    const text = formatTextReceipt({
      ...order, itens: [{ quantidade: 2, produto_nome_snapshot: 'Calabresa', tipo_produto_snapshot: 'CREPE', subtotal: '20.00', adicionais: [] }],
    });
    expect(text.replace(/\s+/g, ' ')).toContain('2x CREPE - Calabresa R$ 20,00');
  });

  it('aplica categoria tambem na comanda HTML', () => {
    expect(formatHtmlReceipt(order)).toContain('Crepes salgados');
    expect(formatHtmlReceipt(order)).toContain('Pizzas salgadas');
  });
});
