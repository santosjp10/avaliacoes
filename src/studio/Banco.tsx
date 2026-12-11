// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Questao } from '../core/types';
import { chaveDoEstudio, db } from '../data/db';
import { Vazio, aviso, escolherArquivo } from '../ui/base';
import { QuestaoEditor, questaoNova } from './QuestaoEditor';
import { Contribuir } from './Contribuir';
import { importarLegado } from '../core/legado';
import { LETRAS, novoId } from '../core/util';
import { ANOS } from '../core/compartilhado';
import { ehArquivoBanco, juntarBanco, montarArquivoBanco, nomeArquivoBanco } from '../core/bancoArquivo';
import { baixar } from '../data/backup';
import { Texto } from '../ui/Texto';

export const ROTULO_TIPO = { me: 'ME', vf: 'V/F', disc: 'DISC' } as const;

export interface Filtro { busca: string; disciplina: string; tipo: string; nivel: string; ano?: string }

/** Filtra por disciplina, tipo, nível e ano; a busca procura no enunciado, assunto, disciplina e códigos BNCC. */
export function filtrarQuestoes<Q extends Pick<Questao, 'enunciado' | 'assunto' | 'disciplina' | 'tipo' | 'nivel' | 'ano' | 'bncc'>>(qs: Q[], f: Filtro): Q[] {
  const b = f.busca.trim().toLowerCase();
  return qs.filter(q =>
    (!f.disciplina || q.disciplina === f.disciplina) && (!f.tipo || q.tipo === f.tipo) && (!f.nivel || q.nivel === f.nivel) && (!f.ano || q.ano === f.ano) &&
    (!b || q.enunciado.toLowerCase().includes(b) || q.assunto.toLowerCase().includes(b) || q.disciplina.toLowerCase().includes(b) || (q.bncc ?? []).some(c => c.toLowerCase().includes(b))));
}

/** Anos/séries presentes numa lista de questões, na ordem da lista ANOS. */
export function anosPresentes(qs: { ano?: string }[]): string[] {
  const s = new Set(qs.map(q => q.ano).filter(Boolean) as string[]);
  return ANOS.filter(a => s.has(a));
}

export function Filtros({ f, setF, disciplinas, anos = [], semDisciplina }: { f: Filtro; setF: (f: Filtro) => void; disciplinas: string[]; anos?: string[]; semDisciplina?: boolean }) {
  return (
    <div className="filtros">
      <input className="campo" type="search" placeholder="Buscar no enunciado, assunto, código BNCC…" value={f.busca} onChange={e => setF({ ...f, busca: e.target.value })} />
      {!semDisciplina && (
        <select className="campo" value={f.disciplina} onChange={e => setF({ ...f, disciplina: e.target.value })} aria-label="Disciplina">
          <option value="">Todas as disciplinas</option>{disciplinas.map(d => <option key={d}>{d}</option>)}
        </select>
      )}
      {anos.length > 0 && (
        <select className="campo" value={f.ano ?? ''} onChange={e => setF({ ...f, ano: e.target.value })} aria-label="Ano/série">
          <option value="">Todos os anos/séries</option>{anos.map(a => <option key={a}>{a}</option>)}
        </select>
      )}
      <select className="campo" value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })} aria-label="Tipo">
        <option value="">Todos os tipos</option><option value="me">Múltipla escolha</option><option value="vf">V/F</option><option value="disc">Discursiva</option>
      </select>
      <select className="campo" value={f.nivel} onChange={e => setF({ ...f, nivel: e.target.value })} aria-label="Nível">
        <option value="">Todos os níveis</option><option>Fácil</option><option>Médio</option><option>Difícil</option>
      </select>
    </div>
  );
}

