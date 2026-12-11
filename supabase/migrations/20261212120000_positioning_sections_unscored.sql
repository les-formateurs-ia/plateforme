-- Tests de positionnement (et quiz de validation) :
-- 1. Sections : une question peut ouvrir une section (titre + phrase
--    d'introduction) ; les questions suivantes en font partie jusqu'à la
--    section suivante.
-- 2. Questions sans bonne réponse (auto-évaluation) : aucune réponse cochée
--    comme bonne, la question n'entre pas dans le score. Un test fait
--    uniquement de telles questions n'a pas de score (null).

alter table company_positioning_questions
  add column section_title text,
  add column section_description text;

alter table company_positioning_attempts alter column score drop not null;
