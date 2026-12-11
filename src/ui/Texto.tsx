// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { memo, useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { partesTexto, resumirTexto } from '../core/formula';

function renderizar(tex: string, destaque: boolean): string {
  // KaTeX escapa o texto; throwOnError: false mostra a fórmula com erro em vermelho, sem quebrar a tela
  return katex.renderToString(tex, { displayMode: destaque, throwOnError: false, strict: 'ignore', trust: false, output: 'html' });
}

/** Texto de questão com fórmulas ($…$). Sem fórmula, é só o texto. */
export const Texto = memo(function Texto({ texto, max }: { texto: string; max?: number }) {
  const partes = useMemo(() => partesTexto(max ? resumirTexto(texto, max) : texto), [texto, max]);
  if (partes.length === 1 && partes[0].tipo === 'texto') return <>{partes[0].valor}</>;
  return <>{partes.map((p, i) => p.tipo === 'texto'
    ? <span key={i}>{p.valor}</span>
    : <span key={i} className={p.tipo === 'destaque' ? 'formula-destaque' : 'formula'} dangerouslySetInnerHTML={{ __html: renderizar(p.valor, p.tipo === 'destaque') }} />)}</>;
});
