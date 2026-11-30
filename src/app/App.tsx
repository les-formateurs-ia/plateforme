import { lazy, Suspense, type ReactElement } from "react";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router";
import { ThemeProvider, useTh } from "@/app/theme/theme";
import { AuthProvider, useAuth } from "@/app/state/auth-context";
import { isStaff, isAdmin } from "@/app/lib/permissions";
import { ProfileProvider } from "@/app/state/profile-context";
import { ImpersonationProvider } from "@/app/state/impersonation-context";
import { BulkGenerationProvider } from "@/app/state/bulk-generation-context";
import { Toaster } from "@/app/components/ui/sonner";
import { Background } from "@/app/components/common/Background";
import { MainLayout } from "@/app/components/layout/MainLayout";
import { LoginPage } from "@/app/pages/auth/LoginPage";
import { SignupPage } from "@/app/pages/auth/SignupPage";
import { SetPasswordPage } from "@/app/pages/auth/SetPasswordPage";
import { PASSWORD_SETUP_PATH } from "@/app/lib/passwordSetup";
import { LessonPage } from "@/app/pages/LessonPage";
import { AccessGate, LearnerPresence } from "@/app/components/layout/LearnerAccess";
import { DashboardPage } from "@/app/pages/dashboard/DashboardPage";
import { LessonsPage } from "@/app/pages/lessons/LessonsPage";
import { CertificationPage } from "@/app/pages/certification/CertificationPage";
import { CertificationExamPage } from "@/app/pages/certification/CertificationExamPage";
import { CertificationExamHome } from "@/app/pages/certification/CertificationExamHome";
import { AdminCertificationAnswersPage } from "@/app/pages/admin/AdminCertificationAnswersPage";
import { AdminStudioContenuPage } from "@/app/pages/admin/AdminStudioContenuPage";
import { CertificationProvider, useCertification } from "@/app/state/certification-context";
import { MissionSubmittedPage } from "@/app/pages/lessons/MissionSubmittedPage";
import { StudioPage } from "@/app/pages/studio/StudioPage";
import { StudioImagesPage } from "@/app/pages/studio/StudioImagesPage";
import { StudioVideosPage } from "@/app/pages/studio/StudioVideosPage";
import { StudioMusicPage } from "@/app/pages/studio/StudioMusicPage";
import { StudioTalkingHeadPage } from "@/app/pages/studio/StudioTalkingHeadPage";
import { StudioTextToSpeechPage } from "@/app/pages/studio/StudioTextToSpeechPage";
import { StudioDoublagePage } from "@/app/pages/studio/StudioDoublagePage";
import { StudioToolPage } from "@/app/pages/studio/StudioToolPage";
import { StudioChatPage } from "@/app/pages/studio/StudioChatPage";
import { AiBudgetGate } from "@/app/components/common/AiBudgetGate";
import { HubPage } from "@/app/pages/hub/HubPage";
import { HubCategoryPage } from "@/app/pages/hub/HubCategoryPage";
import { AstucesPage } from "@/app/pages/astuces/AstucesPage";
import { AstucesCasPage } from "@/app/pages/astuces/AstucesCasPage";
import { AstucesBriquePage } from "@/app/pages/astuces/AstucesBriquePage";
import { AstucesBuilderPage } from "@/app/pages/astuces/AstucesBuilderPage";
import { AstucesOutilPage } from "@/app/pages/astuces/AstucesOutilPage";
import { AstucesArticlePage } from "@/app/pages/astuces/AstucesArticlePage";
import { AgentPage } from "@/app/pages/agent/AgentPage";
import { PromptSessionsPage } from "@/app/pages/practice/PromptSessionsPage";
import { PromptExercisePage } from "@/app/pages/practice/PromptExercisePage";
import { MediaExerciseSessionsPage } from "@/app/pages/practice/MediaExerciseSessionsPage";
import { MediaExercisePage } from "@/app/pages/practice/MediaExercisePage";
import { HtmlExerciseSessionsPage } from "@/app/pages/practice/HtmlExerciseSessionsPage";
import { HtmlExercisePage } from "@/app/pages/practice/HtmlExercisePage";
import { PracticePage2 } from "@/app/pages/practice2/PracticePage2";
import { BattleGroundPage } from "@/app/pages/practice2/BattleGroundPage";
import { ReversePromptingPage } from "@/app/pages/practice2/ReversePromptingPage";
import { AiDetectionPage } from "@/app/pages/practice2/AiDetectionPage";
import { AdminAiDetectionGalleryPage } from "@/app/pages/admin/AdminAiDetectionGalleryPage";
import { CalendarPage } from "@/app/pages/calendar/CalendarPage";
import { ProfilePage } from "@/app/pages/profile/ProfilePage";
import { AdminCoursesPage } from "@/app/pages/admin/AdminCoursesPage";
import { AdminCourseEditorPage } from "@/app/pages/admin/AdminCourseEditorPage";
import { AdminLessonEditorPage } from "@/app/pages/admin/AdminLessonEditorPage";
import { AdminFormationPreviewPage } from "@/app/pages/admin/AdminFormationPreviewPage";
import { AdminPlanningPage } from "@/app/pages/admin/AdminPlanningPage";
import { AdminStudentDetailPage } from "@/app/pages/admin/AdminStudentDetailPage";
import { AdminFormateurDetailPage } from "@/app/pages/admin/AdminFormateurDetailPage";
import { AdminAvailabilityPage } from "@/app/pages/admin/AdminAvailabilityPage";
import { AdminTrashPage } from "@/app/pages/admin/AdminTrashPage";
import { AdminIncidentsPage } from "@/app/pages/admin/AdminIncidentsPage";
import { AdminDocumentsPage } from "@/app/pages/admin/AdminDocumentsPage";
import { StaffHomePage } from "@/app/pages/equipe/StaffHomePage";
import { SessionsPage } from "@/app/pages/equipe/SessionsPage";
import { ClientsPage } from "@/app/pages/equipe/ClientsPage";
import { AdminSessionDetailPage } from "@/app/pages/admin/AdminSessionDetailPage";
import { SessionMessagesPage } from "@/app/pages/admin/SessionMessagesPage";
import { SignDocumentPage } from "@/app/pages/SignDocumentPage";
import { ClientPortalPage } from "@/app/pages/ClientPortalPage";
import { LearnerAccessPage, VisitorAccessPage } from "@/app/pages/LearnerAccessPage";
import { NotForVisitor, VisitorTrialDialog } from "@/app/components/common/Visitor";
import { VISITOR_PATH } from "@/app/lib/visitor";
import { AdminVisitorLinksPage } from "@/app/pages/admin/AdminVisitorLinksPage";
import { ImpactSurveyPage } from "@/app/pages/ImpactSurveyPage";
import { ImpactResultsPage } from "@/app/pages/ImpactResultsPage";
import { ProspectsPage } from "@/app/pages/prospects/ProspectsPage";
import { CompanyDetailPage } from "@/app/pages/entreprise/CompanyDetailPage";
import { CompanyStudentHomePage } from "@/app/pages/entreprise/CompanyStudentHomePage";
import { CompanyPreviewPage } from "@/app/pages/entreprise/CompanyPreviewPage";
import { CompanyPositioningTestPage } from "@/app/pages/entreprise/CompanyPositioningTestPage";
import { CompanyHtmlExercisePage } from "@/app/pages/entreprise/CompanyHtmlExercisePage";
import { CompanySatisfactionTestPage } from "@/app/pages/entreprise/CompanySatisfactionTestPage";
import { CompanyWelcomePage } from "@/app/pages/entreprise/CompanyWelcomePage";
import { GameHostPage } from "@/app/pages/jeux/GameHostPage";
import { GameScreenPage } from "@/app/pages/jeux/GameScreenPage";
import { GamePlayPage } from "@/app/pages/jeux/GamePlayPage";

