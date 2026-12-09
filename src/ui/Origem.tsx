// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { useState } from 'react';
import { AUTOR_APP } from '../config';

// Identificador da obra original (ver NOTICE). Não altere.
export const ID_OBRA = 'jps-uft-aval-9c41e7';

const ORIGINAL = atob('aHR0cHM6Ly9zYW50b3NqcDEwLmdpdGh1Yi5pby9hdmFsaWFjb2VzLw==');
const HOSTS = atob('c2FudG9zanAxMC5naXRodWIuaW98bG9jYWxob3N0fDEyNy4wLjAuMQ==').split('|');

/** true quando o app está rodando fora do endereço original (ou do ambiente de desenvolvimento). */
export function emCopia(host = location.hostname): boolean {
  return location.protocol !== 'file:' && !HOSTS.includes(host);
}

/** Marca a página com o identificador da obra (visível nas ferramentas do navegador). */
export function marcarOrigem() {
  try { document.documentElement.setAttribute('data-obra', ID_OBRA); } catch { /* sem DOM */ }
}

/**
 * Em cópias hospedadas em outro endereço, lembra a autoria e aponta a versão original.
 * Não bloqueia o uso (a AGPL permite redistribuir), apenas reforça a atribuição exigida no NOTICE.
 */
export function AvisoOrigem() {
  const [fechado, setFechado] = useState(() => { try { return sessionStorage.getItem('aviso-origem') === '1'; } catch { return false; } });
  if (fechado || !emCopia()) return null;
  return (
    <div className="faixa-origem" role="note">
      <span>Esta é uma cópia do aplicativo <b>Avaliações</b>, criado por <b>{AUTOR_APP}</b> (UFT). Versão original: <a href={ORIGINAL} target="_blank" rel="noopener noreferrer">{ORIGINAL.replace(/^https:\/\//, '')}</a></span>
      <button className="btn-icone" aria-label="Fechar aviso" onClick={() => { try { sessionStorage.setItem('aviso-origem', '1'); } catch { /* ignora */ } setFechado(true); }}>✕</button>
    </div>
  );
}

/** Codifica o identificador em caracteres de largura zero (invisíveis), para embutir em textos de crédito. */
export function marcaInvisivel(id = ID_OBRA): string {
  return [...id].map(c => c.charCodeAt(0).toString(2).padStart(8, '0').replace(/0/g, '\u200b').replace(/1/g, '\u200c')).join('\u2060');
}
