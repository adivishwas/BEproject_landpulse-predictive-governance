import type {
  AuditLogEntry,
  EcoVerdict,
  GrievanceRecord,
  LandProject,
  ModelMetrics,
  PollutionRiskLevel,
  UserProfile,
  UserRole,
} from "./landpulse-data";
import type { LifecycleStage, ProjectType } from "./risk-engine";

const rawEnvBase = (import.meta.env["VITE_API_BASE_URL"] as string | undefined)?.trim();
export const API_BASE_URL = (rawEnvBase || "/api").replace(/\/+$/, "");
export const TOKEN_STORAGE_KEY = "landpulse_token";

function resolveRequestBaseUrl(): string {
  if (typeof window === "undefined" && API_BASE_URL.startsWith("/")) {
    return `http://127.0.0.1:8000${API_BASE_URL}`;
  }
  return API_BASE_URL;
}

function extractBackendErrorDetail(parsed: unknown, status: number): string {
  if (typeof parsed === "object" && parsed !== null && "detail" in parsed) {
    const rawDetail = (parsed as { detail: unknown }).detail;
    if (typeof rawDetail === "string" && rawDetail.trim()) {
      return rawDetail;
    }
    if (Array.isArray(rawDetail)) {
      const messages = rawDetail
        .map((item) => {
          if (typeof item === "string") return item;
          if (typeof item === "object" && item !== null && "msg" in item) {
            const loc = Array.isArray((item as { loc?: unknown[] }).loc)
              ? (item as { loc: unknown[] }).loc.slice(1).join(".")
              : "";
            const msg = String((item as { msg: unknown }).msg);
            return loc ? `${loc}: ${msg}` : msg;
          }
          return JSON.stringify(item);
        })
        .filter(Boolean);
      if (messages.length > 0) return messages.join("; ");
    }
    if (rawDetail !== null && rawDetail !== undefined) {
      return typeof rawDetail === "object" ? JSON.stringify(rawDetail) : String(rawDetail);
    }
  }
  if (typeof parsed === "object" && parsed !== null && "message" in parsed) {
    const msg = (parsed as { message: unknown }).message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  if (typeof parsed === "string" && parsed.trim()) {
    return parsed;
  }
  return `Request failed with HTTP status ${status}`;
}

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = message;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setOnUnauthorized(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage unavailability
  }
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage unavailability
  }
}

function handleUnauthorized(): void {
  clearStoredToken();
  if (unauthorizedHandler) {
    unauthorizedHandler();
  }
  if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.assign("/login");
  }
}

async function requestJson<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    isFormData?: boolean;
    skipAuthRedirect?: boolean;
  } = {},
): Promise<T> {
  const { method = "GET", body, isFormData = false, skipAuthRedirect = false } = options;
  const headers: Record<string, string> = {};
  const token = getStoredToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (!isFormData && body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const init: RequestInit = {
    method,
    headers,
  };
  if (body !== undefined) {
    init.body = isFormData ? (body as BodyInit) : JSON.stringify(body);
  }

  const url = `${resolveRequestBaseUrl()}${path}`;
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (networkErr) {
    const reason =
      networkErr instanceof Error && networkErr.message
        ? networkErr.message
        : "Network connection refused";
    throw new ApiError(
      0,
      `Unable to reach LandPulse API (${url}): ${reason}. Ensure the FastAPI server is running on http://127.0.0.1:8000.`,
    );
  }

  let parsed: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect) {
      handleUnauthorized();
    }
    const detail = extractBackendErrorDetail(parsed, response.status);
    throw new ApiError(response.status, detail);
  }

  return parsed as T;
}

// =============================================================================
// Backend DTOs
// =============================================================================

export interface BackendUserOut {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  department: string | null;
  designation: string | null;
  phone: string | null;
  district: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  grievances_submitted?: number;
  projects_created?: number;
  audit_actions_count?: number;
}

export interface BackendTokenResponse {
  access_token: string;
  token_type: string;
  expires_in_minutes: number;
  user: BackendUserOut;
}

export interface BackendProjectOut {
  id: number;
  project_code: string;
  name: string;
  description: string | null;
  state: string;
  district: string;
  project_type: string;
  implementing_agency: string;
  status: string;

  area_hectares: number;
  acquired_hectares: number;
  affected_families: number;
  sia_completed: boolean;
  sia_skipped: boolean;
  section_11_issued: boolean;
  consent_percentage: number;
  litigation_cases: number;
  pending_mutation_pct: number;
  environmental_clearance_status: string;
  forest_land_pct: number;
  rr_package_status: string;
  estimated_duration_months: number;
  elapsed_months: number;

  circle_rate_per_hectare: number;
  compensation_per_hectare: number;
  disbursed_compensation_per_hectare: number;
  total_compensation_crores: number;
  disbursed_crores: number;
  deviation_pct: number;
  corruption_flag: boolean;
  anomaly_reason: string | null;

