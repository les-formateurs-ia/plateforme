-- ═══════════════════════════════════════════════════════════════════════════
-- Jeux en direct : tous les types de questions, au-delà du quiz.
-- Une partie mélange librement les types, choisis question par question dans
-- le sélecteur du formateur :
--
--   Tester les connaissances (notées)  quiz, true_false, type_answer, slider,
--                                      pin_answer, puzzle
--   Recueillir des avis (sans points)  poll, scale, nps, drop_pin, word_cloud,
--                                      open_ended, brainstorm
--   Diapositive (rien à répondre)      slide (mise en page dans "layout")
--
-- Le type vit dans chaque question du jeu (company_games.questions[].type ;
-- absent = quiz, pour les jeux créés avant cette migration).
--
-- Réponses : ce que le participant a saisi va dans company_game_answers.value
-- ({option}, {text}, {value}, {x, y}, {order}, {ideas}) ; option_index ne sert
-- plus qu'aux types à choix (comptage par réponse). is_correct vaut null pour
-- une question sans bonne réponse : elle ne touche ni au score ni à la série.
--
-- Comme pour le quiz, rien de ce qui permet de trouver la bonne réponse
-- (réponses acceptées, bonne valeur, zone, ordre) n'est recopié dans la
-- partie avant la correction : les éléments à remettre dans l'ordre sont
-- mélangés par la base.
-- ═══════════════════════════════════════════════════════════════════════════

alter table company_game_answers alter column option_index drop not null;
alter table company_game_answers alter column is_correct drop not null;
alter table company_game_answers add column if not exists value jsonb;

-- ── Fonctions utilitaires (internes) ──────────────────────────────────────

-- Comparaison tolérante des réponses tapées : casse, accents, espaces
-- multiples et ponctuation en bordure ignorés ("L'IA générative." = "l'ia generative").
create or replace function company_game_norm(t text) returns text
language sql immutable as $$
  select regexp_replace(
    regexp_replace(
      lower(translate(
        replace(replace(replace(replace(coalesce(t, ''), 'œ', 'oe'), 'Œ', 'oe'), 'æ', 'ae'), 'Æ', 'ae'),
        'àâäáãåçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝŸ',
        'aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUYY'
      )),
      '\s+', ' ', 'g'),
    '^[[:space:][:punct:]]+|[[:space:][:punct:]]+$', '', 'g')
$$;

-- Ce qui empêche de jouer une question (null : jouable). Même règles que
-- questionProblem() côté application.
create or replace function company_game_question_problem(q jsonb) returns text
language plpgsql immutable as $$
declare
  v_type text := coalesce(q->>'type', 'quiz');
  v_opts jsonb := coalesce(q->'options', '[]'::jsonb);
  v_n integer;
begin
  if v_type = 'slide' then
    if q->>'layout' = 'video' and nullif(btrim(coalesce(q->>'video', '')), '') is null then return 'aucune vidéo'; end if;
    if q->>'layout' = 'image' and nullif(q->>'image', '') is null then return 'aucune image'; end if;
    if coalesce(q->>'layout', '') <> 'video'
       and nullif(btrim(coalesce(q->>'question', '')), '') is null and nullif(btrim(coalesce(q->>'body', '')), '') is null
       and nullif(q->>'image', '') is null and jsonb_array_length(coalesce(q->'bullets', '[]'::jsonb)) = 0 then
      return 'la diapositive est vide';
    end if;
    return null;
  end if;

  if nullif(btrim(coalesce(q->>'question', '')), '') is null then return 'l''intitulé est vide'; end if;

  case v_type
    when 'quiz', 'true_false' then
      if jsonb_array_length(v_opts) < 2 then return 'il faut au moins deux réponses'; end if;
      if not exists (select 1 from jsonb_array_elements(v_opts) o where (o->>'correct')::boolean) then
        return 'aucune bonne réponse n''est cochée';
      end if;
    when 'poll' then
      if jsonb_array_length(v_opts) < 2 then return 'il faut au moins deux réponses'; end if;
    when 'type_answer' then
      if not exists (select 1 from jsonb_array_elements_text(coalesce(q->'accepted', '[]'::jsonb)) a where company_game_norm(a) <> '') then
        return 'aucune réponse acceptée';
      end if;
    when 'slider' then
      if coalesce(jsonb_typeof(q->'min'), '') <> 'number' or coalesce(jsonb_typeof(q->'max'), '') <> 'number'
         or coalesce(jsonb_typeof(q->'correct'), '') <> 'number' then
        return 'le curseur est incomplet';
      end if;
      if (q->>'min')::numeric >= (q->>'max')::numeric then return 'le minimum doit être inférieur au maximum'; end if;
      if (q->>'correct')::numeric not between (q->>'min')::numeric and (q->>'max')::numeric then
        return 'la bonne valeur sort du curseur';
      end if;
    when 'pin_answer' then
      if nullif(q->>'image', '') is null then return 'aucune image'; end if;
      if coalesce(jsonb_typeof(q->'zone'), '') <> 'object' then return 'aucune zone correcte'; end if;
    when 'drop_pin' then
      if nullif(q->>'image', '') is null then return 'aucune image'; end if;
    when 'puzzle' then
      v_n := jsonb_array_length(coalesce(q->'items', '[]'::jsonb));
      if v_n < 2 then return 'il faut au moins deux éléments'; end if;
      if (select count(distinct company_game_norm(i)) from jsonb_array_elements_text(q->'items') as x(i)) < v_n then
        return 'deux éléments sont identiques';
      end if;
    when 'scale', 'nps', 'word_cloud', 'open_ended', 'brainstorm' then
      null;
    else
      return 'type de question inconnu';
  end case;
  return null;
