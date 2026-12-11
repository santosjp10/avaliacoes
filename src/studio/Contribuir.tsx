// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { useEffect, useState } from 'react';
import type { Questao } from '../core/types';
import { leitura, montarEnvio, urlContribuicao } from '../core/compartilhado';
import { REPO_BANCO, URL_ENVIO_QUESTOES } from '../config';
import { Modal, aviso } from '../ui/base';
import { chaveDoEstudio, gravarConfig, lerConfig } from '../data/db';

interface Autoria { autor: string; instituicao: string }

/**
 * Envia uma questão do banco local para o Banco Aberto.
 * Com o serviço de envio configurado (URL_ENVIO_QUESTOES), não é preciso conta no GitHub;
 * sem ele, abre o formulário do GitHub já preenchido.
 */
export function Contribuir({ q, aoFechar }: { q: Questao; aoFechar: () => void }) {
  const [a, setA] = useState<Autoria>({ autor: '', instituicao: '' });
  const [fonte, setFonte] = useState('');
  const [aceite, setAceite] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState<{ numero: number; url: string } | null>(null);
  const direto = !!URL_ENVIO_QUESTOES;
  useEffect(() => {
    (async () => {
      const salvo = await lerConfig<Autoria>('autoriaBanco');
      setA(salvo ?? { autor: (await chaveDoEstudio()).professor, instituicao: '' });
    })();
  }, []);

  async function enviar() {
    if (!a.autor.trim()) { aviso('Informe o nome do(a) autor(a).', 'erro'); return; }
    await gravarConfig('autoriaBanco', a);
    if (direto) {
      if (!aceite) { aviso('Marque a declaração de autoria e licença.', 'erro'); return; }
      setEnviando(true);
      try {
        const r = await fetch(URL_ENVIO_QUESTOES, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...montarEnvio(q, { autor: a.autor.trim(), instituicao: a.instituicao.trim(), fonte: fonte.trim() }), aceite: true }) });
        const d = await r.json().catch(() => ({ ok: false, erro: `Erro ${r.status}` }));
        if (!d.ok) throw new Error(d.erro);
        setEnviada({ numero: d.numero, url: d.url });
      } catch (e) {
        aviso(navigator.onLine ? `Não foi possível enviar: ${(e as Error).message}` : 'Sem internet: tente de novo quando estiver conectado.', 'erro');
      }
      setEnviando(false);
      return;
    }
    const { url, resumido } = urlContribuicao(REPO_BANCO, q, { autor: a.autor.trim(), instituicao: a.instituicao.trim(), fonte: fonte.trim() });
    window.open(url, '_blank', 'noopener');
    if (resumido) aviso('Questão longa: a versão para leitura foi omitida do formulário, mas os dados completos foram enviados.', 'info');
    aoFechar();
  }

  if (enviada) return (
    <Modal titulo="Questão enviada ✓" aoFechar={aoFechar} rodape={<button className="btn btn-primario" onClick={aoFechar}>Fechar</button>}>
      <p>Obrigado! Sua questão foi registrada como contribuição <b>nº {enviada.numero}</b> e vai passar pela curadoria. Se aprovada, aparece no <b>Banco compartilhado</b> com crédito a você.</p>
      <p><a href={enviada.url} target="_blank" rel="noreferrer">Acompanhar a revisão ↗</a> <span className="dica">(página pública; não precisa de conta)</span></p>
    </Modal>
  );

  return (
    <Modal titulo="Contribuir com o Banco Aberto" aoFechar={aoFechar} largo
      rodape={<><button className="btn" onClick={aoFechar}>Cancelar</button>
        <button className="btn btn-primario" disabled={enviando} onClick={enviar}>{direto ? (enviando ? 'Enviando…' : 'Enviar questão') : 'Abrir formulário no GitHub ↗'}</button></>}>
      <p>Sua questão será revisada pela curadoria e, se aprovada, ficará disponível para professores de outras turmas e instituições, com crédito a você, sob a licença <b>CC BY 4.0</b>.{!direto && ' Para enviar é preciso uma conta gratuita no GitHub.'}</p>
      <div className="grade-2">
        <label className="rotulo">Autor(a)<input className="campo" value={a.autor} onChange={e => setA({ ...a, autor: e.target.value })} placeholder="Nome para o crédito" /></label>
        <label className="rotulo">Instituição (opcional)<input className="campo" value={a.instituicao} onChange={e => setA({ ...a, instituicao: e.target.value })} placeholder="Universidade, curso" /></label>
      </div>
      <label className="rotulo">Fonte, se a questão foi adaptada (prova, concurso, livro)
        <input className="campo" value={fonte} onChange={e => setFonte(e.target.value)} placeholder="Ex.: adaptada de Cebraspe – Embrapa 2024, item 97" />
      </label>
      <details className="previa-contrib">
        <summary>Como a questão será enviada</summary>
        <pre>{leitura(q)}</pre>
      </details>
      {q.imagens.length > 0 && !direto && <p className="alerta-texto">Esta questão tem {q.imagens.length} imagem(ns): no formulário do GitHub, arraste o(s) arquivo(s) para o campo “Imagens”.</p>}
      {q.imagens.length > 0 && direto && <p className="dica">As {Math.min(4, q.imagens.length)} imagem(ns) da questão vão junto, automaticamente.</p>}
      {direto && (
        <label className="chk-termo">
          <input type="checkbox" checked={aceite} onChange={e => setAceite(e.target.checked)} />
          <span>Declaro que sou autor(a) da questão, ou que ela foi adaptada com a fonte citada, e concordo em publicá-la sob a licença CC BY 4.0. Estou ciente de que <b>meu nome e minha instituição serão publicados</b> junto com a questão, como crédito de autoria.</span>
        </label>
      )}
      <p className="dica">Envie apenas questões de sua autoria ou adaptadas com a fonte citada — nunca cópia literal de material de terceiros. Lembre-se: no banco aberto, o gabarito fica visível para todos.</p>
    </Modal>
  );
}
