-- ═══════════════════════════════════════════════════════════════════════════
-- Jeux en direct de l'espace Entreprise — d'abord le quiz live (le concept
-- popularisé par Kahoot) : le formateur lance une partie pendant la session,
-- les collaborateurs connectés la rejoignent depuis leur rubrique "Jeux",
-- répondent en temps réel sur leur appareil, et un écran de projection
-- (nouvel onglet du formateur) affiche questions, réponses et classement.
--
-- company_games           : le jeu préparé par le formateur (questions en jsonb,
--                           bonnes réponses comprises) — staff uniquement.
-- company_game_sessions   : une partie jouée. Ne contient que ce que les élèves
--                           ont le droit de voir : la question en cours SANS
--                           ses bonnes réponses, puis la correction une fois
--                           révélée.
-- company_game_players    : les participants d'une partie et leur score.
-- company_game_answers    : une réponse par participant et par question.
--
-- Le score est calculé par la base (submit_company_game_answer) à partir de
-- l'heure du serveur : ni la bonne réponse ni le chronomètre ne dépendent du
-- navigateur de l'élève. Les transitions qui fixent le chronomètre (lancer
-- une question, la corriger) passent aussi par la base, pour que tous les
-- écrans partagent la même horloge.
--
-- Le jeu reste modifiable pendant une partie (le formateur adapte la suite en
-- direct) : la partie suit les questions par leur id, pas par leur position.
-- ═══════════════════════════════════════════════════════════════════════════

