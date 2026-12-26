# Rodrigo Açaí: site de pedidos

Cardápio digital com pedido pelo WhatsApp, acompanhamento do pedido e painel para a loja. Um único projeto Next.js com Postgres.

## Recursos

Cliente:

- Cardápio com categorias, busca, tamanhos, complementos grátis por tamanho, adicionais pagos e observação.
- Entrada só com telefone e nome, sem senha. Endereços salvos e histórico no aparelho.
- Carrinho, cupom, entrega ou retirada, taxa fixa ou por bairro, pedido mínimo.
- Pix (QR e copia e cola), dinheiro com troco, débito e crédito.
- Pedido enviado ao painel e, em seguida, ao WhatsApp da loja com a mensagem pronta.
- Página do pedido que se atualiza sozinha e botão "Pedir de novo".

Loja (em `/painel`):

- Pedidos do dia por etapa, com som, impressão de comanda e aviso ao cliente pelo WhatsApp.
- Cardápio, fotos, preços, itens esgotados, cupons, horários, pausa, taxas, Pix e senha.
- Resumo de vendas por período.

## Rodar no computador

Precisa de Node 22.12 ou mais novo (veja `.nvmrc`) e npm.

```bash
git clone <endereço do repositório> rodrigo-acai && cd rodrigo-acai
npm install
npm run dev
```

- Site: http://localhost:3000
- Painel: http://localhost:3000/painel, senha `acai123` (só em desenvolvimento).
- Banco: sem `DATABASE_URL`, usa PGlite (Postgres embutido) em `.data/`. Não precisa instalar nada.
- Zerar tudo: pare o servidor e apague a pasta (`rm -rf .data`). Na próxima subida o cardápio inicial é recriado.

## Variáveis de ambiente

Copie `.env.example` para `.env.local` (no docker compose, para `.env`). Nenhum desses arquivos vai para o git.

| Nome | Produção | Para que serve |
|---|---|---|
| `DATABASE_URL` | obrigatória | Conexão com o Postgres. No compose ela é montada sozinha |
| `DATABASE_URL_UNPOOLED` | opcional | Conexão direta, usada pela migração quando `DATABASE_URL` passa por um pool |
| `AUTH_SECRET` | obrigatória | Assina os cookies. Mínimo de 32 caracteres. Trocar derruba todas as sessões |
| `ADMIN_PASSWORD` | obrigatória no início | Senha inicial do painel. Deixa de valer quando a senha é trocada |
| `SITE_URL` | recomendada | Endereço público, com `https://`. Vai no link de acompanhamento |
| `STORE_WHATSAPP` | opcional | WhatsApp inicial da loja, com DDD. Depois é editado no painel |
| `PG_POOL_MAX` | opcional | Conexões por instância (padrão 3) |
| `POSTGRES_PASSWORD` | só no compose | Senha do banco do compose. Use só letras e números |
| `PORTA_LOCAL` | só no compose | Porta na própria máquina (padrão 3000) |
| `E2E_DATABASE_URL` | só testes | Postgres para os testes de ponta a ponta |

Gerar o `AUTH_SECRET`:

```bash
openssl rand -base64 48
```

## Publicar

Antes de escolher, confira preços, limites e termos atuais de cada serviço. Dois pontos que costumam pegar:

- O plano gratuito da Vercel é restrito a uso não comercial. Uma loja é uso comercial.
- Instâncias gratuitas que hibernam demoram no primeiro acesso, o que é ruim para loja aberta.

Em todas as opções o site precisa de HTTPS: em produção os cookies são `Secure` e o login não funciona por `http://`.

### Opção A: Render (Docker) com banco no Neon

1. No Neon, crie um projeto na região mais próxima da instância do Render e copie a conexão **direta** (sem pool). Troque `sslmode=require` por `sslmode=verify-full` se quiser (o site aceita os dois).
2. Suba este repositório no GitHub.
3. No Render, crie um **Blueprint** apontando para o repositório. Ele lê o `render.yaml`.
4. Preencha `DATABASE_URL` (a do Neon), `ADMIN_PASSWORD` (pelo menos 8 caracteres) e `SITE_URL` (o endereço final; se ainda não souber, preencha depois). O `AUTH_SECRET` é gerado pelo Render.
5. Aguarde o build. A migração roda sozinha quando o contêiner inicia.

O `render.yaml` pede o plano `starter`, que é pago.

### Consumo do banco (Neon)

