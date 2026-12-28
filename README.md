# Controle de estoque

App de celular para o almoxarifado: saída com foto obrigatória, entrada de compras, saldo de cada item e últimos registros.
São 5 usuários (3 estoquistas e 2 compradores), cada um com usuário e senha próprios. Compradores não registram saídas.

```
Celular (app no GitHub Pages)  →  Supabase (banco de dados + fotos)
```

Não depende de conta Google nem de conta Claude. O Supabase é gratuito e você entra nele com a conta do GitHub.

## Instalação (uma vez só, cerca de 10 minutos)

### 1. Banco de dados
1. Entre em https://supabase.com com **Continue with GitHub** e crie um projeto (plano Free, região São Paulo).
2. Abra **SQL Editor**, cole o arquivo [`supabase/setup.sql`](supabase/setup.sql) e clique em **Run**.
3. No mesmo editor, cole o arquivo `itens.sql` (a lista de 195 itens, enviada à parte e fora do GitHub) e clique em **Run**.
4. Em **Authentication > Sign In / Providers**, desligue **Allow new users to sign up**.
5. Em **Authentication > Users > Add user > Create new user**, crie os 5 usuários com a opção **Auto Confirm User** marcada:
   `estoquista1@example.com`, `estoquista2@example.com`, `estoquista3@example.com`, `comprador1@example.com`, `comprador2@example.com`. Escolha uma senha para cada um.
6. Em **Table Editor > equipe**, troque "Estoquista 1" etc. pelos nomes reais.

### 2. Ligar o app ao banco
Em **Project Settings > API** (ou **Data API / API Keys**), copie o **Project URL** e a chave **anon / publishable**. Cole as duas no `config.js`.
A chave pública pode ficar no repositório: sem usuário e senha da equipe ela não lê nem grava nada. **Nunca** coloque a chave `service_role` / `secret`.

### 3. Publicar
Em **Settings > Pages** do repositório, escolha a branch **main** e a pasta **/ (root)**, depois clique em **Save**. O link fica `https://alexandrerodovias.github.io/controle-estoque/`.

### 4. Instalar no celular
- **Android (Chrome):** abra o link e toque em ⋮ > **Instalar app**.
- **iPhone (Safari):** abra o link e toque em Compartilhar > **Adicionar à Tela de Início**.

Cada pessoa entra com o usuário (por exemplo `estoquista1`) e a senha. O login fica salvo no celular.

## Onde ver os dados
No Supabase:
- **Table Editor > movs:** todas as saídas e entradas.
- **saldos:** o saldo por item.
- **historico:** os registros com o nome de quem registrou.
- **Storage > fotos:** as fotos.

Para levar ao Excel, abra a tabela e use **Export > CSV**.

## Manutenção
- **Item novo:** Table Editor > itens > Insert row.
- **Pessoa nova ou troca de senha:** Authentication > Users, e depois a linha correspondente em **equipe**.
- **Corrigir um registro errado:** só pelo Table Editor. O app não deixa editar nem apagar.

## Limites do plano gratuito
Banco de 500 MB, 1 GB de fotos (cerca de 5.000 fotos de ~200 KB) e 5 GB de transferência por mês. Um projeto sem nenhum uso por 7 dias é pausado. Com uso diário isso não acontece, e se acontecer basta clicar em **Restore** no painel.