// Aperçu local des Playgrounds natifs (développement uniquement).
const PlaygroundDevPreview = lazy(() => import("@/app/playgrounds/PlaygroundDevPreview"));

function LoadingScreen() {
  const th = useTh();
  return (
    <div className="relative min-h-dvh flex items-center justify-center" style={{ background: th.bg }}>
      <Background />
      <div className="relative z-10 text-sm" style={{ color: th.fg3 }}>Chargement…</div>
    </div>
  );
}

// Accès à l'app : session valide + onboarding terminé, sinon renvoie vers /login ou /signup.
// On attend que le profil soit chargé avant de décider quoi que ce soit sur mustOnboard —
// sinon sa valeur par défaut (true) provoque un aller-retour visible vers /signup au
// rechargement d'une page profonde (ex: /lessons, /lesson/:id).
function RequireAuth({ children }: { children: ReactElement }) {
  const { status, companyId, mustOnboard, profileLoading } = useAuth();
  if (status === "loading") return <LoadingScreen />;
  if (status === "unauthenticated") return <Navigate to="/login" replace />;
  if (profileLoading) return <LoadingScreen />;
  // Un collaborateur entreprise (invité par send-company-invite) définit son
  // mot de passe sur /entreprise/welcome, pas l'onboarding CPF de /signup.
  if (mustOnboard) return <Navigate to={companyId ? "/entreprise/welcome" : "/signup"} replace />;
  return children;
}

