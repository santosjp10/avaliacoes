/// <reference types="vitest/config" />
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base relativa: o app funciona em qualquer subpasta (ex.: GitHub Pages /avaliacoes/)
// identificação da versão exibida no app (data da compilação + commit, quando disponível)
const agora = new Date();
const VERSAO = agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(/-/g, '.') + '-' +
  agora.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).replace(':', 'h') +
  (process.env.GITHUB_SHA ? '·' + process.env.GITHUB_SHA.slice(0, 7) : '');

// Aviso de autoria mantido no topo de cada arquivo JS/CSS publicado (a minificação remove os comentários do código).
const AVISO = `/*! Avaliações — Estúdio e Corretor · © 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
 *  Licença: GNU AGPL v3 + termos de autoria (NOTICE) · Original: https://github.com/santosjp10/avaliacoes · obra: jps-uft-aval-9c41e7 */
`;
const avisoAutoria: Plugin = {
  name: 'aviso-autoria',
  enforce: 'post',
  generateBundle(_, bundle) {
    for (const f of Object.values(bundle)) {
      if (f.type === 'chunk') f.code = AVISO + f.code;
      else if (f.fileName.endsWith('.css') && typeof f.source === 'string') f.source = AVISO + f.source;
    }
  },
};

export default defineConfig({
  base: './',
  define: { __VERSAO__: JSON.stringify(VERSAO) },
  plugins: [
    react(),
    avisoAutoria,
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'],
      manifest: {
        name: 'Avaliações — Estúdio e Corretor',
        short_name: 'Avaliações',
        description: 'Elaboração e correção de avaliações, no PC e no celular. © 2026 Jacinto Pereira Santos (UFT) · AGPL v3.',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f5f1ea',
        theme_color: '#0d0d0d',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'] },
    }),
  ],
  test: { environment: 'node' },
});
