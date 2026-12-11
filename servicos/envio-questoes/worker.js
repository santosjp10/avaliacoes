// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Jacinto Pereira Santos — Universidade Federal do Tocantins (UFT), Câmpus de Gurupi
// Avaliações — Estúdio e Corretor · https://github.com/santosjp10/avaliacoes
//
// Serviço de envio de questões ao Banco Aberto SEM conta no GitHub (Cloudflare Worker, plano gratuito).
// O app envia a questão para cá; o serviço abre a contribuição (issue) no repositório com uma conta
// de serviço, no mesmo formato do formulário do GitHub. A curadoria e a publicação continuam iguais:
// nada é publicado sem o rótulo "aprovada".
//
// Variáveis (Settings → Variables and Secrets do Worker):
//   GITHUB_TOKEN  (segredo) token "fine-grained" só deste repositório: Issues = Read and write, Contents = Read and write
//   REPO          ex.: santosjp10/avaliacoes
//   ORIGENS       endereços do app que podem enviar, separados por vírgula (ex.: https://santosjp10.github.io)

const LIMITE_IMAGEM = 2_000_000;      // bytes, como na aprovação
const MAX_IMAGENS = 4;
const POR_HORA = 20;                  // envios por endereço IP por hora (melhor esforço)
const DECLARACAO = 'Declaro que sou autor(a) ou que a questão foi adaptada com a fonte citada, e concordo em publicá-la sob a licença CC BY 4.0.';
const envios = new Map();

const texto = (v, max) => String(v ?? '').replace(/\r/g, '').trim().slice(0, max);

function cors(origem, env) {
  const permitidas = String(env.ORIGENS ?? '').split(',').map(s => s.trim()).filter(Boolean);
  const ok = permitidas.includes(origem) || /^http:\/\/localhost(:\d+)?$/.test(origem);
  return { ok, cabecalhos: { 'Access-Control-Allow-Origin': ok ? origem : 'null', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } };
}

function resposta(corpo, status, cab) {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cab } });
}

async function github(env, metodo, caminho, corpo) {
  const r = await fetch(`https://api.github.com${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'avaliacoes-envio-questoes', 'X-GitHub-Api-Version': '2022-11-28', ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok && r.status !== 404 && r.status !== 422) throw new Error(`GitHub respondeu ${r.status}`);
  return { status: r.status, dados: r.status === 204 ? null : await r.json().catch(() => null) };
}

/** Garante o ramo "contribuicoes", onde ficam as imagens enviadas até a aprovação. */
async function garantirRamo(env) {
  const r = await github(env, 'GET', `/repos/${env.REPO}/git/ref/heads/contribuicoes`);
  if (r.status === 200) return;
  const main = await github(env, 'GET', `/repos/${env.REPO}/git/ref/heads/main`);
  await github(env, 'POST', `/repos/${env.REPO}/git/refs`, { ref: 'refs/heads/contribuicoes', sha: main.dados.object.sha });
}

/** Valida o envio. Devolve a lista de erros (vazia = ok). A validação completa acontece na aprovação. */
export function validarEnvio(e) {
  const erros = [];
  if (!e || typeof e !== 'object') return ['Envio inválido.'];
  if (e.site) erros.push('Envio recusado.'); // campo-isca: só robôs preenchem
  if (e.aceite !== true) erros.push('É preciso aceitar a declaração de autoria e licença.');
  if (!texto(e.autor, 120)) erros.push('Informe o nome do(a) autor(a).');
  const d = e.dados;
  if (!d || !['me', 'vf', 'disc'].includes(d.tipo) || texto(d.enunciado, 4000).length < 10) erros.push('Dados da questão incompletos.');
  const imgs = Array.isArray(e.imagens) ? e.imagens : [];
  if (imgs.length > MAX_IMAGENS) erros.push(`No máximo ${MAX_IMAGENS} imagens.`);
  for (const i of imgs) {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(i?.tipo ?? '')) erros.push('Formato de imagem não aceito (use PNG, JPG, WEBP ou GIF).');
    else if (Math.floor(String(i.base64 ?? '').length * 3 / 4) > LIMITE_IMAGEM) erros.push('Imagem maior que 2 MB.');
  }
  return erros;
}

/** Corpo da issue no mesmo formato do formulário do GitHub (lido por scripts/banco-lib.mjs). */
export function corpoDaIssue(e, linksImagens) {
  const vazio = '_No response_';
  return [
    `### Autor(a) da questão\n\n${texto(e.autor, 120)}`,
    `### Instituição\n\n${texto(e.instituicao, 160) || vazio}`,
    `### Questão (para leitura)\n\n${texto(e.leitura, 8000) || vazio}`,
    `### Dados da questão (não edite)\n\n\`\`\`json\n${JSON.stringify(e.dados)}\n\`\`\``,
    `### Imagens (opcional)\n\n${linksImagens.length ? linksImagens.map((u, i) => `![imagem ${i + 1}](${u})`).join('\n') : vazio}`,
    `### Licença e autoria\n\n- [X] ${DECLARACAO}`,
    `### Enviado por\n\napp (sem conta no GitHub)`,
  ].join('\n\n');
}

