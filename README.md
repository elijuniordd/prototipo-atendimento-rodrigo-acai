# Rodrigo Açaí

Site de pedidos do Rodrigo Açaí. O cliente monta o açaí, escolhe entrega ou retirada, envia o pedido formatado para o WhatsApp da loja e acompanha o andamento em uma página que se atualiza sozinha. O dono recebe e controla tudo em um painel.

## O que o site faz

**Para o cliente**

- Cardápio com tamanhos, complementos inclusos por tamanho e adicionais pagos
- Desenho do copo que muda conforme as escolhas
- Cadastro e entrada só com telefone, mais nome e endereço (até 5 endereços)
- Sacola, observações, cupom e "pedir de novo"
- Entrega (taxa por bairro, pedido mínimo, entrega grátis acima de um valor) ou retirada
- Pix, dinheiro com troco, crédito ou débito, pagos direto à loja
- Pedido enviado ao WhatsApp da loja por link `wa.me`
- Acompanhamento: recebido, aceito, em preparo, saiu para entrega ou pronto para retirada, entregue

**Para o dono, em `/painel`**

- Fila de pedidos com aviso sonoro, mudança de status, cancelamento com motivo e impressão em impressora térmica
- Botão que abre o WhatsApp do cliente com a mensagem do status já escrita
- Produtos, fotos, preços, tamanhos, complementos e adicionais; liga e desliga o que estiver em falta
- Horário de funcionamento, pausa de pedidos, número do WhatsApp, bairros, taxas, pagamentos e chave Pix
- Cupons, clientes e vendas do dia

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 22.9 ou mais novo.

```bash
npm install
cp .env.example .env    # e preencha ADMIN_SENHA
npm run dev
```

- Loja: <http://localhost:3000>
- Painel: <http://localhost:3000/painel>

Sem `ADMIN_SENHA`, uma senha é criada e mostrada no terminal na primeira vez. Os dados ficam em `dados/loja.db`; apague a pasta `dados` para recomeçar do zero.

Fora do horário de funcionamento o site não aceita pedidos. Para testar a qualquer hora, mude os horários em **Painel > Loja**.

```bash
npm test          # testes das regras e da API
npm run build     # gera a versão de produção
npm start         # roda a versão de produção
```

## Publicar

O site precisa de uma hospedagem que rode Node.js e de um banco que não se perca. Escolha um dos caminhos.

### Opção A: Render + Turso (dá para começar grátis)

O plano grátis do Render apaga os arquivos a cada reinício, por isso o banco fica no Turso.

1. **Banco.** Crie uma conta em [turso.tech](https://turso.tech), crie um banco e gere um token de leitura e escrita. Guarde a URL (`libsql://...`) e o token.
2. **Site.** Em [render.com](https://render.com), escolha **New > Blueprint** e conecte este repositório. O arquivo `render.yaml` já traz a configuração.
3. Preencha as variáveis pedidas (tabela abaixo) e confirme.
4. Abra o endereço criado, entre em `/painel` e siga a lista "Antes de divulgar".

No plano grátis, o site dorme depois de 15 minutos sem acesso e o acesso seguinte demora cerca de um minuto. Com o painel aberto ele não dorme, mas para uso diário vale o plano pago, que fica sempre no ar.

### Opção B: servidor próprio ou hospedagem com disco (Docker)

```bash
docker build -t rodrigo-acai .
docker run -d --name rodrigo-acai --restart unless-stopped -p 3000:3000 \
  -e ADMIN_SENHA='uma-senha-forte' -e WHATSAPP_LOJA='DDD e número' \
  -v rodrigo-acai-dados:/app/dados rodrigo-acai
```

O volume em `/app/dados` guarda o banco e as fotos. Sem ele, os dados somem quando o contêiner é recriado. Coloque um proxy com HTTPS na frente (Caddy, Nginx) que repasse os cabeçalhos `X-Forwarded-For` e `X-Forwarded-Proto`.

### Variáveis

| Variável | Para que serve |
|---|---|
| `ADMIN_SENHA` | Senha do painel, com 8 caracteres ou mais. Obrigatória em produção. |
| `WHATSAPP_LOJA` | Número que recebe os pedidos, com DDD. Vale só no primeiro início; depois mude no painel. |
| `DATABASE_URL` | Endereço do banco. Sem ela, usa o arquivo `dados/loja.db`. |
| `DATABASE_TOKEN` | Token do banco, quando for remoto. |
| `PORT` | Porta do servidor. Padrão: 3000. |
| `PROXIES` | Quantos proxies ficam na frente do site. Padrão: 1. |

**Esqueceu a senha do painel?** Mude o valor de `ADMIN_SENHA` na hospedagem e reinicie: a nova passa a valer.

### Antes de divulgar

O cardápio inicial é um ponto de partida. Confira no painel:

- [ ] Número do WhatsApp da loja
- [ ] Produtos, preços, quantos complementos cada tamanho inclui e a lista de adicionais
- [ ] Horários, bairros, taxas e tempo de entrega
- [ ] Endereço da loja e chave Pix
- [ ] Um pedido de teste do começo ao fim, em um celular

## Bom saber

- **O pedido chega por dois caminhos.** Ele é salvo e aparece no painel na hora, mesmo que o cliente não toque em enviar no WhatsApp.
- **O aviso de status no WhatsApp é manual.** O botão abre a conversa com o texto pronto e o dono envia. O envio automático exige a API paga do WhatsApp Business.
- **Entrada só com telefone.** Em um aparelho novo, o site confirma o número da casa (ou o primeiro nome, se não houver endereço) para que ninguém veja o endereço de outra pessoa só sabendo o telefone. São 5 tentativas por hora. É uma proteção simples, não equivale a um código por SMS. Se um cliente ficar sem acesso, use **Painel > Clientes > Liberar acesso**.
- **Pix.** O site mostra a chave para copiar. A confirmação do pagamento é feita pela loja.
- **Uma cópia só.** O cardápio fica em memória; rode uma única instância do servidor.

## Organização

```
compartilhado/   regras usadas pelo site e pelo servidor (preço, horário, status, mensagem)
server/          API, banco de dados e segurança
web/src/paginas  telas do cliente
web/src/painel   telas do dono
testes/          testes automáticos
```

Feito com React, Vite, Express e SQLite (libSQL). O servidor recalcula todo pedido com os preços do banco; o valor enviado pela tela nunca é usado na cobrança.
