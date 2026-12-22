# Deploy do Horizon Camo Bot (24/7)

Preparação já feita no código:
- Token via variável de ambiente `DISCORD_TOKEN` (com fallback pro `.env` local)
- `Dockerfile` pronto na raiz desta pasta
- `.env.example` com as chaves necessárias (sem segredo nenhum)

Nunca cole o token no chat. Cadastre ele direto no painel do host.

## Opção A: Railway (recomendado, sem mexer em servidor)

1. Crie a conta em https://railway.com/pricing e assine o Hobby (US$5/mês, já cobre o uso deste bot).
2. No seu PC, dentro desta pasta `horizon-bot`, rode:
   - `npm i -g @railway/cli`
   - `railway login`
   - `railway init` (cria o projeto)
   - `railway variables --set DISCORD_TOKEN=<seu_token>`
   - `railway variables --set GUILD_ID=1170774977738448930`
   - `railway up`
3. Confira nos logs do Railway a linha `Online como Horizon#5770`.
4. Desligue a instância local no seu PC (duas instâncias juntas respondem duplicado).

## Opção B: VPS barata + PM2

1. Crie um servidor Ubuntu pequeno (ex.: Hetzner CX23 na Europa).
2. Instale Node 20 e PM2: `curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -` depois `sudo apt install -y nodejs && sudo npm i -g pm2`.
3. Copie esta pasta pro servidor (sem o `.env` da raiz do scratch).
4. Na pasta do bot: `npm ci --omit=dev`
5. Suba com as variáveis: `DISCORD_TOKEN=<token> GUILD_ID=1170774977738448930 pm2 start src/index.js --name horizon-bot`
6. `pm2 save && pm2 startup` pra religar sozinho se o servidor reiniciar.
7. Desligue a instância local no seu PC.

## Depois do deploy

- Teste o botão de verificar e um ticket com conta alt sem admin.
- Atualizações futuras: novo `railway up` (Opção A) ou `git pull`/cópia da pasta + `pm2 restart horizon-bot` (Opção B).
