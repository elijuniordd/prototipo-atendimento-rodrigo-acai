# Arquitetura — site de pedidos do Rodrigo Açaí

## Pilha

- Next.js (App Router) + TypeScript estrito, um único projeto para site, API e painel.
- Tailwind CSS v4 com os tokens da marca em `src/app/globals.css`.
- PostgreSQL via Drizzle ORM. Sem `DATABASE_URL`, usa PGlite (Postgres embutido) gravando em `.data/`, só para desenvolvimento e testes. Em produção, a falta de `DATABASE_URL` é erro.
- Zod na entrada de toda rota. Vitest para regras de negócio e para a camada de servidor (sobre PGlite), Playwright para o fluxo completo no build de produção.
- Fontes locais por `@fontsource`: nada é buscado de terceiros em tempo de execução.

## Variáveis de ambiente

| Nome | Uso |
|---|---|
| `DATABASE_URL` | Postgres. Obrigatória em produção |
| `DATABASE_URL_UNPOOLED` | Opcional. Conexão direta, preferida pela migração quando `DATABASE_URL` passa por um pool |
| `AUTH_SECRET` | Assina os cookies. Obrigatória em produção, mínimo de 32 caracteres |
| `ADMIN_PASSWORD` | Senha inicial do painel. Deixa de valer quando o dono troca a senha no painel |
| `SITE_URL` | Endereço público, usado no link de acompanhamento e nos metadados de compartilhamento, lido em tempo de execução. Na falta, usa o host da requisição |
| `STORE_WHATSAPP` | Opcional. Número inicial da loja; depois é editado no painel |
| `PG_POOL_MAX` | Opcional. Conexões por instância (padrão 3) |
| `PGLITE_DIR`, `NEXT_DIST_DIR` | Só desenvolvimento: isolam banco e build |
| `E2E_DATABASE_URL` | Só testes de ponta a ponta: Postgres onde é criado o banco `rodrigo_acai_e2e` |

## Pastas

```
src/lib/        regras puras, sem banco: preco.ts, horario.ts, telefone.ts, status.ts, whatsapp.ts, pix.ts, dinheiro.ts, tipos.ts
src/server/     banco, sessão, consultas e gravações: db/, auth.ts, loja.ts, cardapio.ts, pedidos.ts, painel.ts, limite.ts
src/app/api/    rotas finas: valida com zod, chama src/server, responde JSON
src/app/(loja)/ páginas do cliente
src/app/painel/ páginas do dono
src/components/loja, src/components/painel, src/components/marca (copo ilustrado, logotipo)
drizzle/        migrações geradas
scripts/        migrar.ts (usado por npm start) e senha.ts (redefine a senha do painel)
tests/          unit/ e integracao/ (Vitest), e2e/ (Playwright)
```

Dinheiro é sempre inteiro em centavos. Datas em UTC no banco e no fuso da loja na tela.

## Modelo de dados