end $$;

-- Version publique d'une question (recopiée dans la partie) : ce qu'il faut
-- pour répondre, jamais la bonne réponse.
create or replace function company_game_public_question(q jsonb, p_limit integer) returns jsonb
language plpgsql volatile as $$
declare
  v_type text := coalesce(q->>'type', 'quiz');
  v_items jsonb;
begin
  if v_type = 'puzzle' then
    -- Mélangés, et jamais présentés déjà dans le bon ordre.
    select jsonb_agg(i order by random()) into v_items from jsonb_array_elements(q->'items') as x(i);
    if v_items = q->'items' then
      select jsonb_agg(i order by ord desc) into v_items from jsonb_array_elements(q->'items') with ordinality as x(i, ord);
    end if;
  end if;

  return jsonb_strip_nulls(jsonb_build_object(
    'id', q->>'id',
    'type', v_type,
    'question', coalesce(q->>'question', ''),
    'image', nullif(q->>'image', ''),
    'time_limit', p_limit,
    'double_points', v_type in ('quiz', 'true_false', 'type_answer', 'slider', 'pin_answer', 'puzzle')
                     and coalesce((q->>'double_points')::boolean, false),
    'options', case when v_type in ('quiz', 'true_false', 'poll') then
      (select coalesce(jsonb_agg(o->>'label' order by ord), '[]'::jsonb)
       from jsonb_array_elements(coalesce(q->'options', '[]'::jsonb)) with ordinality as x(o, ord)) end,
    'items', v_items,
    'min', case when v_type = 'slider' then q->'min' end,
    'max', case when v_type = 'slider' then q->'max' end,
    'step', case when v_type = 'slider' then q->'step' end,
    'unit', case when v_type = 'slider' then q->'unit' end,
    'steps', case when v_type = 'scale' then q->'steps' end,
    'min_label', case when v_type in ('scale', 'nps') then q->'min_label' end,
    'max_label', case when v_type in ('scale', 'nps') then q->'max_label' end,
    'layout', case when v_type = 'slide' then q->'layout' end,
    'body', case when v_type = 'slide' then q->'body' end,
    'bullets', case when v_type = 'slide' then q->'bullets' end,
    'author', case when v_type = 'slide' then q->'author' end,
    'video', case when v_type = 'slide' then q->'video' end
  ));
end $$;

revoke execute on function company_game_norm(text) from public, anon, authenticated;
revoke execute on function company_game_question_problem(jsonb) from public, anon, authenticated;
revoke execute on function company_game_public_question(jsonb, integer) from public, anon, authenticated;

-- ── Lancer une question ───────────────────────────────────────────────────
-- Une diapositive n'a pas de chronomètre (question_ends_at null) : le
-- formateur passe à la suite quand il veut.

