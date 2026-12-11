// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
// Fórmulas no texto das questões: tudo entre cifrões é fórmula (notação LaTeX), como $\frac{1}{2}$.
// $$…$$ = fórmula em destaque, numa linha própria. Para não confundir com dinheiro ("R$ 10,00"),
// segue a regra do Pandoc: o cifrão de abertura não pode ser seguido de espaço, o de fechamento não pode
// ser precedido de espaço nem seguido de algarismo. "\$" escreve um cifrão literal.

export type Parte = { tipo: 'texto' | 'formula' | 'destaque'; valor: string };

export function temFormula(s: string): boolean {
  return partesTexto(s).some(p => p.tipo !== 'texto');
}

export function partesTexto(s: string): Parte[] {
  const out: Parte[] = [];
  let txt = '';
  const empurra = (p: Parte) => { if (txt) { out.push({ tipo: 'texto', valor: txt }); txt = ''; } out.push(p); };
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\' && s[i + 1] === '$') { txt += '$'; i += 2; continue; }
    if (c === '$' && s[i + 1] === '$') {
      const fim = s.indexOf('$$', i + 2);
      if (fim > i + 2) { empurra({ tipo: 'destaque', valor: s.slice(i + 2, fim).trim() }); i = fim + 2; continue; }
    }
    if (c === '$' && s[i + 1] && !/\s/.test(s[i + 1])) {
      let j = i + 1;
      while (j < s.length) {
        if (s[j] === '\\') { j += 2; continue; }
        if (s[j] === '\n' && s[j + 1] === '\n') { j = -1; break; } // não atravessa parágrafos
        if (s[j] === '$' && !/\s/.test(s[j - 1]) && !/[0-9]/.test(s[j + 1] ?? '')) break;
        j++;
      }
      if (j > i + 1 && j < s.length) { empurra({ tipo: 'formula', valor: s.slice(i + 1, j) }); i = j + 1; continue; }
    }
    txt += c; i++;
  }
  if (txt) out.push({ tipo: 'texto', valor: txt });
  return out;
}

/** Encurta para listas e resumos sem cortar uma fórmula ao meio. */
export function resumirTexto(s: string, max: number): string {
  if (s.length <= max) return s;
  let n = 0, out = '';
  for (const p of partesTexto(s)) {
    if (p.tipo === 'texto') {
      const resta = max - n;
      if (p.valor.length > resta) return out + p.valor.slice(0, Math.max(0, resta)).replace(/\$/g, '\\$') + '…';
      out += p.valor.replace(/\$/g, '\\$'); n += p.valor.length;
    } else {
      if (n >= max) return out + '…';
      out += p.tipo === 'destaque' ? `$$${p.valor}$$` : `$${p.valor}$`; n += 4;
    }
  }
  return out;
}

/** Modelos da barra de fórmulas do editor: [rótulo, texto inserido, título]. */
export const MODELOS_FORMULA: [string, string, string][] = [
  ['a/b', '$\\dfrac{a}{b}$', 'Fração'],
  ['x²', '$x^{2}$', 'Potência'],
  ['x₁', '$x_{1}$', 'Índice'],
  ['√x', '$\\sqrt{x}$', 'Raiz quadrada'],
  ['∛x', '$\\sqrt[3]{x}$', 'Raiz de índice n'],
  ['H₂O', '$\\mathrm{H_2O}$', 'Fórmula química'],
  ['→', '$\\rightarrow$', 'Seta (reação química)'],
  ['Σ', '$\\sum_{i=1}^{n} x_i$', 'Somatório'],
];
export const SIMBOLOS = ['×', '÷', '±', '≤', '≥', '≠', '≈', 'π', '∞', '°', 'Δ', 'α', 'β', 'θ', 'µ', 'Ω'];
