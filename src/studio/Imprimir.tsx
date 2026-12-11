// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { Aluno, Avaliacao, Questao, Versao } from '../core/types';
import { db, chaveDoEstudio, lerConfig, gravarConfig } from '../data/db';
import { alternativasNaVersao, itensDaVersao, valorTotal } from '../core/gabarito';
import { ordenarAlunos } from '../core/alunos';
import { atribuicao } from '../core/compartilhado';
import { qrFolha } from '../core/payload';
import { CARTAO, GRADE, MARCADOR, cabeNoCartao, dimensoesCartao, geometriaFolha } from '../core/folha';
import { LETRAS, fmtNum } from '../core/util';
import { useRota } from '../ui/base';
import { Texto } from '../ui/Texto';

type Tipo = 'prova' | 'folha' | 'completo' | 'lote' | 'gabarito';

/** Preferências de impressão, lembradas entre avaliações. */
interface PrefImpressao { colunas: 1 | 2; cartao: boolean; creditos: boolean; dividir: boolean }
const PREF_PADRAO: PrefImpressao = { colunas: 2, cartao: false, creditos: true, dividir: true };
const CHAVE_PREF = 'preferenciasImpressao';

export function Imprimir({ id }: { id: string }) {
  const { params } = useRota();
  const tipo = (params.get('tipo') ?? 'completo') as Tipo;
  const versaoParam = params.get('versao');
  const copias = Math.min(200, Math.max(1, Number(params.get('copias') ?? 1)));
  const personalizado = params.get('personalizado') === '1';
  const [pref, setPref] = useState<PrefImpressao>(PREF_PADRAO);
  // prova ampliada para todos: escolha de cada impressão (não fica lembrada)
  const [ampliadaTodos, setAmpliadaTodos] = useState(false);
  const mudar = (p: Partial<PrefImpressao>) => setPref(x => { const n = { ...x, ...p }; void gravarConfig(CHAVE_PREF, n); return n; });
  const [av, setAv] = useState<Avaliacao | null | undefined>();
  const [qrs, setQrs] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      const a = await db.avaliacoes.get(id);
      if (!a || a.status !== 'publicada') { setAv(null); return; }
      const k = await chaveDoEstudio();
      const out: Record<string, string> = {};
      setPref({ ...PREF_PADRAO, ...(await lerConfig<Partial<PrefImpressao>>(CHAVE_PREF)) });
      const gerar = async (v: Versao, aluno?: Aluno, layout?: 3) => {
        // o QR leva o gabarito vigente (com trocas de gabarito); anulações são tratadas no Estúdio
        const txt = await qrFolha(k.chave, k.idChave, { avaliacaoId: a.id, titulo: a.titulo, codigo: a.codigo, versao: v.nome, itens: itensDaVersao(a, v.nome, { semAnulacao: true }), aluno, layout });
        // SVG = vetorial: o QR sai nítido em qualquer impressora e é lido de mais longe pela câmera
        const svg = await QRCode.toString(txt, { type: 'svg', errorCorrectionLevel: 'L', margin: 0 });
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      };
      // dois QRs por folha: AV3 (folha separada) e AV4 (cartão-resposta no fim da prova)
      for (const v of a.versoes!) { out[v.nome] = await gerar(v); out[`c:${v.nome}`] = await gerar(v, undefined, 3); }
      if (personalizado) {
        const lista = ordenarAlunos(a.alunos ?? []);
        for (let i = 0; i < lista.length; i++) {
          const v = a.versoes![i % a.versoes!.length];
          out[`aluno${i}`] = await gerar(v, lista[i]);
          out[`c:aluno${i}`] = await gerar(v, lista[i], 3);
        }
      }
      setQrs(out); setAv(a);
      document.title = `${a.codigo} — ${a.titulo}`;
      // metadados da página: créditos das questões do Banco Aberto (mesmo quando não saem impressos)
      const credito = atribuicao(a.snapshot!);
      if (credito) {
        let m = document.querySelector<HTMLMetaElement>('meta[name="dcterms.rights"]');
        if (!m) { m = document.createElement('meta'); m.name = 'dcterms.rights'; document.head.appendChild(m); }
        m.content = credito;
      }
    })();
  }, [id]);

  if (av === undefined) return <p style={{ padding: 24 }}>Preparando impressão…</p>;
  if (av === null) return <p style={{ padding: 24 }}>Avaliação não encontrada ou ainda não publicada.</p>;

  const versoes = av.versoes!;
  const paginas: React.ReactNode[] = [];
  const umaVersao = versoes.find(v => v.nome === versaoParam) ?? versoes[0];

  const turma = ordenarAlunos(av.alunos ?? []);
  const { colunas, creditos, dividir } = pref;
  const cabe = cabeNoCartao(av.snapshot!.map(q => ({ tipo: q.tipo, nAlt: q.tipo === 'me' ? q.alternativas.length : q.tipo === 'vf' ? 2 : 0 })));
  const cartao = pref.cartao && cabe;
  const prova = (key: string, v: Versao, chaveQr: string, aluno?: Aluno) => (
    <Prova key={key} av={av} v={v} qr={qrs[chaveQr]} colunas={colunas} aluno={aluno} creditos={creditos} dividir={dividir} ampliada={ampliadaTodos || !!aluno?.ampliada} qrCartao={cartao ? qrs[`c:${chaveQr}`] : undefined} />
  );
  if (tipo === 'gabarito') paginas.push(<GabaritoProfessor key="g" av={av} />);
  else if (tipo === 'lote' && personalizado) {
    turma.forEach((aluno, i) => {
      const v = versoes[i % versoes.length];
      paginas.push(prova(`p${i}`, v, `aluno${i}`, aluno));
      if (!cartao) paginas.push(<Folha key={`f${i}`} av={av} v={v} qr={qrs[`aluno${i}`]} aluno={aluno} />);
    });
  } else if (tipo === 'lote') {
    for (let i = 0; i < copias; i++) {
      const v = versoes[i % versoes.length];
      paginas.push(prova(`p${i}`, v, v.nome));
      if (!cartao) paginas.push(<Folha key={`f${i}`} av={av} v={v} qr={qrs[v.nome]} />);
    }
  } else {
    if (tipo === 'prova' || tipo === 'completo') paginas.push(prova('p', umaVersao, umaVersao.nome));
    if (tipo === 'folha' || (tipo === 'completo' && !cartao)) paginas.push(<Folha key="f" av={av} v={umaVersao} qr={qrs[umaVersao.nome]} />);
  }

  const doc = cartao ? 'Prova com cartão-resposta' : 'Prova + folha';
  const descricao = tipo === 'lote' && personalizado ? `${doc} personalizadas para ${turma.length} aluno(s), em ordem alfabética`
    : tipo === 'lote' ? `${doc} para ${copias} aluno(s), versões alternadas` : tipo === 'gabarito' ? 'Gabarito do professor — não distribuir' : `Versão ${umaVersao.nome}`;
  const temBancoAberto = !!atribuicao(av.snapshot!);
  const nAmpliadas = tipo === 'lote' && personalizado ? turma.filter(a => a.ampliada).length : 0;
  return (
    <div className="impressao">
      <div className="barra-impressao nao-imprimir">
        <div><strong>{av.titulo}</strong> · {descricao}{nAmpliadas > 0 && !ampliadaTodos ? ` · ${nAmpliadas} prova(s) ampliada(s)` : ''}</div>
        <div className="acoes">
          {tipo !== 'folha' && tipo !== 'gabarito' && (<>
            <div className="segmentos pequeno">
              <button className={colunas === 1 ? 'ativo' : ''} onClick={() => mudar({ colunas: 1 })}>1 coluna</button>
              <button className={colunas === 2 ? 'ativo' : ''} onClick={() => mudar({ colunas: 2 })}>2 colunas</button>
            </div>
            <div className="segmentos pequeno" title={cabe ? 'Onde o aluno marca as respostas (as duas formas são corrigidas pelo celular)' : `O cartão comporta até ${CARTAO.max} questões`}>
              <button className={!cartao ? 'ativo' : ''} onClick={() => mudar({ cartao: false })}>Folha de respostas separada</button>
              <button className={cartao ? 'ativo' : ''} disabled={!cabe} onClick={() => mudar({ cartao: true })}>Cartão na prova</button>
            </div>
            <label className="chk-barra" title="Fonte grande, uma coluna e mais espaço, para estudantes com baixa visão. Na impressão personalizada, os alunos marcados na lista já recebem a prova ampliada.">
              <input type="checkbox" checked={ampliadaTodos} onChange={e => setAmpliadaTodos(e.target.checked)} /> Prova ampliada
            </label>
            <label className="chk-barra" title="Uma questão que não cabe no espaço restante continua na coluna ou página seguinte, em vez de pular inteira (economiza papel). O enunciado nunca fica sozinho, e cada alternativa e imagem fica inteira.">
              <input type="checkbox" checked={dividir} onChange={e => mudar({ dividir: e.target.checked })} /> Dividir questões
            </label>
            <label className="chk-barra" title="Autoria e licença das questões do Banco Aberto. Desmarcado, os créditos ficam só no gabarito do professor e nos metadados.">
              <input type="checkbox" checked={creditos} onChange={e => mudar({ creditos: e.target.checked })} /> Créditos na prova
            </label>
          </>)}
          <button className="btn btn-primario" onClick={() => window.print()}>🖨 Imprimir / salvar PDF</button>
          <button className="btn" onClick={() => window.close()}>Fechar</button>
        </div>
      </div>
      {!creditos && temBancoAberto && tipo !== 'folha' && tipo !== 'gabarito' && (
        <p className="aviso-barra nao-imprimir">Créditos fora da prova impressa: ficam no gabarito do professor e nos metadados. A licença CC BY das questões do Banco Aberto pede crédito aos autores em cópias distribuídas.</p>
      )}
      {!cabe && pref.cartao && tipo !== 'folha' && tipo !== 'gabarito' && (
        <p className="aviso-barra nao-imprimir">Esta avaliação tem mais de {CARTAO.max} questões: o cartão não cabe na coluna, então sai a folha de respostas separada.</p>
      )}
      {paginas}
    </div>
  );
}

