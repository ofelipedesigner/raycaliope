-- CRM Ray Caliope — migration 002_security
-- Papéis, RPCs públicas seguras, consentimento e anonimização (LGPD).
--
-- COMO DAR O PAPEL DE ADMIN PARA A RAY (fazer 1x, no Dashboard):
--   Supabase Dashboard > Authentication > Users > usuário da Ray >
--   "User Metadata" / app_metadata e definir: {"role": "admin"}
--   (ou via Auth Admin API: PATCH /auth/v1/admin/users/{id} com
--   {"app_metadata": {"role": "admin"}}).
--   Contas sem role (NULL, ex.: a conta legada da Ray criada antes dos
--   papéis) continuam com acesso de admin até o papel ser definido.
--   Equipe: {"role": "equipe"} — lê/cria/edita, mas NÃO apaga.

-- ---------------------------------------------------------------- 1. Papéis
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select (auth.jwt() -> 'app_metadata' ->> 'role') is null
      or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin';
$$;

create or replace function public.is_team()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select (auth.jwt() -> 'app_metadata' ->> 'role') = 'equipe';
$$;

-- Substitui as políticas genéricas "auth all ..." por papéis.
-- SELECT/INSERT/UPDATE: admin ou equipe. DELETE: só admin.
do $$
declare t text;
begin
  foreach t in array array['propostas','clientes','agendamentos','datas_bloqueadas','pagamentos','convites'] loop
    execute format('drop policy if exists %I on public.%I', 'auth all ' || t, t);

    execute format(
      'create policy %I on public.%I for select to authenticated using (public.is_admin() or public.is_team())',
      'auth read ' || t, t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.is_admin() or public.is_team())',
      'auth insert ' || t, t);
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.is_admin() or public.is_team()) with check (public.is_admin() or public.is_team())',
      'auth update ' || t, t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.is_admin())',
      'auth delete ' || t, t);
  end loop;
end $$;

-- ------------------------------------------------- 2. anon não lê agendamentos
drop policy if exists "anon read agendamentos" on public.agendamentos;
revoke select on public.agendamentos from anon;
-- anon continua lendo datas_bloqueadas (disponibilidade do formulário)
-- e usa a RPC dias_bloqueados() abaixo para o cálculo completo.

-- ------------------------------------------------- 3. RPC dias_bloqueados()
create or replace function public.dias_bloqueados()
returns table(data date)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select data from public.datas_bloqueadas
  union
  select data from public.agendamentos
  group by data
  having count(*) >= 4;
$$;
revoke execute on function public.dias_bloqueados() from public;
grant execute on function public.dias_bloqueados() to anon, authenticated;

-- --------------------------- 4. bloquear_data_lotada() com search_path fixo
create or replace function public.bloquear_data_lotada()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if (select count(*) from public.agendamentos where data = NEW.data) >= 4 then
    insert into public.datas_bloqueadas (data, motivo)
    values (NEW.data, 'Limite de 4 agendamentos atingido')
    on conflict (data) do nothing;
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_bloquear_data_lotada on public.agendamentos;
create trigger trg_bloquear_data_lotada
  after insert on public.agendamentos
  for each row execute function public.bloquear_data_lotada();

-- Retroativo (idempotente).
insert into public.datas_bloqueadas (data, motivo)
select data, 'Limite de 4 agendamentos atingido'
from public.agendamentos
group by data
having count(*) >= 4
on conflict (data) do nothing;

-- --------------------------- 5. Consentimento + criação de proposta via RPC
alter table public.propostas
  add column if not exists consentimento_em timestamptz;

