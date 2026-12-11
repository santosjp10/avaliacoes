// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mem = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) });
const P = await import('./perfis');

beforeEach(() => mem.clear());

describe('perfis de professor', () => {
  it('sem configuração, usa o perfil padrão e o banco original', () => {
    expect(P.perfilAtivo().id).toBe(P.PADRAO);
    expect(P.nomeBanco()).toBe('avaliacoes');
    expect(P.bloqueado()).toBe(false);
  });
  it('cada perfil novo tem banco próprio', () => {
    const p = P.criarPerfil('Profa. Ana');
    expect(P.listarPerfis().map(x => x.nome)).toEqual(['Professor(a)', 'Profa. Ana']);
    expect(P.nomeBanco(p.id)).toBe(`avaliacoes-${p.id}`);
  });
  it('senha: confere, bloqueia ao vencer o prazo e desbloqueia', async () => {
    await P.definirPin(P.PADRAO, '4321');
    const p = P.perfilAtivo();
    expect(p.pin?.hash).toBeTruthy();
    expect(JSON.stringify(P.listarPerfis())).not.toContain('4321');
    expect(await P.conferirPin(p, '4321')).toBe(true);
    expect(await P.conferirPin(p, '0000')).toBe(false);
    expect(P.bloqueado()).toBe(false); // definir a senha já desbloqueia por 15 min
    P.bloquearAgora();
    expect(P.bloqueado()).toBe(true);
    P.renovarDesbloqueio();
    expect(P.bloqueado()).toBe(false);
    await P.definirPin(P.PADRAO, null);
    P.bloquearAgora();
    expect(P.bloqueado()).toBe(false);
  });
});