function Campos({ aluno, turma }: { aluno?: Aluno; turma?: string }) {
  return (
    <div className="campos-aluno">
      <div className="campo-linha grande"><span>Nome</span>{aluno && <b>{aluno.nome}</b>}</div>
      <div className="campo-linha"><span>Matrícula</span>{aluno && <b>{aluno.matricula}</b>}</div>
      <div className="campo-linha"><span>Turma</span>{aluno && turma && <b>{turma}</b>}</div>
      <div className="campo-linha"><span>Data</span></div>
    </div>
  );
}

/** Cabeçalho institucional da 1ª página da prova. Some quando os três campos estão vazios. */
function CabecalhoInstitucional({ av }: { av: Avaliacao }) {
  const inst = av.instituicao?.trim(), curso = av.curso?.trim(), disc = av.disciplina?.trim();
  if (!inst && !curso && !disc) return null;
  return (
    <header className="cab-institucional">
      {inst && <p className="cab-inst-nome">{inst}</p>}
      {(curso || disc) && (
        <div className="cab-inst-linha">
          {curso && <span><small>Curso</small>{curso}</span>}
          {disc && <span><small>Disciplina</small>{disc}</span>}
        </div>
      )}
    </header>
  );
}

function temCabecalhoInstitucional(av: Avaliacao) {
  return !!(av.instituicao?.trim() || av.curso?.trim() || av.disciplina?.trim());
}

