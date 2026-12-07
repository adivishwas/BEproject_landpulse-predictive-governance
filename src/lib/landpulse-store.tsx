import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  buildInitialProjects,
  DEMO_USERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_GRIEVANCES,
  INITIAL_MODEL_METRICS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SETTINGS,
  type AppSettings,
  type AuditLogEntry,
  type GrievanceRecord,
  type LandProject,
  type ModelMetrics,
  type NotificationItem,
  type UserProfile,
  type UserRole,
} from "./landpulse-data";
import {
  computeRiskAssessment,
  type LifecycleStage,
  type ProjectType,
} from "./risk-engine";

const STORAGE_KEY = "landpulse_ai_state_v1";

interface PersistedState {
  currentUserId: string | null;
  users: UserProfile[];
  projects: LandProject[];
  grievances: GrievanceRecord[];
  auditLogs: AuditLogEntry[];
  modelMetrics: ModelMetrics;
  settings: AppSettings;
  notifications: NotificationItem[];
}

export interface NewProjectInput {
  name: string;
  district: string;
  state: string;
  type: ProjectType;
  landAreaHectares: number;
  affectedFamilies: number;
  compensationDisbursed: number;
  activeLegalDisputes: number;
  documentationScore: number;
  stakeholderResponsiveness: number;
  lifecycleStage: LifecycleStage;
  lat: number;
  lng: number;
}

