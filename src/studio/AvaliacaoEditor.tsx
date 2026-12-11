// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Aluno, Avaliacao, Questao, Turma } from '../core/types';
import { lerListaAlunos, manterMarcas, ordenarAlunos } from '../core/alunos';
import { db, gravarConfig } from '../data/db';
import { Modal, aviso, ir, Vazio } from '../ui/base';
import { gerarVersoes, itensDaVersao, validarParaPublicar, valorTotal } from '../core/gabarito';
import { fmtNum, NOMES_VERSAO, novoId } from '../core/util';
import { CartaoQuestao, Filtros, filtrarQuestoes, ROTULO_TIPO, type Filtro, anosPresentes } from './Banco';
import { QuestaoEditor, questaoNova } from './QuestaoEditor';
import { CHAVE_CABECALHO, duplicarComoRascunho } from './Avaliacoes';
import { Texto } from '../ui/Texto';

export function AvaliacaoEditor({ id }: { id: string }) {
  const av = useLiveQuery(() => db.avaliacoes.get(id), [id]);
  if (av === undefined) return <Vazio icone="🔎" titulo="Avaliação não encontrada"><p><a href="#/">Voltar às avaliações</a></p></Vazio>;
  return av.status === 'publicada' ? <Publicada av={av} /> : <Rascunho inicial={av} />;
}

