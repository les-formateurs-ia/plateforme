-- Tests de positionnement (et quiz de validation) notés en points :
-- 1. Type de question : choix unique ou choix multiple.
-- 2. Points par réponse (entier, négatif possible pour pénaliser une
--    mauvaise réponse en choix multiple). L'ancienne bonne réponse vaut
--    1 point ; is_correct reste tenu à jour (points > 0).
-- 3. Total de points de chaque tentative et maximum possible, pour le
--    classement des apprenants. score (%) = points / max_points.

alter table company_positioning_questions
  add column question_type text not null default 'single' check (question_type in ('single', 'multiple'));

alter table company_positioning_options
  add column points integer not null default 0 check (points between -1000 and 1000);
update company_positioning_options set points = 1 where is_correct;

alter table company_positioning_attempts
  add column points numeric,
  add column max_points numeric;

-- Tentatives existantes : 1 point par bonne réponse, sur les questions notées.
update company_positioning_attempts a set
  points = (select count(*) from jsonb_array_elements(a.answers) x
            where coalesce((x->>'correct')::boolean, false) and coalesce((x->>'scored')::boolean, true)),
  max_points = (select count(*) from jsonb_array_elements(a.answers) x
                where coalesce((x->>'scored')::boolean, true));