function Cabecalho({ av, v, qr, subtitulo, aluno, semDisciplina }: { av: Avaliacao; v: Versao; qr?: string; subtitulo: string; aluno?: Aluno; semDisciplina?: boolean }) {
  return (
    <header className="cab-impressao">
      {qr && <img className="qr" src={qr} alt="" />}
      <div className="cab-texto">
        <div className="cab-linha1">
          <h1>{av.titulo}</h1>
          <span className="versao-grande">{v.nome}</span>
        </div>
        <p className="cab-meta">{av.codigo} · {subtitulo}{av.disciplina && !semDisciplina ? ` · ${av.disciplina}` : ''}</p>
        <Campos aluno={aluno} turma={av.turma} />
      </div>
    </header>
  );
}

function ImagensQuestao({ q, pos }: { q: Questao; pos: 'acima' | 'abaixo' }) {
  const imgs = q.imagens.filter(i => i.pos === pos);
  return <>{imgs.map((i, k) => <img key={k} className="img-questao" src={i.src} alt="" />)}</>;
}

function Prova({ av, v, qr, colunas: colunasPref, aluno, creditos, dividir, qrCartao, ampliada }: { av: Avaliacao; v: Versao; qr?: string; colunas: 1 | 2; aluno?: Aluno; creditos: boolean; dividir: boolean; qrCartao?: string; ampliada?: boolean }) {
  const colunas = ampliada ? 1 : colunasPref;
  const pesos = av.pesos!;
  const uniforme = pesos.every(p => p === pesos[0]);
  return (
    <section className={`pagina prova${ampliada ? ' ampliada' : ''}`}>
      <CabecalhoInstitucional av={av} />
      <Cabecalho av={av} v={v} qr={qr} aluno={aluno} semDisciplina={temCabecalhoInstitucional(av)} subtitulo={`${v.ordem.length} questões · Valor: ${fmtNum(valorTotal(av), 2)} pontos${uniforme ? ` (${fmtNum(pesos[0], 2)} cada)` : ''}`} />
      {av.instrucoes && <p className="instrucoes">{av.instrucoes}</p>}
      <p className="instrucoes">{qrCartao
        ? <>Marque suas respostas no <b>cartão-resposta</b>, no final da prova, preenchendo completamente uma bolha por questão. Questões discursivas devem ser respondidas no espaço indicado.</>
        : <>Marque suas respostas na <b>folha de respostas</b>. Questões discursivas devem ser respondidas no espaço indicado.</>}</p>
      <div className={`questoes cols-${colunas}${dividir ? ' dividir' : ''}`}>
        {v.ordem.map((idx, pos) => {
          const q = av.snapshot![idx];
          const direita = q.imagens.filter(i => i.pos === 'direita');
          return (
            <div key={pos} className="questao">
              <ImagensQuestao q={q} pos="acima" />
              <div className={direita.length ? 'com-lateral' : ''}>
                <p className="enunciado-imp"><b>{pos + 1}.</b> {!uniforme && <span className="valor-q">({fmtNum(pesos[idx], 2)} pt)</span>} {q.tipo === 'vf' && <span className="valor-q">(V ou F)</span>} <Texto texto={q.enunciado} /></p>
                {direita.map((i, k) => <img key={k} className="img-questao lateral" src={i.src} alt="" />)}
              </div>
              <ImagensQuestao q={q} pos="abaixo" />
              {q.tipo === 'me' && (
                <ol className="alts-imp">
                  {alternativasNaVersao(q, v).map((a, i) => <li key={a.id}><span className="letra">{LETRAS[i]}</span><span><Texto texto={a.texto} /></span></li>)}
                </ol>
              )}
              {q.tipo === 'disc' && Array.from({ length: q.linhas }, (_, i) => <div key={i} className="linha-escrita" />)}
            </div>
          );
        })}
        {qrCartao && <CartaoResposta av={av} v={v} qr={qrCartao} />}
        {/* créditos e rodapé dentro do fluxo das colunas: nunca vão sozinhos para uma página nova */}
        {creditos && atribuicao(av.snapshot!) && <p className="atribuicao">{atribuicao(av.snapshot!)}</p>}
        <footer className="rodape-imp rodape-fluxo">{av.codigo} · Versão {v.nome}{ampliada ? ' · Prova ampliada' : ''}</footer>
      </div>
    </section>
  );
}

