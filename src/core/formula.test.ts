// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { describe, expect, it } from 'vitest';
import { partesTexto, resumirTexto, temFormula } from './formula';

describe('fórmulas no texto', () => {
  it('reconhece fórmula entre cifrões e em destaque', () => {
    expect(partesTexto('Calcule $\\frac{1}{2}+x^2$ agora.')).toEqual([
      { tipo: 'texto', valor: 'Calcule ' }, { tipo: 'formula', valor: '\\frac{1}{2}+x^2' }, { tipo: 'texto', valor: ' agora.' }]);
    expect(partesTexto('Veja: $$ E = mc^2 $$ fim')[1]).toEqual({ tipo: 'destaque', valor: 'E = mc^2' });
  });
  it('não confunde dinheiro com fórmula', () => {
    expect(temFormula('O produto custa R$ 10,00 e o frete R$ 5,00.')).toBe(false);
    expect(temFormula('Pagou R$10,00 e recebeu R$20 de troco.')).toBe(false);
    expect(temFormula('Custa $5 ou $8?')).toBe(false);
    expect(partesTexto('Use \\$ para cifrão')).toEqual([{ tipo: 'texto', valor: 'Use $ para cifrão' }]);
  });
  it('cifrão sem par fica como texto', () => {
    expect(partesTexto('Só um $x aqui')).toEqual([{ tipo: 'texto', valor: 'Só um $x aqui' }]);
  });
  it('resumo não corta fórmula ao meio', () => {
    const s = 'Resolva a equação $x^{2} - 5x + 6 = 0$ e indique a soma das raízes reais encontradas.';
    const r = resumirTexto(s, 25);
    expect(r).toContain('$x^{2} - 5x + 6 = 0$');
    expect(r.endsWith('…')).toBe(true);
    expect(resumirTexto('curto', 10)).toBe('curto');
  });
});