export default {
  async fetch(req, env) {
    const { ok, cabecalhos } = cors(req.headers.get('Origin') ?? '', env);
    if (req.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers: cabecalhos });
    if (req.method !== 'POST') return resposta({ ok: false, erro: 'Use POST.' }, 405, cabecalhos);
    if (!ok) return resposta({ ok: false, erro: 'Origem não autorizada.' }, 403, cabecalhos);
    if (Number(req.headers.get('Content-Length') ?? 0) > 12_000_000) return resposta({ ok: false, erro: 'Envio grande demais.' }, 413, cabecalhos);

    const ip = req.headers.get('CF-Connecting-IP') ?? 'desconhecido';
    const agora = Date.now();
    const recentes = (envios.get(ip) ?? []).filter(t => agora - t < 3_600_000);
    if (recentes.length >= POR_HORA) return resposta({ ok: false, erro: 'Muitos envios em pouco tempo. Tente de novo mais tarde.' }, 429, cabecalhos);

    let e;
    try { e = await req.json(); } catch { return resposta({ ok: false, erro: 'Envio inválido.' }, 400, cabecalhos); }
    const erros = validarEnvio(e);
    if (erros.length) return resposta({ ok: false, erro: erros[0] }, 400, cabecalhos);

    try {
      const links = [];
      const imgs = Array.isArray(e.imagens) ? e.imagens : [];
      if (imgs.length) {
        await garantirRamo(env);
        const pasta = `contribuicoes/${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID().slice(0, 8)}`;
        for (let i = 0; i < imgs.length; i++) {
          const ext = imgs[i].tipo.split('/')[1].replace('jpeg', 'jpg');
          const caminho = `${pasta}/${i + 1}.${ext}`;
          await github(env, 'PUT', `/repos/${env.REPO}/contents/${caminho}`, { message: `Imagem de contribuição (${pasta})`, content: imgs[i].base64, branch: 'contribuicoes' });
          links.push(`https://raw.githubusercontent.com/${env.REPO}/contribuicoes/${caminho}`);
        }
      }
      const titulo = `[Questão] ${texto(e.dados.disciplina, 60) || 'Geral'} — ${texto(e.dados.enunciado, 400).replace(/\s+/g, ' ').slice(0, 70)}`;
      const r = await github(env, 'POST', `/repos/${env.REPO}/issues`, { title: titulo, body: corpoDaIssue(e, links), labels: ['questão'] });
      if (r.status !== 201) throw new Error(`não foi possível registrar (${r.status})`);
      envios.set(ip, [...recentes, agora]);
      return resposta({ ok: true, numero: r.dados.number, url: r.dados.html_url }, 201, cabecalhos);
    } catch (err) {
      return resposta({ ok: false, erro: `Falha ao registrar a contribuição: ${err.message}` }, 502, cabecalhos);
    }
  },
};
