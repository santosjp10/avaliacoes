// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { paraLocal, urlContribuicao, atribuicao, type QuestaoCompartilhada } from './compartilhado';
// @ts-expect-error módulo JS dos scripts do GitHub
import { questaoDaIssue, gerarIndice, lerFormulario, normalizarBncc, chaveComponente } from '../../scripts/banco-lib.mjs';
import { questaoNovaTeste } from './testeUtil';

const REPO = 'fulano/avaliacoes';

/** Simula o corpo de issue que o GitHub cria a partir do formulário preenchido pelo app. */
function corpoIssue(url: string, marcarLicenca = true) {
  const p = new URL(url).searchParams;
  return [
    `### Autor(a) da questão\n\n${p.get('autor')}`,
    `### Instituição\n\n${p.get('instituicao') || '_No response_'}`,
    `### Questão (para leitura)\n\n${p.get('leitura') ?? '_No response_'}`,
    `### Dados da questão (não edite)\n\n${p.get('dados')}`,
    `### Imagens (opcional)\n\n${p.get('imagens') ?? '_No response_'}`,
    `### Licença e autoria\n\n- [${marcarLicenca ? 'X' : ' '}] Declaro que sou autor(a) ou que a questão foi adaptada com a fonte citada, e concordo em publicá-la sob a licença CC BY 4.0.`,
  ].join('\n\n');
}

describe('banco aberto', () => {
  it('contribuição do app → issue → questão publicada → importação local', () => {
    const local = questaoNovaTeste();
    const { url } = urlContribuicao(REPO, local, { autor: 'Profa. Maria', instituicao: 'UFX', fonte: '' });
    expect(url.length).toBeLessThan(7500);
    const pub = questaoDaIssue({ corpo: corpoIssue(url), numero: 12, usuario: 'maria', url: 'https://github.com/x/1', data: '2026-11-22T10:00:00Z' });
    expect(pub).toMatchObject({ id: 'q0012', autor: 'Profa. Maria', instituicao: 'UFX', licenca: 'CC BY 4.0', tipo: 'me', correta: 'c' });
    expect(pub.alternativas.map((a: { texto: string }) => a.texto)).toEqual(local.alternativas.map(a => a.texto));
    const volta = paraLocal(pub as QuestaoCompartilhada);
    expect(volta.alternativas.find(a => a.id === volta.correta)?.texto).toBe('Vermelho e infravermelho próximo');
    expect(volta.origem?.autor).toBe('Profa. Maria');
    expect(atribuicao([volta])).toContain('Profa. Maria (UFX)');
  });

  it('recusa sem declaração de licença', () => {
    const { url } = urlContribuicao(REPO, questaoNovaTeste(), { autor: 'A', instituicao: '', fonte: '' });
    expect(() => questaoDaIssue({ corpo: corpoIssue(url, false), numero: 1 })).toThrow(/licença/);
  });

  it('recusa dados adulterados', () => {
    const { url } = urlContribuicao(REPO, questaoNovaTeste(), { autor: 'A', instituicao: '', fonte: '' });
    const corpo = corpoIssue(url).replace(/"correta":2/, '"correta":9');
    expect(() => questaoDaIssue({ corpo, numero: 1 })).toThrow(/correta/);
  });

  it('lê o formulário mesmo com campos vazios', () => {
    expect(lerFormulario('### A\n\n_No response_\n\n### B\n\nx')).toEqual({ A: '', B: 'x' });
  });

  it('as questões semente formam um índice válido', () => {
    const dir = mkdtempSync(join(tmpdir(), 'banco-'));
    mkdirSync(join(dir, 'questoes'));
    const origDir = new URL('../../banco/questoes/', import.meta.url);
    const arquivos = readdirSync(origDir).filter(a => a.endsWith('.json'));
    for (const a of arquivos) writeFileSync(join(dir, 'questoes', a), readFileSync(new URL(a, origDir)));
    const cat = gerarIndice(dir);
    expect(cat.total).toBe(arquivos.length);
    expect(cat.total).toBeGreaterThanOrEqual(30);
    expect(cat.componentes.reduce((s: number, c: { total: number }) => s + c.total, 0)).toBe(cat.total);
    for (const c of cat.componentes) {
      const ind = JSON.parse(readFileSync(join(dir, 'indice', `${c.chave}.json`), 'utf8'));
      expect(ind.questoes).toHaveLength(c.total);
      for (const q of ind.questoes) {
        expect(q.disciplina).toBe(c.componente);
        if (q.tipo === 'me') expect(q.alternativas.some((a: { id: string }) => a.id === q.correta)).toBe(true);
      }
    }
  });

  it('ano/série e habilidades BNCC: aceita códigos válidos e recusa inválidos', () => {
    expect(normalizarBncc('ef06ma03, EM13MAT101;EI03EF01 EF67LP01')).toEqual(['EF06MA03', 'EM13MAT101', 'EI03EF01', 'EF67LP01']);
    expect(() => normalizarBncc('EF6MA03')).toThrow(/BNCC/);
    expect(chaveComponente('Língua Portuguesa')).toBe('lingua-portuguesa');
    const local = { ...questaoNovaTeste(), ano: '6º ano EF', bncc: ['EF06CI01'] };
    const { url } = urlContribuicao(REPO, local, { autor: 'A', instituicao: '', fonte: '' });
    const pub = questaoDaIssue({ corpo: corpoIssue(url), numero: 3 });
    expect(pub).toMatchObject({ ano: '6º ano EF', bncc: ['EF06CI01'] });
    expect(paraLocal(pub as QuestaoCompartilhada)).toMatchObject({ ano: '6º ano EF', bncc: ['EF06CI01'] });
  });
});
