# Serviço de envio de questões (sem conta no GitHub)

Permite que professores enviem questões ao Banco Aberto direto pelo app, **sem criar conta no GitHub**.
O serviço recebe a questão e abre a contribuição (issue) no repositório usando uma conta de serviço.
A curadoria continua igual: nada é publicado sem o rótulo `aprovada`.

Enquanto o serviço não estiver configurado, o app continua usando o formulário do GitHub.

Custo: zero no plano gratuito da Cloudflare (100 mil requisições por dia).

## 1. Criar o token do GitHub (uma vez)

1. No GitHub: **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Repository access:** *Only select repositories* → `avaliacoes`.
3. **Permissions → Repository permissions:**
   - **Issues:** Read and write
   - **Contents:** Read and write (para guardar as imagens enviadas no ramo `contribuicoes`)
4. Defina uma validade (por exemplo, 1 ano) e copie o token.

Se possível, crie o token numa conta separada (por exemplo, "banco-avaliacoes-bot") adicionada ao repositório como colaboradora. Assim as contribuições aparecem em nome da conta de serviço, e não da sua.

## 2. Publicar o serviço na Cloudflare

**Pelo painel (sem instalar nada):**
1. Crie uma conta gratuita em dash.cloudflare.com.
2. **Workers & Pages → Create → Create Worker**, nome `envio-questoes`, **Deploy**.
3. **Edit code**: apague o conteúdo, cole o arquivo `worker.js` desta pasta e clique em **Deploy**.
4. **Settings → Variables and Secrets:**
   - `REPO` (texto): `santosjp10/avaliacoes`
   - `ORIGENS` (texto): `https://santosjp10.github.io`
   - `GITHUB_TOKEN` (**Secret**): o token do passo 1
5. Anote o endereço do serviço, algo como `https://envio-questoes.<sua-conta>.workers.dev`.

**Ou pela linha de comando:** nesta pasta, rode `npx wrangler deploy` e depois `npx wrangler secret put GITHUB_TOKEN`.

## 3. Ligar o app ao serviço

Em `src/config.ts`, preencha:

```ts
export const URL_ENVIO_QUESTOES = 'https://envio-questoes.<sua-conta>.workers.dev';
```

Depois de publicar o app, o botão **Contribuir** passa a mostrar **Enviar questão**, sem pedir conta no GitHub.

## Proteções

- O serviço só aceita envios vindos do endereço do app (`ORIGENS`).
- Limite de 20 envios por hora por endereço de internet, campo-isca contra robôs, até 4 imagens de 2 MB.
- O professor marca a declaração de autoria e licença e o consentimento para publicação do nome e da instituição.
- Toda contribuição passa pela curadoria antes de aparecer no banco.
