import { describe, expect, it } from 'vitest';
import { parseInlineSegments, parseMarkdownBlocks } from './markdownLines';

describe('markdownLines', () => {
  it('converte títulos, listas aninhadas e parágrafos', () => {
    const md = '# Titulo\n\n## Secao\n- Item principal\n  - Subitem\nTexto comum';
    expect(parseMarkdownBlocks(md)).toEqual([
      { type: 'h1', text: 'Titulo' },
      { type: 'h2', text: 'Secao' },
      { type: 'bullet', text: 'Item principal', nested: false },
      { type: 'bullet', text: 'Subitem', nested: true },
      { type: 'paragraph', text: 'Texto comum' },
    ]);
  });

  it('separa texto simples, negrito e código inline', () => {
    expect(parseInlineSegments('Use **Enter** e `Tab` agora.')).toEqual([
      { type: 'text', value: 'Use ' },
      { type: 'bold', value: 'Enter' },
      { type: 'text', value: ' e ' },
      { type: 'code', value: 'Tab' },
      { type: 'text', value: ' agora.' },
    ]);
  });
});
