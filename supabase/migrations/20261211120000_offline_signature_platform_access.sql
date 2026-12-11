-- 1. Signature hors plateforme : l'administrateur indique qu'un document
--    (devis, convention…) a été signé par le client en dehors de l'espace
--    client (papier, scan, autre outil). Le document passe signé ; la
--    marque « hors-plateforme » dans signed_user_agent le distingue d'une
--    signature électronique (pas d'IP ni de navigateur : rien à prouver ici).
-- 2. E-mail « Accès plateforme » aux stagiaires (formations Entreprise).
-- 3. my_next_training : formation à venir ou en cours de l'apprenant
--    (son espace n'affiche que le positionnement avant le premier jour).

create function mark_document_signed_offline(p_document_id uuid, p_signer_name text, p_signed_on date)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare
  v_signed timestamptz;
begin
  if not is_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  if length(btrim(coalesce(p_signer_name, ''))) not between 1 and 200 then raise exception 'Nom du signataire obligatoire.'; end if;
  if p_signed_on is null or p_signed_on > (now() at time zone 'Europe/Paris')::date then raise exception 'Date de signature invalide.'; end if;
  update session_documents
    set signed_at = (p_signed_on + time '12:00') at time zone 'Europe/Paris', signer_name = btrim(p_signer_name),
        signed_ip = null, signed_user_agent = 'hors-plateforme'
    where id = p_document_id and requires_signature and signed_at is null
    returning signed_at into v_signed;
  if v_signed is null then raise exception 'Document introuvable ou déjà signé.'; end if;
  return v_signed;
end $$;

-- Erreur de saisie : seule une signature déclarée hors plateforme s'annule
-- (une signature électronique du client reste un justificatif).
create function unmark_document_signed_offline(p_document_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  update session_documents set signed_at = null, signer_name = null, signed_ip = null, signed_user_agent = null
    where id = p_document_id and signed_user_agent = 'hors-plateforme';
  if not found then raise exception 'Seule une signature hors plateforme peut être annulée.'; end if;
end $$;

revoke all on function mark_document_signed_offline(uuid, text, date), unmark_document_signed_offline(uuid) from public, anon;
grant execute on function mark_document_signed_offline(uuid, text, date), unmark_document_signed_offline(uuid) to authenticated;

alter table public.session_emails drop constraint if exists session_emails_kind_check;
alter table public.session_emails add constraint session_emails_kind_check
  check (kind in ('espace-client', 'convocation', 'rappel', 'certificat', 'acces-elearning', 'acces-plateforme', 'invitation-entreprise'));

create function my_next_training()
returns table (session_id uuid, intitule text, date_debut date, date_fin date)
language sql stable security definer set search_path = public as $$
  select s.id, s.formation->>'intitule', s.date_debut, s.date_fin
  from training_session_trainees t join training_sessions s on s.id = t.session_id
  where t.profile_id = auth.uid() and s.statut_commercial <> 'perdu'
    and s.date_fin >= (now() at time zone 'Europe/Paris')::date
  order by s.date_debut
  limit 1;
$$;

revoke all on function my_next_training() from public, anon;
grant execute on function my_next_training() to authenticated;
