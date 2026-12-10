-- Suspensão do sistema — Preferências do Gerenciamento.
--
-- O administrador marca o sistema como suspenso e grava o instante do logout.
-- Os navegadores abertos leem essa linha e encerram a sessão de quem não
-- disparou a ação. Enquanto estiver suspenso, só administrador entra de novo.
--
-- Rodar no SQL Editor do Supabase (uma vez).

alter table public.configuracoes
  add column if not exists sistema_suspenso boolean not null default false,
  add column if not exists suspenso_em timestamptz,
  add column if not exists logout_em timestamptz,
  add column if not exists suspenso_por uuid;

-- Impede que um usuário comum altere o bloqueio junto com as outras configs.
create or replace function public.tg_proteger_suspensao_sistema()
returns trigger
language plpgsql
as $$
declare
  jwt_role text := coalesce(auth.jwt() ->> 'role', '');
  eh_admin boolean :=
       lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'admin', '')) in ('true', 't', '1')
    or lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'admin', '')) in ('true', 't', '1');
begin
  if new.sistema_suspenso is not distinct from old.sistema_suspenso
     and new.suspenso_em is not distinct from old.suspenso_em
     and new.logout_em is not distinct from old.logout_em
     and new.suspenso_por is not distinct from old.suspenso_por then
    return new;
  end if;

  if current_user in ('postgres', 'supabase_admin', 'service_role')
     or jwt_role = 'service_role'
     or eh_admin then
    return new;
  end if;

  raise exception 'Apenas administradores podem suspender o sistema';
end;
$$;

revoke all on function public.tg_proteger_suspensao_sistema() from public, anon, authenticated;

drop trigger if exists proteger_suspensao_sistema on public.configuracoes;
create trigger proteger_suspensao_sistema
  before update on public.configuracoes
  for each row
  execute function public.tg_proteger_suspensao_sistema();