- `configuracao` (linha única): nome, descricao, whatsapp (só dígitos com 55), endereco, fuso (padrão `America/Sao_Paulo`), horarios (JSON: 7 dias, cada um com lista de `{abre:"HH:MM", fecha:"HH:MM"}`; fecha menor que abre atravessa a meia-noite), pausada, mensagem_pausa, aceita_entrega, aceita_retirada, taxa_modo (`fixa` ou `bairro`), taxa_fixa, pedido_minimo, tempo_entrega_min/max, tempo_retirada_min/max, pagamentos (JSON: pix, dinheiro, debito, credito), pix_chave, pix_nome, pix_cidade, senha_hash, versao_sessao.
- `bairros`: nome, taxa, ativo.
- `categorias`: nome, ordem, ativa.
- `produtos`: categoria, nome, descricao, imagem_id, ilustracao (chave do desenho), destaque, disponivel, ordem, arquivado.
- `tamanhos`: produto, nome, preco, gratis (quantos complementos do grupo `complemento` já estão inclusos), ordem, disponivel. Todo produto tem ao menos um tamanho; quando só há um, a tela não mostra a escolha.
- `grupos`: nome, tipo (`complemento` ou `adicional`), minimo, maximo, max_por_opcao, ordem.
- `opcoes`: grupo, nome, preco, cor (hex da camada no copo), disponivel, ordem.
- `produto_grupos`: ligação N:N com ordem.
- `imagens`: id, tipo, dados (bytea). Reduzidas no navegador antes do envio; limite de 600 KB; só JPEG, PNG ou WebP, conferidos pelos bytes iniciais.
- `clientes`: telefone único, nome.
- `aparelhos`: cliente, hash do cookie do aparelho, nome; único por (cliente, hash). É o par telefone + aparelho: pedidos, endereços e o nome exibido pertencem a ele.
- `enderecos`: aparelho, rua, numero, bairro, bairro_id (preenchido só com taxa por bairro; vira nulo se o bairro for excluído), complemento, referencia. Até 10 por aparelho.
- `cupons`: codigo único, tipo (`percentual` ou `valor`), valor, minimo, validade, limite_usos, usos, ativo.
- `pedidos`: numero sequencial, token público aleatório (128 bits ou mais), chave de idempotência única por aparelho, cliente, aparelho, nome e telefone copiados, tipo (`entrega` ou `retirada`), endereco (JSON), itens (JSON copiado), subtotal, desconto, taxa, total, cupom, pagamento, troco_para, observacao, status, motivo_cancelamento, criado_em, atualizado_em.
- `pedido_eventos`: pedido, status, em.
- `tentativas`: chave, janela, contagem (limite de tentativas que funciona com várias instâncias).

## Regras

**Preço** (`src/lib/preco.ts`, a mesma função no navegador e no servidor). Item = tamanho + adicionais + complementos além dos grátis. Os grátis abatem sempre as unidades mais caras, de modo que a ordem da escolha não muda o valor. O servidor recalcula tudo com os dados do banco e nunca aceita valor vindo do navegador; se o total mudou, responde 409 com o valor novo e a tela pede confirmação.

**Horário.** A loja aceita pedidos quando não está pausada e o horário local cai em algum intervalo, incluindo o do dia anterior que passou da meia-noite. Fechada: o cardápio continua visível e o pedido fica bloqueado, na tela e no servidor.

**Status.** `recebido → aceito → em_preparo → saiu_entrega` (entrega) ou `pronto_retirada` (retirada) `→ entregue`. `cancelado` a partir de qualquer etapa não final, com motivo. O dono pode voltar uma etapa para corrigir um toque errado. A troca é condicional ao status atual (`WHERE status = esperado`), para dois aparelhos não se atropelarem.

**Cadastro por telefone.** Entrar pede telefone e nome, sem senha nem código. Como qualquer pessoa pode digitar o telefone de outra, endereços e histórico ficam ligados ao par telefone + aparelho: num aparelho novo a pessoa entra e pede normalmente, mas não vê dados antigos. Sair apaga a sessão e mantém o cookie do aparelho, então entrar de novo no mesmo aparelho recupera tudo. A resposta do login nunca revela se o telefone já existia.

**Página do pedido.** `/pedido/[token]` abre para quem tem o link. "Aparelho dono" é a sessão ativa do par telefone + aparelho que fez o pedido: só ela vê sobrenome, telefone, endereço, observações e o botão de reenviar ao WhatsApp. Depois de sair, o mesmo aparelho volta a ver como visitante até entrar de novo. Consulta a cada 5 s com a aba visível, na volta à aba e na volta da conexão; para nos status finais.

**Painel.** Uma senha. scrypt no banco, login limitado (ver Limites), cookie httpOnly/SameSite=Lax/Secure em produção com validade de 30 dias. Trocar a senha soma 1 em `versao_sessao` e derruba as outras sessões. Toda rota `/api/painel/*` confere a sessão no próprio handler. Rotas que gravam conferem `Origin`. `npm run painel:senha` redefine a senha pela entrada padrão, derruba as sessões e limpa as tentativas.

