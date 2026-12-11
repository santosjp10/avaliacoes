// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db';
import { Vazio, aviso } from '../ui/base';
import { paraLocal, urlRelatarErro, type CatalogoBanco, type IndiceBanco, type QuestaoCompartilhada } from '../core/compartilhado';
import { LETRAS } from '../core/util';
import { REPO_BANCO, URLS_BANCO } from '../config';
import { Filtros, ROTULO_TIPO, anosPresentes, filtrarQuestoes, type Filtro } from './Banco';
import { Texto } from '../ui/Texto';

/** Acima disso, o banco é aberto por componente (não baixa tudo de uma vez). */
const LIMITE_TODOS = 1500;

function blobParaDataURL(b: Blob): Promise<string> {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(b); });
}

/** Busca um arquivo do banco no primeiro endereço que responder; devolve também o endereço usado. */
async function buscarBanco(caminho: string, preferido?: string): Promise<{ base: string; resposta: Response }> {
  const bases = preferido ? [preferido, ...URLS_BANCO.filter(b => b !== preferido)] : URLS_BANCO;
  for (const base of bases) {
    try {
      const r = await fetch(`${base}/${caminho}`, { cache: 'no-cache' });
      if (r.ok) return { base, resposta: r };
    } catch { /* tenta o próximo */ }
  }
  throw new Error('indisponível');
}

async function baixarImagens(q: QuestaoCompartilhada, base: string) {
  const out = [];
  for (const img of q.imagens) {
    const { resposta } = await buscarBanco(img.src, base).catch(() => { throw new Error(`Imagem da questão ${q.id} indisponível.`); });
    out.push({ src: await blobParaDataURL(await resposta.blob()), pos: img.pos });
  }
  return out;
}

