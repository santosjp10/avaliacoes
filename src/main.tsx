// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import { iniciarAtualizacoes } from './ui/Atualizacao';
import { marcarOrigem } from './ui/Origem';
import { iniciarInstalacao } from './ui/Instalar';

iniciarAtualizacoes();
marcarOrigem();
iniciarInstalacao();

// No celular, abre direto no Corretor na primeira visita sem rota.
if (!location.hash || location.hash === '#' || location.hash === '#/') {
  const celular = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700;
  if (celular) location.hash = '#/corretor';
}

// Pede ao navegador para não apagar os dados locais por falta de espaço.
navigator.storage?.persist?.().catch(() => {});

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
