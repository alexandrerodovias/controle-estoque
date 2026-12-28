-- CONTROLE DE ESTOQUE — banco de dados (Supabase)
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar de novo sem problema.
-- Quem não estiver na tabela "equipe" não lê nem grava nada, mesmo com a chave pública do app.

-- ===== Tabelas =====
create table if not exists public.itens (
  cod  text primary key,
  nome text not null,
  cat  text not null,
  un   text not null default 'UN'
);

create table if not exists public.equipe (
  email text primary key,
  nome  text not null,
  papel text not null check (papel in ('Estoquista', 'Comprador'))
);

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
  usuario_email text not null default (auth.jwt() ->> 'email'),
  constraint saida_tem_foto check (tipo = 'entrada' or foto is not null),
  constraint saida_tem_quem check (tipo = 'entrada' or length(trim(quem)) > 0)
);
create index if not exists movs_cod on public.movs (cod);
create index if not exists movs_criado on public.movs (criado_em desc);

-- Equipe inicial: troque os nomes depois em Table Editor > equipe.
-- Os e-mails precisam ser os mesmos dos usuários criados em Authentication > Users.
insert into public.equipe (email, nome, papel) values
  ('estoquista1@example.com', 'Estoquista 1', 'Estoquista'),
  ('estoquista2@example.com', 'Estoquista 2', 'Estoquista'),
  ('estoquista3@example.com', 'Estoquista 3', 'Estoquista'),
  ('comprador1@example.com',  'Comprador 1',  'Comprador'),
  ('comprador2@example.com',  'Comprador 2',  'Comprador')
on conflict (email) do nothing;

-- ===== Quem pode o quê =====
create or replace function public.meu_papel() returns text
language sql stable security definer set search_path = public as $$
  select papel from public.equipe where lower(email) = lower(auth.jwt() ->> 'email')
$$;

alter table public.itens  enable row level security;
alter table public.equipe enable row level security;
alter table public.movs   enable row level security;

drop policy if exists itens_ler on public.itens;
create policy itens_ler on public.itens for select to authenticated using (public.meu_papel() is not null);

drop policy if exists equipe_ler on public.equipe;
create policy equipe_ler on public.equipe for select to authenticated using (public.meu_papel() is not null);

drop policy if exists movs_ler on public.movs;
create policy movs_ler on public.movs for select to authenticated using (public.meu_papel() is not null);

-- Gravar: só membros, sempre em nome próprio; saída só por estoquista. Ninguém edita ou apaga pelo app.
drop policy if exists movs_gravar on public.movs;
create policy movs_gravar on public.movs for insert to authenticated with check (
  public.meu_papel() is not null
  and lower(usuario_email) = lower(auth.jwt() ->> 'email')
  and (tipo = 'entrada' or public.meu_papel() = 'Estoquista')
);

-- Saldo por item (respeita as permissões de quem consulta)
create or replace view public.saldos with (security_invoker = true) as
select i.cod, i.nome, i.cat, i.un,
       coalesce(sum(m.qtd) filter (where m.tipo = 'entrada'), 0) as entradas,
       coalesce(sum(m.qtd) filter (where m.tipo = 'saida'), 0)   as saidas,
       coalesce(sum(case when m.tipo = 'entrada' then m.qtd else -m.qtd end), 0) as saldo
from public.itens i left join public.movs m on m.cod = i.cod
group by i.cod;

-- Últimos registros com nome de quem registrou
create or replace view public.historico with (security_invoker = true) as
select m.id, m.criado_em, m.data, m.tipo, m.cod, i.nome as item, i.cat, i.un, m.qtd, m.quem, m.obs, m.foto,
       coalesce(e.nome, m.usuario_email) as registrado_por, e.papel
from public.movs m
join public.itens i on i.cod = m.cod
left join public.equipe e on lower(e.email) = lower(m.usuario_email);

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