interface LandPulseContextValue {
  hydrated: boolean;
  currentUser: UserProfile | null;
  projects: LandProject[];
  grievances: GrievanceRecord[];
  auditLogs: AuditLogEntry[];
  modelMetrics: ModelMetrics;
  settings: AppSettings;
  notifications: NotificationItem[];
  login: (email: string, password: string) => { ok: boolean; error?: string };
  register: (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    district: string;
  }) => { ok: boolean; error?: string };
  demoLogin: (role: UserRole) => void;
  logout: () => void;
  updateProfile: (patch: Partial<Pick<UserProfile, "name" | "district" | "department" | "phone">>) => void;
  changePassword: (currentPassword: string, newPassword: string) => { ok: boolean; error?: string };
  addProject: (input: NewProjectInput) => LandProject;
  submitGrievance: (input: {
    projectId: string;
    category: GrievanceRecord["category"];
    description: string;
  }) => GrievanceRecord;
  logAudit: (entry: Omit<AuditLogEntry, "id" | "timestamp" | "actorName" | "actorRole">) => void;
  retrainModel: (fileName: string, extraRows: number) => ModelMetrics;
  updateSettings: (patch: Partial<AppSettings>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const LandPulseContext = createContext<LandPulseContextValue | null>(null);

function makeDefaultState(): PersistedState {
  return {
    currentUserId: null,
    users: [DEMO_USERS.admin, DEMO_USERS.officer, DEMO_USERS.public],
    projects: buildInitialProjects(),
    grievances: INITIAL_GRIEVANCES,
    auditLogs: INITIAL_AUDIT_LOGS,
    modelMetrics: INITIAL_MODEL_METRICS,
    settings: INITIAL_SETTINGS,
    notifications: INITIAL_NOTIFICATIONS,
  };
}

function formatNow(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export function LandPulseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => makeDefaultState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        setState((prev) => ({
          ...prev,
          ...parsed,
          settings: { ...prev.settings, ...(parsed.settings ?? {}) },
        }));
      }
    } catch {
      // Ignore malformed storage and keep defaults
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota unavailable
    }
  }, [state, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    if (state.settings.darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [state.settings.darkMode, hydrated]);

  const currentUser =
    state.users.find((u) => u.id === state.currentUserId) ?? null;

  const login: LandPulseContextValue["login"] = (email, password) => {
    const normalized = email.trim().toLowerCase();
    const found = state.users.find(
      (u) => u.email.toLowerCase() === normalized && u.passwordHash === password,
    );
    if (!found) {
      return { ok: false, error: "Invalid email or password. Try a Quick Demo Login below." };
    }
    setState((prev) => ({ ...prev, currentUserId: found.id }));
    return { ok: true };
  };

  const register: LandPulseContextValue["register"] = (input) => {
    const normalized = input.email.trim().toLowerCase();
    if (state.users.some((u) => u.email.toLowerCase() === normalized)) {
      return { ok: false, error: "An account with this email already exists." };
    }
    const parts = input.name.trim().split(/\s+/);
    const initials = parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "LP";
    const newUser: UserProfile = {
      id: `USR-${Date.now()}`,
      name: input.name.trim(),
      email: normalized,
      role: input.role,
      district: input.district.trim() || "Pune",
      department:
        input.role === "admin"
          ? "State Infrastructure Analytics & ML Ops"
          : input.role === "officer"
            ? "District Collectorate & LAO"
            : "Affected Landowner / Citizen Portal",
      phone: "+91 98000 00000",
      initials,
      passwordHash: input.password,
    };
    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      currentUserId: newUser.id,
    }));
    return { ok: true };
  };

  const demoLogin = (role: UserRole) => {
    const target = state.users.find((u) => u.role === role) ?? DEMO_USERS[role];
    setState((prev) => ({ ...prev, currentUserId: target.id }));
  };

  const logout = () => {
    setState((prev) => ({ ...prev, currentUserId: null }));
  };

  const updateProfile: LandPulseContextValue["updateProfile"] = (patch) => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => {
        if (u.id !== currentUser.id) return u;
        const nextName = patch.name?.trim() || u.name;
        const initials = nextName
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() ?? "")
          .join("") || u.initials;
        return { ...u, ...patch, name: nextName, initials };
      }),
    }));
  };

  const changePassword: LandPulseContextValue["changePassword"] = (
    currentPassword,
    newPassword,
  ) => {
    if (!currentUser) return { ok: false, error: "Not signed in." };
    if (currentUser.passwordHash !== currentPassword) {
      return { ok: false, error: "Current password does not match." };
    }
    if (newPassword.length < 6) {
      return { ok: false, error: "New password must be at least 6 characters." };
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, passwordHash: newPassword } : u,
      ),
    }));
    return { ok: true };
  };

  const addProject: LandPulseContextValue["addProject"] = (input) => {
    const calc = computeRiskAssessment(input, {
      low: state.settings.lowRiskThreshold,
      high: state.settings.highRiskThreshold,
    });
    const nextNum = String(state.projects.length + 1).padStart(3, "0");
    const newProj: LandProject = {
      id: `LP-IN-${nextNum}`,
      ...input,
      riskScore: calc.riskScore,
      delayProbability: calc.delayProbability,
      predictedDelayMonths: calc.predictedDelayMonths,
      rehabProgress: Math.min(100, Math.round(input.compensationDisbursed * 1.02)),
      lastUpdated: formatNow().slice(0, 10),
    };
    const audit: AuditLogEntry = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: formatNow(),
      actorName: currentUser?.name ?? "System",
      actorRole: currentUser?.role ?? "officer",
      actionType: "Assessment",
      target: newProj.name,
      summary: `Added project assessment (${newProj.district}); computed Risk Score ${newProj.riskScore}/100.`,
      riskDelta: `${calc.category} Risk`,
    };
    setState((prev) => ({
      ...prev,
      projects: [newProj, ...prev.projects],
      auditLogs: [audit, ...prev.auditLogs],
      notifications:
        calc.category === "High"
          ? [
              {
                id: `NTF-${Date.now()}`,
                title: `High Risk Project Added: ${newProj.name}`,
                message: `Score ${newProj.riskScore}/100 with ${newProj.activeLegalDisputes} active disputes in ${newProj.district}.`,
                projectId: newProj.id,
                severity: "high",
                timestamp: "Just now",
                read: false,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
    }));
    return newProj;
  };

  const submitGrievance: LandPulseContextValue["submitGrievance"] = (input) => {
    const project = state.projects.find((p) => p.id === input.projectId);
    const record: GrievanceRecord = {
      id: `GRV-2026-${Math.floor(200 + (Date.now() % 799))}`,
      projectId: input.projectId,
      projectName: project?.name ?? input.projectId,
      citizenName: currentUser?.name ?? "Citizen",
      citizenEmail: currentUser?.email ?? "citizen@landpulse.in",
      district: project?.district ?? currentUser?.district ?? "Nashik",
      category: input.category,
      description: input.description.trim(),
      status: "Pending",
      submittedAt: formatNow().slice(0, 10),
    };
    const audit: AuditLogEntry = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: formatNow(),
      actorName: record.citizenName,
      actorRole: currentUser?.role ?? "public",
      actionType: "Grievance",
      target: record.projectName,
      summary: `Submitted ${record.category} grievance (${record.id}).`,
      riskDelta: "Pending",
    };
    setState((prev) => ({
      ...prev,
      grievances: [record, ...prev.grievances],
      auditLogs: [audit, ...prev.auditLogs],
    }));
    return record;
  };

  const logAudit: LandPulseContextValue["logAudit"] = (entry) => {
    const record: AuditLogEntry = {
      ...entry,
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: formatNow(),
      actorName: currentUser?.name ?? "System",
      actorRole: currentUser?.role ?? "admin",
    };
    setState((prev) => ({ ...prev, auditLogs: [record, ...prev.auditLogs] }));
  };

  const retrainModel: LandPulseContextValue["retrainModel"] = (fileName, extraRows) => {
    const prevAcc = state.modelMetrics.accuracy;
    const nextAcc = Number(Math.min(97.8, prevAcc + 0.4).toFixed(1));
    const nextF1 = Number(Math.min(0.96, state.modelMetrics.f1Score + 0.01).toFixed(2));
    const nextAuc = Number(Math.min(0.98, state.modelMetrics.rocAuc + 0.01).toFixed(2));
    const verNum = Number(state.modelMetrics.version.split("v")[1] ?? "3.4");
    const updated: ModelMetrics = {
      version: `XGBoost-SHAP v${(verNum + 0.1).toFixed(1)}`,
      accuracy: nextAcc,
      f1Score: nextF1,
      rocAuc: nextAuc,
      lastTrainedAt: `${formatNow()} UTC`,
      trainingRows: state.modelMetrics.trainingRows + extraRows,
    };
    const audit: AuditLogEntry = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: formatNow(),
      actorName: currentUser?.name ?? "Admin",
      actorRole: currentUser?.role ?? "admin",
      actionType: "Model Retrain",
      target: updated.version,
      summary: `Ingested ${fileName} (+${extraRows} rows). Accuracy ${prevAcc}% -> ${nextAcc}%, ROC-AUC ${nextAuc}.`,
      riskDelta: `+${(nextAcc - prevAcc).toFixed(1)}% Acc`,
    };
    setState((prev) => ({
      ...prev,
      modelMetrics: updated,
      auditLogs: [audit, ...prev.auditLogs],
    }));
    return updated;
  };

  const updateSettings: LandPulseContextValue["updateSettings"] = (patch) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n,
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  return (
    <LandPulseContext.Provider
      value={{
        hydrated,
        currentUser,
        projects: state.projects,
        grievances: state.grievances,
        auditLogs: state.auditLogs,
        modelMetrics: state.modelMetrics,
        settings: state.settings,
        notifications: state.notifications,
        login,
        register,
        demoLogin,
        logout,
        updateProfile,
        changePassword,
        addProject,
        submitGrievance,
        logAudit,
        retrainModel,
        updateSettings,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </LandPulseContext.Provider>
  );
}

export function useLandPulse() {
  const ctx = useContext(LandPulseContext);
  if (!ctx) throw new Error("useLandPulse must be used within LandPulseProvider");
  return ctx;
}