create table company_games (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references companies(id) on delete cascade,
  title       text not null,
  -- Concept de jeu. Seul le quiz live existe pour l'instant ; les suivants
  -- s'ajouteront à cette liste.
  kind        text not null default 'quiz' check (kind in ('quiz')),
  -- [{id, question, options: [{label, correct}], time_limit, double_points, explanation}]
  questions   jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array'),
  created_by  uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index company_games_company_idx on company_games(company_id, created_at desc);
create trigger company_games_set_updated_at before update on company_games
  for each row execute function set_updated_at();

create table company_game_sessions (
  id                   uuid primary key default gen_random_uuid(),
  game_id              uuid references company_games(id) on delete set null,
  company_id           uuid not null references companies(id) on delete cascade,
  -- Recopié au lancement : l'historique reste lisible si le jeu est supprimé.
  title                text not null,
  status               text not null default 'lobby'
                       check (status in ('lobby', 'question', 'reveal', 'leaderboard', 'ended')),
  question_id          text,
  question_index       integer,
  question_count       integer not null default 0,
  -- Questions déjà lancées dans cette partie (ids), dans l'ordre de jeu.
  played_ids           jsonb not null default '[]'::jsonb,
  -- Version publique de la question en cours : {id, question, options: [label], time_limit, double_points}.
  question             jsonb,
  question_started_at  timestamptz,
  question_ends_at     timestamptz,
  -- Correction, remplie à la révélation : {question_id, correct: [index], counts: [n], explanation}.
  reveal               jsonb,
  host_id              uuid references profiles(id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  ended_at             timestamptz
);
create index company_game_sessions_company_idx on company_game_sessions(company_id, created_at desc);
create trigger company_game_sessions_set_updated_at before update on company_game_sessions
  for each row execute function set_updated_at();

create table company_game_players (
  id             uuid primary key default gen_random_uuid(),
  session_id     uuid not null references company_game_sessions(id) on delete cascade,
  profile_id     uuid not null references profiles(id) on delete cascade,
  display_name   text not null,
  score          integer not null default 0,
  streak         integer not null default 0,
  correct_count  integer not null default 0,
  joined_at      timestamptz not null default now(),
  unique (session_id, profile_id)
);
create index company_game_players_session_idx on company_game_players(session_id);

create table company_game_answers (
  id            uuid primary key default gen_random_uuid(),
  session_id    uuid not null references company_game_sessions(id) on delete cascade,
  player_id     uuid not null references company_game_players(id) on delete cascade,
  question_id   text not null,
  option_index  integer not null,
  is_correct    boolean not null,
  points        integer not null default 0,
  response_ms   integer not null,
  created_at    timestamptz not null default now(),
  unique (player_id, question_id)
);
create index company_game_answers_session_idx on company_game_answers(session_id, question_id);

-- ── RLS ────────────────────────────────────────────────────────────────

alter table company_games enable row level security;
alter table company_game_sessions enable row level security;
alter table company_game_players enable row level security;
alter table company_game_answers enable row level security;

-- Le jeu contient les bonnes réponses : jamais lisible par un élève.
create policy "company_games_staff_all" on company_games for all
  using (is_staff()) with check (is_staff());

create policy "company_game_sessions_select" on company_game_sessions for select
  using (is_staff() or same_company(company_id));
create policy "company_game_sessions_staff_insert" on company_game_sessions for insert with check (is_staff());
create policy "company_game_sessions_staff_update" on company_game_sessions for update using (is_staff()) with check (is_staff());
create policy "company_game_sessions_staff_delete" on company_game_sessions for delete using (is_staff());

-- Les participants d'une partie voient le classement de toute la partie.
-- Inscription et score : uniquement par les fonctions ci-dessous.
create policy "company_game_players_select" on company_game_players for select
  using (
    is_staff() or exists (
      select 1 from company_game_sessions s
      where s.id = session_id and same_company(s.company_id)
    )
  );
create policy "company_game_players_staff_delete" on company_game_players for delete using (is_staff());

-- Un élève ne voit que ses propres réponses.
create policy "company_game_answers_select" on company_game_answers for select
  using (
    is_staff() or exists (
      select 1 from company_game_players p
      where p.id = player_id and p.profile_id = auth.uid()
    )
  );

-- ── Fonctions ──────────────────────────────────────────────────────────

-- Heure du serveur : chaque écran en déduit son décalage d'horloge pour
-- afficher le même compte à rebours.
create function company_game_now() returns timestamptz
language sql stable as $$ select now() $$;

-- Rejoindre une partie de son entreprise (une seule inscription par partie).
create function join_company_game(p_session_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  s company_game_sessions%rowtype;
  p profiles%rowtype;
  v_name text;
  v_id uuid;
begin
  select * into s from company_game_sessions where id = p_session_id;
  if not found then raise exception 'Partie introuvable.'; end if;
  if s.status = 'ended' then raise exception 'Cette partie est terminée.'; end if;

  select * into p from profiles where id = auth.uid();
  if not found or p.company_id is distinct from s.company_id then
    raise exception 'Cette partie est réservée aux collaborateurs de l''entreprise.';
  end if;

  v_name := nullif(btrim(coalesce(p.first_name, '')), '');
  if v_name is not null and nullif(btrim(coalesce(p.last_name, '')), '') is not null then
    v_name := v_name || ' ' || upper(left(btrim(p.last_name), 1)) || '.';
  end if;
  v_name := coalesce(v_name, split_part(coalesce(p.email, ''), '@', 1), 'Joueur');

  insert into company_game_players (session_id, profile_id, display_name)
  values (p_session_id, p.id, v_name)
  on conflict (session_id, profile_id) do nothing;

  select id into v_id from company_game_players where session_id = p_session_id and profile_id = p.id;
  return v_id;
end $$;

-- Lancer une question (staff) : la version publique, sans les bonnes
-- réponses, est recopiée dans la partie et le chronomètre part de l'heure
-- du serveur.
create function start_company_game_question(p_session_id uuid, p_question_id text) returns void
language plpgsql security definer set search_path = public as $$
declare
  s company_game_sessions%rowtype;
  v_questions jsonb;
  v_q jsonb;
  v_index integer;
  v_limit integer;
begin
  if not is_staff() then raise exception 'Réservé au formateur.'; end if;
  select * into s from company_game_sessions where id = p_session_id for update;
  if not found then raise exception 'Partie introuvable.'; end if;
  if s.status = 'ended' then raise exception 'Cette partie est terminée.'; end if;

  select questions into v_questions from company_games where id = s.game_id;
  if v_questions is null then raise exception 'Le jeu de cette partie a été supprimé.'; end if;

  select q.value, (q.ordinality - 1)::integer into v_q, v_index
  from jsonb_array_elements(v_questions) with ordinality as q(value, ordinality)
  where q.value->>'id' = p_question_id;
  if v_q is null then raise exception 'Question introuvable.'; end if;

  if jsonb_array_length(coalesce(v_q->'options', '[]'::jsonb)) < 2 then
    raise exception 'Cette question a moins de deux réponses.';
  end if;
  if not exists (select 1 from jsonb_array_elements(v_q->'options') o where (o->>'correct')::boolean) then
    raise exception 'Cette question n''a pas de bonne réponse.';
  end if;

  v_limit := greatest(5, least(240, coalesce((v_q->>'time_limit')::integer, 20)));

  update company_game_sessions set
    status = 'question',
    question_id = p_question_id,
    question_index = v_index,
    question_count = jsonb_array_length(v_questions),
    played_ids = case when played_ids ? p_question_id then played_ids else played_ids || to_jsonb(p_question_id) end,
    question = jsonb_build_object(
      'id', p_question_id,
      'question', v_q->>'question',
      'options', (select coalesce(jsonb_agg(o->>'label' order by ord), '[]'::jsonb)
                  from jsonb_array_elements(v_q->'options') with ordinality as x(o, ord)),
      'time_limit', v_limit,
      'double_points', coalesce((v_q->>'double_points')::boolean, false)
    ),
    question_started_at = now(),
    question_ends_at = now() + make_interval(secs => v_limit),
    reveal = null
  where id = p_session_id;
end $$;

-- Ajouter du temps à la question en cours (staff).
create function extend_company_game_question(p_session_id uuid, p_seconds integer) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Réservé au formateur.'; end if;
  update company_game_sessions set
    question_ends_at = greatest(question_ends_at, now()) + make_interval(secs => greatest(1, least(120, p_seconds)))
  where id = p_session_id and status = 'question';
end $$;

-- Corriger la question en cours (staff) : bonnes réponses et répartition des
-- réponses, calculées depuis la base.
create function reveal_company_game_question(p_session_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  s company_game_sessions%rowtype;
  v_q jsonb;
  v_n integer;
begin
  if not is_staff() then raise exception 'Réservé au formateur.'; end if;
  select * into s from company_game_sessions where id = p_session_id for update;
  if not found then raise exception 'Partie introuvable.'; end if;
  if s.status <> 'question' then return; end if;

  select q into v_q
  from company_games g, jsonb_array_elements(g.questions) q
  where g.id = s.game_id and q->>'id' = s.question_id;

  v_n := jsonb_array_length(coalesce(s.question->'options', '[]'::jsonb));

  update company_game_sessions set
    status = 'reveal',
    question_ends_at = least(question_ends_at, now()),
    reveal = jsonb_build_object(
      'question_id', s.question_id,
      'correct', (select coalesce(jsonb_agg((ord - 1)::integer order by ord), '[]'::jsonb)
                  from jsonb_array_elements(coalesce(v_q->'options', '[]'::jsonb)) with ordinality as x(o, ord)
                  where (o->>'correct')::boolean),
      'counts', (select coalesce(jsonb_agg(
                    (select count(*) from company_game_answers a
                     where a.session_id = p_session_id and a.question_id = s.question_id and a.option_index = i)
                    order by i), '[]'::jsonb)
                 from generate_series(0, greatest(v_n - 1, 0)) i
                 where v_n > 0),
      'explanation', nullif(btrim(coalesce(v_q->>'explanation', '')), '')
    )
  where id = p_session_id;
end $$;

-- Répondre à la question en cours (élève). Points : 1000 pour une réponse
-- instantanée, 500 au gong, doublés sur une question "points doubles", 0 si
-- la réponse est fausse. Une seconde de grâce couvre la latence du réseau.
create function submit_company_game_answer(p_session_id uuid, p_question_id text, p_option_index integer) returns void
language plpgsql security definer set search_path = public as $$
declare
  s company_game_sessions%rowtype;
  pl company_game_players%rowtype;
  v_q jsonb;
  v_correct boolean;
  v_limit numeric;
  v_elapsed numeric;
  v_points integer;
begin
  select * into s from company_game_sessions where id = p_session_id;
  if not found then raise exception 'Partie introuvable.'; end if;
  if s.status <> 'question' or s.question_id is distinct from p_question_id then
    raise exception 'Cette question est terminée.';
  end if;
  if now() > s.question_ends_at + interval '1 second' then
    raise exception 'Temps écoulé.';
  end if;

  select * into pl from company_game_players where session_id = p_session_id and profile_id = auth.uid() for update;
  if not found then raise exception 'Rejoignez d''abord la partie.'; end if;

  select q into v_q
  from company_games g, jsonb_array_elements(g.questions) q
  where g.id = s.game_id and q->>'id' = p_question_id;
  if v_q is null then raise exception 'Question introuvable.'; end if;
  if p_option_index < 0 or p_option_index >= jsonb_array_length(v_q->'options') then
    raise exception 'Réponse invalide.';
  end if;

  v_correct := coalesce((v_q->'options'->p_option_index->>'correct')::boolean, false);
  v_limit := greatest(1, extract(epoch from s.question_ends_at - s.question_started_at));
  v_elapsed := greatest(0, extract(epoch from now() - s.question_started_at));
  v_points := case when v_correct
    then round(1000 * (1 - least(v_elapsed / v_limit, 1) / 2))::integer
         * case when coalesce((v_q->>'double_points')::boolean, false) then 2 else 1 end
    else 0 end;

  insert into company_game_answers (session_id, player_id, question_id, option_index, is_correct, points, response_ms)
  values (p_session_id, pl.id, p_question_id, p_option_index, v_correct, v_points, round(v_elapsed * 1000)::integer);

  update company_game_players set
    score = score + v_points,
    streak = case when v_correct then streak + 1 else 0 end,
    correct_count = correct_count + case when v_correct then 1 else 0 end
  where id = pl.id;
exception
  when unique_violation then raise exception 'Vous avez déjà répondu.';
end $$;

revoke execute on function company_game_now() from public, anon;
revoke execute on function join_company_game(uuid) from public, anon;
revoke execute on function start_company_game_question(uuid, text) from public, anon;
revoke execute on function extend_company_game_question(uuid, integer) from public, anon;
revoke execute on function reveal_company_game_question(uuid) from public, anon;
revoke execute on function submit_company_game_answer(uuid, text, integer) from public, anon;
grant execute on function company_game_now() to authenticated;
grant execute on function join_company_game(uuid) to authenticated;
grant execute on function start_company_game_question(uuid, text) to authenticated;
grant execute on function extend_company_game_question(uuid, integer) to authenticated;
grant execute on function reveal_company_game_question(uuid) to authenticated;
grant execute on function submit_company_game_answer(uuid, text, integer) to authenticated;

-- ── Temps réel ─────────────────────────────────────────────────────────
-- Les policies de lecture ci-dessus filtrent aussi la diffusion.

alter publication supabase_realtime add table company_game_sessions;
alter publication supabase_realtime add table company_game_players;
alter publication supabase_realtime add table company_game_answers;
