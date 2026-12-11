// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
// Backup automático numa pasta do computador (Chrome e Edge no computador: File System Access API).
// O professor escolhe a pasta uma vez (de preferência sincronizada com Google Drive ou OneDrive).
// O app grava um arquivo por dia (sobrescrito ao longo do dia) e mantém os últimos 10 dias.
// Sem mudança nos dados desde a última cópia, não grava. O navegador pode pedir de novo a permissão
// da pasta depois de fechado: o app mostra um aviso com um botão para permitir.
import { db, gravarConfig, lerConfig } from './db';
import { gerarBackup } from './backup';
import { perfilAtivo, PADRAO } from './perfis';

type Permissao = 'granted' | 'denied' | 'prompt';
interface Pasta { name: string; queryPermission(o: { mode: 'readwrite' }): Promise<Permissao>; requestPermission(o: { mode: 'readwrite' }): Promise<Permissao>;
  getFileHandle(n: string, o?: { create: boolean }): Promise<{ createWritable(): Promise<{ write(b: Blob): Promise<void>; close(): Promise<void> }> }>;
  removeEntry(n: string): Promise<void>; keys(): AsyncIterable<string> }

export interface EstadoBackupAuto { ativo: boolean; pasta: string; senha?: string; ultimo?: number; assinatura?: string; erro?: string }
export const CHAVE_ESTADO = 'backupAutoEstado', CHAVE_PASTA = 'backupAutoPasta';
const MANTER = 10;

export const suportaBackupAuto = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;

export async function estadoBackupAuto(): Promise<EstadoBackupAuto | undefined> { return lerConfig<EstadoBackupAuto>(CHAVE_ESTADO); }

/** Pede a pasta ao professor (precisa de clique) e liga o backup automático. */
export async function escolherPastaBackup(senha?: string): Promise<string> {
  const pasta = await (window as unknown as { showDirectoryPicker(o: object): Promise<Pasta> }).showDirectoryPicker({ id: 'avaliacoes-backup', mode: 'readwrite', startIn: 'documents' });
  await gravarConfig(CHAVE_PASTA, pasta);
  await gravarConfig(CHAVE_ESTADO, { ativo: true, pasta: pasta.name, senha: senha || undefined } satisfies EstadoBackupAuto);
  await executarBackupAuto(true);
  return pasta.name;
}

export async function desativarBackupAuto() {
  await db.config.delete(CHAVE_PASTA);
  await db.config.delete(CHAVE_ESTADO);
}

/** Retrato barato do conteúdo: muda quando algo é criado, editado ou apagado. */
async function assinatura(): Promise<string> {
  const max = async (t: typeof db.questoes | typeof db.avaliacoes) => (await t.orderBy('atualizadaEm').last())?.atualizadaEm ?? 0;
  return [await db.questoes.count(), await max(db.questoes), await db.avaliacoes.count(), await max(db.avaliacoes), await db.correcoes.count(), await db.turmas.count()].join('.');
}

export type ResultadoBackupAuto = 'feito' | 'sem-mudanca' | 'permissao' | 'desligado' | 'erro';

/** Grava o backup do dia, se houver mudança (ou se forçado). Nunca lança erro: devolve o resultado. */
export async function executarBackupAuto(forcar = false, pedirPermissao = false): Promise<ResultadoBackupAuto> {
  const est = await estadoBackupAuto();
  const pasta = await lerConfig<Pasta>(CHAVE_PASTA);
  if (!est?.ativo || !pasta) return 'desligado';
  try {
    let perm = await pasta.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted' && pedirPermissao) perm = await pasta.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') return 'permissao';
    const sig = await assinatura();
    if (!forcar && sig === est.assinatura) return 'sem-mudanca';
    const p = perfilAtivo();
    const prefixo = `avaliacoes_backup_auto${p.id === PADRAO ? '' : '_' + p.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').toLowerCase()}_`;
    const nome = `${prefixo}${new Date().toLocaleDateString('sv-SE')}.json`;
    const arq = await pasta.getFileHandle(nome, { create: true });
    const w = await arq.createWritable();
    await w.write(await gerarBackup(est.senha));
    await w.close();
    // mantém só os últimos dias
    const nomes: string[] = [];
    for await (const n of pasta.keys()) if (n.startsWith(prefixo) && n.endsWith('.json')) nomes.push(n);
    for (const velho of nomes.sort().slice(0, Math.max(0, nomes.length - MANTER))) await pasta.removeEntry(velho).catch(() => {});
    const agora = Date.now();
    await gravarConfig(CHAVE_ESTADO, { ...est, ultimo: agora, assinatura: sig, erro: undefined });
    await gravarConfig('ultimoBackup', agora);
    return 'feito';
  } catch (e) {
    await gravarConfig(CHAVE_ESTADO, { ...est, erro: (e as Error).message });
    return 'erro';
  }
}

let iniciado = false;
/** Agenda: 10 s após abrir, a cada 10 min e ao sair da aba. */
export function iniciarBackupAuto(aoPrecisarPermissao: () => void) {
  if (iniciado || !suportaBackupAuto()) return;
  iniciado = true;
  const rodar = async () => { if ((await executarBackupAuto()) === 'permissao') aoPrecisarPermissao(); };
  setTimeout(rodar, 10_000);
  setInterval(rodar, 10 * 60_000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void executarBackupAuto(); });
}