function Rascunho({ inicial }: { inicial: Avaliacao }) {
  const [av, setAv] = useState(inicial);
  const questoes = useLiveQuery(() => db.questoes.orderBy('atualizadaEm').reverse().toArray(), []);
  const mapa = useMemo(() => new Map((questoes ?? []).map(q => [q.id, q])), [questoes]);
  const [f, setF] = useState<Filtro>({ busca: '', disciplina: inicial.disciplina, tipo: '', nivel: '', ano: '' });
  const [erros, setErros] = useState<string[]>([]);
  const [nova, setNova] = useState<Questao | null>(null);
  const primeira = useRef(true);

  // salva automaticamente
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    const t = setTimeout(() => db.avaliacoes.put({ ...av, atualizadaEm: Date.now() }), 300);
    return () => clearTimeout(t);
  }, [av]);

  const set = (p: Partial<Avaliacao>) => setAv(x => ({ ...x, ...p }));
  const naProva = new Set(av.itens.map(i => i.questaoId));
  const disciplinas = useMemo(() => [...new Set((questoes ?? []).map(q => q.disciplina))].sort(), [questoes]);
  const disponiveis = filtrarQuestoes((questoes ?? []).filter(q => !naProva.has(q.id)), f);
  const pesoPadrao = av.itens.length ? av.itens[av.itens.length - 1].peso : 1;

  function mover(i: number, d: -1 | 1) {
    const itens = [...av.itens];
    const j = i + d;
    if (j < 0 || j >= itens.length) return;
    [itens[i], itens[j]] = [itens[j], itens[i]];
    set({ itens });
  }

  async function publicar() {
    const e = validarParaPublicar(av, mapa);
    if ((await db.avaliacoes.where('codigo').equals(av.codigo.trim()).filter(x => x.id !== av.id && x.status === 'publicada').count()) > 0)
      e.push(`Já existe uma avaliação publicada com o código ${av.codigo}. Use um código diferente.`);
    setErros(e);
    if (e.length) { aviso('Corrija os itens indicados antes de publicar.', 'erro'); return; }
    if (!confirm('Publicar? As versões serão geradas e a avaliação ficará congelada (para alterar depois, você poderá duplicá-la como novo rascunho).')) return;
    const snapshot = av.itens.map(i => structuredClone(mapa.get(i.questaoId)!));
    const pub: Avaliacao = {
      ...av, titulo: av.titulo.trim(), codigo: av.codigo.trim(), status: 'publicada', snapshot,
      pesos: av.itens.map(i => i.peso), versoes: gerarVersoes(snapshot, av), publicadaEm: Date.now(), atualizadaEm: Date.now(),
    };
    await db.avaliacoes.put(pub);
    aviso('Avaliação publicada! Agora é só imprimir.');
  }

  return (
    <div className="editor-av">
      <section className="painel">
        <h2 className="titulo-painel">Dados da avaliação</h2>
        <label className="rotulo">Título<input className="campo" value={av.titulo} onChange={e => set({ titulo: e.target.value })} placeholder="Ex.: 1ª Avaliação — Sensoriamento Remoto" autoFocus={!av.titulo} /></label>
        <div className="grade-2">
          <label className="rotulo">Código<input className="campo" value={av.codigo} onChange={e => set({ codigo: e.target.value.toUpperCase() })} placeholder="SR-2026-1" /></label>
          <label className="rotulo">Turma<input className="campo" value={av.turma} onChange={e => set({ turma: e.target.value })} placeholder="Agronomia 2026.1" /></label>
          <label className="rotulo">Data<input className="campo" type="date" value={av.data} onChange={e => set({ data: e.target.value })} /></label>
        </div>
        <CamposCabecalho av={av} disciplinas={disciplinas} set={set} />
        <label className="rotulo">Instruções aos alunos
          <textarea className="campo" rows={2} value={av.instrucoes} onChange={e => set({ instrucoes: e.target.value })} placeholder="Ex.: Use caneta azul ou preta. Não é permitido o uso de calculadora." />
        </label>
        <div className="grade-3">
          <label className="rotulo">Versões
            <select className="campo" value={av.nVersoes} onChange={e => set({ nVersoes: Number(e.target.value) })}>
              {NOMES_VERSAO.map((_, i) => <option key={i} value={i + 1}>{i + 1} ({NOMES_VERSAO.slice(0, i + 1).join(', ')})</option>)}
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={av.embaralharQuestoes} onChange={e => set({ embaralharQuestoes: e.target.checked })} /> Embaralhar questões</label>
          <label className="check"><input type="checkbox" checked={av.embaralharAlternativas} onChange={e => set({ embaralharAlternativas: e.target.checked })} /> Embaralhar alternativas</label>
        </div>

        <h2 className="titulo-painel">Questões da prova <span className="contador">{av.itens.length} questões · {fmtNum(valorTotal(av), 2)} pontos</span></h2>
        {av.itens.length === 0 ? <p className="dica">Adicione questões do banco ao lado →</p> : (
          <ol className="itens-prova">
            {av.itens.map((it, i) => {
              const q = mapa.get(it.questaoId);
              return (
                <li key={it.questaoId}>
                  <span className="num">{i + 1}</span>
                  {q ? <span className={`tag tag-${q.tipo}`}>{ROTULO_TIPO[q.tipo]}</span> : <span className="tag">?</span>}
                  <span className="txt" title={q?.enunciado}>{q ? <Texto texto={q.enunciado} max={160} /> : 'Questão removida do banco'}</span>
                  <label className="peso">pts<input className="campo campo-sm" type="number" min={0.1} step={0.1} value={it.peso}
                    onChange={e => set({ itens: av.itens.map((x, j) => j === i ? { ...x, peso: Number(e.target.value) } : x) })} /></label>
                  <button className="btn-icone" aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)}>↑</button>
                  <button className="btn-icone" aria-label="Descer" disabled={i === av.itens.length - 1} onClick={() => mover(i, 1)}>↓</button>
                  <button className="btn-icone" aria-label="Remover" onClick={() => set({ itens: av.itens.filter((_, j) => j !== i) })}>✕</button>
                </li>
              );
            })}
          </ol>
        )}
        {av.itens.length > 1 && (
          <button className="btn btn-sm" onClick={() => {
            const v = prompt('Valor de cada questão:', String(pesoPadrao));
            if (v && Number(v) > 0) set({ itens: av.itens.map(i => ({ ...i, peso: Number(v.replace(',', '.')) })) });
          }}>Mesmo valor para todas</button>
        )}

        {erros.length > 0 && <ul className="erros">{erros.map(e => <li key={e}>{e}</li>)}</ul>}
        <div className="barra-final">
          <span className="dica">Salvo automaticamente</span>
          <button className="btn btn-primario btn-lg" onClick={publicar} disabled={av.itens.length === 0}>Publicar e gerar versões</button>
        </div>
      </section>

      <section className="painel painel-banco">
        <h2 className="titulo-painel">Banco de questões <button className="btn btn-sm" onClick={() => setNova(questaoNova(av.disciplina))}>+ Criar questão</button></h2>
        <Filtros f={f} setF={setF} disciplinas={disciplinas} anos={anosPresentes(questoes ?? [])} />
        <div className="lista-questoes rolavel">
          {disponiveis.length === 0 && <p className="dica">{questoes?.length ? 'Nenhuma questão com esses filtros.' : 'O banco está vazio.'}</p>}
          {disponiveis.map(q => (
            <CartaoQuestao key={q.id} q={q} compacto acoes={
              <button className="btn btn-sm btn-primario" onClick={() => set({ itens: [...av.itens, { questaoId: q.id, peso: pesoPadrao }] })}>+ Adicionar</button>
            } />
          ))}
        </div>
      </section>
      {nova && <QuestaoEditor inicial={nova} disciplinas={disciplinas} aoFechar={s => { setNova(null); if (s) set({ itens: [...av.itens, { questaoId: s.id, peso: pesoPadrao }] }); }} />}
    </div>
  );
}

