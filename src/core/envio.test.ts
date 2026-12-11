// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS do serviço (Cloudflare Worker)
import worker, { validarEnvio } from '../../servicos/envio-questoes/worker.js';
// @ts-expect-error módulo JS dos scripts do GitHub
import { questaoDaIssue, extrairImagens } from '../../scripts/banco-lib.mjs';
import { montarEnvio } from './compartilhado';
import { questaoNovaTeste } from './testeUtil';

const env = { GITHUB_TOKEN: 't', REPO: 'fulano/avaliacoes', ORIGENS: 'https://fulano.github.io' };
const req = (corpo: unknown, origem = 'https://fulano.github.io') =>
  new Request('https://envio.example/', { method: 'POST', headers: { Origin: origem, 'Content-Type': 'application/json', 'CF-Connecting-IP': String(Math.random()) }, body: JSON.stringify(corpo) });

afterEach(() => vi.unstubAllGlobals());

describe('envio sem conta no GitHub', () => {
  it('abre a issue no formato do formulário, que a aprovação sabe ler (com imagem)', async () => {
    const chamadas: { url: string; metodo: string; corpo: Record<string, any> }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, op: RequestInit) => {
      const corpo = op.body ? JSON.parse(op.body as string) : null;
      chamadas.push({ url, metodo: op.method ?? 'GET', corpo });
      if (url.endsWith('/git/ref/heads/contribuicoes')) return new Response('{}', { status: 404 });
      if (url.endsWith('/git/ref/heads/main')) return new Response(JSON.stringify({ object: { sha: 'abc' } }), { status: 200 });
      if (url.endsWith('/git/refs')) return new Response('{}', { status: 201 });
      if (url.includes('/contents/')) return new Response('{}', { status: 201 });
      if (url.endsWith('/issues')) return new Response(JSON.stringify({ number: 42, html_url: 'https://github.com/fulano/avaliacoes/issues/42' }), { status: 201 });
      return new Response('{}', { status: 500 });
    }));
    const q = { ...questaoNovaTeste(), ano: '1ª série EM', bncc: ['EM13CNT101'], imagens: [{ src: 'data:image/png;base64,iVBORw0KGgo=', pos: 'abaixo' as const }] };
    const envio = montarEnvio(q, { autor: 'Profa. Ana', instituicao: 'Escola Estadual X', fonte: '' });
    const r = await worker.fetch(req({ ...envio, aceite: true }), env);
    expect(r.status).toBe(201);
    expect(await r.json()).toMatchObject({ ok: true, numero: 42 });
    const issue = chamadas.find(c => c.url.endsWith('/issues'))!;
    expect(issue.corpo.labels).toEqual(['questão']);
    expect(chamadas.some(c => c.url.includes('/contents/contribuicoes/') && c.corpo.branch === 'contribuicoes')).toBe(true);
    const pub = questaoDaIssue({ corpo: issue.corpo.body, numero: 42, usuario: 'conta-de-servico' });
    expect(pub).toMatchObject({ autor: 'Profa. Ana', instituicao: 'Escola Estadual X', ano: '1ª série EM', bncc: ['EM13CNT101'], contribuidor: 'app', correta: 'c' });
    expect(pub._imagensAnexas[0]).toMatch(/^https:\/\/raw\.githubusercontent\.com\/fulano\/avaliacoes\/contribuicoes\/contribuicoes\/.+\/1\.png$/);
    expect(extrairImagens(issue.corpo.body)).toHaveLength(1);
  });

  it('recusa origem desconhecida, envio sem aceite e campo-isca preenchido', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const envio = { ...montarEnvio(questaoNovaTeste(), { autor: 'A', instituicao: '', fonte: '' }), aceite: true };
    expect((await worker.fetch(req(envio, 'https://golpe.example'), env)).status).toBe(403);
    expect((await worker.fetch(req({ ...envio, aceite: false }), env)).status).toBe(400);
    expect(validarEnvio({ ...envio, site: 'http://spam' })).toContain('Envio recusado.');
    expect(fetch).not.toHaveBeenCalled();
  });
});