function Folha({ av, v, qr, aluno }: { av: Avaliacao; v: Versao; qr?: string; aluno?: Aluno }) {
  const itens = itensDaVersao(av, v.nome, { semAnulacao: true });
  const geo = geometriaFolha(itens, 2);
  const linhas = geo.linhas;
  const mm = (n: number) => `${n}mm`;
  const a = 10; // moldura tracejada: um pouco além dos marcadores
  return (
    <section className="pagina folha">
      <div className="zona-leitura" style={{ left: mm(geo.zona.x0 - a), top: mm(geo.zona.y0 - a), width: mm(geo.zona.x1 - geo.zona.x0 + 2 * a), height: mm(geo.zona.y1 - geo.zona.y0 + 2 * a) }}>
        <span>área de leitura · fotografe com os 4 quadrados visíveis</span>
      </div>
      {qr && <img className="qr-zona" src={qr} alt="" style={{ left: mm(geo.qr.x), top: mm(geo.qr.y), width: mm(geo.qr.lado), height: mm(geo.qr.lado) }} />}
      {geo.marcadores.map(([x, y], i) => (
        // desenhado em SVG (e não como cor de fundo): sai impresso mesmo com "Gráficos de fundo" desligado
        <svg key={i} className="marcador" viewBox="0 0 10 10" aria-hidden style={{ left: mm(x - MARCADOR.lado / 2), top: mm(y - MARCADOR.lado / 2), width: mm(MARCADOR.lado), height: mm(MARCADOR.lado) }}>
          <rect width="10" height="10" fill="#000" />
        </svg>
      ))}
      <Cabecalho av={av} v={v} subtitulo={aluno ? 'FOLHA DE RESPOSTAS · personalizada — use somente a sua' : 'FOLHA DE RESPOSTAS'} aluno={aluno} />
      <p className="instrucoes">Preencha <b>completamente</b> uma bolha por questão, com caneta azul ou preta. Não rasure, não dobre e não escreva dentro da área de leitura, fora das bolhas.
        <span className="exemplo">Correto: <svg className="b-ex-svg" viewBox="0 0 10 10" aria-hidden><circle cx="5" cy="5" r="4.6" fill="#000" /></svg> Errado: <i className="b-ex">✓</i> <i className="b-ex">✗</i></span></p>
      {linhas.map(l => (
        <div key={l.pos} className={`lin-abs ${(l.pos + 1) % 5 === 0 ? 'sep' : ''}`} style={{ left: mm(l.x), top: mm(l.y), width: mm(l.largura - 2), height: mm(geo.linha) }}>
          <span className="n" style={{ width: mm(GRADE.numero - 1.5) }}>{l.pos + 1}</span>
          {l.tipo === 'disc' && <span className="disc-campo">Disc. — nota <i className="nota-box" /> /{fmtNum(itens[l.pos].peso, 2)}</span>}
        </div>
      ))}
      {linhas.flatMap(l => l.opcoes.map(o => (
        <i key={`${l.pos}${o.op}`} className="b" style={{ left: mm(o.x - GRADE.bolha / 2), top: mm(o.y - GRADE.bolha / 2), width: mm(GRADE.bolha), height: mm(GRADE.bolha) }}>{o.op}</i>
      )))}
      <div className="area-professor" style={{ top: mm(geo.fim) }}>
        <span>Uso do professor —</span>
        <span>Objetiva: <i className="nota-box" /></span>
        <span>Discursiva: <i className="nota-box" /></span>
        <span>Total: <i className="nota-box" /> / {fmtNum(valorTotal(av), 2)}</span>
      </div>
      <footer className="rodape-imp">{av.codigo} · Versão {v.nome} · Folha de respostas</footer>
    </section>
  );
}

