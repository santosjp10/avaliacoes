// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { useLiveQuery } from 'dexie-react-hooks';
import type { Avaliacao } from '../core/types';
import { db, gravarConfig, lerConfig } from '../data/db';
import { ASSUNTO_EXEMPLO, avaliacaoExemplo, questoesExemplo } from '../core/exemplo';
import { Vazio, aviso, ir } from '../ui/base';
import { novoId, fmtNum } from '../core/util';
import { valorTotal } from '../core/gabarito';

export function avaliacaoNova(): Avaliacao {
  const agora = Date.now();
  return {
    id: novoId(), titulo: '', codigo: '', disciplina: '', turma: '', data: '', instrucoes: '',
    itens: [], nVersoes: 2, embaralharQuestoes: true, embaralharAlternativas: true,
    status: 'rascunho', criadaEm: agora, atualizadaEm: agora,
  };
}

const CHAVE_PASSOS = 'primeirosPassosOcultos';

/** Cria 7 questões de Ciências e uma avaliação já publicada, para experimentar imprimir e corrigir. */
export async function criarExemplo(): Promise<string> {
  const cab = await lerConfig<CabecalhoPadrao>(CHAVE_CABECALHO);
  let codigo = 'EXEMPLO-1';
  for (let n = 2; await db.avaliacoes.where('codigo').equals(codigo).count(); n++) codigo = `EXEMPLO-${n}`;
  const qs = questoesExemplo();
  const av = avaliacaoExemplo(qs, codigo, cab ?? {});
  await db.transaction('rw', db.questoes, db.avaliacoes, async () => { await db.questoes.bulkAdd(qs); await db.avaliacoes.add(av); });
  return av.id;
}

/** Guia de primeiro uso: o que é cada parte do app e os 3 passos, com o progresso de cada um. */
function PrimeirosPassos({ nQuestoes, publicadas, nCorrecoes }: { nQuestoes: number; publicadas: number; nCorrecoes: number }) {
  const passos = [
    { feito: nQuestoes > 0, titulo: 'Tenha questões no seu banco', texto: <>Crie questões em <a href="#/questoes">Banco de questões</a> ou copie prontas do <a href="#/compartilhado">Banco compartilhado</a>.</> },
    { feito: publicadas > 0, titulo: 'Monte e publique uma avaliação', texto: <>Em <b>+ Nova avaliação</b>, escolha as questões e clique em <b>Publicar</b>: o app gera as versões embaralhadas e a prova fica pronta para imprimir.</> },
    { feito: nCorrecoes > 0, titulo: 'Imprima e corrija pelo celular', texto: <>Imprima as provas. No celular, abra o app (<b>Corretor</b>), ligue-o a este computador uma única vez em <a href="#/ajustes">Ajustes → Parear o celular</a> e fotografe as folhas: a nota sai na hora.</> },
  ];
  const feitos = passos.filter(p => p.feito).length;
  async function exemplo() {
    try { const id = await criarExemplo(); aviso('Avaliação de exemplo criada: imprima, marque algumas bolhas e corrija pelo celular.'); ir(`avaliacoes/${id}`); }
    catch (e) { aviso((e as Error).message, 'erro'); }
  }
  return (
    <section className="painel primeiros-passos" aria-label="Primeiros passos">
      <div className="pp-topo">
        <div>
          <h2>👋 Primeiros passos <small>{feitos} de 3</small></h2>
          <p>O app tem duas partes: o <b>Estúdio</b>, no computador, onde você cria questões e provas, e o <b>Corretor</b>, no celular, que corrige as folhas pela câmera, mesmo sem internet.</p>
        </div>
        <button className="btn-icone" title="Ocultar primeiros passos" aria-label="Ocultar primeiros passos" onClick={() => gravarConfig(CHAVE_PASSOS, true)}>✕</button>
      </div>
      <ol className="pp-passos">
        {passos.map((p, i) => (
          <li key={i} className={p.feito ? 'feito' : ''}>
            <span className="pp-num" aria-hidden>{p.feito ? '✓' : i + 1}</span>
            <div><b>{p.titulo}</b>{p.feito && <span className="sr-only"> (concluído)</span>}<p>{p.texto}</p></div>
          </li>
        ))}
      </ol>
      {publicadas === 0 && (
        <div className="pp-exemplo">
          <button className="btn btn-primario" onClick={exemplo}>✨ Criar avaliação de exemplo</button>
          <span className="dica">Para experimentar em 5 minutos: cria 7 questões de Ciências (assunto “{ASSUNTO_EXEMPLO}”) e uma prova pronta para imprimir. Pode apagar depois.</span>
        </div>
      )}
    </section>
  );
}

/** Instituição e curso usados por último: preenchem o cabeçalho das novas avaliações. */
export interface CabecalhoPadrao { instituicao: string; curso: string }
export const CHAVE_CABECALHO = 'cabecalhoPadrao';