create or replace function start_company_game_question(p_session_id uuid, p_question_id text) returns void
language plpgsql security definer set search_path = public as $$
declare
  s company_game_sessions%rowtype;
  v_questions jsonb;
  v_q jsonb;
  v_index integer;
  v_limit integer;
  v_problem text;
  v_slide boolean;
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

  v_problem := company_game_question_problem(v_q);
  if v_problem is not null then raise exception 'Question incomplète : %.', v_problem; end if;

  v_slide := coalesce(v_q->>'type', 'quiz') = 'slide';
  v_limit := case when v_slide then 0 else greatest(5, least(240, coalesce((v_q->>'time_limit')::integer, 20))) end;

  update company_game_sessions set
    status = 'question',
    question_id = p_question_id,
    question_index = v_index,
    question_count = jsonb_array_length(v_questions),
    played_ids = case when played_ids ? p_question_id then played_ids else played_ids || to_jsonb(p_question_id) end,
    question = company_game_public_question(v_q, v_limit),
    question_started_at = now(),
    question_ends_at = case when v_slide then null else now() + make_interval(secs => v_limit) end,
    reveal = null
  where id = p_session_id;
end $$;

create or replace function extend_company_game_question(p_session_id uuid, p_seconds integer) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Réservé au formateur.'; end if;
  update company_game_sessions set
    question_ends_at = greatest(question_ends_at, now()) + make_interval(secs => greatest(1, least(120, p_seconds)))
  where id = p_session_id and status = 'question' and question_ends_at is not null;
end $$;

-- ── Corriger ──────────────────────────────────────────────────────────────
-- La correction ne contient que la bonne réponse (et la répartition des
-- réponses pour les types à choix) : les résultats détaillés (nuage de mots,
-- épingles, moyennes…) sont calculés par les écrans du formateur, seuls à
-- lire toutes les réponses.