/**
 * Cartão-resposta no fim da prova (layout 3): QR e bolhas entre 4 marcadores próprios.
 * As posições vêm da mesma geometria usada na leitura pelo celular (core/folha.ts).
 */
function CartaoResposta({ av, v, qr }: { av: Avaliacao; v: Versao; qr: string }) {
  const itens = itensDaVersao(av, v.nome, { semAnulacao: true });
  const geo = geometriaFolha(itens, 3);
  const dim = dimensoesCartao(geo);
  const mm = (n: number) => `${n}mm`;
  const a = CARTAO.afastamento + 1.5;
  return (
    <div className="bloco-cartao">
      <p className="tit-cartao"><b>CARTÃO-RESPOSTA</b> · Versão {v.nome} · preencha completamente uma bolha por questão
        <span className="exemplo">Certo: <svg className="b-ex-svg" viewBox="0 0 10 10" aria-hidden><circle cx="5" cy="5" r="4.6" fill="#000" /></svg> Errado: <i className="b-ex">✓</i> <i className="b-ex">✗</i></span></p>
      <div className="cartao" style={{ width: mm(dim.largura), height: mm(dim.altura) }}>
        <div className="zona-leitura" style={{ left: mm(geo.zona.x0 - a), top: mm(geo.zona.y0 - a), width: mm(geo.zona.x1 - geo.zona.x0 + 2 * a), height: mm(geo.zona.y1 - geo.zona.y0 + 2 * a) }} />
        <img className="qr-zona" src={qr} alt="" style={{ left: mm(geo.qr.x), top: mm(geo.qr.y), width: mm(geo.qr.lado), height: mm(geo.qr.lado) }} />
        {geo.marcadores.map(([x, y], i) => (
          <svg key={i} className="marcador" viewBox="0 0 10 10" aria-hidden style={{ left: mm(x - MARCADOR.lado / 2), top: mm(y - MARCADOR.lado / 2), width: mm(MARCADOR.lado), height: mm(MARCADOR.lado) }}>
            <rect width="10" height="10" fill="#000" />
          </svg>
        ))}
        {geo.linhas.map(l => (
          <div key={l.pos} className={`lin-abs ${(l.pos + 1) % 5 === 0 && l.pos + 1 < geo.linhas.length ? 'sep' : ''}`} style={{ left: mm(l.x), top: mm(l.y), width: mm(l.largura), height: mm(geo.linha) }}>
            <span className="n" style={{ width: mm(CARTAO.numero - 1) }}>{l.pos + 1}</span>
            {l.tipo === 'disc' && <span className="disc-campo">Discursiva — nota <i className="nota-box" /></span>}
          </div>
        ))}
        {geo.linhas.flatMap(l => l.opcoes.map(o => (
          <i key={`${l.pos}${o.op}`} className="b" style={{ left: mm(o.x - GRADE.bolha / 2), top: mm(o.y - GRADE.bolha / 2), width: mm(GRADE.bolha), height: mm(GRADE.bolha) }}>{o.op}</i>
        )))}
      </div>
    </div>
  );
}

