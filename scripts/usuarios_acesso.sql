-- Desativação individual de usuários, sem suspender o sistema.
--
-- Quem entra fica registrado aqui. O administrador marca desativado = true
-- e o navegador dessa pessoa encerra a sessão. Os demais continuam usando.
--
-- Rodar no SQL Editor do Supabase (uma vez).

create table if not exists public.usuarios_acesso (
  user_id       uuid primary key,
  email         text        not null default '',
  nome          text        not null default '',
  desativado    boolean     not null default false,
  desativado_em timestamptz,
  atualizado_em timestamptz not null default now()
);

alter table public.usuarios_acesso enable row level security;

create or replace function public.jwt_eh_admin()
returns boolean
language sql
stable
set search_path = public
as $$
  select
       lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'admin', '')) in ('true', 't', '1')
    or lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'admin', '')) in ('true', 't', '1');
$$;

revoke all on function public.jwt_eh_admin() from public;
grant execute on function public.jwt_eh_admin() to authenticated;

drop policy if exists usuarios_acesso_select on public.usuarios_acesso;
create policy usuarios_acesso_select
  on public.usuarios_acesso
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.jwt_eh_admin())
  );

drop policy if exists usuarios_acesso_insert_self on public.usuarios_acesso;
create policy usuarios_acesso_insert_self
  on public.usuarios_acesso
  for insert
  to authenticated
  with check (user_id = (select auth.uid()) or (select public.jwt_eh_admin()));

drop policy if exists usuarios_acesso_update on public.usuarios_acesso;
create policy usuarios_acesso_update
  on public.usuarios_acesso
  for update
  to authenticated
  using (user_id = (select auth.uid()) or (select public.jwt_eh_admin()))
  with check (user_id = (select auth.uid()) or (select public.jwt_eh_admin()));

grant select, insert, update on table public.usuarios_acesso to authenticated;

-- Usuário comum pode atualizar o próprio nome, mas não o bloqueio.
create or replace function public.tg_proteger_usuario_desativado()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  jwt_role text := coalesce(auth.jwt() ->> 'role', '');
  privilegiado boolean :=
       current_user in ('postgres', 'supabase_admin', 'service_role')
    or jwt_role = 'service_role'
    or public.jwt_eh_admin();
begin
  if tg_op = 'INSERT' and new.desativado and not privilegiado then
    new.desativado := false;
    new.desativado_em := null;
  elsif tg_op = 'UPDATE'
     and new.desativado is distinct from old.desativado
     and not privilegiado then
    raise exception 'Apenas administradores podem desativar usuários';
  end if;
  return new;
end;
$$;

revoke all on function public.tg_proteger_usuario_desativado() from public, anon, authenticated;

drop trigger if exists proteger_usuario_desativado on public.usuarios_acesso;
create trigger proteger_usuario_desativado
  before insert or update on public.usuarios_acesso
  for each row
  execute function public.tg_proteger_usuario_desativado();
