-- Phase 2 Stage 6: Durable ingestion job claim/complete (FOR UPDATE SKIP LOCKED)

create or replace function public.claim_next_ingestion_job(p_worker_id text)
returns setof public.ingestion_jobs
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_job public.ingestion_jobs%rowtype;
begin
  select j.* into v_job
  from public.ingestion_jobs j
  where j.status = 'pending'
    and j.attempt_count < j.max_attempts
    and (j.scheduled_for is null or j.scheduled_for <= now())
    and (
      j.locked_at is null
      or j.locked_at < now() - interval '15 minutes'
    )
  order by j.created_at asc
  for update skip locked
  limit 1;

  if not found then
    return;
  end if;

  update public.ingestion_jobs
  set
    status = 'running',
    locked_at = now(),
    locked_by = p_worker_id,
    attempt_count = attempt_count + 1,
    started_at = coalesce(started_at, now()),
    updated_at = now()
  where id = v_job.id
  returning * into v_job;

  return next v_job;
end;
$$;

create or replace function public.complete_ingestion_job(
  p_job_id uuid,
  p_status text,
  p_error_details text default null,
  p_execution_metadata jsonb default '{}'::jsonb
)
returns public.ingestion_jobs
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_job public.ingestion_jobs%rowtype;
begin
  if p_status not in ('completed', 'failed', 'cancelled', 'pending') then
    raise exception 'invalid completion status: %', p_status;
  end if;

  update public.ingestion_jobs
  set
    status = p_status,
    error_details = p_error_details,
    execution_metadata = coalesce(p_execution_metadata, '{}'::jsonb),
    completed_at = case when p_status in ('completed', 'failed', 'cancelled') then now() else completed_at end,
    locked_at = null,
    locked_by = null,
    updated_at = now()
  where id = p_job_id
  returning * into v_job;

  if not found then
    raise exception 'ingestion job not found: %', p_job_id;
  end if;

  return v_job;
end;
$$;

revoke all on function public.claim_next_ingestion_job(text) from public, anon, authenticated;
revoke all on function public.complete_ingestion_job(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.claim_next_ingestion_job(text) to service_role;
grant execute on function public.complete_ingestion_job(uuid, text, text, jsonb) to service_role;