  wildlife_corridor_km: number;
  agricultural_land_pct: number;
  near_water_body: boolean;
  pollution_risk_level: string;

  risk_score: number;
  delay_probability: number;
  predicted_delay_months: number;
  eco_sustainability_score: number;
  eco_verdict: string;

  created_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface BackendGrievanceOut {
  id: number;
  tracking_code: string;
  project_id: number | null;
  user_id: number | null;
  complainant_name: string;
  complainant_email: string | null;
  complainant_phone: string | null;
  category: string;
  title: string;
  description: string;
  evidence_url: string | null;
  priority: string;
  status: string;
  assigned_officer_id: number | null;
  resolution_notes: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

export interface BackendAuditLogOut {
  id: number;
  timestamp: string;
  user_id: number | null;
  user_email: string | null;
  user_role: string;
  action: string;
  project_id: number | null;
  details: string;
  prev_hash: string;
  record_hash: string;
}

export interface BackendModelMetadataOut {
  id: number;
  model_name: string;
  version: string;
  algorithm: string;
  training_samples: number;
  features_count: number;
  feature_names_json: string;
  accuracy: number;
  f1_score: number;
  roc_auc: number;
  mae_months: number;
  rmse_months: number;
  r2_score: number;
  dataset_source: string;
  trained_by: string;
  is_active: boolean;
  created_at: string;
}

export interface MLPredictInput {
  area_hectares: number;
  acquired_hectares: number;
  affected_families: number;
  sia_completed: boolean;
  sia_skipped: boolean;
  section_11_issued: boolean;
  consent_percentage: number;
  litigation_cases: number;
  pending_mutation_pct: number;
  environmental_clearance_status: string;
  forest_land_pct: number;
  wildlife_corridor_km: number;
  agricultural_land_pct: number;
  circle_rate_per_hectare?: number;
  compensation_per_hectare?: number;
  compensation_deviation_pct?: number;
}

export interface MLPredictResult {
  riskScore: number;
  delayProbability: number;
  delayProbabilityPct: number;
  predictedDelayMonths: number;
  riskLevel: string;
  mitigationRecommendations: string[];
  modelVersion: string;
}

export interface SHAPDriverItem {
  featureKey: string;
  featureName: string;
  featureValue: number;
  shapValue: number;
  impactPct: number;
  signedImpactPct: number;
  direction: "positive" | "negative";
  effect: string;
}

export interface MLExplainResult {
  projectId: number;
  projectName: string;
  projectCode: string;
  riskScore: number;
  delayProbabilityPct: number;
  predictedDelayMonths: number;
  baseRiskProbabilityPct: number;
  shapDrivers: SHAPDriverItem[];
  tailoredMitigations: string[];
  modelVersion: string;
}

export interface EcoImpactDetail {
  severity: "Low" | "Moderate" | "High" | "Critical";
  summary: string;
  mandatedInterventions: string[];
}

export interface EcoHealthReport {
  projectId: number;
  projectName: string;
  projectCode: string;
  ecoSustainabilityScore: number;
  sustainabilityVerdict: EcoVerdict;
  ecologicalParameters: {
    wildlifeCorridorKm: number;
    agriculturalLandPct: number;
    nearWaterBody: boolean;
    pollutionRiskLevel: PollutionRiskLevel;
  };
  animalWildlifeImpact: EcoImpactDetail;
  humanHealthImpact: EcoImpactDetail;
  agriculturalSoilImpact: EcoImpactDetail;
  officerAdvisories: string[];
}

export interface AuditVerifyResult {
  valid: boolean;
  checkedRecords: number;
  brokenAtId: number | null;
  latestHash: string | null;
  message: string;
}

export interface PublicLedgerEntry {
  projectId: number;
  projectCode: string;
  projectName: string;
  state: string;
  district: string;
  projectType: string;
  status: string;
  areaHectares: number;
  acquiredHectares: number;
  circleRatePerHectare: number;
  approvedCompensationPerHectare: number;
  disbursedCompensationPerHectare: number;
  deviationPct: number;
  disbursementRatioPct: number;
  siaCompleted: boolean;
  siaSkipped: boolean;
  corruptionFlag: boolean;
  anomalyReason: string | null;
  updatedAt: string;
}

export interface PublicLedgerReport {
  totalProjects: number;
  flaggedProjects: number;
  avgDeviationPct: number;
  totalApprovedCrores: number;
  totalDisbursedCrores: number;
  records: PublicLedgerEntry[];
}

export interface ProjectCreatePayload {
  project_code?: string;
  name: string;
  description?: string;
  state: string;
  district: string;
  project_type: string;
  implementing_agency?: string;
  status: string;
  area_hectares: number;
  acquired_hectares: number;
  affected_families: number;
  sia_completed: boolean;
  sia_skipped: boolean;
  section_11_issued: boolean;
  consent_percentage: number;
  litigation_cases: number;
  pending_mutation_pct: number;
  environmental_clearance_status?: string;
  forest_land_pct?: number;
  rr_package_status?: string;
  circle_rate_per_hectare: number;
  compensation_per_hectare: number;
  disbursed_compensation_per_hectare: number;
  wildlife_corridor_km: number;
  agricultural_land_pct: number;
  near_water_body: boolean;
  pollution_risk_level: PollutionRiskLevel;
}

export interface RetrainResponse {
  message: string;
  addedRows: number;
  totalTrainingSamples: number;
  projectsRescored: number;
  archivedObjectKey?: string | null;
  metrics: ModelMetrics;
}

export interface StorageUploadResponse {
  bucket: string;
  objectKey: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  etag: string;
  presignedUrl: string;
  expiresInSeconds: number;
}

export interface StoragePresignResponse {
  bucket: string;
  objectKey: string;
  presignedUrl: string;
  expiresInSeconds: number;
}

export interface AdminDatabaseUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  district: string | null;
  department: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface AdminDatabaseSummary {
  databaseEngine: string;
  neonBranch?: string | null;
  objectStorage?: {
    configured: boolean;
    connected: boolean;
    bucket: string;
    region?: string | null;
  } | null;
  tables: {
    users: number;
    projects: number;
    grievances: number;
    auditLogs: number;
    modelMetadata: number;
  };
  users: AdminDatabaseUser[];
}

// =============================================================================
// Adapters (Backend snake_case <-> Frontend camelCase)
// =============================================================================

const DISTRICT_COORDS: Record<string, { lat: number; lng: number }> = {
  jalna: { lat: 19.8347, lng: 75.8816 },
  pune: { lat: 18.5204, lng: 73.8567 },
  palghar: { lat: 19.6967, lng: 72.7699 },
  kolhapur: { lat: 16.705, lng: 74.2433 },
  bharuch: { lat: 21.7051, lng: 72.9959 },
  "bengaluru urban": { lat: 12.9716, lng: 77.5946 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  kanchipuram: { lat: 12.8342, lng: 79.7036 },
  "gautam buddha nagar": { lat: 22.8, lng: 77.5 },
  unnao: { lat: 22.5, lng: 80.1 },
  ernakulam: { lat: 12.4, lng: 76.28 },
  sehore: { lat: 22.7, lng: 77.08 },
  nashik: { lat: 19.9975, lng: 73.7898 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  thane: { lat: 19.2183, lng: 72.9781 },
  nagpur: { lat: 21.1458, lng: 79.0882 },
  raigad: { lat: 18.9894, lng: 73.1175 },
  surat: { lat: 21.1702, lng: 72.8311 },
  ahmedabad: { lat: 22.2587, lng: 72.1897 },
  "chhatrapati sambhajinagar": { lat: 19.8762, lng: 75.3433 },
  ratnagiri: { lat: 17.5323, lng: 73.5162 },
  kolar: { lat: 13.1367, lng: 78.1292 },
};

function resolveCoords(district: string, id: number): { lat: number; lng: number } {
  const key = district.trim().toLowerCase();
  const exact = DISTRICT_COORDS[key];
  if (exact) return exact;
  // Deterministic fallback inside Western/Southern India SVG viewBox
  let hash = id * 31;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 33 + key.charCodeAt(i)) % 10000;
  }
  const lat = 14.5 + (hash % 750) / 100;
  const lng = 72.5 + ((hash * 7) % 720) / 100;
  return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) };
}

