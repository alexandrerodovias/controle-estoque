-- CONTROLE DE ESTOQUE — banco de dados (Supabase)
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar de novo sem perder dados.
-- Funciona num banco novo e também atualiza a versão anterior (equipe por e-mail).
--
-- Como funciona o acesso:
--   * Qualquer pessoa pode criar conta no app, mas entra como "Pendente" e não vê nem grava nada.
--   * Um administrador aprova cada pessoa no próprio app e escolhe Estoquista ou Comprador.
--   * O primeiro administrador é definido aqui no SQL Editor (veja o final do arquivo).

-- ===== Itens =====
create table if not exists public.itens (
  cod  text primary key,
  nome text not null,
  cat  text not null,
  un   text not null default 'UN'
);

-- ===== Equipe (uma linha por conta criada no app) =====
-- Versão anterior guardava a equipe por e-mail, com linhas prontas que um estranho poderia herdar: remove.
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'equipe' and column_name = 'email')
     and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'equipe' and column_name = 'id') then
    drop view if exists public.historico;
    drop table public.equipe cascade;
  end if;
end $$;

create table if not exists public.equipe (
  id        uuid primary key references auth.users(id) on delete cascade,
  usuario   text not null,
  nome      text not null,
  papel     text not null default 'Pendente' check (papel in ('Pendente', 'Estoquista', 'Comprador', 'Bloqueado')),
  admin     boolean not null default false,
  criado_em timestamptz not null default now()
);

-- Cria a linha "Pendente" sempre que alguém cria conta no app
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.equipe (id, usuario, nome)
  values (new.id,
          split_part(new.email, '@', 1),
          coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.novo_usuario();

-- Contas que já existiam antes deste script também entram como Pendente
insert into public.equipe (id, usuario, nome)
select id, split_part(email, '@', 1), coalesce(nullif(trim(raw_user_meta_data ->> 'nome'), ''), split_part(email, '@', 1))
from auth.users
on conflict (id) do nothing;

-- ===== Movimentos =====
create table if not exists public.movs (
  id            bigint generated always as identity primary key,
  criado_em     timestamptz not null default now(),
  data          date not null default current_date,
  tipo          text not null check (tipo in ('saida', 'entrada')),
  cod           text not null references public.itens(cod),
  qtd           numeric not null check (qtd > 0),
  quem          text not null default '',   -- saída: quem retirou; entrada: origem
  obs           text not null default '',   -- saída: observação; entrada: NF
  foto          text,                        -- caminho da foto no armazenamento "fotos"
  usuario_id    uuid default auth.uid(),
  usuario_email text default (auth.jwt() ->> 'email'),
  constraint saida_tem_foto check (tipo = 'entrada' or foto is not null),
  constraint saida_tem_quem check (tipo = 'entrada' or length(trim(quem)) > 0)
);
alter table public.movs add column if not exists usuario_id uuid default auth.uid();
alter table public.movs alter column usuario_email drop not null;
create index if not exists movs_cod on public.movs (cod);
create index if not exists movs_criado on public.movs (criado_em desc);

-- ===== Quem pode o quê =====
-- Papel de quem está usando o app: só Estoquista ou Comprador contam como membro.
create or replace function public.meu_papel() returns text
language sql stable security definer set search_path = public as $$
  select papel from public.equipe where id = auth.uid() and papel in ('Estoquista', 'Comprador')
$$;

create or replace function public.sou_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select admin from public.equipe where id = auth.uid() and papel <> 'Bloqueado'), false)
$$;

alter table public.itens  enable row level security;
alter table public.equipe enable row level security;
alter table public.movs   enable row level security;

drop policy if exists itens_ler on public.itens;
create policy itens_ler on public.itens for select to authenticated using (public.meu_papel() is not null);

-- Cada um vê a própria linha; membros veem a equipe; admin vê todos (inclusive pendentes).
drop policy if exists equipe_ler on public.equipe;
create policy equipe_ler on public.equipe for select to authenticated
  using (id = auth.uid() or public.meu_papel() is not null or public.sou_admin());
-- Ninguém altera a equipe direto: só pela função definir_papel abaixo.

drop policy if exists movs_ler on public.movs;
create policy movs_ler on public.movs for select to authenticated using (public.meu_papel() is not null);

-- Gravar: só membros, sempre em nome próprio; saída só por estoquista. Ninguém edita ou apaga pelo app.
drop policy if exists movs_gravar on public.movs;
create policy movs_gravar on public.movs for insert to authenticated with check (
  public.meu_papel() is not null
  and usuario_id = auth.uid()
  and (tipo = 'entrada' or public.meu_papel() = 'Estoquista')
);

-- Administrador aprova, troca a função ou bloqueia alguém pelo app
create or replace function public.definir_papel(alvo uuid, novo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.sou_admin() then raise exception 'Só o administrador pode alterar a equipe.'; end if;
  if novo not in ('Pendente', 'Estoquista', 'Comprador', 'Bloqueado') then raise exception 'Função inválida.'; end if;
  if alvo = auth.uid() and novo in ('Pendente', 'Bloqueado') then raise exception 'Você não pode bloquear a si mesmo.'; end if;
  update public.equipe set papel = novo where id = alvo;
end $$;
revoke execute on function public.definir_papel(uuid, text) from public, anon;
grant execute on function public.definir_papel(uuid, text) to authenticated;

-- Tornar alguém administrador: só pelo SQL Editor (o app não consegue chamar)
create or replace function public.tornar_admin(nome_usuario text) returns text
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.equipe
     set admin = true, papel = case when papel in ('Pendente', 'Bloqueado') then 'Estoquista' else papel end
   where lower(usuario) = lower(trim(nome_usuario));
  get diagnostics n = row_count;
  return case when n = 1 then 'Pronto: ' || nome_usuario || ' agora é administrador.'
              else 'Usuário não encontrado. Crie a conta no app primeiro.' end;
end $$;
revoke execute on function public.tornar_admin(text) from public, anon, authenticated;

-- ===== Consultas usadas pelo app =====
create or replace view public.saldos with (security_invoker = true) as
select i.cod, i.nome, i.cat, i.un,
       coalesce(sum(m.qtd) filter (where m.tipo = 'entrada'), 0) as entradas,
       coalesce(sum(m.qtd) filter (where m.tipo = 'saida'), 0)   as saidas,
       coalesce(sum(case when m.tipo = 'entrada' then m.qtd else -m.qtd end), 0) as saldo
from public.itens i left join public.movs m on m.cod = i.cod
group by i.cod;

drop view if exists public.historico;
create view public.historico with (security_invoker = true) as
select m.id, m.criado_em, m.data, m.tipo, m.cod, i.nome as item, i.cat, i.un, m.qtd, m.quem, m.obs, m.foto,
       coalesce(e.nome, m.usuario_email) as registrado_por, e.papel
from public.movs m
join public.itens i on i.cod = m.cod
left join public.equipe e on e.id = m.usuario_id;

-- ===== Fotos =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists fotos_enviar on storage.objects;
create policy fotos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.meu_papel() is not null);

drop policy if exists fotos_ver on storage.objects;
create policy fotos_ver on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.meu_papel() is not null);

-- ===== Primeiro administrador =====
-- Depois de criar a SUA conta no app, rode só esta linha aqui no SQL Editor, trocando "seu_usuario":
--   select public.tornar_admin('seu_usuario');
