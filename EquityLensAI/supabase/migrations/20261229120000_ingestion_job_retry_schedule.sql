-- Honor scheduled_for when re-queueing failed ingestion jobs

create or replace function public.complete_ingestion_job(
  p_job_id uuid,
  p_status text,
  p_error_details text default null,
  p_execution_metadata jsonb default '{}'::jsonb,
  p_scheduled_for timestamptz default null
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
    scheduled_for = case
      when p_status = 'pending' then coalesce(p_scheduled_for, scheduled_for)
      else null
    end,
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

revoke all on function public.complete_ingestion_job(uuid, text, text, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.complete_ingestion_job(uuid, text, text, jsonb, timestamptz) to service_role;