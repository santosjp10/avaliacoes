// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
//
// Convite para instalar o app (PWA). Aparece sozinho na primeira visita pelo navegador.
// Chrome, Edge, Samsung Internet e Opera permitem instalar por botão (evento beforeinstallprompt);
// Safari (iPhone/iPad/Mac) e Firefox não: para eles, o convite mostra o passo a passo do próprio navegador.
import { useEffect, useState } from 'react';
import { Modal } from './base';

interface EventoInstalar extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let evento: EventoInstalar | null = null;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach(f => f());
const CHAVE = 'convite-instalar';

/** Chamar logo no início (main.tsx): o navegador dispara o evento cedo e só uma vez. */
export function iniciarInstalacao() {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); evento = e as EventoInstalar; avisar(); });
  window.addEventListener('appinstalled', () => { evento = null; marcarVisto(); avisar(); });
}

export function rodandoInstalado(): boolean {
  try {
    return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch { return false; }
}

function jaVisto(): boolean { try { return localStorage.getItem(CHAVE) !== null; } catch { return true; } }
function marcarVisto() { try { localStorage.setItem(CHAVE, String(Date.now())); } catch { /* sem armazenamento: não insiste */ } }

export type Plataforma =
  | 'ios-safari' | 'ios-outro' | 'android-chromium' | 'android-firefox' | 'app-interno'
  | 'pc-chromium' | 'mac-safari' | 'pc-firefox' | 'outro';

/** Identifica sistema e navegador pelo userAgent (função pura, testável). */
export function detectarPlataforma(ua: string, toque = 0): Plataforma {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && toque > 1);
  const android = /Android/.test(ua);
  // navegador embutido em outro app (Instagram, Facebook, LinkedIn, Line…) ou WebView do Android: não instala
  if (/FBAN|FBAV|Instagram|LinkedInApp|Line\/|; wv\)/.test(ua)) return 'app-interno';
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua) ? 'ios-outro' : 'ios-safari';
  if (android) return /Firefox/.test(ua) ? 'android-firefox' : 'android-chromium';
  if (/Firefox/.test(ua)) return 'pc-firefox';
  if (/Edg\/|Chrome\/|Chromium\/|OPR\//.test(ua)) return 'pc-chromium';
  if (/Safari\//.test(ua) && /Macintosh/.test(ua)) return 'mac-safari';
  return 'outro';
}

function usarEvento() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set(x => x + 1); ouvintes.add(f); return () => { ouvintes.delete(f); }; }, []);
  return evento;
}

/** Ícone "Compartilhar" do Safari (quadrado com seta para cima). */
const Compartilhar = () => (
  <svg className="ico-passo" viewBox="0 0 24 24" aria-label="Compartilhar"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
);
const Menu = () => <b className="ico-texto" aria-label="menu">⋮</b>;

function Passos({ p }: { p: Plataforma }) {
  const lista: Record<Plataforma, React.ReactNode[]> = {
    'ios-safari': [<>Toque em <Compartilhar /> <b>Compartilhar</b>, na barra de baixo da tela.</>, <>Role a lista e toque em <b>Adicionar à Tela de Início</b>.</>, <>Toque em <b>Adicionar</b>, no canto de cima.</>],
    'ios-outro': [<>Toque em <Compartilhar /> <b>Compartilhar</b> (na barra de endereço ou no menu do navegador).</>, <>Toque em <b>Adicionar à Tela de Início</b> e depois em <b>Adicionar</b>.</>, <>Se a opção não aparecer, abra este endereço no <b>Safari</b> e faça o mesmo.</>],
    'android-chromium': [<>Toque no menu <Menu /> do navegador (canto de cima).</>, <>Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</>, <>Confirme em <b>Instalar</b>.</>],
    'android-firefox': [<>Toque no menu <Menu /> do Firefox.</>, <>Toque em <b>Instalar</b> (ou <b>Adicionar à tela inicial</b>).</>, <>Confirme em <b>Adicionar</b>.</>],
    'app-interno': [<>Você abriu o link <b>dentro de outro aplicativo</b> (WhatsApp, Instagram…), que não permite instalar.</>, <>Toque no menu <Menu /> ou <b>⋯</b> e escolha <b>Abrir no navegador</b> (Chrome ou Safari).</>, <>No navegador, este convite aparece de novo com a opção de instalar.</>],
    'pc-chromium': [<>Clique no ícone de instalar, no canto direito da barra de endereço, ou no menu <Menu /> do navegador.</>, <>Escolha <b>Instalar Avaliações</b> (no Edge: <b>Aplicativos → Instalar este site como aplicativo</b>).</>, <>O app ganha ícone na área de trabalho e no menu Iniciar.</>],
    'mac-safari': [<>No menu <b>Arquivo</b> do Safari, escolha <b>Adicionar ao Dock</b>.</>, <>Confirme em <b>Adicionar</b>.</>],
    'pc-firefox': [<>O Firefox para computador não instala aplicativos web.</>, <>Para instalar, abra este endereço no <b>Chrome</b> ou no <b>Edge</b>. Ou continue usando pelo navegador: tudo funciona igual.</>],
    'outro': [<>Procure, no menu do navegador, a opção <b>Instalar</b> ou <b>Adicionar à tela inicial</b>.</>],
  };
  return <ol className="passos-instalar">{lista[p].map((x, i) => <li key={i}>{x}</li>)}</ol>;
}

