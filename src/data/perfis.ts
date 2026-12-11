// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
// Perfis de professor no mesmo computador (sala dos professores, laboratório).
// Cada perfil tem o SEU banco de dados no navegador: questões, provas, correções e chave não se misturam.
// Senha opcional (PIN): quem não a sabe não abre o perfil pelo app; bloqueio após 15 min sem uso.
// Limite honesto: os dados continuam no navegador sem criptografia; a senha impede o acesso pelo app,
// não o de quem examina os arquivos do navegador. O perfil "padrão" usa o banco original ("avaliacoes").

export interface Perfil { id: string; nome: string; pin?: { sal: string; hash: string } }

const CHAVE_LISTA = 'perfis', CHAVE_ATIVO = 'perfil-ativo', CHAVE_ATE = 'desbloqueado-ate-';
export const BLOQUEIO_MS = 15 * 60_000;
export const PADRAO = 'padrao';

const ler = <T,>(k: string, padrao: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : padrao; } catch { return padrao; } };
const gravar = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } };

export function listarPerfis(): Perfil[] {
  const l = ler<Perfil[]>(CHAVE_LISTA, []);
  return l.some(p => p.id === PADRAO) ? l : [{ id: PADRAO, nome: 'Professor(a)' }, ...l];
}
export function salvarPerfis(l: Perfil[]) { gravar(CHAVE_LISTA, l); }
export function perfilAtivo(): Perfil {
  const id = ler<string>(CHAVE_ATIVO, PADRAO);
  return listarPerfis().find(p => p.id === id) ?? listarPerfis()[0];
}
/** Nome do banco de dados do perfil (o padrão mantém o nome original: nada muda para quem já usa o app). */
export function nomeBanco(id = perfilAtivo().id): string { return id === PADRAO ? 'avaliacoes' : `avaliacoes-${id}`; }

export function trocarPerfil(id: string) { gravar(CHAVE_ATIVO, id); location.hash = '#/'; location.reload(); }

async function hashPin(pin: string, sal: string): Promise<string> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: 150_000 }, base, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

export async function definirPin(id: string, pin: string | null) {
  const l = listarPerfis();
  const p = l.find(x => x.id === id);
  if (!p) return;
  if (pin) { const sal = crypto.randomUUID(); p.pin = { sal, hash: await hashPin(pin, sal) }; } else delete p.pin;
  salvarPerfis(l);
  if (pin) renovarDesbloqueio(id);
}

export async function conferirPin(p: Perfil, pin: string): Promise<boolean> {
  return !p.pin || (await hashPin(pin, p.pin.sal)) === p.pin.hash;
}

export function bloqueado(p = perfilAtivo()): boolean {
  return !!p.pin && ler<number>(CHAVE_ATE + p.id, 0) < Date.now();
}
export function renovarDesbloqueio(id = perfilAtivo().id) { gravar(CHAVE_ATE + id, Date.now() + BLOQUEIO_MS); }
export function bloquearAgora(id = perfilAtivo().id) { try { localStorage.removeItem(CHAVE_ATE + id); } catch { /* */ } }

export function criarPerfil(nome: string): Perfil {
  const p = { id: crypto.randomUUID().slice(0, 8), nome };
  salvarPerfis([...listarPerfis(), p]);
  return p;
}
export function renomearPerfil(id: string, nome: string) {
  salvarPerfis(listarPerfis().map(p => (p.id === id ? { ...p, nome } : p)));
}
/** Remove o perfil da lista (os dados são apagados por quem chama, com Dexie.delete). */
export function removerPerfil(id: string) {
  salvarPerfis(listarPerfis().filter(p => p.id !== id));
  try { localStorage.removeItem(CHAVE_ATE + id); } catch { /* */ }
}