create or replace function reveal_company_game_question(p_session_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  s company_game_sessions%rowtype;
  v_q jsonb;
  v_type text;
  v_n integer;
begin
  if not is_staff() then raise exception 'Réservé au formateur.'; end if;
  select * into s from company_game_sessions where id = p_session_id for update;
  if not found then raise exception 'Partie introuvable.'; end if;
  if s.status <> 'question' then return; end if;

  v_type := coalesce(s.question->>'type', 'quiz');
  if v_type = 'slide' then return; end if;

  select q into v_q
  from company_games g, jsonb_array_elements(g.questions) q
  where g.id = s.game_id and q->>'id' = s.question_id;

  v_n := jsonb_array_length(coalesce(s.question->'options', '[]'::jsonb));

  update company_game_sessions set
    status = 'reveal',
    question_ends_at = least(question_ends_at, now()),
    reveal = jsonb_strip_nulls(jsonb_build_object(
      'question_id', s.question_id,
      'type', v_type,
      'correct', case when v_type in ('quiz', 'true_false') then
        (select coalesce(jsonb_agg((ord - 1)::integer order by ord), '[]'::jsonb)
         from jsonb_array_elements(coalesce(v_q->'options', '[]'::jsonb)) with ordinality as x(o, ord)
         where (o->>'correct')::boolean) end,
      'counts', case when v_type in ('quiz', 'true_false', 'poll') then
        (select coalesce(jsonb_agg(
            (select count(*) from company_game_answers a
             where a.session_id = p_session_id and a.question_id = s.question_id and a.option_index = i)
            order by i), '[]'::jsonb)
         from generate_series(0, greatest(v_n - 1, 0)) i
         where v_n > 0) end,
      'accepted', case when v_type = 'type_answer' then v_q->'accepted' end,
      'value', case when v_type = 'slider' then v_q->'correct' end,
      'tolerance', case when v_type = 'slider' then coalesce(v_q->'tolerance', '0'::jsonb) end,
      'zone', case when v_type = 'pin_answer' then v_q->'zone' end,
      'order', case when v_type = 'puzzle' then v_q->'items' end,
      'explanation', nullif(btrim(coalesce(v_q->>'explanation', '')), '')
    ))
  where id = p_session_id;
end $$;

-- ── Répondre ──────────────────────────────────────────────────────────────
-- p_answer selon le type : {option} (quiz, vrai/faux, sondage), {text}
-- (réponse libre, nuage de mots, question ouverte), {value} (curseur,
-- échelle, NPS), {x, y} en % de l'image (épingles), {order} (libellés dans
-- l'ordre choisi), {ideas} (brainstorming, 3 idées au plus).
-- Points (questions notées) : 1000 pour une réponse instantanée, 500 au
-- gong, doublés sur une question "points doubles", 0 si la réponse est
-- fausse. Une seconde de grâce couvre la latence du réseau.

drop function if exists submit_company_game_answer(uuid, text, integer);

create or replace function submit_company_game_answer(p_session_id uuid, p_question_id text, p_answer jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  s company_game_sessions%rowtype;
  pl company_game_players%rowtype;
  v_q jsonb;
  v_type text;
  v_option integer;
  v_value jsonb;
  v_correct boolean;
  v_num numeric;
  v_lo numeric;
  v_hi numeric;
  v_x numeric;
  v_y numeric;
  v_text text;
  v_limit numeric;
  v_elapsed numeric;
  v_points integer := 0;
begin
  select * into s from company_game_sessions where id = p_session_id;
  if not found then raise exception 'Partie introuvable.'; end if;
  if s.status <> 'question' or s.question_id is distinct from p_question_id then
    raise exception 'Cette question est terminée.';
  end if;
  if s.question_ends_at is null then raise exception 'Il n''y a rien à répondre ici.'; end if;
  if now() > s.question_ends_at + interval '1 second' then
    raise exception 'Temps écoulé.';
  end if;

  select * into pl from company_game_players where session_id = p_session_id and profile_id = auth.uid() for update;
  if not found then raise exception 'Rejoignez d''abord la partie.'; end if;

  select q into v_q
  from company_games g, jsonb_array_elements(g.questions) q
  where g.id = s.game_id and q->>'id' = p_question_id;
  if v_q is null then raise exception 'Question introuvable.'; end if;
  if jsonb_typeof(p_answer) is distinct from 'object' then raise exception 'Réponse invalide.'; end if;

  v_type := coalesce(v_q->>'type', 'quiz');
  v_elapsed := greatest(0, extract(epoch from now() - s.question_started_at));

  case v_type
    when 'quiz', 'true_false', 'poll' then
      if jsonb_typeof(p_answer->'option') is distinct from 'number' then raise exception 'Réponse invalide.'; end if;
      v_option := trunc((p_answer->>'option')::numeric)::integer;
      if v_option < 0 or v_option >= jsonb_array_length(coalesce(v_q->'options', '[]'::jsonb)) then
        raise exception 'Réponse invalide.';
      end if;
      v_value := jsonb_build_object('option', v_option);
      if v_type <> 'poll' then
        v_correct := coalesce((v_q->'options'->v_option->>'correct')::boolean, false);
      end if;

    when 'type_answer' then
      v_text := left(btrim(regexp_replace(coalesce(p_answer->>'text', ''), '\s+', ' ', 'g')), 80);
      if v_text = '' then raise exception 'Réponse vide.'; end if;
      v_value := jsonb_build_object('text', v_text);
      v_correct := exists (
        select 1 from jsonb_array_elements_text(coalesce(v_q->'accepted', '[]'::jsonb)) as x(a)
        where company_game_norm(a) <> '' and company_game_norm(a) = company_game_norm(v_text)
      );

    when 'slider' then
      if jsonb_typeof(p_answer->'value') is distinct from 'number' then raise exception 'Réponse invalide.'; end if;
      v_num := (p_answer->>'value')::numeric;
      if v_num < (v_q->>'min')::numeric or v_num > (v_q->>'max')::numeric then raise exception 'Réponse invalide.'; end if;
      v_value := jsonb_build_object('value', v_num);
      v_correct := abs(v_num - (v_q->>'correct')::numeric) <= greatest(0, coalesce((v_q->>'tolerance')::numeric, 0));

    when 'pin_answer', 'drop_pin' then
      if jsonb_typeof(p_answer->'x') is distinct from 'number' or jsonb_typeof(p_answer->'y') is distinct from 'number' then
        raise exception 'Réponse invalide.';
      end if;
      v_x := round(greatest(0, least(100, (p_answer->>'x')::numeric)), 2);
      v_y := round(greatest(0, least(100, (p_answer->>'y')::numeric)), 2);
      v_value := jsonb_build_object('x', v_x, 'y', v_y);
      if v_type = 'pin_answer' then
        v_correct := coalesce(
          v_x between (v_q->'zone'->>'x')::numeric and (v_q->'zone'->>'x')::numeric + (v_q->'zone'->>'w')::numeric
          and v_y between (v_q->'zone'->>'y')::numeric and (v_q->'zone'->>'y')::numeric + (v_q->'zone'->>'h')::numeric,
          false);
      end if;

    when 'puzzle' then
      -- Les mêmes libellés que la question, dans un ordre quelconque.
      if jsonb_typeof(p_answer->'order') is distinct from 'array'
         or (select jsonb_agg(e order by e) from jsonb_array_elements(p_answer->'order') as x(e))
            is distinct from (select jsonb_agg(e order by e) from jsonb_array_elements(v_q->'items') as x(e)) then
        raise exception 'Réponse invalide.';
      end if;
      v_value := jsonb_build_object('order', p_answer->'order');
      v_correct := p_answer->'order' = v_q->'items';

    when 'scale', 'nps' then
      if jsonb_typeof(p_answer->'value') is distinct from 'number' then raise exception 'Réponse invalide.'; end if;
      v_num := trunc((p_answer->>'value')::numeric);
      -- Bornes calculées à part : en PL/pgSQL, un CASE … THEN dans la
      -- condition d'un IF coupe l'expression au premier THEN.
      if v_type = 'nps' then
        v_lo := 0;
        v_hi := 10;
      else
        v_lo := 1;
        v_hi := greatest(2, least(10, coalesce((v_q->>'steps')::integer, 5)));
      end if;
      if v_num < v_lo or v_num > v_hi then
        raise exception 'Réponse invalide.';
      end if;
      v_value := jsonb_build_object('value', v_num);

    when 'word_cloud', 'open_ended' then
      v_text := left(btrim(regexp_replace(coalesce(p_answer->>'text', ''), '\s+', ' ', 'g')),
                     case when v_type = 'word_cloud' then 25 else 250 end);
      if v_text = '' then raise exception 'Réponse vide.'; end if;
      v_value := jsonb_build_object('text', v_text);

    when 'brainstorm' then
      select coalesce(jsonb_agg(t order by ord), '[]'::jsonb) into v_value
      from (
        select left(btrim(regexp_replace(i, '\s+', ' ', 'g')), 80) as t, ord
        from jsonb_array_elements_text(case when jsonb_typeof(p_answer->'ideas') = 'array' then p_answer->'ideas' else '[]'::jsonb end)
             with ordinality as x(i, ord)
        where btrim(i) <> ''
        order by ord
        limit 3
      ) ideas;
      if jsonb_array_length(v_value) = 0 then raise exception 'Réponse vide.'; end if;
      v_value := jsonb_build_object('ideas', v_value);

    else
      raise exception 'Il n''y a rien à répondre ici.';
  end case;

  if v_correct then
    v_limit := greatest(1, extract(epoch from s.question_ends_at - s.question_started_at));
    v_points := round(1000 * (1 - least(v_elapsed / v_limit, 1) / 2))::integer
                * case when coalesce((v_q->>'double_points')::boolean, false) then 2 else 1 end;
  end if;

  insert into company_game_answers (session_id, player_id, question_id, option_index, value, is_correct, points, response_ms)
  values (p_session_id, pl.id, p_question_id, v_option, v_value, v_correct, v_points, round(v_elapsed * 1000)::integer);

  -- Une question sans bonne réponse ne touche ni au score ni à la série.
  if v_correct is not null then
    update company_game_players set
      score = score + v_points,
      streak = case when v_correct then streak + 1 else 0 end,
      correct_count = correct_count + case when v_correct then 1 else 0 end
    where id = pl.id;
  end if;
exception
  when unique_violation then raise exception 'Vous avez déjà répondu.';
end $$;

revoke execute on function submit_company_game_answer(uuid, text, jsonb) from public, anon;
grant execute on function submit_company_game_answer(uuid, text, jsonb) to authenticated;

-- ── Images des questions ──────────────────────────────────────────────────
-- Bucket public (comme ai-detection-images) : les images s'affichent sur
-- l'écran projeté et les appareils des participants sans URL signée ; seul
-- le staff peut en déposer. Rien de confidentiel n'y est attendu.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('company-game-media', 'company-game-media', true, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists "company_game_media_staff_insert" on storage.objects;
create policy "company_game_media_staff_insert" on storage.objects for insert
  with check (bucket_id = 'company-game-media' and public.is_staff());
drop policy if exists "company_game_media_staff_update" on storage.objects;
create policy "company_game_media_staff_update" on storage.objects for update
  using (bucket_id = 'company-game-media' and public.is_staff());
drop policy if exists "company_game_media_staff_delete" on storage.objects;
create policy "company_game_media_staff_delete" on storage.objects for delete
  using (bucket_id = 'company-game-media' and public.is_staff());
