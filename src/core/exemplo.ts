// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
// Avaliação de exemplo: 7 questões de Ciências e uma avaliação já publicada, para experimentar
// imprimir e corrigir pelo celular em poucos minutos. Tudo marcado com o assunto "Exemplo".
import type { Avaliacao, Questao } from './types';
import { gerarVersoes, validarParaPublicar } from './gabarito';
import { novoId } from './util';

export const ASSUNTO_EXEMPLO = 'Exemplo';

type Modelo = { tipo: Questao['tipo']; enunciado: string; alternativas?: string[]; correta?: number | 'V' | 'F'; nivel?: Questao['nivel']; criterio?: string; linhas?: number };

const MODELOS: Modelo[] = [
  { tipo: 'me', enunciado: 'Qual gás as plantas liberam para o ambiente durante a fotossíntese?', alternativas: ['Oxigênio', 'Gás carbônico', 'Nitrogênio', 'Hidrogênio'], correta: 0, nivel: 'Fácil' },
  { tipo: 'me', enunciado: 'Qual planeta do Sistema Solar está mais próximo do Sol?', alternativas: ['Vênus', 'Mercúrio', 'Terra', 'Marte'], correta: 1, nivel: 'Fácil' },
  { tipo: 'me', enunciado: 'Ao nível do mar, a água pura ferve a aproximadamente:', alternativas: ['0 °C', '50 °C', '100 °C', '200 °C'], correta: 2, nivel: 'Médio' },
  { tipo: 'me', enunciado: 'Qual órgão do corpo humano bombeia o sangue para todo o organismo?', alternativas: ['Pulmão', 'Fígado', 'Estômago', 'Coração'], correta: 3, nivel: 'Fácil' },
  { tipo: 'vf', enunciado: 'A Lua tem luz própria.', correta: 'F', nivel: 'Fácil', criterio: 'Falsa: a Lua reflete a luz do Sol.' },
  { tipo: 'vf', enunciado: 'O solo é formado, em parte, pela decomposição de rochas.', correta: 'V', nivel: 'Médio' },
  { tipo: 'disc', enunciado: 'Explique, com suas palavras, por que a água é importante para os seres vivos.', nivel: 'Médio', linhas: 5, criterio: 'Citar ao menos duas funções: transporte de substâncias, regulação da temperatura, participação em reações do organismo, hidratação.' },
];

export function questoesExemplo(agora = Date.now()): Questao[] {
  return MODELOS.map((m, i) => {
    const alternativas = (m.alternativas ?? []).map(texto => ({ id: novoId(), texto }));
    return {
      id: novoId(), tipo: m.tipo, enunciado: m.enunciado, alternativas,
      correta: m.tipo === 'me' ? alternativas[m.correta as number].id : m.tipo === 'vf' ? (m.correta as string) : null,
      disciplina: 'Ciências', assunto: ASSUNTO_EXEMPLO, nivel: m.nivel ?? 'Médio', ano: '6º ano EF', bncc: [],
      imagens: [], linhas: m.linhas ?? 8, criterio: m.criterio ?? '', criadaEm: agora - i, atualizadaEm: agora - i,
    };
  });
}

/** Monta a avaliação de exemplo já publicada (2 versões embaralhadas). */
export function avaliacaoExemplo(questoes: Questao[], codigo: string, cabecalho: { instituicao?: string; curso?: string } = {}, agora = Date.now()): Avaliacao {
  const rascunho: Avaliacao = {
    id: novoId(), titulo: 'Avaliação de exemplo — Ciências', codigo, disciplina: 'Ciências', turma: '', data: '',
    instituicao: cabecalho.instituicao ?? '', curso: cabecalho.curso ?? '',
    instrucoes: 'Exemplo para experimentar o aplicativo: imprima, marque algumas respostas e corrija pelo celular.',
    itens: questoes.map(q => ({ questaoId: q.id, peso: q.tipo === 'disc' ? 2 : 1 })), nVersoes: 2,
    embaralharQuestoes: true, embaralharAlternativas: true, status: 'rascunho', criadaEm: agora, atualizadaEm: agora,
  };
  const erros = validarParaPublicar(rascunho, new Map(questoes.map(q => [q.id, q])));
  if (erros.length) throw new Error(erros[0]);
  const snapshot = questoes.map(q => structuredClone(q));
  return { ...rascunho, status: 'publicada', snapshot, pesos: rascunho.itens.map(i => i.peso), versoes: gerarVersoes(snapshot, rascunho), publicadaEm: agora };
}