// /login : inutile si déjà connecté et onboardé.
function RedirectIfAuthenticated({ children }: { children: ReactElement }) {
  const { status, mustOnboard, profileLoading } = useAuth();
  if (status === "loading") return <LoadingScreen />;
  if (status === "authenticated" && profileLoading) return <LoadingScreen />;
  if (status === "authenticated" && !mustOnboard) return <Navigate to="/" replace />;
  return children;
}

// /signup : reste accessible tant que l'onboarding n'est pas terminé (reprise possible),
// mais inutile si le compte est déjà complet.
function SignupGuard({ children }: { children: ReactElement }) {
  const { status, mustOnboard, profileLoading } = useAuth();
  if (status === "loading") return <LoadingScreen />;
  if (status === "authenticated" && profileLoading) return <LoadingScreen />;
  if (status === "authenticated" && !mustOnboard) return <Navigate to="/" replace />;
  return children;
}

// /entreprise/welcome : suite du lien d'invitation entreprise — reste
// accessible tant que le mot de passe n'a pas été défini (must_onboard),
// inutile sinon. Miroir de SignupGuard, côté entreprise.
function CompanyWelcomeGuard({ children }: { children: ReactElement }) {
  const { status, mustOnboard, profileLoading } = useAuth();
  if (status === "loading") return <LoadingScreen />;
  if (status === "unauthenticated") return <Navigate to="/login" replace />;
  if (profileLoading) return <LoadingScreen />;
  if (!mustOnboard) return <Navigate to="/" replace />;
  return children;
}

// Pages élève entreprise (test de positionnement, exercice HTML, test de
// satisfaction) : réservées à un profil rattaché à une entreprise, OU au
// staff qui prévisualise l'espace d'une entreprise (voir CompanyPreviewPage
// et CompanyStudentHome — sans companyId sur son propre profil, le staff est
// alors traité comme "en aperçu", réponses non enregistrées).
function RequireCompanyStudent({ children }: { children: ReactElement }) {
  const { role, companyId } = useAuth();
  if (role === null) return <LoadingScreen />;
  if (!companyId && !isStaff(role)) return <Navigate to="/" replace />;
  return children;
}

// Zone admin/formateur : le rôle n'est connu qu'une fois le profil chargé
// (juste après RequireAuth), donc on affiche un loader tant qu'il vaut encore
// null plutôt que de rediriger par erreur pendant ce court instant.
function RequireStaff({ children }: { children: ReactElement }) {
  const { role } = useAuth();
  if (role === null) return <LoadingScreen />;
  if (!isStaff(role)) return <Navigate to="/" replace />;
  return children;
}