create or replace function public.criar_proposta(
  p_nome text,
  p_email text,
  p_telefone text,
  p_whatsapp text,
  p_servico text,
  p_tipo_evento text,
  p_data_evento date,
  p_horario text,
  p_horas int,
  p_local_evento text,
  p_ambiente text,
  p_formato text,
  p_observacoes text,
  p_tipo_musica text,
  p_playlist_spotify text,
  p_tema text,
  p_precisa_roteiro text,
  p_pacote int,
  p_qtd_videos int,
  p_prazo_entrega text,
  p_precisa_brutos boolean,
  p_referencia_estilo text,
  p_captacao_audio text,
  p_wifi_5g text,
  p_instagram_acesso text,
  p_respostas jsonb,
  p_consentimento boolean
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pacote_valor numeric(12,2);
  v_id uuid;
  v_tel_digitos text;
begin
  -- Consentimento (LGPD) é obrigatório.
  if p_consentimento is not true then
    raise exception 'consentimento obrigatorio';
  end if;

  -- Validações de entrada.
  if p_nome is null or char_length(btrim(p_nome)) < 2 or char_length(btrim(p_nome)) > 120 then
    raise exception 'nome invalido';
  end if;

  if p_email is not null and btrim(p_email) <> ''
     and btrim(p_email) !~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' then
    raise exception 'email invalido';
  end if;

  if p_telefone is not null and btrim(p_telefone) <> '' then
    v_tel_digitos := regexp_replace(p_telefone, '\D', '', 'g');
    if char_length(v_tel_digitos) < 8 or char_length(v_tel_digitos) > 20 then
      raise exception 'telefone invalido';
    end if;
  end if;

  if (p_telefone is null or btrim(p_telefone) = '')
     and (p_email is null or btrim(p_email) = '') then
    raise exception 'informe telefone ou email';
  end if;

  if p_servico is null or p_servico not in ('videomaker', 'storymaker') then
    raise exception 'servico invalido';
  end if;

  if p_observacoes is not null and char_length(p_observacoes) > 2000 then
    raise exception 'observacoes muito longas';
  end if;
  if p_tema is not null and char_length(p_tema) > 2000 then
    raise exception 'tema muito longo';
  end if;
  if p_referencia_estilo is not null and char_length(p_referencia_estilo) > 2000 then
    raise exception 'referencia_estilo muito longa';
  end if;

  -- Preço fixado no servidor: o cliente não escolhe o valor.
  v_pacote_valor := case p_pacote
    when 4  then 800
    when 8  then 1200
    when 12 then 1500
    else null
  end;
  if v_pacote_valor is null then
    raise exception 'pacote invalido';
  end if;

  -- Throttle por contato: no máximo 5 propostas/hora por telefone (ou email).
  if (select count(*) from public.propostas
       where created_at > now() - interval '1 hour'
         and (
           (p_telefone is not null and btrim(p_telefone) <> '' and telefone = p_telefone)
           or ((p_telefone is null or btrim(p_telefone) = '')
               and p_email is not null and btrim(p_email) <> '' and email = p_email)
         )
     ) >= 5 then
    raise exception 'muitas tentativas, tente mais tarde';
  end if;

  insert into public.propostas (
    nome, email, telefone, whatsapp, servico, tipo_evento, data_evento,
    horario, horas, local_evento, ambiente, formato, observacoes,
    tipo_musica, playlist_spotify, tema, precisa_roteiro, pacote,
    pacote_valor, qtd_videos, prazo_entrega, precisa_brutos,
    referencia_estilo, captacao_audio, wifi_5g, instagram_acesso,
    respostas, status, cor, consentimento_em
  ) values (
    btrim(p_nome),
    nullif(btrim(p_email), ''), nullif(btrim(p_telefone), ''), nullif(btrim(p_whatsapp), ''),
    p_servico, p_tipo_evento, p_data_evento,
    p_horario, p_horas, p_local_evento, p_ambiente, p_formato, p_observacoes,
    p_tipo_musica, p_playlist_spotify, p_tema, p_precisa_roteiro, p_pacote,
    v_pacote_valor, p_pacote, p_prazo_entrega, p_precisa_brutos,
    p_referencia_estilo, p_captacao_audio, p_wifi_5g, p_instagram_acesso,
    coalesce(p_respostas, '{}'::jsonb), 'nova', '#B4A18A', now()
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.criar_proposta(
  text, text, text, text, text, text, date, text, int, text, text, text,
  text, text, text, text, text, int, int, text, boolean, text, text,
  text, text, jsonb, boolean) from public;
grant execute on function public.criar_proposta(
  text, text, text, text, text, text, date, text, int, text, text, text,
  text, text, text, text, text, int, int, text, boolean, text, text,
  text, text, jsonb, boolean) to anon, authenticated;

-- Anon agora só cria proposta pela RPC (sem INSERT direto).
drop policy if exists "anon insert propostas" on public.propostas;
revoke insert on public.propostas from anon;

-- ------------------------------------------------------- 6. Anonimização LGPD
-- Nota: a tabela propostas NÃO tem coluna cliente_id (só telefone/email),
-- então a ligação é feita pelo telefone do cliente. Pagamentos ligados ao
-- cliente ou às propostas dele são APAGADOS (não anonimizados).
create or replace function public.anonimizar_cliente(p_cliente_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tel text;
  v_found boolean;
begin
  select telefone into v_tel from public.clientes where id = p_cliente_id;
  v_found := found;
  if not v_found then
    return false;
  end if;

  -- Apaga pagamentos do cliente e das propostas ligadas a ele.
  delete from public.pagamentos
  where cliente_id = p_cliente_id
     or proposta_id in (
       select id from public.propostas
       where v_tel is not null and telefone = v_tel
     );

  -- Anonimiza as propostas ligadas pelo telefone.
  if v_tel is not null then
    update public.propostas
    set nome = 'Cliente removido', email = null, telefone = null,
        whatsapp = null, observacoes = null, respostas = '{}'::jsonb
    where telefone = v_tel;
  end if;

  -- Anonimiza o cliente.
  update public.clientes
  set nome = 'Cliente removido', email = null, telefone = null,
      whatsapp = null, observacoes = null
  where id = p_cliente_id;

  return true;
end;
$$;

revoke execute on function public.anonimizar_cliente(uuid) from public;
grant execute on function public.anonimizar_cliente(uuid) to authenticated;

-- ------------------------------------------------------- 7. Garantias finais
alter table public.propostas enable row level security;
alter table public.clientes enable row level security;
alter table public.agendamentos enable row level security;
alter table public.datas_bloqueadas enable row level security;
alter table public.pagamentos enable row level security;
alter table public.convites enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.datas_bloqueadas to anon;
grant select, insert, update, delete on public.propostas to authenticated;
grant select, insert, update, delete on public.clientes to authenticated;
grant select, insert, update, delete on public.agendamentos to authenticated;
grant select, insert, update, delete on public.datas_bloqueadas to authenticated;
grant select, insert, update, delete on public.pagamentos to authenticated;
grant select, insert, update, delete on public.convites to authenticated;
