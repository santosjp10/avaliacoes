// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { db } from './db';
import { cifrarComSenha, decifrarComSenha } from '../core/cripto';

interface Conteudo { versao: 1; geradoEm: number; questoes: unknown[]; avaliacoes: unknown[]; correcoes: unknown[]; config: unknown[]; turmas?: unknown[] }
interface Arquivo { formato: 'AVB1'; protegido: boolean; geradoEm: number; sal?: string; dados: string | Conteudo }

export async function gerarBackup(senha?: string): Promise<Blob> {
  const conteudo: Conteudo = {
    versao: 1, geradoEm: Date.now(),
    questoes: await db.questoes.toArray(),
    avaliacoes: await db.avaliacoes.toArray(),
    correcoes: await db.correcoes.toArray(),
    // a pasta do backup automático é deste computador: não vai no arquivo
    config: (await db.config.toArray()).filter(c => !c.chave.startsWith('backupAuto')),
    turmas: await db.turmas.toArray(),
  };
  let arq: Arquivo;
  if (senha) {
    const { sal, dados } = await cifrarComSenha(senha, JSON.stringify(conteudo));
    arq = { formato: 'AVB1', protegido: true, geradoEm: conteudo.geradoEm, sal, dados };
  } else {
    arq = { formato: 'AVB1', protegido: false, geradoEm: conteudo.geradoEm, dados: conteudo };
  }
  return new Blob([JSON.stringify(arq)], { type: 'application/json' });
}

export function backupProtegido(arq: unknown): boolean {
  return (arq as Arquivo)?.protegido === true;
}

/** Restaura substituindo tudo o que existe neste aparelho. */
export async function restaurarBackup(arq: unknown, senha?: string): Promise<void> {
  const a = arq as Arquivo;
  if (a?.formato !== 'AVB1') throw new Error('Arquivo não é um backup deste aplicativo.');
  let c: Conteudo;
  if (a.protegido) {
    if (!senha) throw new Error('Este backup é protegido por senha.');
    try { c = JSON.parse(await decifrarComSenha(senha, a.sal!, a.dados as string)); }
    catch { throw new Error('Senha incorreta ou arquivo corrompido.'); }
  } else c = a.dados as Conteudo;
  const auto = (await db.config.toArray()).filter(c => c.chave.startsWith('backupAuto')); // mantém o backup automático ligado
  await db.transaction('rw', [db.questoes, db.avaliacoes, db.correcoes, db.config, db.turmas], async () => {
    await Promise.all([db.questoes.clear(), db.avaliacoes.clear(), db.correcoes.clear(), db.config.clear(), db.turmas.clear()]);
    await db.turmas.bulkPut((c.turmas ?? []) as never[]);
    await db.questoes.bulkPut(c.questoes as never[]);
    await db.avaliacoes.bulkPut(c.avaliacoes as never[]);
    await db.correcoes.bulkPut(c.correcoes as never[]);
    await db.config.bulkPut(c.config as never[]);
    await db.config.bulkPut(auto);
  });
  await db.config.put({ chave: 'ultimoBackup', valor: Date.now() });
}

export function baixar(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function lerArquivoJSON(f: File): Promise<unknown> {
  return f.text().then(t => JSON.parse(t));
}
