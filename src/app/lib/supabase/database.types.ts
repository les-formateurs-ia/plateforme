// Types écrits à la main d'après supabase/migrations/0001_init_schema.sql.
// À remplacer par `supabase gen types typescript` une fois le projet lié en CLI —
// ça restera la source de vérité, ce fichier n'est qu'un point de départ fidèle au schéma.

export type UserRole = "admin" | "formateur" | "student";
export type EnrollmentStatus = "active" | "completed" | "paused";
export type LessonProgressStatus = "locked" | "in_progress" | "completed";
export type RdvStatus = "pending" | "confirmed" | "cancelled";
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
export type NotificationType = "rdv_cancelled" | "rdv_reschedule_proposed" | "rdv_reschedule_accepted" | "rdv_reschedule_declined" | "rdv_booked" | "bilan_reminder" | "rdv_confirmed" | "incident_reported" | "mission_submitted" | "certification_submitted";
export type AiContentType = "practical_exercise" | "mindmap" | "podcast" | "text_summary" | "remedial_explanation" | "remedial_quiz" | "avatar_video";
export type ChatRole = "user" | "ai";
export type VideoProvider = "cloudflare_stream" | "youtube" | "vimeo" | "external_url";
export type FormationStatus = "draft" | "published" | "archived" | "generating";
export type ThemePreference = "light" | "dark" | "system";
export type ExerciseSessionType = "prompt" | "media" | "html";
export type ExerciseVisibility = "global" | "private";
export type AgentMessageModality = "text" | "voice";
export type IncidentPage = "lecon" | "tableau_de_bord" | "outil_ia" | "exercice" | "autre";
export type IncidentStatus = "a_traiter" | "corrige";
export type SatisfactionQuestionType = "qcm" | "rating" | "text" | "yes_no";
export type CompanyQuizKind = "positioning" | "validation";
export type CompanyGameKind = "quiz";
export type CompanyGameStatus = "lobby" | "question" | "reveal" | "leaderboard" | "ended";
export type StudioImageStatus = "pending" | "ready" | "failed";
export type MissionSubmissionStatus = "draft" | "submitted";
export type AiUsageMediaType = "image" | "video" | "audio" | "text";
export type ProspectStage = "nouveau" | "a_rappeler" | "contacte" | "proposition" | "gagne" | "archive";
export type ProspectManualSource = "google" | "maformation" | "reseaux-sociaux" | "appel-direct";
export type ProspectActivityKind = "note" | "appel" | "email" | "rdv" | "etape";
export type AiUsageSource = "studio_image" | "studio_video" | "studio_music" | "studio_talkinghead" | "studio_tts" | "studio_doublage" | "studio_chat" | "battle_ground" | "reverse_prompt";