function GabaritoProfessor({ av }: { av: Avaliacao }) {
  const discs = av.snapshot!.map((q, idx) => ({ q, idx })).filter(x => x.q.tipo === 'disc');
  return (
    <section className="pagina gabarito-prof">
      <header className="cab-gab">
        <h1>Gabarito — {av.titulo}</h1>
        <p>{av.codigo} · {av.snapshot!.length} questões · {fmtNum(valorTotal(av), 2)} pontos · <b>Uso exclusivo do professor</b></p>
      </header>
      {av.versoes!.map(v => {
        const itens = itensDaVersao(av, v.nome);
        return (
          <div key={v.nome} className="gab-versao">
            <h2>Versão {v.nome}</h2>
            <div className="gab-grade">
              {itens.map((it, i) => (
                <div key={i} className={it.anulada ? 'anulada' : ''}><small>{i + 1}</small><b>{it.anulada ? 'ANUL.' : it.tipo === 'disc' ? '✎' : it.correta}</b></div>
              ))}
            </div>
          </div>
        );
      })}
      {((av.anuladas?.length ?? 0) > 0 || Object.keys(av.gabaritoAlterado ?? {}).length > 0) && (
        <p className="pos-versoes">Gabarito com ajustes após a aplicação: {av.anuladas?.length ?? 0} questão(ões) anulada(s){av.anuladas?.length ? ` (${(av.politicaAnulacao ?? 'todos') === 'todos' ? 'ponto para todos' : 'retiradas da nota'})` : ''} e {Object.keys(av.gabaritoAlterado ?? {}).length} com gabarito alterado.</p>
      )}
      {atribuicao(av.snapshot!) && <p className="atribuicao">{atribuicao(av.snapshot!)}</p>}
      {discs.length > 0 && (
        <div className="gab-disc">
          <h2>Critérios das discursivas</h2>
          {discs.map(({ q, idx }) => (
            <div key={q.id} className="crit">
              <p><b><Texto texto={q.enunciado} max={140} /></b> <span className="valor-q">({fmtNum(av.pesos![idx], 2)} pt)</span></p>
              <p className="pos-versoes">Posição: {av.versoes!.map(v => `${v.nome} → ${v.ordem.indexOf(idx) + 1}`).join(' · ')}</p>
              <p>{q.criterio ? <Texto texto={q.criterio} /> : <i>Sem critério cadastrado.</i>}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

