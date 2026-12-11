-- Espace collaborateur avant la formation : my_next_training devient plus
-- robuste et donne les informations clés à afficher.
-- * L'apprenant est retrouvé par son compte (profile_id), sinon par son
--   e-mail d'inscription (compte créé par l'invitation Entreprise sans
--   rattachement au stagiaire), sinon par la prochaine formation de son
--   entreprise.
-- * p_company_id : aperçu formateur d'une entreprise (staff seulement).
-- * Informations clés : durée, modalité, lieu, lien, formateur, première
--   séance.

drop function if exists my_next_training();

create function my_next_training(p_company_id uuid default null)
returns table (
  session_id uuid, intitule text, date_debut date, date_fin date,
  duree_heures numeric, modalite text, lieu text, lien_connexion text, formateur text,
  premiere_date date, premiere_heure_debut time, premiere_heure_fin time, nb_seances integer
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_email text;
  v_company uuid;
  v_session uuid;
begin
  if p_company_id is not null then
    if not is_staff() then return; end if;
    v_company := p_company_id;
  else
    select lower(email), company_id into v_email, v_company from profiles where id = auth.uid();
    select s.id into v_session
      from training_session_trainees t join training_sessions s on s.id = t.session_id
      where (t.profile_id = auth.uid() or (v_email is not null and lower(btrim(t.email)) = v_email))
        and s.statut_commercial <> 'perdu' and s.date_fin >= v_today
      order by s.date_debut limit 1;
  end if;

  if v_session is null and v_company is not null then
    select s.id into v_session from training_sessions s
      where s.company_id = v_company and s.statut_commercial <> 'perdu' and s.date_fin >= v_today
      order by s.date_debut limit 1;
  end if;
  if v_session is null then return; end if;

  return query
    select s.id, s.formation->>'intitule', s.date_debut, s.date_fin,
      nullif(s.formation->>'dureeHeures', '')::numeric, s.formation->>'modalite', s.lieu, s.lien_connexion,
      s.intervenants->0->>'nom',
      first_slot.slot_date, first_slot.start_time, first_slot.end_time,
      (select count(*)::integer from training_session_slots x where x.session_id = s.id)
    from training_sessions s
    left join lateral (
      select sl.slot_date, sl.start_time, sl.end_time from training_session_slots sl
      where sl.session_id = s.id order by sl.slot_date, sl.start_time limit 1
    ) first_slot on true
    where s.id = v_session;
end $$;

revoke all on function my_next_training(uuid) from public, anon;
grant execute on function my_next_training(uuid) to authenticated;
