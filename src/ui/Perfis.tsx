// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
// Tela de bloqueio (senha do perfil), escolha de professor e painel de perfis em Ajustes.
import { useEffect, useState } from 'react';
import Dexie from 'dexie';
import { aviso } from './base';
import {
  BLOQUEIO_MS, PADRAO, bloqueado, bloquearAgora, conferirPin, criarPerfil, definirPin, listarPerfis, nomeBanco,
  perfilAtivo, removerPerfil, renomearPerfil, renovarDesbloqueio, trocarPerfil, type Perfil,
} from '../data/perfis';

/** true enquanto o perfil ativo estiver bloqueado. Renova o prazo com o uso e bloqueia após 15 min parado. */
export function useBloqueio(): [boolean, () => void] {
  const [trava, setTrava] = useState(() => bloqueado());
  useEffect(() => {
    if (!perfilAtivo().pin) return;
    let ultimo = 0;
    const uso = () => { const agora = Date.now(); if (!bloqueado() && agora - ultimo > 20_000) { ultimo = agora; renovarDesbloqueio(); } };
    const eventos = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    eventos.forEach(e => window.addEventListener(e, uso, { passive: true }));
    const t = setInterval(() => setTrava(bloqueado()), 15_000);
    const vis = () => setTrava(bloqueado());
    document.addEventListener('visibilitychange', vis);
    return () => { eventos.forEach(e => window.removeEventListener(e, uso)); clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return [trava, () => setTrava(false)];
}

export function TelaBloqueio({ aoAbrir }: { aoAbrir: () => void }) {
  const p = perfilAtivo();
  const [pin, setPin] = useState('');
  const [erro, setErro] = useState(false);
  const [escolhendo, setEscolhendo] = useState(false);
  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    if (await conferirPin(p, pin)) { renovarDesbloqueio(p.id); aoAbrir(); } else { setErro(true); setPin(''); }
  }
  if (escolhendo) return <EscolherPerfil aoVoltar={() => setEscolhendo(false)} />;
  return (
    <main className="tela-bloqueio">
      <form className="cartao-bloqueio" onSubmit={entrar}>
        <span className="marca-icone grande" aria-hidden>✓</span>
        <h1>Avaliações</h1>
        <p>Perfil de <b>{p.nome}</b></p>
        <label className="rotulo">Senha
          <input className="campo" type="password" inputMode="numeric" autoComplete="current-password" autoFocus value={pin} onChange={e => { setPin(e.target.value); setErro(false); }} />
        </label>
        {erro && <p className="erro-texto" role="alert">Senha incorreta.</p>}
        <button className="btn btn-primario" type="submit">Entrar</button>
        {listarPerfis().length > 1 && <button className="btn-link" type="button" onClick={() => setEscolhendo(true)}>Sou outro professor</button>}
      </form>
    </main>
  );
}

export function EscolherPerfil({ aoVoltar }: { aoVoltar?: () => void }) {
  const atual = perfilAtivo();
  return (
    <main className="tela-bloqueio">
      <div className="cartao-bloqueio">
        <h1>Quem está usando?</h1>
        <p className="dica">Cada professor tem as próprias questões, provas e correções neste computador.</p>
        <ul className="lista-perfis">
          {listarPerfis().map(p => (
            <li key={p.id}><button className={`btn ${p.id === atual.id ? 'btn-primario' : ''}`} onClick={() => { bloquearAgora(atual.id); trocarPerfil(p.id); }}>{p.pin ? '🔒 ' : '👤 '}{p.nome}</button></li>
          ))}
        </ul>
        {aoVoltar && <button className="btn-link" onClick={aoVoltar}>Voltar</button>}
      </div>
    </main>
  );
}

/** Painel em Ajustes: professores neste computador, senha, bloqueio. */
export function PainelPerfis() {
  const [, atualizar] = useState(0);
  const recarregar = () => atualizar(x => x + 1);
  const atual = perfilAtivo();
  const perfis = listarPerfis();

  async function senha() {
    const p1 = prompt(`Nova senha para o perfil "${atual.nome}" (mínimo 4 caracteres):`);
    if (p1 === null) return;
    if (p1.length < 4) { aviso('A senha precisa ter ao menos 4 caracteres.', 'erro'); return; }
    if (prompt('Digite a senha de novo, para confirmar:') !== p1) { aviso('As senhas não conferem.', 'erro'); return; }
    await definirPin(atual.id, p1); recarregar();
    aviso('Senha definida. O app pede a senha ao abrir e depois de 15 minutos sem uso.');
  }
  async function tirarSenha() {
    const p1 = prompt('Para remover a senha, digite a senha atual:');
    if (p1 === null) return;
    if (!(await conferirPin(atual, p1))) { aviso('Senha incorreta.', 'erro'); return; }
    await definirPin(atual.id, null); recarregar(); aviso('Senha removida.');
  }
  function novo() {
    const nome = prompt('Nome do professor (aparece na tela de escolha):')?.trim();
    if (!nome) return;
    const p = criarPerfil(nome);
    if (confirm(`Perfil "${nome}" criado, com banco de questões vazio. Abrir agora?`)) { bloquearAgora(atual.id); trocarPerfil(p.id); } else recarregar();
  }
  function renomear(p: Perfil) {
    const nome = prompt('Novo nome:', p.nome)?.trim();
    if (nome) { renomearPerfil(p.id, nome); recarregar(); }
  }
  async function excluir(p: Perfil) {
    if (p.id === atual.id) { aviso('Abra outro perfil antes de excluir este.', 'info'); return; }
    if (p.pin) {
      const s = prompt(`O perfil "${p.nome}" tem senha. Digite a senha dele para excluir:`);
      if (s === null) return;
      if (!(await conferirPin(p, s))) { aviso('Senha incorreta.', 'erro'); return; }
    }
    if (prompt(`Isso APAGA todas as questões, provas e correções de "${p.nome}" neste computador. Faça backup antes. Para confirmar, digite o nome do perfil:`) !== p.nome) return;
    await Dexie.delete(nomeBanco(p.id));
    if (p.id === PADRAO) renomearPerfil(PADRAO, 'Professor(a)'); else removerPerfil(p.id);
    recarregar(); aviso('Perfil excluído.');
  }

  return (
    <section className="painel" id="perfis">
      <h2 className="titulo-painel">Professores neste computador</h2>
      <p>Se mais de um professor usa este computador (sala dos professores, laboratório), crie um <b>perfil para cada um</b>: questões, provas e correções ficam separadas. Com uma <b>senha</b>, o app pede a senha ao abrir e bloqueia sozinho após {BLOQUEIO_MS / 60_000} minutos sem uso.</p>
      <ul className="lista-turmas">
        {perfis.map(p => (
          <li key={p.id}>
            <b>{p.pin ? '🔒 ' : '👤 '}{p.nome}{p.id === atual.id && <span className="tag" style={{ marginLeft: 8 }}>em uso</span>}</b>
            <button className="btn btn-sm" onClick={() => renomear(p)}>Renomear</button>
            {p.id !== atual.id && <button className="btn btn-sm" onClick={() => { bloquearAgora(atual.id); trocarPerfil(p.id); }}>Abrir</button>}
            {p.id !== atual.id && <button className="btn btn-sm btn-perigo" onClick={() => excluir(p)}>Excluir</button>}
          </li>
        ))}
      </ul>
      <div className="linha-imprimir">
        <button className="btn" onClick={novo}>+ Novo professor</button>
        {atual.pin
          ? <><button className="btn" onClick={senha}>Trocar senha</button><button className="btn" onClick={tirarSenha}>Remover senha</button><button className="btn btn-primario" onClick={() => { bloquearAgora(); location.reload(); }}>🔒 Bloquear agora</button></>
          : <button className="btn btn-primario" onClick={senha}>🔒 Definir senha para “{atual.nome}”</button>}
      </div>
      <p className="dica">A senha impede que outra pessoa abra o seu perfil pelo aplicativo. Ela não criptografa os dados guardados no navegador: em computador de uso coletivo, faça backup com senha e não deixe a sessão do sistema aberta.</p>
    </section>
  );
}

/** Linha na barra lateral: professor em uso, trocar e bloquear (só aparece com mais de um perfil ou com senha). */
export function PerfilLateral() {
  const p = perfilAtivo();
  const varios = listarPerfis().length > 1;
  if (!varios && !p.pin) return null;
  return (
    <div className="perfil-lateral">
      <span title="Professor em uso">{p.pin ? '🔒' : '👤'} {p.nome}</span>
      <span>
        {varios && <a href="#/perfis">trocar</a>}
        {p.pin && <> · <a href="#/" onClick={e => { e.preventDefault(); bloquearAgora(); location.reload(); }}>bloquear</a></>}
      </span>
    </div>
  );
}