function mapProjectType(rawType: string): ProjectType {
  const low = rawType.toLowerCase();
  if (low.includes("metro")) return "Metro";
  if (low.includes("rail")) return "Rail";
  if (low.includes("industrial") || low.includes("airport") || low.includes("port")) {
    return "Industrial";
  }
  return "Highway";
}

function mapLifecycleStage(status: string): LifecycleStage {
  const low = status.toLowerCase();
  if (low.includes("completed") || low.includes("possession")) return "Possession";
  if (low.includes("section 11") || low.includes("sec 11")) return "Sec 11/19 Notification";
  if (low.includes("sia") || low.includes("planning")) return "SIA";
  return "Award & Compensation";
}

function normalizeEcoVerdict(raw: string): EcoVerdict {
  if (raw.includes("Unsustainable")) return "Unsustainable - Realignment Recommended";
  if (raw.includes("Needs Mitigation")) return "Needs Mitigation";
  return "Sustainable";
}

function normalizePollutionRisk(raw: string): PollutionRiskLevel {
  const cap = raw.trim().toLowerCase();
  if (cap === "high") return "High";
  if (cap === "medium") return "Medium";
  return "Low";
}

export function mapUserFromApi(dto: BackendUserOut): UserProfile {
  const parts = dto.name.trim().split(/\s+/);
  const initials =
    parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "LP";
  const result: UserProfile = {
    id: String(dto.id),
    numericId: dto.id,
    name: dto.name,
    email: dto.email,
    role: dto.role,
    district: dto.district || "Pune",
    department: dto.department || "Land Governance Portal",
    phone: dto.phone || "+91-0000000000",
    initials,
  };
  if (dto.designation) result.designation = dto.designation;
  if (dto.grievances_submitted !== undefined) {
    result.grievancesSubmitted = dto.grievances_submitted;
  }
  if (dto.projects_created !== undefined) {
    result.projectsCreated = dto.projects_created;
  }
  if (dto.audit_actions_count !== undefined) {
    result.auditActionsCount = dto.audit_actions_count;
  }
  return result;
}

