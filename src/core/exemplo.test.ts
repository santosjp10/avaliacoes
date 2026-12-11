// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { describe, expect, it } from 'vitest';
import { avaliacaoExemplo, questoesExemplo } from './exemplo';
import { itensDaVersao } from './gabarito';

describe('avaliação de exemplo', () => {
  it('gera questões válidas e uma avaliação publicada com 2 versões e gabarito coerente', () => {
    const qs = questoesExemplo();
    expect(qs).toHaveLength(7);
    for (const q of qs) if (q.tipo === 'me') expect(q.alternativas.some(a => a.id === q.correta)).toBe(true);
    const av = avaliacaoExemplo(qs, 'EXEMPLO-1', { instituicao: 'Escola X' });
    expect(av).toMatchObject({ status: 'publicada', codigo: 'EXEMPLO-1', instituicao: 'Escola X' });
    expect(av.versoes).toHaveLength(2);
    const itens = itensDaVersao(av, 'A');
    expect(itens).toHaveLength(7);
    expect(itens.filter(i => i.tipo === 'disc')[0].peso).toBe(2);
    expect(itens.every(i => i.tipo === 'disc' || i.correta)).toBe(true);
  });
});
