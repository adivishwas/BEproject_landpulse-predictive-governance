import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  api,
  ApiError,
  clearStoredToken,
  getStoredToken,
  mapUserFromApi,
  setOnUnauthorized,
  setStoredToken,
  type ProjectCreatePayload,
  type RetrainResponse,
} from "./api";
import {
  DEMO_USERS,
  INITIAL_MODEL_METRICS,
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

const SETTINGS_STORAGE_KEY = "landpulse_ui_settings_v1";

const DEMO_PASSWORDS: Record<UserRole, string> = {
  admin: "Admin@123",
  officer: "Officer@123",
  public: "Public@123",
};

interface AuthActionResult {
  ok: boolean;
  error?: string;
}

interface LandPulseContextValue {
  hydrated: boolean;
  currentUser: UserProfile | null;
  projects: LandProject[];
  projectsLoading: boolean;
  grievances: GrievanceRecord[];
  grievancesLoading: boolean;
  auditLogs: AuditLogEntry[];
  auditLogsLoading: boolean;
  modelMetrics: ModelMetrics;
  settings: AppSettings;
  notifications: NotificationItem[];
  login: (email: string, password: string) => Promise<AuthActionResult>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
    district: string;
  }) => Promise<AuthActionResult>;
  demoLogin: (role: UserRole) => Promise<AuthActionResult>;
  logout: () => void;
  updateProfile: (patch: {
    name?: string;
    district?: string;
    department?: string;
    designation?: string;
    phone?: string;
  }) => Promise<AuthActionResult>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthActionResult>;
  addProject: (input: ProjectCreatePayload) => Promise<LandProject>;
  submitGrievance: (input: {
    projectId: number | null;
    category: string;
    title: string;
    description: string;
    evidenceUrl?: string | null;
    priority?: "Low" | "Medium" | "High" | "Critical";
  }) => Promise<void>;
  updateGrievance: (
    grievanceId: number,
    patch: {
      status?: string;
      priority?: "Low" | "Medium" | "High" | "Critical";
      resolution_notes?: string;
    },
  ) => Promise<void>;
  logAudit: (entry: {
    action: string;
    projectId?: number | null;
    details: string;
  }) => Promise<void>;
  retrainModel: (file: File) => Promise<RetrainResponse>;
  updateSettings: (patch: Partial<AppSettings>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const LandPulseContext = createContext<LandPulseContextValue | null>(null);

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.detail;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function LandPulseProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const [hydrated, setHydrated] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<AppSettings>(INITIAL_SETTINGS);
  const [readNotificationIds, setReadNotificationIds] = useState<Record<string, boolean>>({});

  // Load UI settings safely on client
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        setSettings((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Ignore malformed settings
    }
  }, []);

  // Persist UI settings & toggle dark mode
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
    const root = document.documentElement;
    if (settings.darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [settings]);

  // Register global 401 handler
  useEffect(() => {
    setOnUnauthorized(() => {
      setCurrentUser(null);
      queryClient.removeQueries({ queryKey: ["grievances"] });
      queryClient.removeQueries({ queryKey: ["auditLogs"] });
      queryClient.removeQueries({ queryKey: ["profile"] });
      toast.error("Your session expired. Please sign in again.", { id: "auth-expired" });
    });
    return () => setOnUnauthorized(null);
  }, [queryClient]);

  // Hydrate authenticated user from stored JWT via /api/auth/me
  useEffect(() => {
    let active = true;
    const hydrateAuth = async () => {
      const token = getStoredToken();
      if (!token) {
        if (active) setHydrated(true);
        return;
      }
      try {
        const me = await api.getMe();
        if (active) setCurrentUser(me);
      } catch {
        clearStoredToken();
        if (active) setCurrentUser(null);
      } finally {
        if (active) setHydrated(true);
      }
    };
    void hydrateAuth();
    return () => {
      active = false;
    };
  }, []);

  // Core TanStack Queries
  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: api.getProjects,
    staleTime: 30_000,
    retry: 1,
  });

  const modelMetaQuery = useQuery({
    queryKey: ["modelMetadata"],
    queryFn: api.getModelMetadata,
    staleTime: 60_000,
    retry: 1,
  });

  const grievancesQuery = useQuery({
    queryKey: ["grievances", currentUser?.id],
    queryFn: () => api.getGrievances(),
    enabled: Boolean(currentUser),
    staleTime: 15_000,
    retry: 1,
  });

  const auditLogsQuery = useQuery({
    queryKey: ["auditLogs", currentUser?.id],
    queryFn: () => api.getAuditLogs(),
    enabled: Boolean(
      currentUser && (currentUser.role === "admin" || currentUser.role === "officer"),
    ),
    staleTime: 15_000,
    retry: 1,
  });

  useEffect(() => {
    if (projectsQuery.error) {
      toast.error(
        `Unable to load projects from backend: ${extractErrorMessage(projectsQuery.error, "Network error")}`,
        { id: "projects-fetch-error" },
      );
    }
  }, [projectsQuery.error]);

  useEffect(() => {
    if (grievancesQuery.error) {
      toast.error(
        `Unable to load grievances: ${extractErrorMessage(grievancesQuery.error, "Network error")}`,
        { id: "grievances-fetch-error" },
      );
    }
  }, [grievancesQuery.error]);

  useEffect(() => {
    if (auditLogsQuery.error) {
      toast.error(
        `Unable to load audit logs: ${extractErrorMessage(auditLogsQuery.error, "Network error")}`,
        { id: "audit-fetch-error" },
      );
    }
  }, [auditLogsQuery.error]);

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);

  const projectsByNumericId = useMemo(
    () => new Map<number, LandProject>(projects.map((p) => [p.numericId, p])),
    [projects],
  );

  const grievances = useMemo<GrievanceRecord[]>(() => {
    const raw = grievancesQuery.data ?? [];
    return raw.map((g) => {
      const proj = g.projectNumericId ? projectsByNumericId.get(g.projectNumericId) : undefined;
      return proj ? { ...g, projectName: proj.name, district: proj.district } : g;
    });
  }, [grievancesQuery.data, projectsByNumericId]);

  const auditLogs = useMemo<AuditLogEntry[]>(() => {
    const raw = auditLogsQuery.data ?? [];
    return raw.map((a) => {
      const proj = a.projectId ? projectsByNumericId.get(a.projectId) : undefined;
      return proj ? { ...a, target: proj.name } : a;
    });
  }, [auditLogsQuery.data, projectsByNumericId]);

  const modelMetrics = modelMetaQuery.data?.[0] ?? INITIAL_MODEL_METRICS;

  const notifications = useMemo<NotificationItem[]>(() => {
    return projects
      .filter((p) => p.riskScore >= settings.highRiskThreshold || p.corruptionFlag)
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 6)
      .map((p) => {
        const id = `NTF-${p.id}`;
        const isAnomaly = p.corruptionFlag && p.riskScore < settings.highRiskThreshold;
        return {
          id,
          title: isAnomaly
            ? `Valuation Anomaly: ${p.name}`
            : `High Risk (${p.riskScore}): ${p.name}`,
          message:
            p.corruptionFlag && p.anomalyReason
              ? p.anomalyReason
              : `Predicted delay ${p.predictedDelayMonths} mo · ${p.activeLegalDisputes} active disputes in ${p.district}.`,
          projectId: p.id,
          severity: p.riskScore >= 80 || p.corruptionFlag ? "high" : "medium",
          timestamp: p.lastUpdated,
          read: Boolean(readNotificationIds[id]),
        };
      });
  }, [projects, settings.highRiskThreshold, readNotificationIds]);

  // Auth actions
  const login = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      try {
        const res = await api.login(email, password);
        setStoredToken(res.access_token);
        const mappedUser = mapUserFromApi(res.user);
        setCurrentUser(mappedUser);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["projects"] }),
          queryClient.invalidateQueries({ queryKey: ["grievances"] }),
          queryClient.invalidateQueries({ queryKey: ["auditLogs"] }),
          queryClient.invalidateQueries({ queryKey: ["modelMetadata"] }),
          queryClient.invalidateQueries({ queryKey: ["adminDatabase"] }),
        ]);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: extractErrorMessage(err, "Invalid email or password."),
        };
      }
    },
    [queryClient],
  );

  const demoLogin = useCallback(
    async (role: UserRole): Promise<AuthActionResult> => {
      const demo = DEMO_USERS[role];
      return login(demo.email, DEMO_PASSWORDS[role]);
    },
    [login],
  );

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      role?: UserRole;
      district: string;
    }): Promise<AuthActionResult> => {
      try {
        const res = await api.register({
          name: input.name,
          email: input.email,
          password: input.password,
          role: input.role ?? "public",
          district: input.district,
        });
        setStoredToken(res.access_token);
        setCurrentUser(mapUserFromApi(res.user));
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["grievances"] }),
          queryClient.invalidateQueries({ queryKey: ["adminDatabase"] }),
        ]);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: extractErrorMessage(err, "Registration failed."),
        };
      }
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    clearStoredToken();
    setCurrentUser(null);
    queryClient.removeQueries({ queryKey: ["grievances"] });
    queryClient.removeQueries({ queryKey: ["auditLogs"] });
    queryClient.removeQueries({ queryKey: ["profile"] });
    queryClient.removeQueries({ queryKey: ["adminDatabase"] });
  }, [queryClient]);

  // Mutations
  const addProjectMutation = useMutation({
    mutationFn: (payload: ProjectCreatePayload) => api.createProject(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["projects"] }),
        queryClient.invalidateQueries({ queryKey: ["auditLogs"] }),
        queryClient.invalidateQueries({ queryKey: ["publicLedger"] }),
        queryClient.invalidateQueries({ queryKey: ["anomalies"] }),
        queryClient.invalidateQueries({ queryKey: ["adminDatabase"] }),
      ]);
    },
  });

  const submitGrievanceMutation = useMutation({
    mutationFn: (payload: {
      project_id?: number | null;
      category: string;
      title: string;
      description: string;
      evidence_url?: string | null;
      priority?: "Low" | "Medium" | "High" | "Critical";
    }) => api.createGrievance(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["grievances"] }),
        queryClient.invalidateQueries({ queryKey: ["auditLogs"] }),
        queryClient.invalidateQueries({ queryKey: ["profile"] }),
        queryClient.invalidateQueries({ queryKey: ["adminDatabase"] }),
      ]);
    },
  });

  const updateGrievanceMutation = useMutation({
    mutationFn: ({
      grievanceId,
      patch,
    }: {
      grievanceId: number;
      patch: {
        status?: string;
        priority?: "Low" | "Medium" | "High" | "Critical";
        resolution_notes?: string;
      };
    }) => api.updateGrievance(grievanceId, patch),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["grievances"] }),
        queryClient.invalidateQueries({ queryKey: ["auditLogs"] }),
        queryClient.invalidateQueries({ queryKey: ["adminDatabase"] }),
      ]);
    },
  });

  const logAuditMutation = useMutation({
    mutationFn: (payload: { action: string; project_id?: number | null; details: string }) =>
      api.createAuditLog(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auditLogs"] });
    },
  });

  const retrainMutation = useMutation({
    mutationFn: (file: File) => api.retrainModel(file),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["modelMetadata"] }),
        queryClient.invalidateQueries({ queryKey: ["projects"] }),
        queryClient.invalidateQueries({ queryKey: ["auditLogs"] }),
        queryClient.invalidateQueries({ queryKey: ["publicLedger"] }),
        queryClient.invalidateQueries({ queryKey: ["adminDatabase"] }),
      ]);
    },
  });

  const updateProfile = useCallback(
    async (patch: {
      name?: string;
      district?: string;
      department?: string;
      designation?: string;
      phone?: string;
    }): Promise<AuthActionResult> => {
      try {
        const updated = await api.updateProfile(patch);
        setCurrentUser(updated);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["profile"] }),
          queryClient.invalidateQueries({ queryKey: ["auditLogs"] }),
          queryClient.invalidateQueries({ queryKey: ["adminDatabase"] }),
        ]);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: extractErrorMessage(err, "Failed to update profile.") };
      }
    },
    [queryClient],
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<AuthActionResult> => {
      try {
        const updated = await api.updateProfile({
          current_password: currentPassword,
          new_password: newPassword,
        });
        setCurrentUser(updated);
        await queryClient.invalidateQueries({ queryKey: ["auditLogs"] });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: extractErrorMessage(err, "Password update failed.") };
      }
    },
    [queryClient],
  );

  const addProject = useCallback(
    async (input: ProjectCreatePayload): Promise<LandProject> => {
      return addProjectMutation.mutateAsync(input);
    },
    [addProjectMutation],
  );

  const submitGrievance = useCallback(
    async (input: {
      projectId: number | null;
      category: string;
      title: string;
      description: string;
      evidenceUrl?: string | null;
      priority?: "Low" | "Medium" | "High" | "Critical";
    }): Promise<void> => {
      const payload: {
        project_id?: number | null;
        category: string;
        title: string;
        description: string;
        evidence_url?: string | null;
        priority?: "Low" | "Medium" | "High" | "Critical";
      } = {
        project_id: input.projectId,
        category: input.category,
        title: input.title,
        description: input.description,
      };
      if (input.evidenceUrl) payload.evidence_url = input.evidenceUrl;
      if (input.priority) payload.priority = input.priority;
      await submitGrievanceMutation.mutateAsync(payload);
    },
    [submitGrievanceMutation],
  );

  const updateGrievance = useCallback(
    async (
      grievanceId: number,
      patch: {
        status?: string;
        priority?: "Low" | "Medium" | "High" | "Critical";
        resolution_notes?: string;
      },
    ): Promise<void> => {
      await updateGrievanceMutation.mutateAsync({ grievanceId, patch });
    },
    [updateGrievanceMutation],
  );

  const logAudit = useCallback(
    async (entry: {
      action: string;
      projectId?: number | null;
      details: string;
    }): Promise<void> => {
      await logAuditMutation.mutateAsync({
        action: entry.action,
        project_id: entry.projectId ?? null,
        details: entry.details,
      });
    },
    [logAuditMutation],
  );

  const retrainModel = useCallback(
    async (file: File): Promise<RetrainResponse> => {
      return retrainMutation.mutateAsync(file);
    },
    [retrainMutation],
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setReadNotificationIds((prev) => ({ ...prev, [id]: true }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setReadNotificationIds((prev) => {
      const next = { ...prev };
      for (const n of notifications) {
        next[n.id] = true;
      }
      return next;
    });
  }, [notifications]);

  return (
    <LandPulseContext.Provider
      value={{
        hydrated,
        currentUser,
        projects,
        projectsLoading: projectsQuery.isLoading,
        grievances,
        grievancesLoading: grievancesQuery.isLoading,
        auditLogs,
        auditLogsLoading: auditLogsQuery.isLoading,
        modelMetrics,
        settings,
        notifications,
        login,
        register,
        demoLogin,
        logout,
        updateProfile,
        changePassword,
        addProject,
        submitGrievance,
        updateGrievance,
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