A verificação de saúde (`/api/saude`) não toca no banco; para conferir o banco, abra `/api/saude?banco=1`. Já o painel aberto consulta os pedidos no banco a cada 5 segundos, inclusive com a aba em segundo plano. Enquanto ele estiver aberto o Neon não suspende, e esse tempo conta na cota de computação: confira se o seu plano comporta o horário em que o painel fica ligado, e feche o painel quando a loja fechar. A página do pedido de um cliente também consulta a cada 5 segundos enquanto está visível e o pedido não terminou.

### Opção B: Vercel com banco no Neon

1. No Neon, crie o projeto e copie as duas conexões: a com pool e a direta.
2. Na Vercel, importe o repositório.
3. Cadastre `DATABASE_URL` (com pool), `DATABASE_URL_UNPOOLED` (direta), `AUTH_SECRET`, `ADMIN_PASSWORD` e `SITE_URL`.
4. Publique. A Vercel usa o script `vercel-build`, que migra o banco e depois compila.

Não aponte as publicações de teste (Preview) para o banco da loja: elas também migram o banco.

### Opção C: VPS com docker compose atrás de HTTPS

Numa máquina com Docker, um domínio apontando para ela e as portas 80 e 443 liberadas:

```bash
git clone <endereço do repositório> rodrigo-acai && cd rodrigo-acai
cp .env.example .env   # preencha POSTGRES_PASSWORD, AUTH_SECRET, ADMIN_PASSWORD e SITE_URL
docker compose up -d --build
```

