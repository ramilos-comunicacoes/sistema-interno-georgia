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
5. **Authentication** > **URL Configuration**:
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

## 3. Criar os acessos da equipe

1. No Supabase: **Authentication** > **Users** > **Add user** > **Send invitation**, com o e-mail da pessoa.
2. A pessoa recebe o e-mail, clica no link, cria a senha e entra no painel.
3. Para tornar a Dra. Geórgia administradora (pode criar metas e apagar registros),
   rode no **SQL Editor**, trocando o e-mail:

   ```sql
   update public.perfis set papel = 'admin', nome = 'Dra. Geórgia'
     where id = (select id from auth.users where email = 'EMAIL-DELA@exemplo.com');
   ```

   Para dar nome aos outros usuários:

   ```sql
   update public.perfis set nome = 'Ana Lima'
     where id = (select id from auth.users where email = 'ana@exemplo.com');
   ```

## Avisos

- O plano grátis do Supabase **pausa o projeto após 7 dias sem nenhum acesso**. Os dados não se perdem; basta entrar no Supabase e clicar em **Restore**. Com uso diário do painel, isso não acontece.
- Faça uma cópia dos dados de tempos em tempos: os relatórios em Excel da tela **Relatórios** servem para isso.
- Domínio próprio (ex.: `painel.georgiaandrade.com.br`): Netlify > **Domain management** > **Add a domain**. O domínio é comprado à parte (Registro.br).