**Limites.** Janela fixa contada na tabela `tentativas`, com incremento atômico. Login do painel: 8 erros por IP e 100 erros no total a cada 15 min; a tentativa é contada antes de conferir a senha, e o acerto zera a contagem do IP e devolve a vaga do total. Por IP: entrar, pedidos e cupom, 20 a cada 10 min; troca de senha, 8 a cada 15 min. O IP vem de `X-Forwarded-For`, que só é confiável atrás de um proxy que o sobrescreva; por isso o login do painel tem o teto geral.

**Produção.** `npm start` migra o banco (com trava consultiva) e sobe o `next start`. A imagem Docker é em estágios, sem as dependências de desenvolvimento, roda com o usuário `node`, respeita `PORT` e tem `HEALTHCHECK` em `/api/saude`. Essa rota só confirma que o processo responde, sem abrir conexão, para não impedir o banco de suspender nem reiniciar o site quando só o banco falha; `/api/saude?banco=1` confere o banco. O painel aberto consulta o banco a cada 5 s.

**WhatsApp.** `https://wa.me/<número>?text=<mensagem codificada>`. O pedido é gravado primeiro; depois a tela troca o endereço para `/pedido/[token]` e abre o WhatsApp. A página do pedido mantém o botão para enviar de novo. Sem número configurado, o pedido chega só no painel e a tela explica isso.

**Pix.** Com chave cadastrada, a página do pedido mostra QR e "copia e cola" estático (BR Code com CRC16) já com o valor. Não há confirmação automática: o dono confere no banco.

## API

Erros: `{ erro: { codigo, mensagem, campos? } }`, com mensagem pronta para a tela.

Cliente: `GET /api/loja` (configuração pública, aberta/próxima abertura, bairros, cardápio) · `POST /api/entrar` · `POST /api/sair` · `GET|PATCH /api/eu` · `POST /api/eu/enderecos`, `DELETE /api/eu/enderecos/[id]` · `POST /api/cupom` · `POST /api/pedidos` · `GET /api/pedidos` (do aparelho) · `GET /api/pedidos/[token]` · `GET /api/imagens/[id]` · `GET /api/saude` (`?banco=1` confere o banco).

Dono: `POST /api/painel/entrar|sair|senha` · `GET /api/painel/pedidos?dia=` · `PATCH /api/painel/pedidos/[id]` · `GET|PUT /api/painel/configuracao` · `GET|POST /api/painel/{categorias,produtos,grupos,bairros,cupons}` e `PUT|DELETE .../[id]` · `PATCH /api/painel/produtos/[id]` e `PATCH /api/painel/opcoes/[id]` com `{ disponivel }` (marcar como esgotado) · `POST /api/painel/imagens` · `GET /api/painel/resumo?de=&ate=`.

## Visual

Elemento marcante: **o copo que se monta**. Na tela do produto, um copo em SVG recebe uma camada a cada complemento escolhido, com a cor da opção; no acompanhamento, o mesmo copo enche a cada etapa. O resto da interface é quieto.

| Token | Valor | Uso |
|---|---|---|
| `polpa` | `#3D1240` | texto forte, cabeçalho |
| `acai` | `#6B1F6E` | marca, seleção |
| `espuma` | `#F5F0F8` | fundos de apoio |
| `branco` | `#FFFFFF` | fundo principal |
| `banana` | `#FFCB2E` | ação principal, sempre com texto `polpa` |
| `morango` | `#C8203F` | erro, cancelado, loja fechada |
| `folha` | `#23733F` | aberto, concluído |

Títulos em Sansita 800; texto em Albert Sans. Cardápio em lista contínua com divisórias, não em grade de cartões iguais. Raio grande só em botões e folhas que sobem; listas têm cantos retos. Sem degradê decorativo, sem rótulos em caixa alta, sem emoji na interface. Alvos de toque de 44 px, foco visível, `prefers-reduced-motion` respeitado, contraste AA.
