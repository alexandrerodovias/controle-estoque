# Controle de estoque

App de celular para o almoxarifado: saída com foto obrigatória, entrada de compras, saldo de cada item e últimos registros.
Cada pessoa cria a própria conta no app, e o administrador aprova e define se ela é estoquista ou comprador. Compradores não registram saídas.

```
Celular (app no GitHub Pages)  →  Supabase (banco de dados + fotos)
```

Não depende de conta Google nem de conta Claude. O Supabase é gratuito e você entra nele com a conta do GitHub.

## Instalação (uma vez só, cerca de 5 minutos)

### 1. Banco de dados
1. No [Supabase](https://supabase.com), abra o projeto e vá em **SQL Editor**. Cole o arquivo [`supabase/setup.sql`](supabase/setup.sql) e clique em **Run**. Se ainda não tiver os itens, rode também o `itens.sql`, enviado à parte.
2. Em **Authentication > Sign In / Providers > Email**, deixe **Allow new users to sign up** ligado e **Confirm email** desligado. Clique em **Save**.

### 2. Publicar
Em **Settings > Pages** do repositório, escolha a branch **main** e a pasta **/ (root)**, depois clique em **Save**. O link fica `https://alexandrerodovias.github.io/controle-estoque/`.

### 3. Virar administrador
1. Abra o link, toque em **Criar conta** e crie a sua.
2. No **SQL Editor** do Supabase, rode só esta linha, trocando pelo seu usuário:
   `select public.tornar_admin('seu_usuario');`
3. Volte ao app e toque em **Atualizar**. Vai aparecer a aba **Equipe**.

### 4. Equipe
Mande o link para as 4 pessoas. Cada uma toca em **Criar conta**. Na aba **Equipe**, você escolhe **Estoquista** ou **Comprador** para cada uma. Até lá, a conta fica como **Pendente** e não vê nem grava nada. Para tirar alguém, escolha **Bloqueado**.

Para instalar no celular:
- **Android (Chrome):** ⋮ > **Instalar app**.
- **iPhone (Safari):** Compartilhar > **Adicionar à Tela de Início**.

A chave que está no `config.js` é a pública: sem uma conta aprovada, ela não lê nem grava nada. Nunca coloque a chave secreta no app.

## Onde ver os dados
No Supabase:
- **Table Editor > movs:** todas as saídas e entradas.
- **saldos:** o saldo por item.
- **historico:** os registros com o nome de quem registrou.
- **Storage > fotos:** as fotos.

Para levar ao Excel, abra a tabela e use **Export > CSV**.

## Manutenção
- **Item novo:** Table Editor > itens > Insert row.
- **Pessoa nova:** ela cria a conta no app, e você aprova na aba Equipe.
- **Esqueceu a senha:** em Authentication > Users, apague o usuário. A pessoa cria a conta de novo e você aprova outra vez.
- **Corrigir um registro errado:** só pelo Table Editor. O app não deixa editar nem apagar.

## Limites do plano gratuito
Banco de 500 MB, 1 GB de fotos (cerca de 5.000 fotos de ~200 KB) e 5 GB de transferência por mês. Um projeto sem nenhum uso por 7 dias é pausado. Com uso diário isso não acontece, e se acontecer basta clicar em **Restore** no painel.