O site fica em `127.0.0.1:3000`, acessível só pela própria máquina. Coloque um proxy com HTTPS na frente. Com o [Caddy](https://caddyserver.com/docs/install) instalado, o `/etc/caddy/Caddyfile` é:

```
pedidos.seudominio.com.br {
	reverse_proxy 127.0.0.1:3000
}
```

Depois `sudo systemctl reload caddy`. Para atualizar o site: `git pull && docker compose up -d --build`.

### Sem Docker

Com as variáveis definidas: `npm ci`, `npm run build`, `npm start`. O `start` migra o banco antes de subir e respeita `PORT`.

## Primeiros passos depois de publicar

Para o Rodrigo (dono), tudo em `https://seu-endereco/painel`:

1. Entre com a senha inicial.
2. Em **Configurações** (no celular, **Ajustes**), troque a senha.
3. Ainda ali: WhatsApp que recebe os pedidos, endereço da loja, horários, entrega e retirada, taxa de entrega (fixa ou por bairro, com a lista de bairros), pedido mínimo, formas de pagamento e a chave Pix com nome e cidade.
4. Em **Cardápio**, revise todos os produtos, complementos e **preços: os que vêm cadastrados são só de exemplo**. Envie as fotos.
5. Faça um pedido de teste pelo seu celular, do começo ao fim.

### Uso no dia a dia

- Deixe o painel aberto no aparelho do balcão. Se aparecer o aviso de som bloqueado, toque nele: o navegador só libera o som depois de um toque.
- Cada pedido anda por um botão: aceitar, preparar, sair para entrega (ou pronto para retirada) e entregue. A página do cliente acompanha sozinha.
- Avisar o cliente é um toque manual em "Avisar no WhatsApp": abre a conversa com a mensagem pronta, e você envia.
- Muito movimento ou faltou algo: pause a loja no botão do topo, ou marque o item como esgotado.

## Mudar nome, logotipo e cores

O nome em **Configurações** vale para as mensagens da loja. O resto é fixo no código:

| O que | Onde |
|---|---|
| Logotipo | `src/components/marca/Logotipo.tsx` |
| Título e descrição do site | `src/app/layout.tsx`, `src/app/manifest.ts` |
| Título do painel | `src/app/painel/layout.tsx`, `src/components/painel/Moldura.tsx` |
| Ícones | `src/app/icon.svg`, `src/app/apple-icon.png`, `public/icone-*.png` |
| Imagem de compartilhamento | `src/app/opengraph-image.png` |
| Cores | `src/app/globals.css` |

`src/server/db/semear.ts` define o cardápio inicial e só vale para banco novo.

## Esqueci a senha do painel

O comando pede a nova senha (mínimo de 8 caracteres) sem mostrá-la, derruba as sessões abertas e libera o login se estiver bloqueado por tentativas.

```bash
# docker compose
docker compose exec app npm run painel:senha

# Render ou Vercel: do seu computador, com a conexão do banco da loja
read -rs DATABASE_URL && export DATABASE_URL   # cole a conexão e tecle Enter
npm run painel:senha
unset DATABASE_URL

# desenvolvimento local (pare o npm run dev antes)
npm run painel:senha
```

## Backup do banco

O banco guarda tudo, inclusive as fotos.

```bash
# docker compose: gerar
docker compose exec -T banco pg_dump -U acai -Fc acai > backup-$(date +%F).dump
# restaurar (substitui os dados atuais; numa máquina nova, rode antes: docker compose up -d banco)
docker compose stop app
docker compose exec -T banco pg_restore -U acai -d acai --clean --if-exists < backup-AAAA-MM-DD.dump
docker compose up -d

# Neon: com a conexão direta (o pg_dump precisa ser da mesma versão do servidor ou mais novo)
pg_dump "CONEXAO_DIRETA" -Fc -f backup-$(date +%F).dump
```

Agende o backup (cron, por exemplo), guarde uma cópia fora da máquina e teste a restauração. O arquivo tem dados de clientes: não coloque no git. No Neon, veja também o prazo de recuperação do seu plano.

## Limitações

- O wa.me só abre o WhatsApp com a mensagem pronta: o cliente precisa tocar em enviar. O pedido já está no painel antes disso, então confira sempre o painel.
- Não há robô respondendo mensagens nem envio automático de avisos.
- O Pix não tem confirmação automática: confira o recebimento no banco antes de considerar pago.
- O telefone não é verificado por código. Qualquer pessoa pode digitar um número qualquer, por isso histórico e endereços ficam presos ao aparelho: em outro celular, ou depois de limpar o navegador, eles não aparecem. Confirme pedidos estranhos.
- Quem tem o link de um pedido vê o andamento, os itens, o total e o primeiro nome. Telefone e endereço só aparecem no aparelho que pediu.
- O login do painel aceita 8 erros por endereço de rede e 100 no total a cada 15 minutos. Alguém insistindo pode travar o login do dono por alguns minutos; quem já está logado continua.
- Os limites por endereço de rede dependem do proxy da hospedagem informar o IP correto.

## Dados pessoais e LGPD

- Guardados: nome, telefone, endereços de entrega, pedidos (com observações e forma de pagamento) e um código do aparelho em cookie. Não há CPF, e-mail nem dados de cartão.
- Acesso: quem tem a senha do painel e quem administra a hospedagem e o banco (e os próprios provedores).
- A loja é a responsável pelos dados. Use só para atender os pedidos, não compartilhe e apague quando o cliente pedir. O site não tem página de política de privacidade nem apaga nada sozinho: vale escrever um aviso curto e combinar por quanto tempo guardar.
- Para apagar um cliente a pedido (o telefone fica com 55 e DDD; os pedidos dele saem do resumo de vendas):

```sql
begin;
delete from pedidos where cliente_id = (select id from clientes where telefone = '5511987654321');
delete from clientes where telefone = '5511987654321';
commit;
```

No docker compose, salve o bloco em `apagar.sql`, com o telefone certo, e rode `docker compose exec -T banco psql -U acai -d acai -v ON_ERROR_STOP=1 < apagar.sql`. No Neon, use o editor SQL do painel deles. Backups antigos continuam com os dados até serem descartados.

## Testes

```bash
npm run typecheck
npm run lint
npm test            # regras e servidor, sobre PGlite em memória
```

Ponta a ponta: compila o site, sobe em modo de produção e faz pedidos num navegador. Como a produção não aceita o banco embutido, precisa de um Postgres. O teste apaga e recria o banco `rodrigo_acai_e2e` nesse servidor; os outros bancos não são alterados.

```bash
npx playwright install chromium   # só na primeira vez
docker run -d --name acai-testes -e POSTGRES_PASSWORD=local -p 127.0.0.1:5433:5432 postgres:17-alpine
E2E_DATABASE_URL=postgres://postgres:local@localhost:5433/postgres npm run test:e2e
```

Pare o `npm run dev` antes. A porta 3100 precisa estar livre (ou defina `E2E_PORTA`). Para terminar: `docker rm -f acai-testes`.

## Estrutura

```
src/lib/          regras puras: preço, horário, telefone, status, mensagem do WhatsApp, Pix
src/server/       banco, sessão, consultas e gravações
src/app/api/      rotas
src/app/(loja)/   páginas do cliente
src/app/painel/   páginas da loja
src/components/   interface
drizzle/          migrações
scripts/          migração e senha do painel
tests/            unit, integracao e e2e
```

Modelo de dados, regras e API: [docs/ARQUITETURA.md](docs/ARQUITETURA.md). Ao mudar `src/server/db/esquema.ts`, gere a migração com `npm run db:generate`.
