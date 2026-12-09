-- ============================================================
-- Carta de adimplência do seguro enviada pela tela /admin/seguro (09/12/2026).
-- Antes: PDF em public/seguro/ + data em lib/seguro.ts, trocados por commit.
-- Agora: o cliente (login com papel 'seguro') sobe o PDF e a data; a página
-- /seguro mostra a carta de maior `emitida_em` (empate: `criado_em` mais novo).
-- Sem linha nesta tabela, o site usa a carta de reserva de lib/seguro.ts.
--
-- Papel do usuário: auth.users.raw_app_meta_data->>'papel'. 'seguro' = só a
-- tela da carta. Sem papel = acesso de sempre (nada muda para quem já existe).
-- ============================================================

create table if not exists public.seguro_cartas (
  id           uuid primary key default gen_random_uuid(),
  emitida_em   date not null,
  arquivo_path text not null unique check (char_length(arquivo_path) <= 200),
  enviado_por  text check (char_length(enviado_por) <= 200),
  criado_em    timestamptz not null default now()
);

create index if not exists seguro_cartas_vigente
  on public.seguro_cartas (emitida_em desc, criado_em desc);

alter table public.seguro_cartas enable row level security;

-- A carta é pública (já era um PDF aberto no site). Escrita: só service role,
-- pelas server actions de /admin/seguro; não há policy de insert/update/delete.
drop policy if exists "Leitura pública das cartas do seguro" on public.seguro_cartas;
create policy "Leitura pública das cartas do seguro"
  on public.seguro_cartas for select
  using (true);

-- `enviado_por` é o e-mail de quem subiu: fica fora do alcance da chave pública.
revoke all on public.seguro_cartas from anon, authenticated;
grant select (id, emitida_em, arquivo_path, criado_em)
  on public.seguro_cartas to anon, authenticated;

-- Bucket público, só PDF, até 4 MB. Sem policies: só a service role grava.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('seguro-cartas', 'seguro-cartas', true, 4194304, array['application/pdf'])
on conflict (id) do nothing;

-- ---------- Login "só carta" não alcança mais nada ----------
-- As policies da 0001 e da 0003 liberam posts, categorias, imagens do blog e
-- a leitura do analytics para qualquer usuário autenticado. Estas, restritivas,
-- tiram o papel 'seguro' dessa regra: a tela já esconde blog e dashboard, e
-- isto fecha o acesso direto pela API do Supabase. As funções analytics_* são
-- security invoker, então seguem a RLS das duas tabelas abaixo.

drop policy if exists "Papel seguro não lê sessões" on public.analytics_sessions;
create policy "Papel seguro não lê sessões"
  on public.analytics_sessions as restrictive for select to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro');

drop policy if exists "Papel seguro não lê eventos" on public.analytics_events;
create policy "Papel seguro não lê eventos"
  on public.analytics_events as restrictive for select to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro');

-- Posts publicados continuam visíveis para ele (como para qualquer visitante);
-- rascunhos, não.
drop policy if exists "Papel seguro não lê rascunhos" on public.posts;
create policy "Papel seguro não lê rascunhos"
  on public.posts as restrictive for select to authenticated
  using (
    status = 'published'
    or coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro'
  );

drop policy if exists "Papel seguro não cria posts" on public.posts;
create policy "Papel seguro não cria posts"
  on public.posts as restrictive for insert to authenticated
  with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro');

drop policy if exists "Papel seguro não edita posts" on public.posts;
create policy "Papel seguro não edita posts"
  on public.posts as restrictive for update to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro')
  with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro');

drop policy if exists "Papel seguro não exclui posts" on public.posts;
create policy "Papel seguro não exclui posts"
  on public.posts as restrictive for delete to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro');

drop policy if exists "Papel seguro não cria categorias" on public.categories;
create policy "Papel seguro não cria categorias"
  on public.categories as restrictive for insert to authenticated
  with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro');

drop policy if exists "Papel seguro não edita categorias" on public.categories;
create policy "Papel seguro não edita categorias"
  on public.categories as restrictive for update to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro')
  with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro');

drop policy if exists "Papel seguro não exclui categorias" on public.categories;
create policy "Papel seguro não exclui categorias"
  on public.categories as restrictive for delete to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro');

drop policy if exists "Papel seguro não envia arquivos" on storage.objects;
create policy "Papel seguro não envia arquivos"
  on storage.objects as restrictive for insert to authenticated
  with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro');

drop policy if exists "Papel seguro não altera arquivos" on storage.objects;
create policy "Papel seguro não altera arquivos"
  on storage.objects as restrictive for update to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro')
  with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro');

drop policy if exists "Papel seguro não apaga arquivos" on storage.objects;
create policy "Papel seguro não apaga arquivos"
  on storage.objects as restrictive for delete to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'papel', '') <> 'seguro');

-- ---------- Como criar o login do cliente ----------
-- 1. Painel do Supabase → Authentication → Users → Add user (e-mail + senha).
-- 2. Rodar, trocando o e-mail:
--    update auth.users
--       set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"papel":"seguro"}'::jsonb
--     where email = 'EMAIL_DO_CLIENTE';
-- IMPORTANTE: rodar o passo 2 ANTES de o cliente entrar pela primeira vez. As
-- regras acima leem o papel de dentro do token do login, que só é renovado a
-- cada ~1 h: um login feito antes do passo 2 fica até 1 h sem a restrição no
-- banco (a tela já restringe na hora). O valor tem de ser exatamente 'seguro'.
-- Para devolver o acesso completo: ... raw_app_meta_data - 'papel' ...
