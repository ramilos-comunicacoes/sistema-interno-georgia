# Como publicar o painel (grátis)

Site: **Netlify** (grátis). Banco de dados e login: **Supabase** (grátis).
Código: `github.com/ramilos-comunicacoes/sistema-interno-georgia`.

## 1. Supabase (banco e login)

1. Entre em https://supabase.com e clique em **Start your project**. Use **Continue with GitHub**.
2. Clique em **New project**:
   - **Name:** `georgia-painel`
   - **Database Password:** clique em *Generate a password* e guarde num lugar seguro.
   - **Region:** `South America (São Paulo)`
   - Clique em **Create new project** e espere uns 2 minutos.
3. Menu da esquerda, **SQL Editor** > **New query**. Cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**. Deve aparecer "Success".
4. **Authentication** > **Sign In / Providers** (ou *Providers*) > **Email**:
   - Desligue **Allow new users to sign up**. Assim, só entra quem você convidar.
5. **Authentication** > **URL Configuration** (só usado em links de e-mail):
   - **Site URL:** o endereço do Netlify (passo 2), por exemplo `https://georgia-painel.netlify.app`.
   - Em **Redirect URLs**, adicione o mesmo endereço.
6. **Project Settings** > **API** (ou *Data API* / *API Keys*): copie
   - **Project URL**
   - a chave **anon public** (NUNCA a `service_role`).

   Cole as duas em `js/config.js` (ou envie para o desenvolvedor colocar).

## 2. Netlify (site)

1. Entre em https://app.netlify.com e use **Sign up with GitHub**.
2. **Add new project** > **Import an existing project** > **GitHub**.
3. Autorize o acesso ao repositório `sistema-interno-georgia` e selecione-o.
4. Deixe **Build command** vazio, **Publish directory** = `.`. Clique em **Deploy**.
5. **Project configuration** > **Change project name**: `georgia-painel`.
   O endereço fica `https://georgia-painel.netlify.app`.

Cada envio para a branch `main` no GitHub publica sozinho uma nova versão.

## 3. Liberar o site no Netlify

Se o endereço abrir uma tela de login do Netlify, a proteção por senha está ligada:
Netlify > projeto > **Project configuration** > **Access & security** > **Visitor access** (ou *Site protection*) > **Configure** > escolha **No protection / Public** e salve.

## 4. Criar a superadmin (Dra. Geórgia)

1. Supabase > **Authentication** > **Users** > **Add user** > **Create new user**:
   - **Email:** `georgia@acesso.georgiaandrade.com.br` (é só um identificador interno; nenhum e-mail é enviado)
   - **Password:** a senha combinada para a superadmin
   - Marque **Auto Confirm User** > **Create user**.
2. **SQL Editor** > **New query** > cole todo o arquivo `supabase/migracao-002-superadmin.sql` > **Run**.
   No resultado, a linha `georgia` deve aparecer com papel `superadmin`.

## 5. Publicar a função que cria os acessos

1. Supabase > **Edge Functions** > **Deploy a new function** > **Via Editor**.
2. Nome da função: `gerenciar-usuarios` (exatamente assim).
3. Apague o código de exemplo, cole todo o arquivo `supabase/functions/gerenciar-usuarios/index.ts` e clique em **Deploy function**.
4. Na função, abra **Details** (ou *Settings*) e **desligue "Enforce JWT verification" / "Verify JWT"**, depois salve.
   A própria função confere se quem chama é a superadmin.

## 6. Usar

- Painel do escritório: entre com **login** e **senha** (ex.: `georgia`).
- Administração: no rodapé da tela de login, botão **Administração**. Ali a superadmin cria os acessos dos funcionários (nome, login, senha e tipo), troca senhas, bloqueia e remove.
- Tipos de acesso: **Equipe** (usa o painel), **Administração** (também cria metas e apaga registros) e **Superadmin** (também gerencia acessos).

## Avisos

- O plano grátis do Supabase **pausa o projeto após 7 dias sem nenhum acesso**. Os dados não se perdem; basta entrar no Supabase e clicar em **Restore**. Com uso diário do painel, isso não acontece.
- Faça uma cópia dos dados de tempos em tempos: os relatórios em Excel da tela **Relatórios** servem para isso.
- Domínio próprio (ex.: `painel.georgiaandrade.com.br`): Netlify > **Domain management** > **Add a domain**. O domínio é comprado à parte (Registro.br).

## Atualização 003 — previdenciário e permissões

- Rode `supabase/migracao-003-previdenciario-permissoes.sql` no SQL Editor (já aplicada em 14/12/2026).
- Publique de novo a função `gerenciar-usuarios` (já publicada, versão 2).
- Cada acesso agora tem permissões próprias, escolhidas pela superadmin em Gestão de acessos. As regras valem também no banco (RLS), não só na tela.

## Atualização 004 — Protocolos, Documentos e Contratos gerais

1. No Supabase, SQL Editor: rodar `supabase/migracao-004-protocolos-documentos.sql` (cria as tabelas `protocolos` e `documentos`, a pasta privada de arquivos `documentos` com limite de 20 MB e as 5 permissões novas; Gestão e superadmin recebem todas).
2. Publicar de novo a função `gerenciar-usuarios` (lista de permissões atualizada).
3. Novas telas: `#/protocolos` (prazos com alerta de 7 dias), `#/documentos` (procedimentos e modelos para baixar) e `#/contratos/gerais` (todos os contratos com filtros).

## Atualização 005 — Unidade, valor da causa e importação das planilhas de 2026

1. SQL Editor: rodar `supabase/migracao-005-unidade-importacao.sql` (já aplicada em 16/12/2026). Cria `unidade` em contratos e protocolos, `valor_causa` e `data_resultado` em protocolos e a coluna `importado`, que marca o que veio das planilhas.
2. Importação feita em 16/12/2026 a partir de CONSULTORIAS 2026, CONTRATOS COMERCIAL 2026, PROTOCOLOS DO ANO 2026, Controle de Protocolos Judiciais e Controle de Processos Concedidos e Indeferidos: 826 clientes, 598 contratos e 658 protocolos. As planilhas e o script de importação não ficam no repositório (dados de clientes).
3. Para desfazer só a importação (apaga o que veio das planilhas, nada lançado pelo painel):
   `delete from public.protocolos where importado is not null; delete from public.contratos where importado is not null; delete from public.clientes where importado is not null;`