export function mapProjectFromApi(dto: BackendProjectOut): LandProject {
  const coords = resolveCoords(dto.district, dto.id);
  const compPct =
    dto.total_compensation_crores > 0
      ? Math.min(100, Math.round((dto.disbursed_crores / dto.total_compensation_crores) * 100))
      : dto.compensation_per_hectare > 0
        ? Math.min(
            100,
            Math.round(
              (dto.disbursed_compensation_per_hectare / dto.compensation_per_hectare) * 100,
            ),
          )
        : 0;

  const acquiredPct =
    dto.area_hectares > 0 ? Math.round((dto.acquired_hectares / dto.area_hectares) * 100) : 0;
  const rrBonus =
    dto.rr_package_status === "Disbursed"
      ? 100
      : dto.rr_package_status === "Approved"
        ? 75
        : dto.rr_package_status === "Draft"
          ? 35
          : 25;
  const rehabProgress = Math.min(100, Math.round(acquiredPct * 0.65 + rrBonus * 0.35));

  const delayProbPct =
    dto.delay_probability <= 1
      ? Math.round(dto.delay_probability * 100)
      : Math.round(dto.delay_probability);

  const mapped: LandProject = {
    id: String(dto.id),
    numericId: dto.id,
    projectCode: dto.project_code,
    name: dto.name,
    district: dto.district,
    state: dto.state,
    type: mapProjectType(dto.project_type),
    rawProjectType: dto.project_type,
    implementingAgency: dto.implementing_agency,
    status: dto.status,
    landAreaHectares: dto.area_hectares,
    acquiredHectares: dto.acquired_hectares,
    affectedFamilies: dto.affected_families,
    compensationDisbursed: compPct,
    activeLegalDisputes: dto.litigation_cases,
    documentationScore: Math.max(0, Math.min(100, Math.round(100 - dto.pending_mutation_pct))),
    stakeholderResponsiveness: Math.max(1, Math.min(10, Math.round(dto.consent_percentage / 10))),
    consentPercentage: dto.consent_percentage,
    pendingMutationPct: dto.pending_mutation_pct,
    siaCompleted: dto.sia_completed,
    siaSkipped: dto.sia_skipped,
    section11Issued: dto.section_11_issued,
    environmentalClearanceStatus: dto.environmental_clearance_status,
    forestLandPct: dto.forest_land_pct,
    rrPackageStatus: dto.rr_package_status,
    lifecycleStage: mapLifecycleStage(dto.status),
    delayProbability: delayProbPct,
    riskScore: Number(dto.risk_score.toFixed(1)),
    predictedDelayMonths: Number(dto.predicted_delay_months.toFixed(1)),
    lat: coords.lat,
    lng: coords.lng,
    rehabProgress,
    lastUpdated: dto.updated_at.slice(0, 10),

    circleRatePerHectare: dto.circle_rate_per_hectare,
    compensationPerHectare: dto.compensation_per_hectare,
    disbursedCompensationPerHectare: dto.disbursed_compensation_per_hectare,
    totalCompensationCrores: dto.total_compensation_crores,
    disbursedCrores: dto.disbursed_crores,
    deviationPct: dto.deviation_pct,
    corruptionFlag: dto.corruption_flag,
    anomalyReason: dto.anomaly_reason,

    wildlifeCorridorKm: dto.wildlife_corridor_km,
    agriculturalLandPct: dto.agricultural_land_pct,
    nearWaterBody: dto.near_water_body,
    pollutionRiskLevel: normalizePollutionRisk(dto.pollution_risk_level),
    ecoSustainabilityScore: Number(dto.eco_sustainability_score.toFixed(1)),
    ecoVerdict: normalizeEcoVerdict(dto.eco_verdict),
  };
  if (dto.description) mapped.description = dto.description;
  return mapped;
}