export function Banco() {
  const questoes = useLiveQuery(() => db.questoes.orderBy('atualizadaEm').reverse().toArray(), []);
  const [f, setF] = useState<Filtro>({ busca: '', disciplina: '', tipo: '', nivel: '', ano: '' });
  const [editando, setEditando] = useState<Questao | null>(null);
  const [contribuindo, setContribuindo] = useState<Questao | null>(null);
  const disciplinas = useMemo(() => [...new Set((questoes ?? []).map(q => q.disciplina))].sort(), [questoes]);
  const lista = useMemo(() => filtrarQuestoes(questoes ?? [], f), [questoes, f]);

  const filtrando = !!(f.busca.trim() || f.disciplina || f.tipo || f.nivel || f.ano);
  const descricaoFiltro = [f.disciplina, f.ano, f.tipo && ROTULO_TIPO[f.tipo as Questao['tipo']], f.nivel, f.busca.trim() && `"${f.busca.trim()}"`].filter(Boolean).join(' · ');

  /** Exporta só as questões (todas, ou as que estão na tela com os filtros). */
  async function exportar() {
    if (!lista.length) { aviso('Nenhuma questão para exportar.', 'info'); return; }
    const professor = (await chaveDoEstudio()).professor;
    const arq = montarArquivoBanco(lista, { professor, descricao: filtrando ? descricaoFiltro : 'Banco completo' });
    baixar(new Blob([JSON.stringify(arq)], { type: 'application/json' }), nomeArquivoBanco(filtrando ? descricaoFiltro : ''));
    aviso(`${lista.length} questão(ões) exportada(s). Para usar noutro computador ou com um colega: Banco de questões → Importar.`);
  }

  /** Importa um arquivo de banco (junta, sem apagar nem duplicar) ou o banco do ProvaSystem. */
  async function importar() {
    const arq = await escolherArquivo('.json,application/json');
    if (!arq) return;
    try {
      const dados = JSON.parse(await arq.text());
      if (ehArquivoBanco(dados)) {
        const r = juntarBanco(await db.questoes.toArray(), dados);
        if (r.novas.length) await db.questoes.bulkAdd(r.novas);
        const partes = [`${r.novas.length} questão(ões) nova(s) adicionada(s)`];
        if (r.repetidas) partes.push(`${r.repetidas} já estava(m) no seu banco`);
        if (r.invalidas) partes.push(`${r.invalidas} com problema ignorada(s)`);
        aviso(partes.join(' · ') + '. Nada foi apagado.', r.novas.length ? 'ok' : 'info');
        return;
      }
      const r = importarLegado(dados);
      await db.questoes.bulkPut(r.questoes);
      aviso(`${r.questoes.length} questão(ões) importada(s)${r.avisos.length ? ` — ${r.avisos.length} precisam de revisão` : ''}.`, r.avisos.length ? 'info' : 'ok');
      if (r.avisos.length) console.warn(r.avisos);
    } catch (e) { aviso((e as Error).message, 'erro'); }
  }

  async function excluir(q: Questao) {
    if (!confirm('Excluir esta questão do banco? Avaliações já publicadas não são afetadas.')) return;
    await db.questoes.delete(q.id);
    aviso('Questão excluída.');
  }

  async function duplicar(q: Questao) {
    const ids = new Map(q.alternativas.map(a => [a.id, novoId()]));
    const c: Questao = { ...q, id: novoId(), alternativas: q.alternativas.map(a => ({ ...a, id: ids.get(a.id)! })), correta: q.tipo === 'me' ? ids.get(q.correta!) ?? null : q.correta, criadaEm: Date.now(), atualizadaEm: Date.now() };
    await db.questoes.put(c);
    setEditando(c);
  }

  if (!questoes) return null;
  return (
    <>
      <div className="barra-acoes">
        <button className="btn btn-primario" onClick={() => setEditando(questaoNova(f.disciplina))}>+ Nova questão</button>
        <button className="btn" onClick={importar} title="Junta ao seu banco as questões de um arquivo exportado por este app (de outro computador ou de um colega), sem apagar nem duplicar. Também aceita o arquivo do ProvaSystem.">⬆ Importar</button>
        <button className="btn" onClick={exportar} disabled={!lista.length} title={filtrando ? `Exporta só as ${lista.length} questões filtradas (${descricaoFiltro})` : 'Exporta todas as questões do seu banco'}>⬇ Exportar {filtrando ? `${lista.length} filtrada(s)` : 'banco'}</button>
        <a className="btn" href="#/compartilhado">🌐 Banco compartilhado</a>
        <span className="contador">{lista.length} de {questoes.length} questões</span>
      </div>
      <Filtros f={f} setF={setF} disciplinas={disciplinas} anos={anosPresentes(questoes ?? [])} />
      {questoes.length === 0 ? (
        <Vazio icone="📚" titulo="Seu banco de questões está vazio">
          <p>Crie a primeira questão ou importe o arquivo <code>banco_questoes.json</code> exportado pelo ProvaSystem antigo (menu Exportar → Exportar JSON).</p>
        </Vazio>
      ) : (
        <div className="lista-questoes">
          {lista.map(q => <CartaoQuestao key={q.id} q={q} acoes={<>
            <button className="btn btn-sm" onClick={() => setEditando(q)}>Editar</button>
            <button className="btn btn-sm" onClick={() => duplicar(q)}>Duplicar</button>
            {!q.origem && <button className="btn btn-sm" onClick={() => setContribuindo(q)} title="Enviar ao Banco Aberto de Questões">🌐 Contribuir</button>}
            <button className="btn btn-sm btn-perigo" onClick={() => excluir(q)}>Excluir</button>
          </>} />)}
        </div>
      )}
      {contribuindo && <Contribuir q={contribuindo} aoFechar={() => setContribuindo(null)} />}
      {editando && <QuestaoEditor inicial={editando} disciplinas={disciplinas} aoFechar={() => setEditando(null)} />}
    </>
  );
}

export function CartaoQuestao({ q, acoes, compacto }: { q: Questao; acoes?: React.ReactNode; compacto?: boolean }) {
  return (
    <article className={`cartao-q ${compacto ? 'compacto' : ''}`}>
      <div className="etiquetas">
        <span className={`tag tag-${q.tipo}`}>{ROTULO_TIPO[q.tipo]}</span>
        <span className={`tag nivel-${q.nivel === 'Fácil' ? 'f' : q.nivel === 'Médio' ? 'm' : 'd'}`}>{q.nivel}</span>
        <span className="tag">{q.disciplina}</span>
        {q.ano && <span className="tag">{q.ano}</span>}
        {q.bncc?.map(c => <span key={c} className="tag tag-bncc">{c}</span>)}
        {q.assunto && <span className="tag-texto">{q.assunto}</span>}
        {q.imagens.length > 0 && <span className="tag-texto">🖼 {q.imagens.length}</span>}
        {q.origem && <span className="tag tag-aberto" title={`Banco Aberto · ${q.origem.licenca}`}>🌐 {q.origem.autor}</span>}
      </div>
      <p className="enunciado"><Texto texto={q.enunciado} max={compacto ? 160 : undefined} /></p>
      {!compacto && q.tipo === 'me' && (
        <ol className="alts-resumo">
          {q.alternativas.map((a, i) => <li key={a.id} className={a.id === q.correta ? 'correta' : ''}><b>{LETRAS[i]}</b> <Texto texto={a.texto} /></li>)}
        </ol>
      )}
      {!compacto && q.tipo === 'vf' && <p className="resp-vf">Resposta: <b>{q.correta === 'V' ? 'Verdadeira' : 'Falsa'}</b></p>}
      {acoes && <div className="acoes">{acoes}</div>}
    </article>
  );
}
