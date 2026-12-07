import type { LifecycleStage, ProjectType } from "./risk-engine";

export type UserRole = "admin" | "officer" | "public";
export type PollutionRiskLevel = "Low" | "Medium" | "High";
export type EcoVerdict =
  "Sustainable" | "Needs Mitigation" | "Unsustainable - Realignment Recommended";

export interface UserProfile {
  id: string;
  numericId?: number;
  name: string;
  email: string;
  role: UserRole;
  district: string;
  department: string;
  designation?: string;
  phone: string;
  initials: string;
  passwordHash?: string;
  grievancesSubmitted?: number;
  projectsCreated?: number;
  auditActionsCount?: number;
}

export interface LandProject {
  id: string;
  numericId: number;
  projectCode: string;
  name: string;
  description?: string;
  district: string;
  state: string;
  type: ProjectType;
  rawProjectType: string;
  implementingAgency: string;
  status: string;
  landAreaHectares: number;
  acquiredHectares: number;
  affectedFamilies: number;
  compensationDisbursed: number;
  activeLegalDisputes: number;
  documentationScore: number;
  stakeholderResponsiveness: number;
  consentPercentage: number;
  pendingMutationPct: number;
  siaCompleted: boolean;
  siaSkipped: boolean;
  section11Issued: boolean;
  environmentalClearanceStatus: string;
  forestLandPct: number;
  rrPackageStatus: string;
  lifecycleStage: LifecycleStage;
  delayProbability: number;
  riskScore: number;
  predictedDelayMonths: number;
  lat: number;
  lng: number;
  rehabProgress: number;
  lastUpdated: string;

  // Valuation & Anti-Corruption fields
  circleRatePerHectare: number;
  compensationPerHectare: number;
  disbursedCompensationPerHectare: number;
  totalCompensationCrores: number;
  disbursedCrores: number;
  deviationPct: number;
  corruptionFlag: boolean;
  anomalyReason: string | null;

  // Ecological & Eco-Health fields
  wildlifeCorridorKm: number;
  agriculturalLandPct: number;
  nearWaterBody: boolean;
  pollutionRiskLevel: PollutionRiskLevel;
  ecoSustainabilityScore: number;
  ecoVerdict: EcoVerdict;
}

export interface GrievanceRecord {
  id: string;
  numericId?: number;
  trackingCode: string;
  projectId: string;
  projectNumericId?: number | null;
  projectName: string;
  citizenName: string;
  citizenEmail: string;
  district: string;
  category: string;
  title: string;
  description: string;
  evidenceUrl?: string | null;
  priority?: string;
  status: string;
  resolutionNotes?: string | null;
  submittedAt: string;
}

export interface AuditLogEntry {
  id: string;
  numericId?: number;
  timestamp: string;
  actorName: string;
  actorEmail?: string | null;
  actorRole: string;
  actionType: string;
  target: string;
  projectId?: number | null;
  summary: string;
  riskDelta?: string;
  prevHash?: string;
  recordHash?: string;
}

export interface ModelMetrics {
  version: string;
  accuracy: number;
  f1Score: number;
  rocAuc: number;
  maeMonths?: number;
  r2Score?: number;
  lastTrainedAt: string;
  trainingRows: number;
  datasetSource?: string;
}

export interface AppSettings {
  darkMode: boolean;
  emailAlerts: boolean;
  highRiskSms: boolean;
  weeklyDigest: boolean;
  apiEndpointUrl: string;
  lowRiskThreshold: number;
  highRiskThreshold: number;
  defaultDistrict: string;
  compactTables: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  projectId?: string;
  severity: "high" | "medium" | "info";
  timestamp: string;
  read: boolean;
}

export const DEMO_USERS: Record<UserRole, UserProfile> = {
  admin: {
    id: "1",
    numericId: 1,
    name: "Dr. Rajesh Kulkarni (IAS)",
    email: "admin@landpulse.gov.in",
    role: "admin",
    district: "Mumbai",
    department: "Ministry of Road Transport & Revenue Governance",
    phone: "+91-9820112233",
    initials: "RK",
  },
  officer: {
    id: "2",
    numericId: 2,
    name: "Priya Deshmukh",
    email: "officer@landpulse.gov.in",
    role: "officer",
    district: "Pune",
    department: "State Land Acquisition & R&R Authority",
    phone: "+91-9823445566",
    initials: "PD",
  },
  public: {
    id: "3",
    numericId: 3,
    name: "Anand Patil",
    email: "public@landpulse.gov.in",
    role: "public",
    district: "Kolhapur",
    department: "Citizen Portal",
    phone: "+91-9765001122",
    initials: "AP",
  },
};

export const INITIAL_SETTINGS: AppSettings = {
  darkMode: false,
  emailAlerts: true,
  highRiskSms: true,
  weeklyDigest: false,
  apiEndpointUrl: "http://localhost:8000/api",
  lowRiskThreshold: 40,
  highRiskThreshold: 70,
  defaultDistrict: "Pune",
  compactTables: false,
};

export const INITIAL_MODEL_METRICS: ModelMetrics = {
  version: "v1.0.0",
  accuracy: 0,
  f1Score: 0,
  rocAuc: 0,
  lastTrainedAt: "Loading...",
  trainingRows: 0,
};

export function buildInitialProjects(): LandProject[] {
  return [];
}

export const INITIAL_GRIEVANCES: GrievanceRecord[] = [];
export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [];
export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];