// /admin/* : réservé à l'admin. Le formateur, bien que "staff", est
// désormais redirigé vers son équivalent sous /formateur/*.
function RequireAdmin({ children }: { children: ReactElement }) {
  const { role } = useAuth();
  if (role === null) return <LoadingScreen />;
  if (role === "formateur") return <Navigate to="/formateur/courses" replace />;
  if (!isAdmin(role)) return <Navigate to="/" replace />;
  return children;
}

// /formateur/* : réservé au formateur (même pages qu'/admin/*, sauf la
// corbeille et les actions déjà limitées à l'admin dans ces pages).
function RequireFormateur({ children }: { children: ReactElement }) {
  const { role } = useAuth();
  if (role === null) return <LoadingScreen />;
  if (role === "admin") return <Navigate to="/admin/courses" replace />;
  if (role !== "formateur") return <Navigate to="/" replace />;
  return children;
}

// "/" : l'équipe arrive sur son tableau de bord (/pilotage), un élève (CPF
// ou entreprise) sur le sien (/dashboard).
function RootGate() {
  const { role } = useAuth();
  if (role === null) return <LoadingScreen />;
  return <Navigate to={isStaff(role) ? "/pilotage" : "/dashboard"} replace />;
}

// Anciennes adresses de l'équipe (espaces Formations et Entreprise) : elles
// restent valables dans les favoris et les liens déjà partagés.
function LegacyRedirect({ to }: { to: (p: Record<string, string | undefined>) => string }) {
  const params = useParams();
  return <Navigate to={to(params)} replace />;
}

// "/dashboard" (sous MainLayout) : tableau de bord élève — entreprise ou CPF
// selon le profil. Jamais atteint par le staff (RootGate l'intercepte avant).
function DashboardRoute() {
  const { companyId } = useAuth();
  const { loading, examMode } = useCertification();
  if (companyId) return <CompanyStudentHomePage />;
  if (loading) return <LoadingScreen />;
  // Épreuve écrite de certification en cours : l'accueil devient l'épreuve.
  return examMode ? <CertificationExamHome /> : <DashboardPage />;
}

