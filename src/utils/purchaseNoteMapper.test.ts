import { describe, expect, it } from 'vitest';
import {
  mapFirestoreDocToPriceHistoryEntry,
  mapFirestoreDocToPurchaseNote,
  sanitizePurchaseNoteHeader,
} from './purchaseNoteMapper';

const toIso = (value: unknown): string => (typeof value === 'string' ? value : '2026-06-10T12:00:00.000Z');

describe('purchaseNoteMapper', () => {
  it('sanitiza cabeçalho da nota respeitando limites de caracteres', () => {
    const clean = sanitizePurchaseNoteHeader({
      noteDate: ' 2026-06-10-extra ',
      supplier: `  Atacadão   ${'X'.repeat(90)}  `,
      notes: `  Compra mensal  ${'Y'.repeat(210)} `,
    });

    expect(clean.noteDate).toBe('2026-06-10');
    expect(clean.supplier.length).toBe(80);
    expect(clean.notes.length).toBe(200);
  });

  it('converte documento do Firestore em PurchaseNote normalizando itens e custos inteiros', () => {
    const note = mapFirestoreDocToPurchaseNote(
      'note-1',
      {
        noteDate: '2026-06-10',
        supplier: 'Distribuidora Central',
        notes: 'Entrega manhã',
        items: [
          {
            ingredientId: 'ing-1',
            ingredientName: 'Farinha de Trigo',
            unit: 'kg',
            previousCostCents: -50,
            newCostCents: 649.8,
            isNew: false,
          },
          {
            ingredientId: 'ing-2',
            ingredientName: 'Fermento',
            unit: 'g',
            previousCostCents: null,
            newCostCents: 1200,
            isNew: true,
          },
        ],
        itemsCount: 2,
        ownerId: 'uid-1',
        createdAt: '2026-06-10T10:00:00.000Z',
      },
      toIso,
    );

    expect(note.id).toBe('note-1');
    expect(note.items).toHaveLength(2);
    expect(note.items[0]?.previousCostCents).toBe(0);
    expect(note.items[0]?.newCostCents).toBe(649);
    expect(note.items[1]?.previousCostCents).toBeNull();
    expect(note.items[1]?.isNew).toBe(true);
    expect(note.itemsCount).toBe(2);
  });

  it('converte documento bruto em IngredientPriceHistoryEntry', () => {
    const entry = mapFirestoreDocToPriceHistoryEntry(
      'hist-1',
      {
        ingredientId: 'ing-1',
        ingredientName: 'Queijo Mussarela',
        unit: 'kg',
        previousCostCents: 3800,
        newCostCents: 4100,
        source: 'nota_compra',
        noteId: 'note-1',
        supplier: 'Laticínios Sul',
        noteDate: '2026-06-10',
        ownerId: 'uid-1',
        createdAt: '2026-06-10T10:05:00.000Z',
      },
      toIso,
    );

    expect(entry).toEqual({
      id: 'hist-1',
      ingredientId: 'ing-1',
      ingredientName: 'Queijo Mussarela',
      unit: 'kg',
      previousCostCents: 3800,
      newCostCents: 4100,
      source: 'nota_compra',
      noteId: 'note-1',
      supplier: 'Laticínios Sul',
      noteDate: '2026-06-10',
      ownerId: 'uid-1',
      createdAt: '2026-06-10T10:05:00.000Z',
    });

    const manual = mapFirestoreDocToPriceHistoryEntry(
      'hist-2',
      {
        ingredientId: 'ing-2',
        ingredientName: 'Orégano',
        newCostCents: 1500,
        source: 'outro',
        noteId: '',
      },
      toIso,
    );
    expect(manual.source).toBe('manual');
    expect(manual.previousCostCents).toBeNull();
    expect(manual.noteId).toBeNull();
  });
});
