// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
// Arquivo do banco de questões do professor (formato AVQ1): exportar todas ou só as filtradas e
// importar JUNTANDO ao banco do aparelho, sem apagar nada e sem duplicar questões iguais.
// Diferente do backup completo, não leva avaliações, correções nem a chave do professor.
import type { Questao } from './types';
import { novoId } from './util';

export const FORMATO_BANCO = 'AVQ1';

export interface ArquivoBanco {
  formato: typeof FORMATO_BANCO;
  versao: 1;
  exportadoEm: string;
  /** Quem exportou (opcional, só informativo). */
  professor?: string;
  descricao?: string;
  total: number;
  questoes: Questao[];
}

export function montarArquivoBanco(questoes: Questao[], meta: { professor?: string; descricao?: string } = {}): ArquivoBanco {
  return { formato: FORMATO_BANCO, versao: 1, exportadoEm: new Date().toISOString(), ...meta, total: questoes.length, questoes };
}

export function ehArquivoBanco(x: unknown): x is ArquivoBanco {
  return !!x && typeof x === 'object' && (x as ArquivoBanco).formato === FORMATO_BANCO && Array.isArray((x as ArquivoBanco).questoes);
}

const norm = (s: string) => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();

/** Identidade de conteúdo: mesmo tipo, enunciado, alternativas e resposta = mesma questão (ids e datas não importam). */
export function assinatura(q: Questao): string {
  const alts = q.tipo === 'me' ? q.alternativas.map(a => norm(a.texto)) : [];
  const resp = q.tipo === 'me' ? String(q.alternativas.findIndex(a => a.id === q.correta)) : String(q.correta ?? '');
  return [q.tipo, norm(q.enunciado), alts.join('¦'), resp, q.imagens.length].join('§');
}

function valida(q: unknown): q is Questao {
  const x = q as Questao;
  return !!x && typeof x === 'object' && ['me', 'vf', 'disc'].includes(x.tipo) && typeof x.enunciado === 'string' && x.enunciado.trim().length > 0 &&
    Array.isArray(x.alternativas) && Array.isArray(x.imagens) && (x.tipo !== 'me' || x.alternativas.some(a => a.id === x.correta));
}

/** Copia a questão com ids novos (evita colisão com questões de outro aparelho), preservando autoria e classificação. */
function comIdsNovos(q: Questao, agora: number): Questao {
  const ids = new Map(q.alternativas.map(a => [a.id, novoId()]));
  return {
    ...q, id: novoId(),
    alternativas: q.alternativas.map(a => ({ id: ids.get(a.id)!, texto: a.texto })),
    correta: q.tipo === 'me' ? ids.get(q.correta ?? '') ?? null : q.correta,
    disciplina: q.disciplina || 'Geral', assunto: q.assunto ?? '', nivel: q.nivel ?? 'Médio', linhas: q.linhas ?? 8, criterio: q.criterio ?? '',
    criadaEm: q.criadaEm || agora, atualizadaEm: agora,
  };
}

/** Junta as questões do arquivo às existentes. Devolve só as novas (para gravar) e os totais. */
export function juntarBanco(existentes: Questao[], arquivo: ArquivoBanco, agora = Date.now()) {
  const vistas = new Set(existentes.map(assinatura));
  const novas: Questao[] = [];
  let repetidas = 0, invalidas = 0;
  for (const q of arquivo.questoes) {
    if (!valida(q)) { invalidas++; continue; }
    const s = assinatura(q);
    if (vistas.has(s)) { repetidas++; continue; }
    vistas.add(s);
    novas.push(comIdsNovos(q, agora));
  }
  return { novas, repetidas, invalidas };
}

/** Nome do arquivo: banco_questoes_<filtro>_<data>.json */
export function nomeArquivoBanco(descricao: string, data = new Date()): string {
  const d = data.toLocaleDateString('sv-SE');
  const s = descricao.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return `banco_questoes${s ? '_' + s : ''}_${d}.json`;
}