/** Janela de instalação (aberta sozinha na 1ª visita ou pelo botão "Instalar o aplicativo"). */
export function JanelaInstalar({ aoFechar }: { aoFechar: () => void }) {
  const ev = usarEvento();
  const p = detectarPlataforma(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  const celular = /^(ios|android)/.test(p) || p === 'app-interno';
  const [aguardando, setAguardando] = useState(false);
  const fechar = () => { marcarVisto(); aoFechar(); };

  async function instalar() {
    if (!ev) return;
    setAguardando(true);
    await ev.prompt();
    const r = await ev.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
    evento = null; setAguardando(false);
    if (r.outcome === 'accepted') fechar();
  }

  return (
    <Modal titulo={celular ? '📲 Instalar no celular' : '💻 Instalar no computador'} aoFechar={fechar}
      rodape={<>
        <button className="btn" onClick={fechar}>Continuar no navegador</button>
        {ev && <button className="btn btn-primario" disabled={aguardando} onClick={instalar}>Instalar agora</button>}
      </>}>
      <div className="convite-instalar">
        <img src="./apple-touch-icon.png" alt="" width="64" height="64" />
        <div>
          <p><b>Instale o Avaliações</b> para usá-lo como um aplicativo:</p>
          <ul>
            <li>ícone na {celular ? 'tela inicial' : 'área de trabalho'}, abre direto, em tela própria;</li>
            <li>funciona <b>sem internet</b> (inclusive a correção pelo celular);</li>
            <li>gratuito, sem loja de aplicativos e sem cadastro.</li>
          </ul>
        </div>
      </div>
      {ev ? <p className="dica">Toque em <b>Instalar agora</b> e confirme. Leva poucos segundos.</p> : <><p className="rotulo-passos">Como instalar neste navegador:</p><Passos p={p} /></>}
      <p className="dica">Prefere não instalar? Tudo funciona igual pelo navegador. Você pode instalar depois em <b>Ajustes → Instalar o aplicativo</b>{celular ? ' ou pelo link na tela do Corretor' : ''}.</p>
    </Modal>
  );
}

/** Abre a janela sozinha na primeira visita pelo navegador (nunca no app já instalado). */
export function ConviteInstalar() {
  const [aberta, setAberta] = useState(false);
  useEffect(() => {
    if (rodandoInstalado() || jaVisto()) return;
    const t = setTimeout(() => { if (!location.hash.startsWith('#/imprimir')) setAberta(true); }, 1200);
    return () => clearTimeout(t);
  }, []);
  return aberta ? <JanelaInstalar aoFechar={() => setAberta(false)} /> : null;
}

/** Botão para instalar depois (Ajustes, Corretor). Some quando o app já está instalado. */
export function BotaoInstalar({ className = 'btn', texto = '📲 Instalar o aplicativo' }: { className?: string; texto?: string }) {
  const [aberta, setAberta] = useState(false);
  if (rodandoInstalado()) return null;
  return <>
    <button className={className} onClick={() => setAberta(true)}>{texto}</button>
    {aberta && <JanelaInstalar aoFechar={() => setAberta(false)} />}
  </>;
}
