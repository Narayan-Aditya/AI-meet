-- SabhAI cloud sync schema
--
-- Live meetings are recorded into the local SQLite database. When a meeting is
-- finalized the desktop app uploads it here, so SQLite stays the hot path and
-- Supabase is the durable copy.
--
-- Ids are text, not uuid: they are the same ids SQLite already generated
-- (mtg_..., team_..., seg_...), which makes the local row and the cloud row
-- trivially the same record and lets re-sync be an idempotent upsert.
--
-- Every row is owned by an auth.users id and guarded by RLS, so the desktop app
-- can talk to Supabase with the signed-in user's JWT and never needs a service
-- key on the user's machine.

create table if not exists public.teams (
    id           text primary key,
    owner_id     uuid not null references auth.users (id) on delete cascade,
    name         text not null,
    description  text,
    member_count integer not null default 1,
    created_at   timestamptz not null default now()
);

create table if not exists public.meetings (
    id               text primary key,
    owner_id         uuid not null references auth.users (id) on delete cascade,
    team_id          text references public.teams (id) on delete set null,
    title            text not null,
    duration_seconds double precision not null default 0,
    status           text not null default 'completed',
    created_at       timestamptz not null default now(),
    synced_at        timestamptz not null default now()
);

create table if not exists public.transcripts (
    id           text primary key,
    owner_id     uuid not null references auth.users (id) on delete cascade,
    meeting_id   text not null references public.meetings (id) on delete cascade,
    speaker_id   text,
    speaker_name text,
    start_time   double precision not null default 0,
    end_time     double precision not null default 0,
    text         text not null,
    confidence   double precision not null default 0.95
);

create index if not exists teams_owner_idx on public.teams (owner_id);
create index if not exists meetings_owner_idx on public.meetings (owner_id);
create index if not exists meetings_team_idx on public.meetings (team_id);
create index if not exists transcripts_owner_idx on public.transcripts (owner_id);
-- Transcripts are always read as a whole meeting, in playback order.
create index if not exists transcripts_meeting_time_idx
    on public.transcripts (meeting_id, start_time);

alter table public.teams enable row level security;
alter table public.meetings enable row level security;
alter table public.transcripts enable row level security;

-- One policy per table per action. `with check` on insert/update stops a client
-- writing rows owned by somebody else.
do $$
declare
    t text;
begin
    foreach t in array array['teams', 'meetings', 'transcripts'] loop
        execute format('drop policy if exists %I_select_own on public.%I', t, t);
        execute format('drop policy if exists %I_insert_own on public.%I', t, t);
        execute format('drop policy if exists %I_update_own on public.%I', t, t);
        execute format('drop policy if exists %I_delete_own on public.%I', t, t);

        execute format(
            'create policy %I_select_own on public.%I for select
             using (auth.uid() = owner_id)', t, t);
        execute format(
            'create policy %I_insert_own on public.%I for insert
             with check (auth.uid() = owner_id)', t, t);
        execute format(
            'create policy %I_update_own on public.%I for update
             using (auth.uid() = owner_id) with check (auth.uid() = owner_id)', t, t);
        execute format(
            'create policy %I_delete_own on public.%I for delete
             using (auth.uid() = owner_id)', t, t);
    end loop;
end $$;