// Leçons (hors MainLayout) : fermées pendant l'épreuve de certification.
function ExamLock({ children }: { children: ReactElement }) {
  const { loading, examMode } = useCertification();
  if (loading) return <LoadingScreen />;
  if (examMode) return <Navigate to="/dashboard" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<RedirectIfAuthenticated><LoginPage /></RedirectIfAuthenticated>} />
      <Route path="/signup" element={<SignupGuard><SignupPage /></SignupGuard>} />
      <Route path="/entreprise/welcome" element={<CompanyWelcomeGuard><CompanyWelcomePage /></CompanyWelcomeGuard>} />
      {/* Public : le jeton du lien fait foi, pas la session (cf. SetPasswordPage). */}
      <Route path={PASSWORD_SETUP_PATH} element={<SetPasswordPage />} />
      <Route path="/signer/:token" element={<SignDocumentPage />} />
      <Route path="/espace-client/:token" element={<ClientPortalPage />} />
      <Route path="/acces/:token" element={<LearnerAccessPage />} />
      <Route path={`${VISITOR_PATH}/:token`} element={<VisitorAccessPage />} />
      <Route path="/evaluation/resultats/:token" element={<ImpactResultsPage />} />
      <Route path="/evaluation/:token" element={<ImpactSurveyPage />} />
      <Route path="/" element={<RequireAuth><RootGate /></RequireAuth>} />
      <Route element={<RequireAuth><MainLayout /></RequireAuth>}>
        <Route path="dashboard" element={<DashboardRoute />} />
        <Route path="lessons" element={<LessonsPage />} />
        <Route path="certification" element={<NotForVisitor feature="certification"><CertificationPage /></NotForVisitor>} />
        <Route path="certification/ecrit" element={<NotForVisitor feature="certification"><CertificationExamPage /></NotForVisitor>} />
        <Route path="practice" element={<PracticePage2 />} />
        <Route path="practice/prompts" element={<NotForVisitor feature="practice" backTo="/practice" backLabel="Exercices"><PromptSessionsPage /></NotForVisitor>} />
        <Route path="practice/prompts/:sessionId" element={<NotForVisitor feature="practice" backTo="/practice" backLabel="Exercices"><PromptExercisePage /></NotForVisitor>} />
        <Route path="practice/media" element={<NotForVisitor feature="practice" backTo="/practice" backLabel="Exercices"><MediaExerciseSessionsPage /></NotForVisitor>} />
        <Route path="practice/media/:sessionId" element={<NotForVisitor feature="practice" backTo="/practice" backLabel="Exercices"><MediaExercisePage /></NotForVisitor>} />
        <Route path="practice/html" element={<RequireAdmin><HtmlExerciseSessionsPage /></RequireAdmin>} />
        <Route path="practice/html/:sessionId" element={<RequireAdmin><HtmlExercisePage /></RequireAdmin>} />
        <Route path="practice/battle-ground" element={<BattleGroundPage />} />
        <Route path="practice/reverse-prompting" element={<NotForVisitor feature="practice" backTo="/practice" backLabel="Exercices"><AiBudgetGate><ReversePromptingPage /></AiBudgetGate></NotForVisitor>} />
        <Route path="practice/ai-detection" element={<RequireAdmin><AiDetectionPage /></RequireAdmin>} />
        <Route path="studio" element={<StudioPage />} />
        <Route path="studio/chatgpt" element={<StudioChatPage key="openai" provider="openai" />} />
        <Route path="studio/gemini" element={<StudioChatPage key="gemini" provider="gemini" />} />
        <Route path="studio/claude" element={<StudioChatPage key="anthropic" provider="anthropic" />} />
        <Route path="studio/images" element={<AiBudgetGate><StudioImagesPage /></AiBudgetGate>} />
        <Route path="studio/videos" element={<AiBudgetGate><StudioVideosPage /></AiBudgetGate>} />
        <Route path="studio/musiques" element={<AiBudgetGate><StudioMusicPage /></AiBudgetGate>} />
        <Route path="studio/talking-head" element={<AiBudgetGate><StudioTalkingHeadPage /></AiBudgetGate>} />
        <Route path="studio/text-to-speech" element={<AiBudgetGate><StudioTextToSpeechPage /></AiBudgetGate>} />
        <Route path="studio/doublage" element={<AiBudgetGate><StudioDoublagePage /></AiBudgetGate>} />
        <Route path="studio/:tool" element={<StudioToolPage />} />
        <Route path="hub" element={<HubPage />} />
        <Route path="hub/:category" element={<HubCategoryPage />} />
        <Route path="astuces" element={<AstucesPage />} />
        <Route path="astuces/cas/:casId" element={<AstucesCasPage />} />
        <Route path="astuces/outils/:outilId" element={<AstucesOutilPage />} />
        <Route path="astuces/outils/:outilId/:articleId" element={<AstucesArticlePage />} />
        <Route path="astuces/:domain/briques/:briqueId" element={<NotForVisitor feature="briques" backTo="/astuces" backLabel="Guide IA"><AstucesBriquePage /></NotForVisitor>} />
        <Route path="astuces/:domain/constructeur" element={<NotForVisitor feature="builder" backTo="/astuces" backLabel="Guide IA"><AstucesBuilderPage /></NotForVisitor>} />
        <Route path="astuces/*" element={<Navigate to="/astuces" replace />} />
        <Route path="agent" element={<AgentPage />} />
        <Route path="agent/:conversationId" element={<AgentPage />} />
        <Route path="calendar" element={<NotForVisitor feature="calendar"><CalendarPage /></NotForVisitor>} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="admin/courses" element={<RequireAdmin><AdminCoursesPage /></RequireAdmin>} />
        <Route path="admin/courses/trash" element={<RequireAdmin><AdminTrashPage /></RequireAdmin>} />
        <Route path="admin/courses/new" element={<RequireAdmin><AdminCourseEditorPage /></RequireAdmin>} />
        <Route path="admin/courses/:courseId" element={<RequireAdmin><AdminCourseEditorPage /></RequireAdmin>} />
        <Route path="admin/courses/:courseId/lessons/new" element={<RequireAdmin><AdminLessonEditorPage /></RequireAdmin>} />
        <Route path="admin/courses/:courseId/lessons/:lessonId" element={<RequireAdmin><AdminLessonEditorPage /></RequireAdmin>} />
        <Route path="admin/instances/:instanceId" element={<RequireAdmin><AdminCourseEditorPage /></RequireAdmin>} />
        <Route path="admin/instances/:instanceId/preview" element={<RequireAdmin><AdminFormationPreviewPage /></RequireAdmin>} />
        <Route path="admin/instances/:instanceId/lessons/new" element={<RequireAdmin><AdminLessonEditorPage /></RequireAdmin>} />
        <Route path="admin/instances/:instanceId/lessons/:lessonId" element={<RequireAdmin><AdminLessonEditorPage /></RequireAdmin>} />
        <Route path="admin/planning" element={<RequireAdmin><AdminPlanningPage /></RequireAdmin>} />
        <Route path="admin/planning/students/:studentId" element={<RequireAdmin><AdminStudentDetailPage /></RequireAdmin>} />
        <Route path="admin/planning/students/:studentId/certification" element={<RequireAdmin><AdminCertificationAnswersPage /></RequireAdmin>} />
        <Route path="admin/planning/formateurs/:formateurId" element={<RequireAdmin><AdminFormateurDetailPage /></RequireAdmin>} />
        <Route path="admin/incidents" element={<RequireAdmin><AdminIncidentsPage /></RequireAdmin>} />
        <Route path="admin/studio-contenu" element={<RequireAdmin><AdminStudioContenuPage /></RequireAdmin>} />
        <Route path="pilotage" element={<RequireStaff><StaffHomePage /></RequireStaff>} />
        <Route path="sessions" element={<RequireStaff><SessionsPage /></RequireStaff>} />
        <Route path="sessions/modeles" element={<RequireAdmin><AdminDocumentsPage /></RequireAdmin>} />
        <Route path="sessions/:sessionId" element={<RequireStaff><AdminSessionDetailPage /></RequireStaff>} />
        <Route path="sessions/:sessionId/echanges" element={<RequireStaff><SessionMessagesPage /></RequireStaff>} />
        <Route path="clients" element={<RequireStaff><ClientsPage /></RequireStaff>} />
        <Route path="clients/entreprises/:companyId" element={<RequireStaff><CompanyDetailPage /></RequireStaff>} />
        <Route path="clients/entreprises/:companyId/preview" element={<RequireStaff><CompanyPreviewPage /></RequireStaff>} />
        <Route path="clients/entreprises/:companyId/jeux/:sessionId" element={<RequireStaff><GameHostPage /></RequireStaff>} />
        <Route path="formations" element={<Navigate to="/sessions" replace />} />
        <Route path="formations/sessions/:sessionId" element={<LegacyRedirect to={(p) => `/sessions/${p.sessionId}`} />} />
        <Route path="formations/modeles" element={<Navigate to="/sessions/modeles" replace />} />
        <Route path="admin/documents" element={<Navigate to="/sessions/modeles" replace />} />
        <Route path="admin/sessions" element={<Navigate to="/sessions" replace />} />
        {/* Ancienne liste "Demandes IA", remplacée par l'espace Prospects. */}
        <Route path="admin/project-advisor-leads" element={<Navigate to="/prospects" replace />} />
        <Route path="prospects" element={<RequireAdmin><ProspectsPage /></RequireAdmin>} />
        <Route path="admin/visiteurs" element={<RequireAdmin><AdminVisitorLinksPage /></RequireAdmin>} />

        <Route path="formateur/courses" element={<RequireFormateur><AdminCoursesPage /></RequireFormateur>} />
        <Route path="formateur/courses/new" element={<RequireFormateur><AdminCourseEditorPage /></RequireFormateur>} />
        <Route path="formateur/courses/:courseId" element={<RequireFormateur><AdminCourseEditorPage /></RequireFormateur>} />
        <Route path="formateur/courses/:courseId/lessons/new" element={<RequireFormateur><AdminLessonEditorPage /></RequireFormateur>} />
        <Route path="formateur/courses/:courseId/lessons/:lessonId" element={<RequireFormateur><AdminLessonEditorPage /></RequireFormateur>} />
        <Route path="formateur/instances/:instanceId" element={<RequireFormateur><AdminCourseEditorPage /></RequireFormateur>} />
        <Route path="formateur/instances/:instanceId/preview" element={<RequireFormateur><AdminFormationPreviewPage /></RequireFormateur>} />
        <Route path="formateur/instances/:instanceId/lessons/new" element={<RequireFormateur><AdminLessonEditorPage /></RequireFormateur>} />
        <Route path="formateur/instances/:instanceId/lessons/:lessonId" element={<RequireFormateur><AdminLessonEditorPage /></RequireFormateur>} />
        <Route path="formateur/planning" element={<RequireFormateur><AdminPlanningPage /></RequireFormateur>} />
        <Route path="formateur/planning/students/:studentId" element={<RequireFormateur><AdminStudentDetailPage /></RequireFormateur>} />

        <Route path="planning" element={<RequireStaff><AdminAvailabilityPage /></RequireStaff>} />
        <Route path="admin/ai-detection-gallery" element={<RequireStaff><AdminAiDetectionGalleryPage /></RequireStaff>} />

        <Route path="entreprise" element={<Navigate to="/clients?type=entreprise" replace />} />
        <Route path="entreprise/:companyId" element={<LegacyRedirect to={(p) => `/clients/entreprises/${p.companyId}`} />} />
        <Route path="entreprise/:companyId/preview" element={<LegacyRedirect to={(p) => `/clients/entreprises/${p.companyId}/preview`} />} />
        <Route path="entreprise/positioning/:testId" element={<RequireCompanyStudent><CompanyPositioningTestPage /></RequireCompanyStudent>} />
        <Route path="entreprise/html/:exerciseId" element={<RequireCompanyStudent><CompanyHtmlExercisePage /></RequireCompanyStudent>} />
        <Route path="entreprise/satisfaction/:testId" element={<RequireCompanyStudent><CompanySatisfactionTestPage /></RequireCompanyStudent>} />
      </Route>
      {/* Jeux en direct, plein écran : projection (formateur) et écran du collaborateur. */}
      <Route path="/jeux/ecran/:sessionId" element={<RequireAuth><RequireStaff><GameScreenPage /></RequireStaff></RequireAuth>} />
      <Route path="/jeux/:sessionId" element={<RequireAuth><RequireCompanyStudent><GamePlayPage /></RequireCompanyStudent></RequireAuth>} />
      <Route path="/lesson/:lessonId" element={<RequireAuth><AccessGate redirectTo="/dashboard"><ExamLock><LessonPage /></ExamLock></AccessGate></RequireAuth>} />
      <Route path="/lesson/:lessonId/mission-envoyee" element={<RequireAuth><AccessGate redirectTo="/dashboard"><ExamLock><MissionSubmittedPage /></ExamLock></AccessGate></RequireAuth>} />
      {import.meta.env.DEV && (
        <Route path="/__playground/:id" element={<Suspense fallback={null}><PlaygroundDevPreview /></Suspense>} />
      )}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <ImpersonationProvider>
          <ProfileProvider>
            <BulkGenerationProvider>
              <CertificationProvider>
                <BrowserRouter>
                  <LearnerPresence />
                  <VisitorTrialDialog />
                  <AppRoutes />
                </BrowserRouter>
              </CertificationProvider>
              <Toaster />
            </BulkGenerationProvider>
          </ProfileProvider>
        </ImpersonationProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}
