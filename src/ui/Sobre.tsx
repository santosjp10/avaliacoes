// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
import { marcaInvisivel } from './Origem';
import { ANO_APP, AUTOR_APP, INSTITUICAO_APP, LICENCA_APP, LICENCA_BANCO, URL_CODIGO_APP, URL_LICENCA_APP, URL_ORCID_APP } from '../config';

/**
 * Avisos legais adequados (AGPL v3, seções 0, 5(d), 7(b) e 13).
 * Versões modificadas devem manter este crédito ao autor original e o link para o código-fonte.
 */
export function CreditoAutoria({ escura = false }: { escura?: boolean }) {
  return (
    <small className={`credito-app${escura ? ' escura' : ''}`}>
      © {ANO_APP} {AUTOR_APP}{marcaInvisivel()} · UFT<br />
      Software livre ({LICENCA_APP}) · <a href={URL_CODIGO_APP} target="_blank" rel="noopener noreferrer">código-fonte</a>
    </small>
  );
}

export function PainelSobre() {
  return (
    <section className="painel" id="sobre">
      <h2 className="titulo-painel">Sobre este aplicativo</h2>
      <p><b>Avaliações — Estúdio e Corretor</b><br />
        Autor: <b>{AUTOR_APP}{marcaInvisivel()}</b> · <a href={URL_ORCID_APP} target="_blank" rel="noopener noreferrer">ORCID</a><br />
        {INSTITUICAO_APP}</p>
      <p>Desenvolvido para <b>uso educacional, sem fins lucrativos</b>, para professores da UFT e de outras instituições,
        gratuitamente. O desenvolvimento contou com o apoio primordial do <b>Claude</b>, assistente de inteligência artificial
        da <b>Anthropic</b>.</p>
      <p>Copyright © {ANO_APP} {AUTOR_APP}. Este programa é software livre: você pode usá-lo, redistribuí-lo e modificá-lo
        nos termos da <a href={URL_LICENCA_APP} target="_blank" rel="noopener noreferrer">Licença Pública Geral Affero GNU, versão 3</a> (AGPL v3).
        Ele é distribuído sem nenhuma garantia.</p>
      <p>Quem modificar o aplicativo ou oferecê-lo a outras pessoas deve manter este aviso de autoria, publicar o código-fonte
        da versão modificada sob a mesma licença e indicar o que foi alterado.
        Código-fonte: <a href={URL_CODIGO_APP} target="_blank" rel="noopener noreferrer">{URL_CODIGO_APP.replace('https://', '')}</a>.</p>
      <p className="dica">As questões do Banco Aberto têm licença própria ({LICENCA_BANCO}), com crédito a cada autor(a).
        Para citar o aplicativo em trabalhos acadêmicos, use os dados do arquivo CITATION.cff do repositório.</p>
    </section>
  );
}