function Publicada({ av }: { av: Avaliacao }) {
  const n = useLiveQuery(() => db.correcoes.where('avaliacaoId').equals(av.id).count(), [av.id]) ?? 0;
  const [copias, setCopias] = useState(20);
  const nDisc = av.snapshot!.filter(q => q.tipo === 'disc').length;

  async function despublicar() {
    if (n > 0) { aviso('Já existem correções para esta avaliação. Duplique-a como novo rascunho para alterar.', 'erro'); return; }
    if (!confirm('Voltar a avaliação para rascunho? Folhas já impressas deixarão de ser válidas.')) return;
    await db.avaliacoes.put({ ...av, status: 'rascunho', snapshot: undefined, pesos: undefined, versoes: undefined, publicadaEm: undefined, atualizadaEm: Date.now() });
  }

  const abrir = (q: string) => window.open(`#/imprimir/${av.id}?${q}`, '_blank');

  return (
    <div className="publicada">
      <section className="painel faixa-av">
        <div>
          <span className="status publicada">Publicada</span>
          <h2>{av.titulo}</h2>
          <p className="meta"><code>{av.codigo}</code> · {av.snapshot!.length} questões{nDisc ? ` (${nDisc} discursiva${nDisc > 1 ? 's' : ''})` : ''} · {fmtNum(valorTotal(av), 2)} pontos · {av.nVersoes} versão(ões){av.turma ? ` · ${av.turma}` : ''}</p>
        </div>
        <div className="acoes">
          <a className="btn btn-primario" href={`#/avaliacoes/${av.id}/resultados`}>Resultados ({n})</a>
          <button className="btn" onClick={async () => ir(`avaliacoes/${await duplicarComoRascunho(av)}`)}>Duplicar como rascunho</button>
          <button className="btn btn-perigo" onClick={despublicar}>Voltar para rascunho</button>
        </div>
      </section>

      <Turma av={av} abrir={abrir} />

      <section className="painel">
        <CabecalhoPublicada av={av} />
      </section>

      <section className="painel">
        <h2 className="titulo-painel">Imprimir folhas sem nome</h2>
        <p className="dica">Folhas em branco para o aluno preencher nome e matrícula. Gera, num só documento, a prova e a folha de cada aluno, alternando as versões (A, B, C, A, B…) para entregar na ordem da fila.</p>
        <div className="linha-imprimir">
          <label className="rotulo">Alunos<input className="campo campo-sm" type="number" min={1} max={200} value={copias} onChange={e => setCopias(Math.max(1, Number(e.target.value)))} /></label>
          <button className="btn btn-primario" onClick={() => abrir(`tipo=lote&copias=${copias}`)}>🖨 Prova + folha para {copias} alunos</button>
          <button className="btn" onClick={() => abrir('tipo=gabarito')}>🗝 Gabarito do professor</button>
        </div>
      </section>

      <section className="grade-cartoes">
        {av.versoes!.map(v => {
          const itens = itensDaVersao(av, v.nome);
          return (
            <article key={v.nome} className="cartao-versao">
              <div className="versao-selo">{v.nome}</div>
              <div className="gab-mini" aria-label={`Gabarito da versão ${v.nome}`}>
                {itens.map((it, i) => <span key={i} title={`Questão ${i + 1}`}><small>{i + 1}</small>{it.tipo === 'disc' ? '✎' : it.correta}</span>)}
              </div>
              <div className="acoes">
                <button className="btn btn-sm" onClick={() => abrir(`tipo=prova&versao=${v.nome}`)}>Prova</button>
                <button className="btn btn-sm" onClick={() => abrir(`tipo=folha&versao=${v.nome}`)}>Folha de respostas</button>
                <button className="btn btn-sm" onClick={() => abrir(`tipo=completo&versao=${v.nome}`)}>Prova + folha</button>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}

function Turma({ av, abrir }: { av: Avaliacao; abrir: (q: string) => void }) {
  const [colando, setColando] = useState(false);
  const turmas = useLiveQuery(() => db.turmas.orderBy('nome').toArray(), []) ?? [];
  const alunos = ordenarAlunos(av.alunos ?? []);
  const nAmpliada = alunos.filter(a => a.ampliada).length;

  async function salvar(lista: Aluno[], silencioso = false) {
    await db.avaliacoes.update(av.id, { alunos: lista, atualizadaEm: Date.now() });
    if (!silencioso) aviso(`Lista com ${lista.length} aluno(s) salva.`);
  }

  async function usarTurma(t: Turma) {
    await db.avaliacoes.update(av.id, { alunos: t.alunos, turma: av.turma || t.nome, atualizadaEm: Date.now() });
    aviso(`Turma "${t.nome}" (${t.alunos.length} alunos) aplicada a esta avaliação.`);
  }

  async function salvarComoTurma() {
    const nome = prompt('Nome da turma (ex.: 7º ano B — 2027):', av.turma || '')?.trim();
    if (!nome) return;
    const existente = turmas.find(t => t.nome.toLowerCase() === nome.toLowerCase());
    if (existente && !confirm(`Já existe a turma "${existente.nome}". Substituir a lista dela por esta?`)) return;
    const agora = Date.now();
    await db.turmas.put({ id: existente?.id ?? novoId(), nome, alunos, criadaEm: existente?.criadaEm ?? agora, atualizadaEm: agora });
    aviso(`Turma "${nome}" salva. Ela aparece em "Usar turma salva" nas próximas avaliações.`);
  }

  const alternarAmpliada = (a: Aluno) => salvar((av.alunos ?? []).map(x => (x === a || (x.nome === a.nome && x.matricula === a.matricula)) ? { ...x, ampliada: !x.ampliada } : x), true);

  return (
    <section className="painel">
      <h2 className="titulo-painel">Folhas personalizadas por aluno <span className="contador">{alunos.length ? `${alunos.length} aluno(s) na lista` : ''}</span></h2>
      <p className="dica">Cada aluno recebe prova e folha com <b>nome e matrícula já impressos</b> (as versões se alternam em ordem alfabética). Na correção, o celular identifica o aluno pelo QR — não é preciso digitar nada.</p>
      {alunos.length > 0 && (
        <div className="lista-turma">
          {alunos.map((a, i) => (
            <button key={i} type="button" className={`tag-aluno ${a.ampliada ? 'ampliada' : ''}`} aria-pressed={!!a.ampliada}
              title={a.ampliada ? 'Recebe prova ampliada. Clique para desmarcar.' : 'Clique para marcar: este aluno recebe a prova ampliada (fonte grande).'} onClick={() => alternarAmpliada(a)}>
              <b>{a.ampliada && '🔍 '}{a.nome}</b>{a.matricula && <small>{a.matricula}</small>}<i>{av.versoes![i % av.versoes!.length].nome}</i>
            </button>
          ))}
        </div>
      )}
      {alunos.length > 0 && <p className="dica">Clique no nome de quem precisa de <b>prova ampliada</b> (fonte grande, uma coluna){nAmpliada ? ` — ${nAmpliada} marcado(s)` : ''}. Na impressão personalizada, só esses alunos recebem a versão ampliada.</p>}
      <div className="linha-imprimir">
        {alunos.length > 0 && <button className="btn btn-primario" onClick={() => abrir('tipo=lote&personalizado=1')}>🖨 Prova + folha personalizadas ({alunos.length})</button>}
        <button className="btn" onClick={() => setColando(true)}>{alunos.length ? 'Editar lista' : '📋 Colar lista da turma'}</button>
        {turmas.length > 0 && (
          <select className="campo campo-sm" value="" aria-label="Usar turma salva" onChange={e => { const t = turmas.find(x => x.id === e.target.value); if (t) usarTurma(t); }}>
            <option value="">👥 Usar turma salva…</option>
            {turmas.map(t => <option key={t.id} value={t.id}>{t.nome} ({t.alunos.length})</option>)}
          </select>
        )}
        {alunos.length > 0 && <button className="btn" onClick={salvarComoTurma}>💾 Salvar como turma</button>}
      </div>
      {colando && <ColarLista inicial={alunos} aoFechar={() => setColando(false)} aoSalvar={l => { salvar(manterMarcas(l, alunos)); setColando(false); }} />}
    </section>
  );
}

export function ColarLista({ inicial, aoFechar, aoSalvar, titulo = 'Lista da turma' }: { inicial: Aluno[]; aoFechar: () => void; aoSalvar: (l: Aluno[]) => void; titulo?: string }) {
  const [txt, setTxt] = useState(inicial.map(a => [a.nome, a.matricula].filter(Boolean).join('\t')).join('\n'));
  const lista = lerListaAlunos(txt);
  return (
    <Modal titulo={titulo} aoFechar={aoFechar} largo
      rodape={<><span className="total-modal">{lista.length} aluno(s) reconhecido(s)</span><button className="btn" onClick={aoFechar}>Cancelar</button><button className="btn btn-primario" onClick={() => aoSalvar(lista)}>Salvar lista</button></>}>
      <p className="dica">Cole aqui as colunas <b>Nome</b> e <b>Matrícula</b> copiadas da planilha ou do sistema acadêmico — uma pessoa por linha. Também funciona com “Nome; Matrícula” ou só o nome.</p>
      <div className="grade-2">
        <textarea className="campo" rows={14} value={txt} onChange={e => setTxt(e.target.value)} placeholder={'Ana Souza\t2026001\nBruno Lima\t2026002'} autoFocus />
        <ol className="previa-turma">{lista.map((a, i) => <li key={i}>{a.nome} {a.matricula && <small>· {a.matricula}</small>}</li>)}</ol>
      </div>
    </Modal>
  );
}

/** Na avaliação publicada: edita uma cópia local e grava com atraso curto (evita o cursor pular enquanto digita). */
function CabecalhoPublicada({ av }: { av: Avaliacao }) {
  const [loc, setLoc] = useState(av);
  const mudou = useRef(false);
  useEffect(() => {
    if (!mudou.current) return;
    const t = setTimeout(() => db.avaliacoes.update(av.id, { instituicao: loc.instituicao, curso: loc.curso, disciplina: loc.disciplina, atualizadaEm: Date.now() }), 400);
    return () => clearTimeout(t);
  }, [loc.instituicao, loc.curso, loc.disciplina, av.id]);
  return <CamposCabecalho solto av={loc} set={p => { mudou.current = true; setLoc(x => ({ ...x, ...p })); }} />;
}

/**
 * Instituição, curso e disciplina: aparecem no cabeçalho da 1ª página de cada prova impressa.
 * Só afetam a apresentação, por isso podem ser editados mesmo depois de publicar (as folhas já impressas continuam válidas).
 */
function CamposCabecalho({ av, set, disciplinas = [], solto }: { av: Avaliacao; set: (p: Partial<Avaliacao>) => void; disciplinas?: string[]; solto?: boolean }) {
  // instituição e curso viram o padrão das próximas avaliações
  const lembrar = (p: { instituicao?: string; curso?: string }) => {
    set(p);
    void gravarConfig(CHAVE_CABECALHO, { instituicao: p.instituicao ?? av.instituicao ?? '', curso: p.curso ?? av.curso ?? '' });
  };
  return (
    <fieldset className={`grupo-cabecalho${solto ? ' solto' : ''}`}>
      <legend>Cabeçalho institucional</legend>
      <label className="rotulo">Instituição de ensino
        <input className="campo" value={av.instituicao ?? ''} onChange={e => lembrar({ instituicao: e.target.value })} placeholder="Ex.: Universidade Federal do Tocantins — Câmpus de Gurupi" />
      </label>
      <div className="grade-2">
        <label className="rotulo">Curso
          <input className="campo" value={av.curso ?? ''} onChange={e => lembrar({ curso: e.target.value })} placeholder="Ex.: Agronomia" />
        </label>
        <label className="rotulo">Disciplina
          <input className="campo" list="disc-av" value={av.disciplina} onChange={e => set({ disciplina: e.target.value })} placeholder="Ex.: Sensoriamento Remoto" />
          <datalist id="disc-av">{disciplinas.map(d => <option key={d} value={d} />)}</datalist>
        </label>
      </div>
      <p className="dica">Aparece no topo da 1ª página de cada prova, antes das questões. Instituição e curso ficam guardados e já vêm preenchidos nas próximas avaliações. Deixe os três em branco para imprimir sem o cabeçalho.</p>
    </fieldset>
  );
}