export function mapGrievanceFromApi(
  dto: BackendGrievanceOut,
  projectsById: Map<number, LandProject>,
): GrievanceRecord {
  const proj = dto.project_id ? projectsById.get(dto.project_id) : undefined;
  return {
    id: dto.tracking_code || String(dto.id),
    numericId: dto.id,
    trackingCode: dto.tracking_code,
    projectId: dto.project_id ? String(dto.project_id) : "General",
    projectNumericId: dto.project_id,
    projectName:
      proj?.name ?? (dto.project_id ? `Project #${dto.project_id}` : "General Grievance"),
    citizenName: dto.complainant_name,
    citizenEmail: dto.complainant_email ?? "",
    district: proj?.district ?? "Statewide",
    category: dto.category,
    title: dto.title,
    description: dto.description,
    evidenceUrl: dto.evidence_url,
    priority: dto.priority,
    status: dto.status,
    resolutionNotes: dto.resolution_notes,
    submittedAt: dto.created_at.slice(0, 10),
  };
}

function formatActionLabel(rawAction: string): string {
  const upper = rawAction.toUpperCase();
  if (upper.includes("RETRAIN")) return "Model Retrain";
  if (upper.includes("SIMULAT")) return "Simulation";
  if (upper.includes("PREDICT") || upper.includes("EXPLAIN")) return "Prediction";
  if (upper.includes("GRIEVANCE")) return "Grievance";
  if (upper.includes("CORRUPT") || upper.includes("ANOMALY")) return "Anomaly Alert";
  if (upper.includes("PROJECT")) return "Assessment";
  return rawAction;
}

export function mapAuditLogFromApi(
  dto: BackendAuditLogOut,
  projectsById: Map<number, LandProject>,
): AuditLogEntry {
  const proj = dto.project_id ? projectsById.get(dto.project_id) : undefined;
  return {
    id: `AUD-${String(dto.id).padStart(4, "0")}`,
    numericId: dto.id,
    timestamp: dto.timestamp.replace("T", " ").slice(0, 19),
    actorName: dto.user_email ?? dto.user_role.toUpperCase(),
    actorEmail: dto.user_email,
    actorRole: dto.user_role,
    actionType: formatActionLabel(dto.action),
    target: proj?.name ?? (dto.project_id ? `Project #${dto.project_id}` : "System Governance"),
    projectId: dto.project_id,
    summary: dto.details,
    riskDelta: dto.action,
    prevHash: dto.prev_hash,
    recordHash: dto.record_hash,
  };
}

export function mapModelMetadataFromApi(dto: BackendModelMetadataOut): ModelMetrics {
  return {
    version: `${dto.model_name} ${dto.version}`,
    accuracy: Number((dto.accuracy <= 1 ? dto.accuracy * 100 : dto.accuracy).toFixed(1)),
    f1Score: Number(dto.f1_score.toFixed(2)),
    rocAuc: Number(dto.roc_auc.toFixed(2)),
    maeMonths: Number(dto.mae_months.toFixed(1)),
    r2Score: Number(dto.r2_score.toFixed(3)),
    lastTrainedAt: dto.created_at.replace("T", " ").slice(0, 19) + " UTC",
    trainingRows: dto.training_samples,
    datasetSource: dto.dataset_source,
  };
}

// =============================================================================
// Typed API Client
// =============================================================================

