// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
/** Repositório do banco aberto de questões (contribuições por formulário do GitHub). */
export const REPO_BANCO = 'santosjp10/avaliacoes';
export const LICENCA_BANCO = 'CC BY 4.0';
/**
 * Onde o app lê o Banco Aberto (pasta banco/ do repositório), em ordem de preferência.
 * Fica fora do app publicado: aprovar uma questão não exige republicar o app.
 * jsDelivr = CDN gratuito com servidores no Brasil; o GitHub direto é a reserva.
 */
export const URLS_BANCO = [
  `https://cdn.jsdelivr.net/gh/${REPO_BANCO}@main/banco`,
  `https://raw.githubusercontent.com/${REPO_BANCO}/main/banco`,
];
/**
 * Serviço de envio de questões sem conta no GitHub (servicos/envio-questoes). Vazio = usa o formulário do GitHub.
 * Depois de publicar o serviço, coloque aqui o endereço dele (ex.: https://envio-questoes.<conta>.workers.dev).
 */
export const URL_ENVIO_QUESTOES = '';

/** Autoria e licença do aplicativo (exibidas na interface — exigência da seção 7(b) do aviso de autoria; ver NOTICE). */
export const AUTOR_APP = 'Jacinto Pereira Santos';
export const INSTITUICAO_APP = 'Universidade Federal do Tocantins (UFT), Câmpus de Gurupi — Curso de Agronomia';
export const URL_ORCID_APP = 'https://orcid.org/0000-0002-2546-6398';
export const ANO_APP = 2026;
export const LICENCA_APP = 'GNU AGPL v3';
export const URL_LICENCA_APP = 'https://www.gnu.org/licenses/agpl-3.0.html';
export const URL_CODIGO_APP = `https://github.com/${REPO_BANCO}`;
