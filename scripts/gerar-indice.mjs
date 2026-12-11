// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
// Uso: node scripts/gerar-indice.mjs  → gera banco/catalogo.json e banco/indice/<componente>.json
import { gerarIndice } from './banco-lib.mjs';
const i = gerarIndice(new URL('../banco', import.meta.url).pathname);
console.log(`Índice do banco aberto: ${i.total} questão(ões).`);