export function Compartilhado() {
  const [catalogo, setCatalogo] = useState<CatalogoBanco | null>(null);
  const [base, setBase] = useState<string>(URLS_BANCO[0]);
  const [erro, setErro] = useState<string | null>(null);
  const [componente, setComponente] = useState('');
  const [indices, setIndices] = useState<Record<string, IndiceBanco>>({});
  const [carregando, setCarregando] = useState(false);
  const [f, setF] = useState<Filtro>({ busca: '', disciplina: '', tipo: '', nivel: '', ano: '' });
  const [autor, setAutor] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [importando, setImportando] = useState(false);
  const jaImportadas = useLiveQuery(async () => new Set((await db.questoes.toArray()).map(q => q.origem?.id).filter(Boolean) as string[]), []) ?? new Set<string>();

  useEffect(() => {
    buscarBanco('catalogo.json')
      .then(async ({ base, resposta }) => {
        const c = await resposta.json() as CatalogoBanco;
        setBase(base); setCatalogo(c);
        if (c.total <= LIMITE_TODOS) setComponente('*');
        else if (c.componentes.length === 1) setComponente(c.componentes[0].chave);
      })
      .catch(() => setErro(navigator.onLine ? 'Não foi possível carregar o banco compartilhado.' : 'Sem internet: o banco compartilhado precisa de conexão (o resto do app funciona offline).'));
  }, []);

  // baixa só os índices necessários (um componente, ou todos se o banco for pequeno)
  useEffect(() => {
    if (!catalogo || !componente) return;
    const chaves = componente === '*' ? catalogo.componentes.map(c => c.chave) : [componente];
    const faltam = chaves.filter(k => !indices[k]);
    if (!faltam.length) return;
    setCarregando(true);
    Promise.all(faltam.map(k => buscarBanco(`indice/${k}.json`, base).then(r => r.resposta.json() as Promise<IndiceBanco>).then(i => [k, i] as const)))
      .then(pares => setIndices(x => ({ ...x, ...Object.fromEntries(pares) })))
      .catch(() => aviso('Não foi possível carregar este componente. Tente de novo.', 'erro'))
      .finally(() => setCarregando(false));
  }, [catalogo, componente, base, indices]);

  const qs = useMemo(() => {
    if (!catalogo || !componente) return [];
    const chaves = componente === '*' ? catalogo.componentes.map(c => c.chave) : [componente];
    return chaves.flatMap(k => indices[k]?.questoes ?? []);
  }, [catalogo, componente, indices]);
  const disciplinas = useMemo(() => [...new Set(qs.map(q => q.disciplina))].sort(), [qs]);
  const autores = useMemo(() => [...new Set(qs.map(q => q.autor))].sort(), [qs]);
  const lista = useMemo(() => filtrarQuestoes(qs, f).filter(q => !autor || q.autor === autor), [qs, f, autor]);

  async function importar(ids: string[]) {
    const escolhidas = qs.filter(q => ids.includes(q.id) && !jaImportadas.has(q.id));
    if (!escolhidas.length) { aviso('Essas questões já estão no seu banco.', 'info'); return; }
    setImportando(true);
    try {
      const novas = [];
      for (const q of escolhidas) novas.push(paraLocal(q, await baixarImagens(q, base)));
      await db.questoes.bulkPut(novas);
      setSel(new Set());
      aviso(`${novas.length} questão(ões) copiada(s) para o seu banco. Já podem ser usadas nas avaliações.`);
    } catch (e) { aviso((e as Error).message, 'erro'); }
    setImportando(false);
  }

  if (erro) return <Vazio icone="🌐" titulo="Banco compartilhado indisponível"><p>{erro}</p></Vazio>;
  if (!catalogo) return <p className="dica">Carregando o banco compartilhado…</p>;

  const pequeno = catalogo.total <= LIMITE_TODOS;
  const selecionaveis = lista.filter(q => !jaImportadas.has(q.id));
  return (
    <>
      <section className="painel faixa-av">
        <div>
          <h2>🌐 Banco Aberto de Questões</h2>
          <p className="meta">{catalogo.total} questões de {catalogo.autores} autor(es) em {catalogo.componentes.length} componente(s) · licença CC BY 4.0 · atualizado em {new Date(catalogo.atualizadoEm).toLocaleDateString('pt-BR')}</p>
        </div>
        <div className="acoes">
          <a className="btn" href={`https://github.com/${REPO_BANCO}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noreferrer">Como contribuir</a>
        </div>
      </section>
      <p className="dica">Questões revisadas e compartilhadas por professores. Ao importar, a questão é <b>copiada</b> para o seu banco — você pode editá-la à vontade; o crédito ao autor vai no rodapé da prova impressa. <b>Banco aberto:</b> estudantes também podem ver estas questões e seus gabaritos.</p>
      <div className="componentes-banco" role="tablist" aria-label="Componente curricular">
        {pequeno && <button role="tab" aria-selected={componente === '*'} className={`chip-comp ${componente === '*' ? 'ativo' : ''}`} onClick={() => { setComponente('*'); setSel(new Set()); }}>Todos <small>{catalogo.total}</small></button>}
        {catalogo.componentes.map(c => (
          <button key={c.chave} role="tab" aria-selected={componente === c.chave} className={`chip-comp ${componente === c.chave ? 'ativo' : ''}`} onClick={() => { setComponente(c.chave); setSel(new Set()); setF(x => ({ ...x, disciplina: '' })); }}>
            {c.componente} <small>{c.total}</small>
          </button>
        ))}
      </div>
      {!componente ? <p className="dica">Escolha um componente curricular para ver as questões.</p> : carregando && !qs.length ? <p className="dica">Carregando questões…</p> : (<>
        <Filtros f={f} setF={setF} disciplinas={disciplinas} anos={anosPresentes(qs)} semDisciplina={componente !== '*'} />
        <div className="barra-acoes">
          <select className="campo campo-sm" value={autor} onChange={e => setAutor(e.target.value)} aria-label="Autor">
            <option value="">Todos os autores</option>{autores.map(a => <option key={a}>{a}</option>)}
          </select>
          <span className="contador">{lista.length} questão(ões)</span>
          {selecionaveis.length > 0 && <button className="btn btn-sm" onClick={() => setSel(sel.size === selecionaveis.length ? new Set() : new Set(selecionaveis.map(q => q.id)))}>{sel.size === selecionaveis.length ? 'Desmarcar todas' : 'Marcar todas'}</button>}
          <button className="btn btn-primario" disabled={!sel.size || importando} onClick={() => importar([...sel])}>⬇ Copiar {sel.size || ''} para o meu banco</button>
        </div>
        <div className="lista-questoes">
          {lista.slice(0, 300).map(q => {
            const ja = jaImportadas.has(q.id);
            return (
              <article key={q.id} className={`cartao-q compartilhada ${sel.has(q.id) ? 'selecionada' : ''}`}>
                <div className="etiquetas">
                  {!ja && <input type="checkbox" aria-label={`Selecionar questão ${q.id}`} checked={sel.has(q.id)} onChange={() => { const n = new Set(sel); if (n.has(q.id)) n.delete(q.id); else n.add(q.id); setSel(n); }} />}
                  <span className={`tag tag-${q.tipo}`}>{ROTULO_TIPO[q.tipo]}</span>
                  <span className={`tag nivel-${q.nivel === 'Fácil' ? 'f' : q.nivel === 'Médio' ? 'm' : 'd'}`}>{q.nivel}</span>
                  <span className="tag">{q.disciplina}</span>
                  {q.ano && <span className="tag">{q.ano}</span>}
                  {q.bncc?.map(c => <span key={c} className="tag tag-bncc">{c}</span>)}
                  {q.assunto && <span className="tag-texto">{q.assunto}</span>}
                  {q.imagens.length > 0 && <span className="tag-texto">🖼 {q.imagens.length}</span>}
                  <code className="id-q">{q.id}</code>
                </div>
                {q.imagens.filter(i => i.pos === 'acima').map(i => <img key={i.src} className="img-compartilhada" src={`${base}/${i.src}`} alt="" loading="lazy" />)}
                <p className="enunciado"><Texto texto={q.enunciado} /></p>
                {q.imagens.filter(i => i.pos !== 'acima').map(i => <img key={i.src} className="img-compartilhada" src={`${base}/${i.src}`} alt="" loading="lazy" />)}
                {q.tipo === 'me' && <ol className="alts-resumo">{q.alternativas.map((a, i) => <li key={a.id} className={a.id === q.correta ? 'correta' : ''}><b>{LETRAS[i]}</b> <Texto texto={a.texto} /></li>)}</ol>}
                {q.tipo === 'vf' && <p className="resp-vf">Resposta: <b>{q.correta === 'V' ? 'Verdadeira' : 'Falsa'}</b></p>}
                <p className="credito">✍️ <b>{q.autor}</b>{q.instituicao && ` · ${q.instituicao}`}{q.fonte && <> · <span title="Fonte">{q.fonte}</span></>} · {q.licenca}</p>
                <div className="acoes">
                  {ja ? <span className="tag ja-importada">✓ No seu banco</span> : <button className="btn btn-sm btn-primario" disabled={importando} onClick={() => importar([q.id])}>⬇ Copiar para o meu banco</button>}
                  <a className="btn btn-sm" href={urlRelatarErro(REPO_BANCO, q)} target="_blank" rel="noreferrer">Relatar erro</a>
                </div>
              </article>
            );
          })}
        </div>
        {lista.length > 300 && <p className="dica">Mostrando 300 de {lista.length}. Use a busca ou os filtros para encontrar o que procura.</p>}
      </>)}
    </>
  );
}
