// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { aviso } from './base';
import { fmtData } from '../core/util';
import { CHAVE_ESTADO, desativarBackupAuto, escolherPastaBackup, estadoBackupAuto, executarBackupAuto, iniciarBackupAuto, suportaBackupAuto } from '../data/backupAuto';
import { db } from '../data/db';

/** Faixa no Estúdio quando o navegador pede de novo a permissão da pasta (precisa de um clique). */
export function AvisoBackupAuto() {
  const [pedir, setPedir] = useState(false);
  useEffect(() => { iniciarBackupAuto(() => setPedir(true)); }, []);
  if (!pedir) return null;
  return (
    <div className="faixa-backup" role="status">
      <span>💾 O backup automático está pausado: o navegador pede permissão para gravar na pasta.</span>
      <button className="btn btn-sm" onClick={async () => {
        const r = await executarBackupAuto(true, true);
        if (r === 'feito') { setPedir(false); aviso('Backup automático retomado.'); } else if (r !== 'permissao') setPedir(false);
      }}>Permitir</button>
      <button className="btn-icone" aria-label="Fechar" onClick={() => setPedir(false)}>✕</button>
    </div>
  );
}

export function PainelBackupAuto() {
  const est = useLiveQuery(async () => (await db.config.get(CHAVE_ESTADO)) && estadoBackupAuto(), []);
  const [ocupado, setOcupado] = useState(false);

  if (!suportaBackupAuto()) return (
    <div className="bloco-auto">
      <h3>Backup automático</h3>
      <p className="dica">Disponível no <b>Chrome</b> e no <b>Edge</b> do computador. Neste navegador, use o backup manual acima.</p>
    </div>
  );

  async function ligar() {
    const proteger = confirm('Proteger os arquivos do backup automático com senha?\n\nRecomendado se a pasta for sincronizada com a nuvem (Google Drive, OneDrive). OK = definir senha · Cancelar = sem senha');
    let senha: string | undefined;
    if (proteger) {
      senha = prompt('Senha dos backups automáticos (guarde-a: sem ela não é possível restaurar):') ?? undefined;
      if (!senha) return;
    }
    setOcupado(true);
    try { const nome = await escolherPastaBackup(senha); aviso(`Backup automático ligado na pasta "${nome}".`); }
    catch (e) { if ((e as Error).name !== 'AbortError') aviso(`Não foi possível usar a pasta: ${(e as Error).message}`, 'erro'); }
    setOcupado(false);
  }

  return (
    <div className="bloco-auto">
      <h3>Backup automático</h3>
      {!est?.ativo ? (<>
        <p>Escolha uma pasta do computador, de preferência <b>sincronizada com o Google Drive ou o OneDrive</b>: o app grava ali uma cópia por dia, sozinho, enquanto estiver aberto, e guarda os últimos 10 dias.</p>
        <button className="btn btn-primario" disabled={ocupado} onClick={ligar}>📁 Escolher pasta e ligar</button>
      </>) : (<>
        <p>✓ Ligado na pasta <b>{est.pasta}</b>{est.senha ? ', com senha' : ''}. Último backup: <b>{est.ultimo ? fmtData(est.ultimo) : 'ainda não'}</b>.</p>
        {est.erro && <p className="alerta-texto">Último erro: {est.erro}</p>}
        <div className="linha-imprimir">
          <button className="btn" disabled={ocupado} onClick={async () => {
            setOcupado(true);
            const r = await executarBackupAuto(true, true);
            aviso(r === 'feito' ? 'Backup gravado na pasta.' : r === 'permissao' ? 'Sem permissão para gravar na pasta.' : 'Não foi possível gravar o backup.', r === 'feito' ? 'ok' : 'erro');
            setOcupado(false);
          }}>Fazer agora</button>
          <button className="btn" disabled={ocupado} onClick={ligar}>Trocar pasta</button>
          <button className="btn btn-perigo" onClick={async () => { await desativarBackupAuto(); aviso('Backup automático desligado.'); }}>Desligar</button>
        </div>
        <p className="dica">Para restaurar, use <b>Restaurar backup</b> acima e escolha o arquivo mais recente da pasta.</p>
      </>)}
    </div>
  );
}
