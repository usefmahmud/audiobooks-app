alter table public.notification_preferences
  add column if not exists timezone text not null default 'Africa/Cairo';