export const api = {
  // Auth
  async login(email: string, password: string): Promise<BackendTokenResponse> {
    return requestJson<BackendTokenResponse>("/auth/login", {
      method: "POST",
      body: { email: email.trim().toLowerCase(), password },
      skipAuthRedirect: true,
    });
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
    district?: string;
    department?: string;
  }): Promise<BackendTokenResponse> {
    return requestJson<BackendTokenResponse>("/auth/register", {
      method: "POST",
      body: {
        name: payload.name,
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
        role: payload.role ?? "public",
        district: payload.district,
        department: payload.department,
      },
      skipAuthRedirect: true,
    });
  },

  async getMe(): Promise<UserProfile> {
    const dto = await requestJson<BackendUserOut>("/auth/me", {
      skipAuthRedirect: true,
    });
    return mapUserFromApi(dto);
  },

  // Profile
  async getProfile(): Promise<UserProfile> {
    const dto = await requestJson<BackendUserOut>("/profile");
    return mapUserFromApi(dto);
  },

  async updateProfile(payload: {
    name?: string;
    district?: string;
    department?: string;
    designation?: string;
    phone?: string;
    current_password?: string;
    new_password?: string;
  }): Promise<UserProfile> {
    const dto = await requestJson<BackendUserOut>("/profile", {
      method: "PUT",
      body: payload,
    });
    return mapUserFromApi(dto);
  },

  // Projects
  async getProjects(): Promise<LandProject[]> {
    const rows = await requestJson<BackendProjectOut[]>("/projects?limit=250");
    return rows.map(mapProjectFromApi);
  },

  async getProject(projectId: number | string): Promise<LandProject> {
    const dto = await requestJson<BackendProjectOut>(`/projects/${projectId}`);
    return mapProjectFromApi(dto);
  },

  async createProject(payload: ProjectCreatePayload): Promise<LandProject> {
    const dto = await requestJson<BackendProjectOut>("/projects", {
      method: "POST",
      body: payload,
    });
    return mapProjectFromApi(dto);
  },

  async updateProject(
    projectId: number | string,
    payload: Partial<ProjectCreatePayload>,
  ): Promise<LandProject> {
    const dto = await requestJson<BackendProjectOut>(`/projects/${projectId}`, {
      method: "PATCH",
      body: payload,
    });
    return mapProjectFromApi(dto);
  },

  async deleteProject(
    projectId: number | string,
  ): Promise<{ message: string; project_id: number }> {
    return requestJson(`/projects/${projectId}`, { method: "DELETE" });
  },

  // AI / ML & Explainable AI
  async predictRisk(payload: MLPredictInput): Promise<MLPredictResult> {
    const res = await requestJson<{
      risk_score: number;
      delay_probability: number;
      delay_probability_pct: number;
      predicted_delay_months: number;
      risk_level: string;
      mitigation_recommendations: string[];
      model_version: string;
    }>("/ml/predict", {
      method: "POST",
      body: payload,
    });
    return {
      riskScore: Number(res.risk_score.toFixed(1)),
      delayProbability: res.delay_probability,
      delayProbabilityPct: Math.round(res.delay_probability_pct),
      predictedDelayMonths: Number(res.predicted_delay_months.toFixed(1)),
      riskLevel: res.risk_level,
      mitigationRecommendations: res.mitigation_recommendations,
      modelVersion: res.model_version,
    };
  },

  async explainProject(projectId: number | string): Promise<MLExplainResult> {
    const res = await requestJson<{
      project_id: number;
      project_name: string;
      project_code: string;
      risk_score: number;
      delay_probability: number;
      predicted_delay_months: number;
      base_risk_probability: number;
      shap_drivers: Array<{
        feature_key: string;
        feature_name: string;
        feature_value: number;
        shap_value: number;
        impact_pct: number;
        direction: "positive" | "negative";
        effect: string;
      }>;
      tailored_mitigations: string[];
      model_version: string;
    }>(`/ml/explain/${projectId}`);

    return {
      projectId: res.project_id,
      projectName: res.project_name,
      projectCode: res.project_code,
      riskScore: Number(res.risk_score.toFixed(1)),
      delayProbabilityPct: Math.round(
        res.delay_probability <= 1 ? res.delay_probability * 100 : res.delay_probability,
      ),
      predictedDelayMonths: Number(res.predicted_delay_months.toFixed(1)),
      baseRiskProbabilityPct: Math.round(
        res.base_risk_probability <= 1
          ? res.base_risk_probability * 100
          : res.base_risk_probability,
      ),
      shapDrivers: res.shap_drivers.map((d) => ({
        featureKey: d.feature_key,
        featureName: d.feature_name,
        featureValue: d.feature_value,
        shapValue: d.shap_value,
        impactPct: d.impact_pct,
        signedImpactPct: Number(
          (d.direction === "positive" ? d.impact_pct : -d.impact_pct).toFixed(1),
        ),
        direction: d.direction,
        effect: d.effect,
      })),
      tailoredMitigations: res.tailored_mitigations,
      modelVersion: res.model_version,
    };
  },

  async retrainModel(file: File): Promise<RetrainResponse> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await requestJson<{
      message: string;
      added_rows: number;
      total_training_samples: number;
      projects_rescored: number;
      archived_object_key?: string | null;
      model_metadata: BackendModelMetadataOut;
    }>("/ml/retrain", {
      method: "POST",
      body: formData,
      isFormData: true,
    });
    return {
      message: res.message,
      addedRows: res.added_rows,
      totalTrainingSamples: res.total_training_samples,
      projectsRescored: res.projects_rescored,
      archivedObjectKey: res.archived_object_key ?? null,
      metrics: mapModelMetadataFromApi(res.model_metadata),
    };
  },

  async getModelMetadata(): Promise<ModelMetrics[]> {
    const rows = await requestJson<BackendModelMetadataOut[]>("/ml/metadata");
    return rows.map(mapModelMetadataFromApi);
  },

  // Eco-Health Advisor
  async getEcoHealth(projectId: number | string): Promise<EcoHealthReport> {
    const res = await requestJson<{
      project_id: number;
      project_name: string;
      project_code: string;
      eco_sustainability_score: number;
      sustainability_verdict: EcoVerdict;
      ecological_parameters: {
        wildlife_corridor_km: number;
        agricultural_land_pct: number;
        near_water_body: boolean;
        pollution_risk_level: PollutionRiskLevel;
      };
      animal_wildlife_impact: {
        severity: "Low" | "Moderate" | "High" | "Critical";
        summary: string;
        mandated_interventions: string[];
      };
      human_health_impact: {
        severity: "Low" | "Moderate" | "High" | "Critical";
        summary: string;
        mandated_interventions: string[];
      };
      agricultural_soil_impact: {
        severity: "Low" | "Moderate" | "High" | "Critical";
        summary: string;
        mandated_interventions: string[];
      };
      officer_advisories: string[];
    }>(`/projects/${projectId}/eco-health`);

    return {
      projectId: res.project_id,
      projectName: res.project_name,
      projectCode: res.project_code,
      ecoSustainabilityScore: res.eco_sustainability_score,
      sustainabilityVerdict: res.sustainability_verdict,
      ecologicalParameters: {
        wildlifeCorridorKm: res.ecological_parameters.wildlife_corridor_km,
        agriculturalLandPct: res.ecological_parameters.agricultural_land_pct,
        nearWaterBody: res.ecological_parameters.near_water_body,
        pollutionRiskLevel: res.ecological_parameters.pollution_risk_level,
      },
      animalWildlifeImpact: {
        severity: res.animal_wildlife_impact.severity,
        summary: res.animal_wildlife_impact.summary,
        mandatedInterventions: res.animal_wildlife_impact.mandated_interventions,
      },
      humanHealthImpact: {
        severity: res.human_health_impact.severity,
        summary: res.human_health_impact.summary,
        mandatedInterventions: res.human_health_impact.mandated_interventions,
      },
      agriculturalSoilImpact: {
        severity: res.agricultural_soil_impact.severity,
        summary: res.agricultural_soil_impact.summary,
        mandatedInterventions: res.agricultural_soil_impact.mandated_interventions,
      },
      officerAdvisories: res.officer_advisories,
    };
  },

  // Audit & Anti-Corruption
  async getAuditLogs(projects: LandProject[] = []): Promise<AuditLogEntry[]> {
    const rows = await requestJson<BackendAuditLogOut[]>("/audit-logs?limit=250");
    const map = new Map<number, LandProject>(projects.map((p) => [p.numericId, p]));
    return rows.map((r) => mapAuditLogFromApi(r, map));
  },

  async createAuditLog(payload: {
    action: string;
    project_id?: number | null;
    details: string;
  }): Promise<BackendAuditLogOut> {
    return requestJson<BackendAuditLogOut>("/audit-logs", {
      method: "POST",
      body: payload,
    });
  },

  async verifyAuditChain(): Promise<AuditVerifyResult> {
    const res = await requestJson<{
      valid: boolean;
      checked_records: number;
      broken_at_id: number | null;
      latest_hash: string | null;
      message: string;
    }>("/audit/verify");
    return {
      valid: res.valid,
      checkedRecords: res.checked_records,
      brokenAtId: res.broken_at_id,
      latestHash: res.latest_hash,
      message: res.message,
    };
  },

  async getAnomalies(): Promise<LandProject[]> {
    const rows = await requestJson<BackendProjectOut[]>("/anti-corruption/anomalies");
    return rows.map(mapProjectFromApi);
  },

  async getPublicLedger(params?: {
    state?: string;
    district?: string;
  }): Promise<PublicLedgerReport> {
    const qs = new URLSearchParams();
    if (params?.state) qs.set("state", params.state);
    if (params?.district) qs.set("district", params.district);
    const query = qs.toString() ? `?${qs.toString()}` : "";
    const res = await requestJson<{
      total_projects: number;
      flagged_projects: number;
      avg_deviation_pct: number;
      total_approved_crores: number;
      total_disbursed_crores: number;
      records: Array<{
        project_id: number;
        project_code: string;
        project_name: string;
        state: string;
        district: string;
        project_type: string;
        status: string;
        area_hectares: number;
        acquired_hectares: number;
        circle_rate_per_hectare: number;
        approved_compensation_per_hectare: number;
        disbursed_compensation_per_hectare: number;
        deviation_pct: number;
        disbursement_ratio_pct: number;
        sia_completed: boolean;
        sia_skipped: boolean;
        corruption_flag: boolean;
        anomaly_reason: string | null;
        updated_at: string;
      }>;
    }>(`/public/ledger${query}`);

    return {
      totalProjects: res.total_projects,
      flaggedProjects: res.flagged_projects,
      avgDeviationPct: res.avg_deviation_pct,
      totalApprovedCrores: res.total_approved_crores,
      totalDisbursedCrores: res.total_disbursed_crores,
      records: res.records.map((r) => ({
        projectId: r.project_id,
        projectCode: r.project_code,
        projectName: r.project_name,
        state: r.state,
        district: r.district,
        projectType: r.project_type,
        status: r.status,
        areaHectares: r.area_hectares,
        acquiredHectares: r.acquired_hectares,
        circleRatePerHectare: r.circle_rate_per_hectare,
        approvedCompensationPerHectare: r.approved_compensation_per_hectare,
        disbursedCompensationPerHectare: r.disbursed_compensation_per_hectare,
        deviationPct: r.deviation_pct,
        disbursementRatioPct: r.disbursement_ratio_pct,
        siaCompleted: r.sia_completed,
        siaSkipped: r.sia_skipped,
        corruptionFlag: r.corruption_flag,
        anomalyReason: r.anomaly_reason,
        updatedAt: r.updated_at,
      })),
    };
  },

  // Grievances
  async getGrievances(projects: LandProject[] = []): Promise<GrievanceRecord[]> {
    const rows = await requestJson<BackendGrievanceOut[]>("/grievances?limit=250");
    const map = new Map<number, LandProject>(projects.map((p) => [p.numericId, p]));
    return rows.map((r) => mapGrievanceFromApi(r, map));
  },

  async createGrievance(payload: {
    project_id?: number | null;
    category: string;
    title: string;
    description: string;
    evidence_url?: string | null;
    priority?: "Low" | "Medium" | "High" | "Critical";
  }): Promise<BackendGrievanceOut> {
    return requestJson<BackendGrievanceOut>("/grievances", {
      method: "POST",
      body: payload,
    });
  },

  async uploadStorageFile(
    file: File,
    prefix: "grievances" | "projects" | "documents" = "grievances",
  ): Promise<StorageUploadResponse> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await requestJson<{
      bucket: string;
      object_key: string;
      filename: string;
      content_type: string;
      size_bytes: number;
      etag: string;
      presigned_url: string;
      expires_in_seconds: number;
    }>(`/storage/upload?prefix=${encodeURIComponent(prefix)}`, {
      method: "POST",
      body: formData,
      isFormData: true,
    });
    return {
      bucket: res.bucket,
      objectKey: res.object_key,
      filename: res.filename,
      contentType: res.content_type,
      sizeBytes: res.size_bytes,
      etag: res.etag,
      presignedUrl: res.presigned_url,
      expiresInSeconds: res.expires_in_seconds,
    };
  },

  async getPresignedDownloadUrl(key: string): Promise<StoragePresignResponse> {
    const res = await requestJson<{
      bucket: string;
      object_key: string;
      presigned_url: string;
      expires_in_seconds: number;
    }>(`/storage/presign?key=${encodeURIComponent(key)}`);
    return {
      bucket: res.bucket,
      objectKey: res.object_key,
      presignedUrl: res.presigned_url,
      expiresInSeconds: res.expires_in_seconds,
    };
  },

  async updateGrievance(
    grievanceId: number,
    payload: { status?: string; resolution_notes?: string; priority?: string },
  ): Promise<BackendGrievanceOut> {
    return requestJson<BackendGrievanceOut>(`/grievances/${grievanceId}`, {
      method: "PATCH",
      body: payload,
    });
  },

  // Admin Database Inspector
  async getAdminDatabase(): Promise<AdminDatabaseSummary> {
    const res = await requestJson<{
      database_engine: string;
      neon_branch?: string | null;
      object_storage?: {
        configured: boolean;
        connected: boolean;
        bucket: string;
        region?: string | null;
      };
      tables: {
        users: number;
        projects: number;
        grievances: number;
        audit_logs: number;
        model_metadata: number;
      };
      users: BackendUserOut[];
    }>("/admin/database");

    return {
      databaseEngine: res.database_engine,
      neonBranch: res.neon_branch ?? null,
      objectStorage: res.object_storage ?? null,
      tables: {
        users: res.tables.users,
        projects: res.tables.projects,
        grievances: res.tables.grievances,
        auditLogs: res.tables.audit_logs,
        modelMetadata: res.tables.model_metadata,
      },
      users: res.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        district: u.district,
        department: u.department,
        isActive: u.is_active,
        createdAt: u.created_at,
      })),
    };
  },

  async createOfficialUser(payload: {
    name: string;
    email: string;
    password: string;
    role: "officer" | "admin" | "public";
    district?: string | undefined;
    department?: string | undefined;
    designation?: string | undefined;
    phone?: string | undefined;
  }): Promise<BackendUserOut> {
    return requestJson<BackendUserOut>("/users", {
      method: "POST",
      body: payload,
    });
  },

  async resetUserPassword(userId: number, newPassword: string): Promise<BackendUserOut> {
    return requestJson<BackendUserOut>(`/users/${userId}/password`, {
      method: "PATCH",
      body: { new_password: newPassword },
    });
  },
};
