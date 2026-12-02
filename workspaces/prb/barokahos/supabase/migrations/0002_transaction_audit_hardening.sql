-- BarokahOS hardening migration
-- Apply after 0001_initial_schema.sql.
-- Prevent staff from changing ownership/branch attribution and create audit entries
-- inside the database rather than trusting browser-side logging.

create or replace function public.guard_transaction_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if public.current_role() <> 'owner' then
    if new.branch_id <> old.branch_id then
      raise exception 'Branch assignment cannot be changed';
    end if;
    if new.created_by <> old.created_by then
      raise exception 'Creator attribution cannot be changed';
    end if;
    if old.voided_at is not null then
      raise exception 'Voided transactions cannot be edited';
    end if;
  end if;

  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists transactions_guard_update on public.transactions;
create trigger transactions_guard_update
before update on public.transactions
for each row execute function public.guard_transaction_update();

create or replace function public.write_transaction_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  event_action text;
  event_branch uuid;
  event_user uuid;
begin
  if tg_op = 'INSERT' then
    event_action := 'created';
    event_branch := new.branch_id;
    event_user := coalesce(auth.uid(), new.created_by);
    insert into public.audit_log
      (transaction_id, branch_id, action, changed_by, before_data, after_data)
    values
      (new.id, event_branch, event_action, event_user, null, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    event_action := case
      when old.voided_at is null and new.voided_at is not null then 'voided'
      else 'updated'
    end;
    event_branch := new.branch_id;
    event_user := coalesce(auth.uid(), new.updated_by, new.created_by);
    insert into public.audit_log
      (transaction_id, branch_id, action, changed_by, before_data, after_data)
    values
      (new.id, event_branch, event_action, event_user, to_jsonb(old), to_jsonb(new));
    return new;
  end if;
  return null;
end;
$$;

drop trigger if exists transactions_audit_insert on public.transactions;
create trigger transactions_audit_insert
after insert on public.transactions
for each row execute function public.write_transaction_audit();

drop trigger if exists transactions_audit_update on public.transactions;
create trigger transactions_audit_update
after update on public.transactions
for each row execute function public.write_transaction_audit();

-- The trigger writes audit rows with its privileged owner context.
-- Remove direct client inserts so users cannot forge audit history.
drop policy if exists "authenticated audit insert in branch" on public.audit_log;

-- Soft-void only: keep the owner delete policy as a last-resort administrative
-- capability, but normal application flows should set voided_at/voided_by.
