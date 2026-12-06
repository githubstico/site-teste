# KUIKA MOTO E BIKE

Loja responsiva em HTML, CSS e JavaScript, publicada no GitHub Pages e conectada ao Supabase para catálogo e acesso da equipe. O cadastro de clientes não existe: clientes podem pesquisar, adicionar ao carrinho e pedir uma peça sem entrar.

## Arquivos

- `index.html`, `styles.css`, `app.js` — site e interações.
- `supabase-config.js` — URL e chave pública do projeto Supabase.
- `supabase-schema.sql` — tabelas, funções e políticas de segurança (RLS).
- `favicon.svg` — ícone da loja.

## Configuração do Supabase

1. No SQL Editor do seu projeto Supabase, execute `supabase-schema.sql`.
2. Em **Authentication → Settings**, desative a criação pública de contas. Crie os acessos da equipe somente pelo painel de autenticação do Supabase.
3. Configure `supabase-config.js` com a **Project URL** e a chave **publishable/anon** pública do projeto. Nunca coloque uma chave `service_role` nesse site.
4. Crie o usuário do dono em **Authentication → Users** usando o e-mail dele. Defina ou redefina a senha diretamente no Supabase, nunca no código.
5. Associe a conta do dono ao perfil `crystian`, substituindo o e-mail de exemplo pelo e-mail usado no passo anterior:

   ```sql
   insert into public.staff_profiles (user_id, username, role)
   select id, 'crystian', 'owner'
   from auth.users
   where email = 'EMAIL_DO_DONO'
   on conflict (user_id) do update
   set username = excluded.username, role = excluded.role;
   ```

6. Para cada funcionário, crie a conta no Supabase e associe-a como `staff`, substituindo o e-mail e o nome:

   ```sql
   insert into public.staff_profiles (user_id, username, role)
   select id, 'nome-do-funcionario', 'staff'
   from auth.users
   where email = 'EMAIL_DO_FUNCIONARIO'
   on conflict (user_id) do update
   set username = excluded.username, role = excluded.role;
   ```

Funcionários autenticados podem consultar o estoque. Somente o perfil `owner` pode criar, editar, excluir ou publicar peças e alterar os links da loja. Essa restrição é imposta pelas políticas RLS no banco, não apenas por botões escondidos na página. Clientes não precisam fazer login.

O catálogo inicial está vazio para não apresentar produtos ou preços fictícios. O dono pode cadastrar produtos nas categorias **moto**, **bicicleta**, **motosserra** e **roçadeira**, incluindo preço, estoque e disponibilidade pública.

O plano gratuito do Supabase pode atender a uma loja pequena, sujeito aos limites e às condições vigentes do serviço. Não é necessário contratar um serviço pago para o código funcionar dentro desses limites.

## Publicar gratuitamente no GitHub Pages

O repositório `site-teste` foi criado como privado. No plano gratuito, publicar com GitHub Pages requer um repositório público; torná-lo público também expõe seu código e histórico. Não altere a visibilidade se houver conteúdo que deva permanecer privado. Repositórios privados podem exigir um plano pago para Pages.

1. Envie os arquivos do projeto para a raiz do repositório `site-teste`.
2. Se ele puder ser público, altere a visibilidade em **Settings → General → Danger Zone → Change repository visibility**.
3. Em **Settings → Pages**, selecione **Deploy from a branch**, a branch `main` e a pasta `/ (root)`, depois clique em **Save**.
4. Aguarde a publicação. O endereço normalmente será `https://githubstico.github.io/site-teste/`.

## Observações

- O Supabase contém dados do catálogo e configurações; não armazene a senha da equipe no HTML, JavaScript ou GitHub.
- O carrinho fica no navegador de cada cliente. O checkout e o pedido de peça abrem uma conversa pré-preenchida no WhatsApp; pagamento e frete são tratados diretamente com a loja.
- Fotos selecionadas no pedido não são anexadas automaticamente ao WhatsApp; o cliente precisará anexá-las na conversa.
- O endereço no rodapé é Rua Santo Antônio, 367, Macaubal, conforme informado pela loja.