export async function duplicarComoRascunho(av: Avaliacao): Promise<string> {
  const agora = Date.now();
  const nova: Avaliacao = {
    ...avaliacaoNova(), titulo: av.titulo + ' (cópia)', codigo: av.codigo ? av.codigo + '-2' : '', disciplina: av.disciplina, instituicao: av.instituicao, curso: av.curso, turma: av.turma,
    instrucoes: av.instrucoes, itens: av.itens.map(i => ({ ...i })), nVersoes: av.nVersoes,
    embaralharQuestoes: av.embaralharQuestoes, embaralharAlternativas: av.embaralharAlternativas, criadaEm: agora, atualizadaEm: agora,
  };
  await db.avaliacoes.put(nova);
  return nova.id;
}

export function Avaliacoes() {
  const dados = useLiveQuery(async () => {
    const avs = await db.avaliacoes.orderBy('atualizadaEm').reverse().toArray();
    const cont = new Map<string, number>();
    await db.correcoes.each(c => cont.set(c.avaliacaoId, (cont.get(c.avaliacaoId) ?? 0) + 1));
    return { avs, cont, nQuestoes: await db.questoes.count(), nCorrecoes: await db.correcoes.count(), passosOcultos: !!(await lerConfig<boolean>(CHAVE_PASSOS)) };
  }, []);

  async function nova() {
    const cab = await lerConfig<CabecalhoPadrao>(CHAVE_CABECALHO);
    const av: Avaliacao = { ...avaliacaoNova(), instituicao: cab?.instituicao ?? '', curso: cab?.curso ?? '' };
    await db.avaliacoes.put(av);
    ir(`avaliacoes/${av.id}`);
  }

  async function excluir(av: Avaliacao, n: number) {
    const msg = n > 0 ? `Excluir "${av.titulo || 'sem título'}" e as ${n} correção(ões) registradas? Esta ação não pode ser desfeita.` : `Excluir "${av.titulo || 'sem título'}"?`;
    if (!confirm(msg)) return;
    await db.transaction('rw', db.avaliacoes, db.correcoes, async () => {
      await db.correcoes.where('avaliacaoId').equals(av.id).delete();
      await db.avaliacoes.delete(av.id);
    });
    aviso('Avaliação excluída.');
  }

  if (!dados) return null;
  const { avs, cont, nQuestoes, nCorrecoes, passosOcultos } = dados;
  const publicadas = avs.filter(a => a.status === 'publicada').length;
  return (
    <>
      {!passosOcultos && <PrimeirosPassos nQuestoes={nQuestoes} publicadas={publicadas} nCorrecoes={nCorrecoes} />}
      <div className="barra-acoes">
        <button className="btn btn-primario" onClick={nova}>+ Nova avaliação</button>
      </div>
      {avs.length === 0 ? (
        <Vazio icone="📝" titulo="Nenhuma avaliação ainda">
          {nQuestoes === 0
            ? <p>Comece cadastrando questões no <a href="#/questoes">Banco de questões</a> (ou importe as do ProvaSystem) e depois monte sua primeira avaliação.</p>
            : <p>Você tem {nQuestoes} questões no banco. Clique em <b>Nova avaliação</b> para montar a primeira prova.</p>}
        </Vazio>
      ) : (
        <div className="grade-cartoes">
          {avs.map(av => {
            const n = cont.get(av.id) ?? 0;
            return (
              <article key={av.id} className="cartao-av">
                <div className="cartao-av-topo">
                  <span className={`status ${av.status}`}>{av.status === 'publicada' ? 'Publicada' : 'Rascunho'}</span>
                  <code>{av.codigo || '—'}</code>
                </div>
                <h3><a href={`#/avaliacoes/${av.id}`}>{av.titulo || 'Sem título'}</a></h3>
                <p className="meta">{[av.disciplina, av.turma, av.data && new Date(av.data + 'T12:00').toLocaleDateString('pt-BR')].filter(Boolean).join(' · ') || '—'}</p>
                <dl className="numeros">
                  <div><dt>Questões</dt><dd>{av.itens.length}</dd></div>
                  <div><dt>Versões</dt><dd>{av.nVersoes}</dd></div>
                  <div><dt>Valor</dt><dd>{fmtNum(valorTotal(av), 2)}</dd></div>
                  <div><dt>Corrigidas</dt><dd>{n}</dd></div>
                </dl>
                <div className="acoes">
                  <a className="btn btn-sm" href={`#/avaliacoes/${av.id}`}>{av.status === 'publicada' ? 'Abrir' : 'Editar'}</a>
                  {av.status === 'publicada' && <a className="btn btn-sm btn-primario" href={`#/avaliacoes/${av.id}/resultados`}>Resultados</a>}
                  <button className="btn btn-sm btn-perigo" onClick={() => excluir(av, n)}>Excluir</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