export interface Database {
  public: {
    Tables: {
      project_advisor_leads: {
        Row: {
          id: number;
          request_id: string;
          access_token_hash: string | null;
          first_name: string;
          last_name: string;
          email: string | null;
          profile: "entreprise" | "particulier";
          sector: string | null;
          need: string | null;
          phone: string | null;
          status: "new" | "callback_requested";
          created_at: string;
          callback_requested_at: string | null;
          source: "conseiller-ia" | "contact-general" | "contact-entreprise" | "contact-particulier" | ProspectManualSource;
          company: string | null;
          challenges: string[] | null;
          employment_status: string | null;
          cpf_balance: string | null;
          utm: Record<string, string> | null;
          privacy_notice_version: string;
          contact_accepted_at: string;
          analysis_status: "pending" | "processing" | "ready" | "failed";
          analysis_attempts: number;
          analysis_started_at: string | null;
          analysis: unknown;
          pipeline_stage: ProspectStage;
          stage_changed_at: string;
          deal_value: number | null;
          // Dossier de formation issu de la conversion (20261108120000).
          session_id?: string | null;
        };
        // L'admin ne crée que des prospects saisis à la main (cf. 20261020130000).
        Insert: {
          first_name: string;
          last_name: string;
          email?: string | null;
          phone?: string | null;
          profile: "entreprise" | "particulier";
          company?: string | null;
          sector?: string | null;
          need?: string | null;
          source: ProspectManualSource;
          pipeline_stage?: ProspectStage;
          deal_value?: number | null;
        };
        // Seules les colonnes de suivi sont modifiables (admin, cf. 20261020120000).
        Update: { pipeline_stage?: ProspectStage; deal_value?: number | null; session_id?: string | null };
        Relationships: never[];
      };
      prospect_activities: {
        Row: {
          id: number;
          lead_id: number;
          kind: ProspectActivityKind;
          body: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          lead_id: number;
          kind: ProspectActivityKind;
          body: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["prospect_activities"]["Insert"]>;
        Relationships: never[];
      };
      training_sessions: {
        Row: {
          id: string;
          reference: string;
          financement: "entreprise" | "opco" | "cpf" | "particulier";
          financeur: string | null;
          company_id: string | null;
          client: Json;
          formation: Json;
          lignes: Json;
          conditions_paiement: string;
          date_debut: string;
          date_fin: string;
          lieu: string;
          lien_connexion: string | null;
          intervenants: Json;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          client_token: string;
          auto_emails: boolean;
          formateur_id: string | null;
          statut_commercial: "prospect" | "devis" | "gagne" | "perdu";
          factures: Json;
          charges_ht: number;
          source: "plateforme" | "digiforma";
          archive: Json | null;
          effectif_prevu: number | null;
        };
        Insert: {
          reference: string;
          financement: "entreprise" | "opco" | "cpf" | "particulier";
          financeur?: string | null;
          company_id?: string | null;
          client: Json;
          formation: Json;
          lignes?: Json;
          conditions_paiement?: string;
          date_debut: string;
          date_fin: string;
          lieu?: string;
          lien_connexion?: string | null;
          intervenants?: Json;
          created_by?: string | null;
          updated_at?: string;
          auto_emails?: boolean;
          formateur_id?: string | null;
          statut_commercial?: "prospect" | "devis" | "gagne" | "perdu";
          factures?: Json;
          charges_ht?: number;
          source?: "plateforme" | "digiforma";
          archive?: Json | null;
          effectif_prevu?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["training_sessions"]["Insert"]>;
        Relationships: never[];
      };
      training_session_slots: {
        Row: { id: string; session_id: string; slot_date: string; start_time: string; end_time: string; created_at: string };
        Insert: { session_id: string; slot_date: string; start_time: string; end_time: string };
        Update: Partial<Database["public"]["Tables"]["training_session_slots"]["Insert"]>;
        Relationships: never[];
      };
      training_session_trainees: {
        Row: {
          id: string;
          session_id: string;
          profile_id: string | null;
          civilite: string;
          prenom: string;
          nom: string;
          email: string | null;
          fonction: string | null;
          resultat_evaluation: string | null;
          heures_prevues: number | null;
          heures_realisees: number | null;
          created_at: string;
        };
        Insert: {
          session_id: string;
          profile_id?: string | null;
          civilite?: string;
          prenom: string;
          nom: string;
          email?: string | null;
          fonction?: string | null;
          resultat_evaluation?: string | null;
          heures_prevues?: number | null;
          heures_realisees?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["training_session_trainees"]["Insert"]>;
        Relationships: never[];
      };
      attendance_signatures: {
        Row: {
          id: string;
          slot_id: string;
          trainee_id: string | null;
          signer_role: "stagiaire" | "intervenant";
          signer_profile_id: string | null;
          signer_name: string;
          signed_at: string;
          ip: string | null;
          user_agent: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: never[];
      };
      session_documents: {
        Row: {
          id: string;
          session_id: string;
          template_id: string;
          title: string;
          html: string;
          html_sha256: string;
          requires_signature: boolean;
          sign_token: string;
          signer_name: string | null;
          signer_email: string | null;
          issued_by: string | null;
          issued_at: string;
          signed_at: string | null;
          signed_ip: string | null;
          signed_user_agent: string | null;
          trainee_id: string | null;
        };
        Insert: {
          session_id: string;
          trainee_id?: string | null;
          template_id: string;
          title: string;
          html: string;
          html_sha256: string;
          requires_signature?: boolean;
          signer_name?: string | null;
          signer_email?: string | null;
          issued_by?: string | null;
        };
        Update: never;
        Relationships: never[];
      };
      session_emails: {
        Row: {
          id: string;
          session_id: string | null;
          trainee_id: string | null;
          profile_id: string | null;
          company_id: string | null;
          kind: "espace-client" | "convocation" | "rappel" | "certificat" | "acces-elearning" | "acces-plateforme" | "invitation-entreprise";
          subject: string | null;
          recipient: string;
          status: "sent" | "error";
          error: string | null;
          automatic: boolean;
          sent_by: string | null;
          sent_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: never[];
      };
      session_messages: {
        Row: { id: string; session_id: string; author_id: string | null; author_name: string; author_role: "admin" | "formateur"; body: string; created_at: string };
        // Auteur, rôle et heure fixés par le trigger session_messages_set_author.
        Insert: { session_id: string; body: string };
        Update: never;
        Relationships: never[];
      };
      session_meetings: {
        Row: {
          id: string; session_id: string; meeting_date: string; title: string; notes: string | null;
          file_path: string | null; file_name: string | null; created_by: string | null; created_at: string;
        };
        Insert: { session_id: string; meeting_date: string; title: string; notes?: string | null; file_path?: string | null; file_name?: string | null; created_by?: string | null };
        Update: Partial<Database["public"]["Tables"]["session_meetings"]["Insert"]>;
        Relationships: never[];
      };
      programme_versions: {
        Row: {
          id: string; session_id: string; numero: number; source: "origine" | "creation" | "import" | "modification";
          file_name: string | null; formation: Json; is_active: boolean; created_by: string | null; created_at: string;
        };
        // Écritures par add_programme_version et activate_programme_version.
        Insert: never;
        Update: never;
        Relationships: never[];
      };
      impact_surveys: {
        Row: {
          id: string; session_id: string; title: string; description: string | null; questions: Json;
          answer_token: string; results_token: string; is_open: boolean; created_by: string | null; created_at: string; updated_at: string;
        };
        Insert: { id?: string; session_id: string; title: string; description?: string | null; questions?: Json; is_open?: boolean; created_by?: string | null; updated_at?: string };
        Update: Partial<Database["public"]["Tables"]["impact_surveys"]["Insert"]>;
        Relationships: [{ foreignKeyName: "impact_survey_responses_survey_id_fkey"; columns: ["id"]; isOneToOne: false; referencedRelation: "impact_survey_responses"; referencedColumns: ["survey_id"] }];
      };
      impact_survey_responses: {
        Row: { id: string; survey_id: string; first_name: string; last_name: string; answers: Json; created_at: string };
        Insert: never;
        Update: never;
        Relationships: [{ foreignKeyName: "impact_survey_responses_survey_id_fkey"; columns: ["survey_id"]; isOneToOne: false; referencedRelation: "impact_surveys"; referencedColumns: ["id"] }];
      };
      learner_connections: {
        Row: { id: string; user_id: string; started_at: string; last_seen_at: string; ip: string | null; user_agent: string | null };
        Insert: never;
        Update: never;
        Relationships: never[];
      };
      learning_activity_log: {
        Row: { user_id: string; activity_date: string; lesson_id: string; seconds: number; updated_at: string };
        Insert: never;
        Update: never;
        Relationships: never[];
      };
      prospect_reminders: {
        Row: {
          id: number;
          lead_id: number;
          due_at: string;
          title: string;
          done_at: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          lead_id: number;
          due_at: string;
          title: string;
          done_at?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["prospect_reminders"]["Insert"]>;
        Relationships: never[];
      };
      profiles: {
        Row: {
          id: string;
          role: UserRole;
          first_name: string | null;
          last_name: string | null;
          email: string;
          phone: string | null;
          must_onboard: boolean;
          theme_preference: ThemePreference;
          avatar_url: string | null;
          formateur_id: string | null;
          google_calendar_email: string | null;
          company_id: string | null;
          spent_usd: number;
          ai_budget_usd: number;
          is_visitor: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          role?: UserRole;
          first_name?: string | null;
          last_name?: string | null;
          email: string;
          phone?: string | null;
          must_onboard?: boolean;
          theme_preference?: ThemePreference;
          avatar_url?: string | null;
          formateur_id?: string | null;
          google_calendar_email?: string | null;
          company_id?: string | null;
          spent_usd?: number;
          ai_budget_usd?: number;
          is_visitor?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: never[];
      };
      visitor_links: {
        Row: {
          id: string;
          token: string;
          label: string;
          template_id: string | null;
          budget_usd: number;
          max_accounts: number | null;
          accounts_count: number;
          created_by: string | null;
          created_at: string;
          expires_at: string | null;
          revoked_at: string | null;
          open_count: number;
          last_opened_at: string | null;
        };
        Insert: {
          id?: string;
          token?: string;
          label: string;
          template_id?: string | null;
          budget_usd?: number;
          max_accounts?: number | null;
          accounts_count?: number;
          created_by?: string | null;
          created_at?: string;
          expires_at?: string | null;
          revoked_at?: string | null;
          open_count?: number;
          last_opened_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["visitor_links"]["Insert"]>;
        Relationships: never[];
      };
      visitor_accounts: {
        Row: {
          profile_id: string;
          link_id: string;
          ip_hash: string | null;
          created_at: string;
        };
        Insert: {
          profile_id: string;
          link_id: string;
          ip_hash?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["visitor_accounts"]["Insert"]>;
        Relationships: never[];
      };
      student_onboarding: {
        Row: {
          user_id: string;
          age: string | null;
          profession: string | null;
          experience: string | null;
          goal: string | null;
          goal_detail: string | null;
          learning_style: string | null;
          ai_tutor_persona: string | null;
          raw_answers: Record<string, unknown>;
          completed_at: string;
        };
        Insert: {
          user_id: string;
          age?: string | null;
          profession?: string | null;
          experience?: string | null;
          goal?: string | null;
          goal_detail?: string | null;
          learning_style?: string | null;
          ai_tutor_persona?: string | null;
          raw_answers?: Record<string, unknown>;
          completed_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["student_onboarding"]["Insert"]>;
        Relationships: never[];
      };
      studio_image_generations: {
        Row: {
          id: string;
          user_id: string;
          status: StudioImageStatus;
          model: string;
          aspect_ratio: string;
          prompt: string;
          source_image_path: string | null;
          image_path: string | null;
          external_request_id: string | null;
          error_message: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: StudioImageStatus;
          model: string;
          aspect_ratio: string;
          prompt: string;
          source_image_path?: string | null;
          image_path?: string | null;
          external_request_id?: string | null;
          error_message?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["studio_image_generations"]["Insert"]>;
        Relationships: never[];
      };
      studio_video_generations: {
        Row: {
          id: string;
          user_id: string;
          status: StudioImageStatus;
          model: string;
          options: Record<string, unknown>;
          prompt: string;
          source_image_path: string | null;
          video_path: string | null;
          external_request_id: string | null;
          error_message: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: StudioImageStatus;
          model: string;
          options?: Record<string, unknown>;
          prompt: string;
          source_image_path?: string | null;
          video_path?: string | null;
          external_request_id?: string | null;
          error_message?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["studio_video_generations"]["Insert"]>;
        Relationships: never[];
      };
      studio_talkinghead_generations: {
        Row: {
          id: string;
          user_id: string;
          status: StudioImageStatus;
          model: string;
          script_text: string;
          voice: string;
          language: string;
          source_image_path: string;
          video_path: string | null;
          external_request_id: string | null;
          error_message: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: StudioImageStatus;
          model: string;
          script_text: string;
          voice: string;
          language: string;
          source_image_path: string;
          video_path?: string | null;
          external_request_id?: string | null;
          error_message?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["studio_talkinghead_generations"]["Insert"]>;
        Relationships: never[];
      };
      studio_tts_generations: {
        Row: {
          id: string;
          user_id: string;
          status: StudioImageStatus;
          model: string;
          script_text: string;
          voice: string;
          language: string;
          speed: number | null;
          volume: number | null;
          pitch: number | null;
          emotion: string | null;
          audio_path: string | null;
          external_request_id: string | null;
          error_message: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: StudioImageStatus;
          model: string;
          script_text: string;
          voice: string;
          language: string;
          speed?: number | null;
          volume?: number | null;
          pitch?: number | null;
          emotion?: string | null;
          audio_path?: string | null;
          external_request_id?: string | null;
          error_message?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["studio_tts_generations"]["Insert"]>;
        Relationships: never[];
      };
      studio_doublage_generations: {
        Row: {
          id: string;
          user_id: string;
          status: StudioImageStatus;
          model: string;
          script_text: string | null; // legacy (saisie manuelle) — plus renseigné, transcrit par Gemini
          translated_text: string | null;
          source_language: string | null;
          target_voice: string;
          target_language: string;
          source_video_path: string;
          video_path: string | null;
          external_request_id: string | null;
          error_message: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: StudioImageStatus;
          model: string;
          script_text?: string | null;
          translated_text?: string | null;
          source_language?: string | null;
          target_voice: string;
          target_language: string;
          source_video_path: string;
          video_path?: string | null;
          external_request_id?: string | null;
          error_message?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["studio_doublage_generations"]["Insert"]>;
        Relationships: never[];
      };
      studio_chat_conversations: {
        Row: {
          id: string;
          user_id: string;
          provider: "openai" | "gemini" | "anthropic";
          model: string;
          title: string;
          messages: unknown;
          pending_task: unknown;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          provider: "openai" | "gemini" | "anthropic";
          model: string;
          title: string;
          messages?: unknown;
          pending_task?: unknown;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["studio_chat_conversations"]["Insert"]>;
        Relationships: never[];
      };
      ai_budget_topups: {
        Row: {
          id: string;
          user_id: string;
          amount_usd: number;
          created_by: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: never[];
      };
      studio_chat_traces: {
        Row: {
          id: string;
          conversation_id: string;
          message_id: string;
          user_id: string;
          steps: unknown;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          message_id: string;
          user_id: string;
          steps: unknown;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["studio_chat_traces"]["Insert"]>;
        Relationships: never[];
      };
      studio_music_generations: {
        Row: {
          id: string;
          user_id: string;
          status: StudioImageStatus;
          model: string;
          prompt: string;
          instrumental: boolean;
          lyrics_input: string | null;
          title: string | null;
          lyrics_structured: string | null;
          cover_prompt: string | null;
          audio_path: string | null;
          cover_image_path: string | null;
          audio_external_id: string | null;
          cover_external_id: string | null;
          error_message: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: StudioImageStatus;
          model: string;
          prompt: string;
          instrumental?: boolean;
          lyrics_input?: string | null;
          title?: string | null;
          lyrics_structured?: string | null;
          cover_prompt?: string | null;
          audio_path?: string | null;
          cover_image_path?: string | null;
          audio_external_id?: string | null;
          cover_external_id?: string | null;
          error_message?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["studio_music_generations"]["Insert"]>;
        Relationships: never[];
      };
      ai_usage_events: {
        Row: {
          id: string;
          user_id: string;
          media_type: AiUsageMediaType;
          provider: string;
          model: string;
          cost_usd: number;
          source: AiUsageSource;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          media_type: AiUsageMediaType;
          provider: string;
          model: string;
          cost_usd: number;
          source: AiUsageSource;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["ai_usage_events"]["Insert"]>;
        Relationships: never[];
      };
      formations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          duration_minutes: number | null;
          price_cents: number | null;
          currency: string;
          certification_enabled: boolean;
          certification_prompt: string | null;
          status: FormationStatus;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          duration_minutes?: number | null;
          price_cents?: number | null;
          currency?: string;
          certification_enabled?: boolean;
          certification_prompt?: string | null;
          status?: FormationStatus;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["formations"]["Insert"]>;
        Relationships: never[];
      };
      sections: {
        Row: {
          id: string;
          formation_id: string;
          title: string;
          order_index: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          formation_id: string;
          title: string;
          order_index: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["sections"]["Insert"]>;
        Relationships: never[];
      };
      lessons: {
        Row: {
          id: string;
          section_id: string;
          slug: string;
          title: string;
          video_provider: VideoProvider;
          video_url: string | null;
          video_asset_id: string | null;
          duration_minutes: number | null;
          ai_content_prompt: string | null;
          practical_exercise_prompt: string | null;
          reference_content: string | null;
          custom_html_content: string | null;
          custom_video_url: string | null;
          is_mission: boolean;
          mission_template: string | null;
          order_index: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          section_id: string;
          slug: string;
          title: string;
          video_provider?: VideoProvider;
          video_url?: string | null;
          video_asset_id?: string | null;
          duration_minutes?: number | null;
          ai_content_prompt?: string | null;
          practical_exercise_prompt?: string | null;
          reference_content?: string | null;
          custom_html_content?: string | null;
          custom_video_url?: string | null;
          is_mission?: boolean;
          mission_template?: string | null;
          order_index: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["lessons"]["Insert"]>;
        Relationships: never[];
      };
      quiz_questions: {
        Row: {
          id: string;
          lesson_id: string;
          question: string;
          explanation: string | null;
          order_index: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          lesson_id: string;
          question: string;
          explanation?: string | null;
          order_index: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["quiz_questions"]["Insert"]>;
        Relationships: never[];
      };
      quiz_options: {
        Row: {
          id: string;
          question_id: string;
          label: string;
          is_correct: boolean;
          order_index: number;
        };
        Insert: {
          id?: string;
          question_id: string;
          label: string;
          is_correct?: boolean;
          order_index: number;
        };
        Update: Partial<Database["public"]["Tables"]["quiz_options"]["Insert"]>;
        Relationships: never[];
      };
      ai_generated_content: {
        Row: {
          id: string;
          user_id: string;
          lesson_id: string;
          content_type: AiContentType;
          source_prompt: string;
          content: Record<string, unknown>;
          model: string | null;
          variant: string | null;
          regenerated_from: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          lesson_id: string;
          content_type: AiContentType;
          source_prompt: string;
          content: Record<string, unknown>;
          model?: string | null;
          variant?: string | null;
          regenerated_from?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["ai_generated_content"]["Insert"]>;
        Relationships: never[];
      };
      prompt_exercise_attempts: {
        Row: {
          id: string;
          user_id: string;
          session_id: string;
          attempt_number: number;
          prompt_text: string;
          score: number;
          feedback: Record<string, unknown>;
          model: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          session_id: string;
          attempt_number: number;
          prompt_text: string;
          score: number;
          feedback: Record<string, unknown>;
          model?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["prompt_exercise_attempts"]["Insert"]>;
        Relationships: never[];
      };
      media_exercise_attempts: {
        Row: {
          id: string;
          user_id: string;
          session_id: string;
          attempt_number: number;
          mode: "image" | "video";
          prompt_text: string;
          corrected_prompt_text: string;
          score: number;
          feedback: Record<string, unknown>;
          status: "generating" | "ready" | "failed";
          error: string | null;
          original_media_path: string | null;
          corrected_media_path: string | null;
          original_operation_name: string | null;
          corrected_operation_name: string | null;
          model: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          session_id: string;
          attempt_number: number;
          mode: "image" | "video";
          prompt_text: string;
          corrected_prompt_text: string;
          score: number;
          feedback: Record<string, unknown>;
          status?: "generating" | "ready" | "failed";
          error?: string | null;
          original_media_path?: string | null;
          corrected_media_path?: string | null;
          original_operation_name?: string | null;
          corrected_operation_name?: string | null;
          model?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["media_exercise_attempts"]["Insert"]>;
        Relationships: never[];
      };
      html_exercise_attempts: {
        Row: {
          id: string;
          user_id: string;
          session_id: string;
          attempt_number: number;
          html_content: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          session_id: string;
          attempt_number: number;
          html_content: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["html_exercise_attempts"]["Insert"]>;
        Relationships: never[];
      };
      exercise_sessions: {
        Row: {
          id: string;
          user_id: string;
          exercise_type: ExerciseSessionType;
          name: string | null;
          description: string | null;
          exercise_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          exercise_type: ExerciseSessionType;
          name?: string | null;
          description?: string | null;
          exercise_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["exercise_sessions"]["Insert"]>;
        Relationships: never[];
      };
      html_exercises: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          html_content: string;
          visibility: ExerciseVisibility;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          html_content?: string;
          visibility?: ExerciseVisibility;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["html_exercises"]["Insert"]>;
        Relationships: never[];
      };
      html_exercise_assignments: {
        Row: {
          id: string;
          exercise_id: string;
          student_id: string;
          assigned_by: string | null;
          assigned_at: string;
        };
        Insert: {
          id?: string;
          exercise_id: string;
          student_id: string;
          assigned_by?: string | null;
          assigned_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["html_exercise_assignments"]["Insert"]>;
        Relationships: never[];
      };
      exercise_tags: {
        Row: {
          id: string;
          name: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["exercise_tags"]["Insert"]>;
        Relationships: never[];
      };
      html_exercise_tag_assignments: {
        Row: {
          id: string;
          exercise_id: string;
          tag_id: string;
          assigned_by: string | null;
          assigned_at: string;
        };
        Insert: {
          id?: string;
          exercise_id: string;
          tag_id: string;
          assigned_by?: string | null;
          assigned_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["html_exercise_tag_assignments"]["Insert"]>;
        Relationships: never[];
      };
      // ── "Exercez-vous 2" — 3 ateliers pratiques, voir migration 0067_practice2_new_exercises.sql ──
      battle_ground_attempts: {
        Row: {
          id: string;
          user_id: string;
          prompt_text: string;
          responses: Record<string, unknown>[];
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          prompt_text: string;
          responses: Record<string, unknown>[];
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["battle_ground_attempts"]["Insert"]>;
        Relationships: never[];
      };
      reverse_prompt_sessions: {
        Row: {
          id: string;
          user_id: string;
          target_prompt: string;
          target_image_path: string | null;
          status: "generating" | "ready" | "failed";
          error: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          target_prompt: string;
          target_image_path?: string | null;
          status?: "generating" | "ready" | "failed";
          error?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["reverse_prompt_sessions"]["Insert"]>;
        Relationships: never[];
      };
      reverse_prompt_attempts: {
        Row: {
          id: string;
          session_id: string;
          user_id: string;
          attempt_number: number;
          prompt_text: string;
          generated_image_path: string | null;
          status: "generating" | "ready" | "failed";
          error: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          user_id: string;
          attempt_number: number;
          prompt_text: string;
          generated_image_path?: string | null;
          status?: "generating" | "ready" | "failed";
          error?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["reverse_prompt_attempts"]["Insert"]>;
        Relationships: never[];
      };
      ai_detection_images: {
        Row: {
          id: string;
          image_path: string;
          is_ai: boolean;
          explanation: string;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          image_path: string;
          is_ai: boolean;
          explanation: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["ai_detection_images"]["Insert"]>;
        Relationships: never[];
      };
      ai_detection_attempts: {
        Row: {
          id: string;
          student_id: string;
          image_id: string;
          guessed_is_ai: boolean;
          correct: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          image_id: string;
          guessed_is_ai: boolean;
          correct: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["ai_detection_attempts"]["Insert"]>;
        Relationships: never[];
      };
      chat_messages: {
        Row: {
          id: string;
          user_id: string;
          lesson_id: string;
          role: ChatRole;
          content: string;
          is_off_topic: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          lesson_id: string;
          role: ChatRole;
          content: string;
          is_off_topic?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["chat_messages"]["Insert"]>;
        Relationships: never[];
      };
      agent_conversations: {
        Row: {
          id: string;
          user_id: string;
          formation_instance_id: string | null;
          title: string | null;
          created_at: string;
          last_message_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          formation_instance_id?: string | null;
          title?: string | null;
          created_at?: string;
          last_message_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["agent_conversations"]["Insert"]>;
        Relationships: never[];
      };
      agent_messages: {
        Row: {
          id: string;
          conversation_id: string;
          role: ChatRole;
          content: string;
          modality: AgentMessageModality;
          is_off_topic: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          role: ChatRole;
          content: string;
          modality?: AgentMessageModality;
          is_off_topic?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["agent_messages"]["Insert"]>;
        Relationships: never[];
      };
      formation_instances: {
        Row: {
          id: string;
          template_id: string | null;
          user_id: string;
          name: string;
          description: string | null;
          duration_minutes: number | null;
          price_cents: number | null;
          currency: string;
          certification_enabled: boolean;
          certification_prompt: string | null;
          status: EnrollmentStatus;
          assigned_by: string | null;
          assigned_at: string;
          created_at: string;
          updated_at: string;
          is_preview: boolean;
          available_from: string | null;
        };
        Insert: {
          id?: string;
          template_id?: string | null;
          user_id: string;
          name: string;
          description?: string | null;
          duration_minutes?: number | null;
          price_cents?: number | null;
          currency?: string;
          certification_enabled?: boolean;
          certification_prompt?: string | null;
          status?: EnrollmentStatus;
          assigned_by?: string | null;
          assigned_at?: string;
          created_at?: string;
          updated_at?: string;
          is_preview?: boolean;
          available_from?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["formation_instances"]["Insert"]>;
        Relationships: never[];
      };
      instance_sections: {
        Row: {
          id: string;
          instance_id: string;
          title: string;
          order_index: number;
          is_unlocked: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          instance_id: string;
          title: string;
          order_index: number;
          is_unlocked?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["instance_sections"]["Insert"]>;
        Relationships: never[];
      };
      instance_lessons: {
        Row: {
          id: string;
          section_id: string;
          slug: string;
          title: string;
          video_provider: VideoProvider;
          video_url: string | null;
          video_asset_id: string | null;
          duration_minutes: number | null;
          ai_content_prompt: string | null;
          practical_exercise_prompt: string | null;
          reference_content: string | null;
          custom_html_content: string | null;
          custom_video_url: string | null;
          is_mission: boolean;
          mission_template: string | null;
          order_index: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          section_id: string;
          slug: string;
          title: string;
          video_provider?: VideoProvider;
          video_url?: string | null;
          video_asset_id?: string | null;
          duration_minutes?: number | null;
          ai_content_prompt?: string | null;
          practical_exercise_prompt?: string | null;
          reference_content?: string | null;
          custom_html_content?: string | null;
          custom_video_url?: string | null;
          is_mission?: boolean;
          mission_template?: string | null;
          order_index: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["instance_lessons"]["Insert"]>;
        Relationships: never[];
      };
      instance_quiz_questions: {
        Row: {
          id: string;
          lesson_id: string;
          question: string;
          explanation: string | null;
          order_index: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          lesson_id: string;
          question: string;
          explanation?: string | null;
          order_index: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["instance_quiz_questions"]["Insert"]>;
        Relationships: never[];
      };
      instance_quiz_options: {
        Row: {
          id: string;
          question_id: string;
          label: string;
          is_correct: boolean;
          order_index: number;
        };
        Insert: {
          id?: string;
          question_id: string;
          label: string;
          is_correct?: boolean;
          order_index: number;
        };
        Update: Partial<Database["public"]["Tables"]["instance_quiz_options"]["Insert"]>;
        Relationships: never[];
      };
      lesson_progress: {
        Row: {
          id: string;
          user_id: string;
          lesson_id: string;
          status: LessonProgressStatus;
          best_quiz_score: number | null;
          time_spent_seconds: number;
          started_at: string | null;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          lesson_id: string;
          status?: LessonProgressStatus;
          best_quiz_score?: number | null;
          time_spent_seconds?: number;
          started_at?: string | null;
          completed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["lesson_progress"]["Insert"]>;
        Relationships: never[];
      };
      quiz_attempts: {
        Row: {
          id: string;
          user_id: string;
          lesson_id: string;
          attempt_number: number;
          score: number;
          passed: boolean;
          answers: unknown[];
          ai_feedback: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          lesson_id: string;
          attempt_number: number;
          score: number;
          passed: boolean;
          answers: unknown[];
          ai_feedback?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["quiz_attempts"]["Insert"]>;
        Relationships: never[];
      };
      badges: {
        Row: {
          id: string;
          code: string;
          name: string;
          description: string | null;
          icon: string | null;
          criteria: Record<string, unknown>;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          description?: string | null;
          icon?: string | null;
          criteria?: Record<string, unknown>;
        };
        Update: Partial<Database["public"]["Tables"]["badges"]["Insert"]>;
        Relationships: never[];
      };
      user_badges: {
        Row: {
          user_id: string;
          badge_id: string;
          earned_at: string;
        };
        Insert: {
          user_id: string;
          badge_id: string;
          earned_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["user_badges"]["Insert"]>;
        Relationships: never[];
      };
      availability_slots: {
        Row: {
          id: string;
          formateur_id: string;
          slot_date: string;
          start_time: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          formateur_id: string;
          slot_date: string;
          start_time: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["availability_slots"]["Insert"]>;
        Relationships: never[];
      };
      rendez_vous: {
        Row: {
          id: string;
          student_id: string;
          formateur_id: string;
          slot_date: string;
          start_time: string;
          end_time: string;
          status: RdvStatus;
          kind: "coaching" | "soutenance";
          message: string | null;
          cancelled_by: string | null;
          proposed_date: string | null;
          proposed_start_time: string | null;
          proposed_end_time: string | null;
          proposed_by: string | null;
          proposed_at: string | null;
          google_event_id: string | null;
          meet_link: string | null;
          bilan_sujet: string | null;
          bilan_next_step: string | null;
          bilan_point_fort: string | null;
          bilan_filled_at: string | null;
          bilan_attachment_path: string | null;
          bilan_attachment_name: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          formateur_id: string;
          slot_date: string;
          start_time: string;
          end_time: string;
          status?: RdvStatus;
          kind?: "coaching" | "soutenance";
          message?: string | null;
          cancelled_by?: string | null;
          proposed_date?: string | null;
          proposed_start_time?: string | null;
          proposed_end_time?: string | null;
          proposed_by?: string | null;
          proposed_at?: string | null;
          google_event_id?: string | null;
          meet_link?: string | null;
          bilan_sujet?: string | null;
          bilan_next_step?: string | null;
          bilan_point_fort?: string | null;
          bilan_filled_at?: string | null;
          bilan_attachment_path?: string | null;
          bilan_attachment_name?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["rendez_vous"]["Insert"]>;
        Relationships: never[];
      };
      google_oauth_tokens: {
        Row: {
          formateur_id: string;
          refresh_token: string;
          access_token: string | null;
          access_token_expires_at: string | null;
          google_email: string | null;
          granted_scopes: string | null;
          connected_at: string;
          is_platform_default: boolean;
        };
        Insert: {
          formateur_id: string;
          refresh_token: string;
          access_token?: string | null;
          access_token_expires_at?: string | null;
          google_email?: string | null;
          granted_scopes?: string | null;
          connected_at?: string;
          is_platform_default?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["google_oauth_tokens"]["Insert"]>;
        Relationships: never[];
      };
      google_oauth_states: {
        Row: {
          state: string;
          formateur_id: string;
          created_at: string;
        };
        Insert: {
          state?: string;
          formateur_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["google_oauth_states"]["Insert"]>;
        Relationships: never[];
      };
      certification_exams: {
        Row: {
          id: string;
          student_id: string;
          examiner_id: string | null;
          launched_by: string | null;
          launched_at: string;
          deadline_at: string;
          status: "in_progress" | "submitted";
          answers: Json;
          submitted_at: string | null;
          rendez_vous_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          examiner_id?: string | null;
          launched_by?: string | null;
          launched_at?: string;
          deadline_at: string;
          status?: "in_progress" | "submitted";
          answers?: Json;
          submitted_at?: string | null;
          rendez_vous_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["certification_exams"]["Insert"]>;
        Relationships: never[];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: NotificationType;
          title: string;
          body: string | null;
          rdv_id: string | null;
          incident_id: string | null;
          mission_submission_id: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: NotificationType;
          title: string;
          body?: string | null;
          rdv_id?: string | null;
          incident_id?: string | null;
          mission_submission_id?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["notifications"]["Insert"]>;
        Relationships: never[];
      };
      mission_submissions: {
        Row: {
          id: string;
          lesson_id: string;
          student_id: string;
          status: MissionSubmissionStatus;
          html_content: string;
          pdf_path: string | null;
          viewed_at: string | null;
          submitted_at: string | null;
          email_notified_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          lesson_id: string;
          student_id: string;
          status?: MissionSubmissionStatus;
          html_content: string;
          pdf_path?: string | null;
          viewed_at?: string | null;
          submitted_at?: string | null;
          email_notified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["mission_submissions"]["Insert"]>;
        Relationships: never[];
      };
      student_ai_memory: {
        Row: {
          user_id: string;
          summary: string;
          last_summarized_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          summary?: string;
          last_summarized_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["student_ai_memory"]["Insert"]>;
        Relationships: never[];
      };
      reported_incidents: {
        Row: {
          id: string;
          user_id: string;
          page: IncidentPage;
          description: string;
          status: IncidentStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          page: IncidentPage;
          description: string;
          status?: IncidentStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["reported_incidents"]["Insert"]>;
        Relationships: never[];
      };
      companies: {
        Row: {
          id: string;
          name: string;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          legal_name: string | null;
          siret: string | null;
          vat_number: string | null;
          ape_code: string | null;
          address: string | null;
          postal_code: string | null;
          city: string | null;
          email: string | null;
          phone: string | null;
          website: string | null;
          notes: string | null;
          country: string;
          contacts: Json;
          digiforma_id: number | null;
        };
        Insert: {
          id?: string;
          name: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          legal_name?: string | null;
          siret?: string | null;
          vat_number?: string | null;
          ape_code?: string | null;
          address?: string | null;
          postal_code?: string | null;
          city?: string | null;
          email?: string | null;
          phone?: string | null;
          website?: string | null;
          notes?: string | null;
          country?: string;
          contacts?: Json;
          digiforma_id?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["companies"]["Insert"]>;
        Relationships: never[];
      };
      company_employees: {
        Row: {
          id: string;
          company_id: string;
          first_name: string;
          last_name: string;
          email: string;
          profile_id: string | null;
          invite_sent_at: string | null;
          invite_accepted_at: string | null;
          password_set_manually_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          first_name: string;
          last_name: string;
          email: string;
          profile_id?: string | null;
          invite_sent_at?: string | null;
          invite_accepted_at?: string | null;
          password_set_manually_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_employees"]["Insert"]>;
        Relationships: never[];
      };
      company_positioning_tests: {
        Row: {
          id: string;
          company_id: string;
          title: string;
          kind: CompanyQuizKind;
          is_visible: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          title: string;
          kind?: CompanyQuizKind;
          is_visible?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_positioning_tests"]["Insert"]>;
        Relationships: never[];
      };
      company_positioning_questions: {
        Row: {
          id: string;
          test_id: string;
          question: string;
          explanation: string | null;
          order_index: number;
          section_title: string | null;
          section_description: string | null;
          question_type: "single" | "multiple";
        };
        Insert: {
          id?: string;
          test_id: string;
          question: string;
          explanation?: string | null;
          order_index: number;
          section_title?: string | null;
          section_description?: string | null;
          question_type?: "single" | "multiple";
        };
        Update: Partial<Database["public"]["Tables"]["company_positioning_questions"]["Insert"]>;
        Relationships: never[];
      };
      company_positioning_options: {
        Row: {
          id: string;
          question_id: string;
          label: string;
          is_correct: boolean;
          points: number;
          order_index: number;
        };
        Insert: {
          id?: string;
          question_id: string;
          label: string;
          is_correct?: boolean;
          points?: number;
          order_index: number;
        };
        Update: Partial<Database["public"]["Tables"]["company_positioning_options"]["Insert"]>;
        Relationships: never[];
      };
      company_positioning_attempts: {
        Row: {
          id: string;
          test_id: string;
          company_id: string;
          student_id: string;
          score: number | null;
          points: number | null;
          max_points: number | null;
          answers: unknown[];
          created_at: string;
        };
        Insert: {
          id?: string;
          test_id: string;
          company_id: string;
          student_id: string;
          score: number | null;
          points?: number | null;
          max_points?: number | null;
          answers: unknown[];
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_positioning_attempts"]["Insert"]>;
        Relationships: never[];
      };
      company_files: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          description: string | null;
          storage_path: string;
          mime_type: string | null;
          file_size: number | null;
          is_visible: boolean;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          name: string;
          description?: string | null;
          storage_path: string;
          mime_type?: string | null;
          file_size?: number | null;
          is_visible?: boolean;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_files"]["Insert"]>;
        Relationships: never[];
      };
      company_html_exercises: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          description: string | null;
          html_content: string;
          is_visible: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          name: string;
          description?: string | null;
          html_content?: string;
          is_visible?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_html_exercises"]["Insert"]>;
        Relationships: never[];
      };
      company_satisfaction_tests: {
        Row: {
          id: string;
          company_id: string;
          title: string;
          description: string | null;
          is_visible: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          title: string;
          description?: string | null;
          is_visible?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_satisfaction_tests"]["Insert"]>;
        Relationships: never[];
      };
      company_satisfaction_templates: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          questions: unknown[];
          source_test_id: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          questions?: unknown[];
          source_test_id?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_satisfaction_templates"]["Insert"]>;
        Relationships: never[];
      };
      company_satisfaction_questions: {
        Row: {
          id: string;
          test_id: string;
          question: string;
          question_type: SatisfactionQuestionType;
          is_required: boolean;
          allow_multiple: boolean;
          follow_up_on: "yes" | "no" | null;
          follow_up_label: string | null;
          order_index: number;
        };
        Insert: {
          id?: string;
          test_id: string;
          question: string;
          question_type: SatisfactionQuestionType;
          is_required?: boolean;
          allow_multiple?: boolean;
          follow_up_on?: "yes" | "no" | null;
          follow_up_label?: string | null;
          order_index: number;
        };
        Update: Partial<Database["public"]["Tables"]["company_satisfaction_questions"]["Insert"]>;
        Relationships: never[];
      };
      company_satisfaction_options: {
        Row: {
          id: string;
          question_id: string;
          label: string;
          order_index: number;
        };
        Insert: {
          id?: string;
          question_id: string;
          label: string;
          order_index: number;
        };
        Update: Partial<Database["public"]["Tables"]["company_satisfaction_options"]["Insert"]>;
        Relationships: never[];
      };
      company_satisfaction_responses: {
        Row: {
          id: string;
          test_id: string;
          company_id: string;
          student_id: string;
          answers: unknown[];
          created_at: string;
        };
        Insert: {
          id?: string;
          test_id: string;
          company_id: string;
          student_id: string;
          answers: unknown[];
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_satisfaction_responses"]["Insert"]>;
        Relationships: never[];
      };
      company_file_categories: {
        Row: {
          id: string;
          company_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          name: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_file_categories"]["Insert"]>;
        Relationships: never[];
      };
      company_student_uploads: {
        Row: {
          id: string;
          company_id: string;
          student_id: string;
          category_id: string | null;
          storage_path: string;
          file_name: string;
          mime_type: string | null;
          file_size: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          student_id: string;
          category_id?: string | null;
          storage_path: string;
          file_name: string;
          mime_type?: string | null;
          file_size?: number | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_student_uploads"]["Insert"]>;
        Relationships: never[];
      };
      company_games: {
        Row: {
          id: string;
          company_id: string;
          title: string;
          kind: CompanyGameKind;
          questions: Json;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          title: string;
          kind?: CompanyGameKind;
          questions?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["company_games"]["Insert"]>;
        Relationships: never[];
      };
      company_game_sessions: {
        Row: {
          id: string;
          game_id: string | null;
          company_id: string;
          title: string;
          status: CompanyGameStatus;
          question_id: string | null;
          question_index: number | null;
          question_count: number;
          played_ids: Json;
          question: Json | null;
          question_started_at: string | null;
          question_ends_at: string | null;
          reveal: Json | null;
          host_id: string | null;
          created_at: string;
          updated_at: string;
          ended_at: string | null;
        };
        Insert: {
          id?: string;
          game_id?: string | null;
          company_id: string;
          title: string;
          status?: CompanyGameStatus;
          question_id?: string | null;
          question_index?: number | null;
          question_count?: number;
          played_ids?: Json;
          question?: Json | null;
          question_started_at?: string | null;
          question_ends_at?: string | null;
          reveal?: Json | null;
          host_id?: string | null;
          created_at?: string;
          updated_at?: string;
          ended_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["company_game_sessions"]["Insert"]>;
        Relationships: never[];
      };
      company_game_players: {
        Row: {
          id: string;
          session_id: string;
          profile_id: string;
          display_name: string;
          score: number;
          streak: number;
          correct_count: number;
          joined_at: string;
        };
        // Inscription et score : uniquement par join_company_game / submit_company_game_answer.
        Insert: never;
        Update: never;
        Relationships: never[];
      };
      company_game_answers: {
        Row: {
          id: string;
          session_id: string;
          player_id: string;
          question_id: string;
          // Types à choix seulement ; la saisie de tous les types est dans value.
          option_index: number | null;
          value: Json | null;
          // null : question sans bonne réponse (sondage, nuage de mots…).
          is_correct: boolean | null;
          points: number;
          response_ms: number;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: never[];
      };
    };
    Views: Record<string, never>;
    Functions: {
      company_game_now: { Args: Record<string, never>; Returns: string };
      join_company_game: { Args: { p_session_id: string }; Returns: string };
      start_company_game_question: { Args: { p_session_id: string; p_question_id: string }; Returns: undefined };
      extend_company_game_question: { Args: { p_session_id: string; p_seconds: number }; Returns: undefined };
      reveal_company_game_question: { Args: { p_session_id: string }; Returns: undefined };
      submit_company_game_answer: { Args: { p_session_id: string; p_question_id: string; p_answer: Json }; Returns: undefined };
      touch_learner_connection: {
        Args: Record<string, never>;
        Returns: string | null;
      };
      my_training_documents: {
        Args: Record<string, never>;
        Returns: { id: string; template_id: string; title: string; issued_at: string; intitule: string | null; date_debut: string; date_fin: string }[];
      };
      add_programme_version: {
        Args: { p_session_id: string; p_formation: Json; p_source: "creation" | "import" | "modification"; p_file_name?: string | null; p_activate?: boolean };
        Returns: string;
      };
      activate_programme_version: {
        Args: { p_version_id: string };
        Returns: undefined;
      };
      get_my_training_document: {
        Args: { p_document_id: string };
        Returns: { title: string; html: string }[];
      };
      get_impact_survey: { Args: { p_token: string }; Returns: Json };
      get_impact_survey_results: { Args: { p_token: string }; Returns: Json };
      submit_impact_survey: { Args: { p_token: string; p_first_name: string; p_last_name: string; p_answers: Json }; Returns: string };
      get_client_portal: {
        Args: { p_token: string };
        Returns: Json;
      };
      get_client_document: {
        Args: { p_token: string; p_document_id: string };
        Returns: { title: string; html: string; html_sha256: string; issued_at: string; requires_signature: boolean; signer_name: string | null; signed_at: string | null; signed_ip: string | null; signed_user_agent: string | null }[];
      };
      sign_client_document: {
        Args: { p_token: string; p_document_id: string };
        Returns: string;
      };
      sign_client_document_as: {
        Args: { p_token: string; p_document_id: string; p_prenom: string; p_nom: string; p_fonction: string };
        Returns: string;
      };
      my_attendance_slots: {
        Args: Record<string, never>;
        Returns: { slot_id: string; slot_date: string; start_time: string; end_time: string; intitule: string | null; signed_at: string | null }[];
      };
      sign_attendance: {
        Args: { p_slot_id: string };
        Returns: string;
      };
      my_next_training: {
        Args: { p_company_id?: string };
        Returns: {
          session_id: string; intitule: string | null; date_debut: string; date_fin: string;
          duree_heures: number | null; modalite: string | null; lieu: string | null; lien_connexion: string | null; formateur: string | null;
          premiere_date: string | null; premiere_heure_debut: string | null; premiere_heure_fin: string | null; nb_seances: number;
        }[];
      };
      mark_document_signed_offline: {
        Args: { p_document_id: string; p_signer_name: string; p_signed_on: string };
        Returns: string;
      };
      unmark_document_signed_offline: {
        Args: { p_document_id: string };
        Returns: undefined;
      };
      my_formateur_sessions: {
        Args: { p_session_id?: string };
        Returns: Database["public"]["Tables"]["training_sessions"]["Row"][];
      };
      sign_attendance_as_trainer: {
        Args: { p_slot_id: string };
        Returns: string;
      };
      get_document_for_signing: {
        Args: { p_token: string };
        Returns: { title: string; html: string; html_sha256: string; signer_name: string | null; signed_at: string | null }[];
      };
      sign_document: {
        Args: { p_token: string };
        Returns: string;
      };
      log_learning_time: {
        Args: { p_lesson_id: string; p_seconds: number };
        Returns: undefined;
      };
      trainee_activity: {
        Args: { p_profile_id: string; p_from: string; p_to: string };
        Returns: { activity_date: string; activite: string; seconds: number }[];
      };
      assign_formation_to_student: {
        Args: { p_template_id: string; p_student_id: string };
        Returns: string;
      };
      visitor_link_active: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      preview_formation_as_staff: {
        Args: { p_template_id: string };
        Returns: string;
      };
      create_template_from_instance: {
        Args: { p_instance_id: string; p_name: string; p_slug: string };
        Returns: string;
      };
      launch_certification_exam: {
        Args: { p_student_id: string };
        Returns: string;
      };
      submit_certification_exam: {
        Args: { p_answers: Json; p_slot_date: string; p_start_time: string };
        Returns: string;
      };
      admin_reset_student_stats: {
        Args: { p_student_id: string };
        Returns: { bucket: string; path: string }[];
      };
      admin_add_ai_credits: {
        Args: { p_user_id: string; p_amount: number };
        Returns: number;
      };
      can_manage_instance_access: {
        Args: { p_instance_id: string };
        Returns: boolean;
      };
      get_instance_lesson_outline: {
        Args: { p_instance_id: string };
        Returns: { id: string; section_id: string; slug: string; title: string; duration_minutes: number | null; order_index: number }[];
      };
      is_instance_lesson_locked: {
        Args: { p_lesson_id: string };
        Returns: boolean;
      };
    };
  };
}
