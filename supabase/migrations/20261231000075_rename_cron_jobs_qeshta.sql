-- Rename the two cron jobs that still carry the old name (Lamma). Same
-- schedule and command, only the job name changes.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'lamma-room-cleanup') then
      perform cron.unschedule('lamma-room-cleanup');
    end if;
    if exists (select 1 from cron.job where jobname = 'lamma-client-errors-purge') then
      perform cron.unschedule('lamma-client-errors-purge');
    end if;
    perform cron.schedule('qeshta-room-cleanup', '*/5 * * * *', 'select app_private.cleanup_rooms()');
    perform cron.schedule('qeshta-client-errors-purge', '23 3 * * *', 'select app_private.purge_client_errors()');
  end if;
end $$;
