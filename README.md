# KUIKA MOTO E BIKE

Loja virtual estática, responsiva e sem dependências de serviços pagos. Desenvolvida com HTML, CSS e JavaScript para publicação no GitHub Pages.

## Arquivos

- `index.html` — estrutura e conteúdo da loja.
- `styles.css` — identidade visual azul e branca e layout responsivo.
- `app.js` — vitrine, pesquisa, filtros, carrinho, formulário de solicitação e gestão local.
- `favicon.svg` — ícone da loja.

## Antes de divulgar

1. Abra **Área da loja → Contato e links** e cadastre o WhatsApp oficial com código do país, DDD e número (somente dígitos).
2. Informe o endereço oficial da loja na Shopee, se houver.
3. Em **Área da loja → Produtos**, adicione produtos reais, com dados e preços confirmados pela loja.
4. Teste o formulário e o carrinho no celular e no computador.

O catálogo começa vazio de propósito: nenhum produto, preço, estoque ou promoção fictícia é apresentado como real. A vitrine pode exibir somente os produtos que a loja cadastrar.

## Funcionalidades

- Pesquisa por nome, categoria e descrição; filtros para moto, bicicleta e ofertas.
- Carrinho com quantidades, remoção, subtotal em reais e pedido pré-preenchido no WhatsApp.
- Cadastro, edição e exclusão de produtos, com preço opcional anterior para promoções.
- Formulário de solicitação com validação e preparação da mensagem para WhatsApp.
- Seleção de foto JPG, PNG ou WEBP de até 5 MB. O navegador não consegue anexar automaticamente a foto ao link do WhatsApp; o cliente deve anexá-la na conversa.
- Link para a Shopee configurável pela loja.

## Dados e limitações importantes

Este é um site estático. O catálogo, carrinho e configurações ficam no `localStorage` do navegador em que forem cadastrados: não existe sincronização entre dispositivos, área administrativa protegida, checkout, pagamentos, frete ou controle de estoque compartilhado. Não cadastre informações sensíveis. Para operação com equipe, autenticação e dados sincronizados, será necessário adicionar um backend.

O WhatsApp e a Shopee não são serviços pagos obrigatórios para hospedar o site. São links externos, configurados pela loja; as contas e eventuais condições comerciais desses serviços pertencem aos respectivos provedores.

## Publicar gratuitamente no GitHub Pages

O repositório `site-teste` foi criado como privado. No plano gratuito do GitHub, o GitHub Pages exige um repositório público. Torná-lo público também torna visíveis o código e o histórico desse repositório; não altere a visibilidade se houver conteúdo que deva permanecer privado. Repositórios privados podem publicar Pages em planos pagos.

1. Envie estes arquivos para a raiz do repositório `site-teste` no GitHub (ou copie-os para o repositório desejado).
2. Se pretende hospedar gratuitamente esse repositório, confirme que ele pode ser público e altere a visibilidade em **Settings → General → Danger Zone → Change repository visibility**.
3. Abra **Settings → Pages** no repositório.
4. Em **Build and deployment**, escolha **Deploy from a branch**.
5. Selecione a branch `main` e a pasta `/ (root)`, depois clique em **Save**.
6. Aguarde a publicação indicada na página do Pages. O endereço normalmente será `https://<usuario>.github.io/<repositorio>/`.

O GitHub Pages publica arquivos estáticos e não executa backend. Não há etapa de build nem dependências para instalar.
