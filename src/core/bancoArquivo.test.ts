// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { describe, expect, it } from 'vitest';
import { assinatura, ehArquivoBanco, juntarBanco, montarArquivoBanco, nomeArquivoBanco } from './bancoArquivo';
import { questaoNovaTeste } from './testeUtil';
import type { Questao } from './types';

const q = (over: Partial<Questao> = {}): Questao => ({ ...questaoNovaTeste(), ...over });

describe('exportar e importar o banco do professor', () => {
  it('ida e volta: exporta, importa noutro aparelho e a questão continua igual (com ids novos)', () => {
    const orig = q({ ano: '7º ano EF', bncc: ['EF07CI01'], origem: { id: 'q0001', autor: 'Ana', instituicao: 'EE X', licenca: 'CC BY 4.0', fonte: '', issue: '' } });
    const arq = JSON.parse(JSON.stringify(montarArquivoBanco([orig], { professor: 'Prof. João', descricao: 'Ciências' })));
    expect(ehArquivoBanco(arq)).toBe(true);
    const r = juntarBanco([], arq);
    expect(r).toMatchObject({ repetidas: 0, invalidas: 0 });
    const n = r.novas[0];
    expect(n.id).not.toBe(orig.id);
    expect(n.alternativas.find(a => a.id === n.correta)?.texto).toBe('Vermelho e infravermelho próximo');
    expect(n).toMatchObject({ ano: '7º ano EF', bncc: ['EF07CI01'], origem: { autor: 'Ana' } });
    expect(assinatura(n)).toBe(assinatura(orig));
  });

  it('juntar não duplica: ignora iguais (mesmo com espaços e ids diferentes) e repetidas dentro do arquivo', () => {
    const existente = q();
    const igual = q({ id: 'outro', enunciado: '  O NDVI é calculado   a partir de quais bandas espectrais? ', alternativas: existente.alternativas.map((a, i) => ({ id: 'z' + i, texto: a.texto })), correta: 'z2' });
    const nova = q({ id: 'n1', enunciado: 'Qual sensor tem banda termal?' });
    const r = juntarBanco([existente], montarArquivoBanco([igual, nova, { ...nova, id: 'n2' }]));
    expect(r.novas).toHaveLength(1);
    expect(r.repetidas).toBe(2);
  });

  it('mesma pergunta com outra resposta correta conta como questão diferente', () => {
    const r = juntarBanco([q()], montarArquivoBanco([q({ correta: 'x1' })]));
    expect(r.novas).toHaveLength(1);
  });

  it('descarta itens inválidos sem travar a importação', () => {
    const arq = montarArquivoBanco([q()]);
    (arq.questoes as unknown[]).push({ tipo: 'me', enunciado: '' }, null, { tipo: 'xx' });
    expect(juntarBanco([], arq)).toMatchObject({ invalidas: 3 });
    expect(ehArquivoBanco({ questoes: [] })).toBe(false);
  });

  it('nome do arquivo', () => {
    expect(nomeArquivoBanco('Ciências · 7º ano EF', new Date(2026, 11, 11))).toBe('banco_questoes_ciencias-7-ano-ef_2026-12-11.json');
    expect(nomeArquivoBanco('', new Date(2026, 11, 11))).toBe('banco_questoes_2026-12-11.json');
  });
});
