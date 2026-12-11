// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { useLiveQuery } from 'dexie-react-hooks';
import type { ReactNode } from 'react';
import { Avisos, useRota } from './ui/base';
import { db, lerConfig } from './data/db';
import { Banco } from './studio/Banco';
import { Avaliacoes } from './studio/Avaliacoes';
import { AvaliacaoEditor } from './studio/AvaliacaoEditor';
import { Resultados } from './studio/Resultados';
import { Imprimir } from './studio/Imprimir';
import { Ajustes } from './studio/Ajustes';
import { Corretor } from './corretor/Corretor';
import { Compartilhado } from './studio/Compartilhado';
import { AvisoAtualizacao, VERSAO } from './ui/Atualizacao';
import { CreditoAutoria } from './ui/Sobre';
import { AvisoOrigem } from './ui/Origem';
import { ConviteInstalar } from './ui/Instalar';
import { AvisoBackupAuto } from './ui/BackupAuto';
import { EscolherPerfil, PerfilLateral, TelaBloqueio, useBloqueio } from './ui/Perfis';

export function App() {
  const { partes } = useRota();
  const [trava, abrir] = useBloqueio();
  const [p0, p1, p2] = partes;

  // perfil com senha: nada aparece antes da senha (inclusive impressão e Corretor)
  if (trava) return <><TelaBloqueio aoAbrir={abrir} /><Avisos /></>;
  if (p0 === 'perfis') return <><EscolherPerfil aoVoltar={() => history.back()} /><Avisos /></>;
  if (p0 === 'imprimir' && p1) return <><Imprimir id={p1} /><Avisos /></>;
  if (p0 === 'corretor') return <><AvisoOrigem /><AvisoAtualizacao /><Corretor /><ConviteInstalar /><Avisos /></>;

  let pagina: ReactNode;
  let titulo = 'Avaliações';
  if (p0 === 'questoes') { pagina = <Banco />; titulo = 'Banco de questões'; }
  else if (p0 === 'compartilhado') { pagina = <Compartilhado />; titulo = 'Banco compartilhado'; }
  else if (p0 === 'avaliacoes' && p1 && p2 === 'resultados') { pagina = <Resultados id={p1} />; titulo = 'Resultados'; }
  else if (p0 === 'avaliacoes' && p1) { pagina = <AvaliacaoEditor id={p1} />; titulo = 'Avaliação'; }
  else if (p0 === 'ajustes') { pagina = <Ajustes />; titulo = 'Ajustes e backup'; }
  else pagina = <Avaliacoes />;

  const secao = p0 === 'questoes' ? 'questoes' : p0 === 'compartilhado' ? 'compartilhado' : p0 === 'ajustes' ? 'ajustes' : 'avaliacoes';
  return (
    <div className="estudio">
      <aside className="lateral">
        <a className="marca" href="#/">
          <span className="marca-icone" aria-hidden>✓</span>
          <span><strong>Avaliações</strong><small>Estúdio</small></span>
        </a>
        <nav className="menu">
          <a className={secao === 'avaliacoes' ? 'ativo' : ''} href="#/" aria-current={secao === 'avaliacoes' ? 'page' : undefined}><span aria-hidden>📝</span> <span className="r-longo">Avaliações</span><span className="r-curto" aria-hidden>Provas</span></a>
          <a className={secao === 'questoes' ? 'ativo' : ''} href="#/questoes" aria-current={secao === 'questoes' ? 'page' : undefined}><span aria-hidden>📚</span> <span className="r-longo">Banco de questões</span><span className="r-curto" aria-hidden>Questões</span></a>
          <a className={secao === 'compartilhado' ? 'ativo' : ''} href="#/compartilhado" aria-current={secao === 'compartilhado' ? 'page' : undefined}><span aria-hidden>🌐</span> <span className="r-longo">Banco compartilhado</span><span className="r-curto" aria-hidden>Compartilhado</span></a>
          <a className={secao === 'ajustes' ? 'ativo' : ''} href="#/ajustes" aria-current={secao === 'ajustes' ? 'page' : undefined}><span aria-hidden>⚙️</span> <span className="r-longo">Ajustes e backup</span><span className="r-curto" aria-hidden>Ajustes</span></a>
          <div className="menu-sep" />
          <a href="#/corretor" className="menu-corretor"><span aria-hidden>📷</span> <span className="r-longo">Abrir Corretor</span><span className="r-curto" aria-hidden>Corretor</span></a>
        </nav>
        <PerfilLateral />
        <LembreteBackup />
        <small className="versao-app">versão {VERSAO}</small>
        <CreditoAutoria />
      </aside>
      <main className="principal">
        <AvisoOrigem />
        <AvisoAtualizacao />
        <ConviteInstalar />
        <AvisoBackupAuto />
        <header className="topo"><h1>{titulo}</h1></header>
        <div className="conteudo">{pagina}</div>
        <footer className="credito-celular"><CreditoAutoria /></footer>
      </main>
      <Avisos />
    </div>
  );
}

function LembreteBackup() {
  const info = useLiveQuery(async () => {
    const n = (await db.correcoes.count()) + (await db.questoes.count());
    const ultimo = await lerConfig<number>('ultimoBackup');
    return { n, ultimo };
  });
  if (!info || info.n === 0) return null;
  const dias = info.ultimo ? Math.floor((Date.now() - info.ultimo) / 86_400_000) : null;
  if (dias !== null && dias < 7) return <div className="lembrete ok">Backup em dia</div>;
  return (
    <a className="lembrete" href="#/ajustes">
      {dias === null ? 'Nenhum backup feito ainda.' : `Último backup há ${dias} dias.`} <u>Fazer agora</u>
    </a>
  );
}
