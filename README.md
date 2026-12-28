# Controle de estoque

App de celular para o almoxarifado: saída com foto obrigatória, entrada de compras, saldo de cada item e últimos registros.
Feito para 5 usuários (3 estoquistas e 2 compradores). Ninguém precisa criar conta.

- **App (este repositório):** fica no GitHub Pages. A equipe abre o link e instala no celular.
- **Dados:** cada registro vai para uma Planilha Google, e as fotos vão para uma pasta no Google Drive do responsável.

```
Celular (app)  →  Google Apps Script  →  Planilha "Movimentos" + fotos no Drive
```

## Instalação (uma vez só, cerca de 15 minutos)

### 1. Planilha e Apps Script
1. Abra https://sheets.new e crie a planilha **Controle de estoque**.
2. Vá em **Extensões > Apps Script**.
3. Apague o conteúdo de `Código.gs` e cole o arquivo [`apps-script/Code.gs`](apps-script/Code.gs).
4. Clique no **+** ao lado de "Arquivos", escolha **Script**, dê o nome `Itens` e cole o arquivo `Itens.gs` com a lista de itens. Esse arquivo é enviado à parte e não fica no GitHub.
5. Salve, escolha a função **configurar** no topo e clique em **Executar**. Autorize com sua conta Google (**Avançado > Acessar > Permitir**).
6. Na planilha, abra a aba **Equipe** e coloque os 5 nomes reais. Na coluna B, escreva **Estoquista** ou **Comprador**.
7. Opcional, mas recomendado: em **Configurações do projeto (engrenagem) > Propriedades do script**, crie `CODIGO_EQUIPE` com um código só da equipe. O app vai pedir esse código uma vez em cada celular.
8. Clique em **Implantar > Nova implantação > App da Web**. Em "Executar como", escolha **Eu**. Em "Quem pode acessar", escolha **Qualquer pessoa**. Depois clique em **Implantar** e copie o URL (termina em `/exec`).

### 2. Ligar o app à planilha
1. Neste repositório, edite o arquivo `config.js` e cole o URL entre as aspas:
   `window.API_URL = 'https://script.google.com/macros/s/…/exec';`
2. Faça o commit.

### 3. Publicar no GitHub Pages
1. No repositório, vá em **Settings > Pages**.
2. Em "Source", escolha **Deploy from a branch**, branch **main**, pasta **/ (root)**, e clique em **Save**.
3. Em 1 ou 2 minutos aparece o link, no formato `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

> No plano gratuito do GitHub, o Pages só funciona com o repositório **público**. O código fica visível, mas os registros, as fotos e a lista de itens não ficam, porque estão no Google. Use o `CODIGO_EQUIPE` para que só a equipe consiga registrar.

### 4. Instalar no celular
- **Android (Chrome):** abra o link, toque no menu ⋮ e depois em **Instalar app** (ou **Adicionar à tela inicial**).
- **iPhone (Safari):** abra o link, toque em Compartilhar e depois em **Adicionar à Tela de Início**.

O app abre em tela cheia, com ícone próprio, como um app comum.

## Onde ver os dados
- **Aba Movimentos:** data, saída ou entrada, item, tipo de mercadoria, quantidade, quem retirou, quem registrou e o link da foto.
- **Aba Estoque:** o saldo de cada item, calculado sozinho.
- **Google Drive, pasta "Fotos - Controle de estoque":** as fotos.

## Manutenção
- **Item novo:** adicione uma linha na aba **Itens**.
- **Trocar pessoa da equipe:** edite a aba **Equipe**.
- **Mudou o `Code.gs`?** Vá em **Implantar > Gerenciar implantações > Editar > Versão: Nova versão**. O URL continua o mesmo.
