import {
  computeRiskAssessment,
  type LifecycleStage,
  type ProjectType,
} from "./risk-engine";

export type UserRole = "admin" | "officer" | "public";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  district: string;
  department: string;
  phone: string;
  initials: string;
  passwordHash: string;
}

export interface LandProject {
  id: string;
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
  delayProbability: number;
  riskScore: number;
  predictedDelayMonths: number;
  lat: number;
  lng: number;
  rehabProgress: number;
  lastUpdated: string;
}

export interface GrievanceRecord {
  id: string;
  projectId: string;
  projectName: string;
  citizenName: string;
  citizenEmail: string;
  district: string;
  category: "Compensation Delay" | "Land Valuation" | "Rehabilitation" | "Title Dispute";
  description: string;
  status: "Pending" | "Under Review" | "Resolved";
  submittedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  actionType: "Prediction" | "Simulation" | "Model Retrain" | "Assessment" | "Grievance";
  target: string;
  summary: string;
  riskDelta?: string;
}

export interface ModelMetrics {
  version: string;
  accuracy: number;
  f1Score: number;
  rocAuc: number;
  lastTrainedAt: string;
  trainingRows: number;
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
    id: "USR-ADM-01",
    name: "Dr. Arvind Kulkarni",
    email: "admin@landpulse.gov.in",
    role: "admin",
    district: "Mumbai",
    department: "State Infrastructure Analytics & ML Ops",
    phone: "+91 22 2202 8410",
    initials: "AK",
    passwordHash: "admin123",
  },
  officer: {
    id: "USR-OFF-02",
    name: "Priya Deshmukh, IAS",
    email: "officer@landpulse.gov.in",
    role: "officer",
    district: "Pune",
    department: "Office of the District Collector & LAO",
    phone: "+91 20 2611 4920",
    initials: "PD",
    passwordHash: "officer123",
  },
  public: {
    id: "USR-PUB-03",
    name: "Ramesh Patil",
    email: "citizen@landpulse.in",
    role: "public",
    district: "Nashik",
    department: "Affected Landowner / Citizen Portal",
    phone: "+91 98220 44190",
    initials: "RP",
    passwordHash: "citizen123",
  },
};

interface ProjectSeed {
  id: string;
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
  rehabProgress: number;
  lastUpdated: string;
}

const RAW_PROJECTS: ProjectSeed[] = [
  { id: "LP-MH-001", name: "Samruddhi Expressway Phase 2", district: "Nashik", state: "Maharashtra", type: "Highway", landAreaHectares: 1420, affectedFamilies: 1840, compensationDisbursed: 44, activeLegalDisputes: 27, documentationScore: 58, stakeholderResponsiveness: 4, lifecycleStage: "Award & Compensation", lat: 19.9975, lng: 73.7898, rehabProgress: 48, lastUpdated: "2026-11-28" },
  { id: "LP-MH-002", name: "Pune Outer Ring Road (West)", district: "Pune", state: "Maharashtra", type: "Highway", landAreaHectares: 1165, affectedFamilies: 2150, compensationDisbursed: 39, activeLegalDisputes: 32, documentationScore: 54, stakeholderResponsiveness: 4, lifecycleStage: "Sec 11/19 Notification", lat: 18.5204, lng: 73.8567, rehabProgress: 41, lastUpdated: "2026-12-01" },
  { id: "LP-GJ-003", name: "Mumbai-Ahmedabad High Speed Rail", district: "Palghar", state: "Maharashtra", type: "Rail", landAreaHectares: 980, affectedFamilies: 1620, compensationDisbursed: 68, activeLegalDisputes: 16, documentationScore: 76, stakeholderResponsiveness: 6, lifecycleStage: "Award & Compensation", lat: 19.6967, lng: 72.7699, rehabProgress: 70, lastUpdated: "2026-11-30" },
  { id: "LP-MH-004", name: "Nagpur-Goa Shaktipeeth Expressway", district: "Kolhapur", state: "Maharashtra", type: "Highway", landAreaHectares: 2310, affectedFamilies: 2890, compensationDisbursed: 26, activeLegalDisputes: 38, documentationScore: 49, stakeholderResponsiveness: 3, lifecycleStage: "SIA", lat: 16.705, lng: 74.2433, rehabProgress: 28, lastUpdated: "2026-12-03" },
  { id: "LP-GJ-005", name: "Surat-Chennai Economic Expressway", district: "Surat", state: "Gujarat", type: "Highway", landAreaHectares: 1580, affectedFamilies: 1340, compensationDisbursed: 79, activeLegalDisputes: 8, documentationScore: 84, stakeholderResponsiveness: 8, lifecycleStage: "Award & Compensation", lat: 21.1702, lng: 72.8311, rehabProgress: 81, lastUpdated: "2026-11-26" },
  { id: "LP-MH-006", name: "Navi Mumbai Airport Rail Link", district: "Raigad", state: "Maharashtra", type: "Metro", landAreaHectares: 340, affectedFamilies: 620, compensationDisbursed: 86, activeLegalDisputes: 5, documentationScore: 91, stakeholderResponsiveness: 8, lifecycleStage: "Possession", lat: 18.9894, lng: 73.1175, rehabProgress: 89, lastUpdated: "2026-12-02" },
  { id: "LP-MH-007", name: "AURIC Shendra-Bidkin Industrial Node", district: "Chhatrapati Sambhajinagar", state: "Maharashtra", type: "Industrial", landAreaHectares: 1850, affectedFamilies: 940, compensationDisbursed: 92, activeLegalDisputes: 3, documentationScore: 94, stakeholderResponsiveness: 9, lifecycleStage: "Possession", lat: 19.8762, lng: 75.3433, rehabProgress: 94, lastUpdated: "2026-11-29" },
  { id: "LP-KA-008", name: "Bengaluru-Chennai Expressway Pkg 3", district: "Kolar", state: "Karnataka", type: "Highway", landAreaHectares: 890, affectedFamilies: 780, compensationDisbursed: 74, activeLegalDisputes: 11, documentationScore: 79, stakeholderResponsiveness: 7, lifecycleStage: "Award & Compensation", lat: 13.1367, lng: 78.1292, rehabProgress: 76, lastUpdated: "2026-11-27" },
  { id: "LP-MH-009", name: "Nagpur Metro Phase 2 Corridor", district: "Nagpur", state: "Maharashtra", type: "Metro", landAreaHectares: 145, affectedFamilies: 310, compensationDisbursed: 88, activeLegalDisputes: 4, documentationScore: 89, stakeholderResponsiveness: 8, lifecycleStage: "Possession", lat: 21.1458, lng: 79.0882, rehabProgress: 90, lastUpdated: "2026-12-01" },
  { id: "LP-MH-010", name: "Thane-Borivali Twin Tunnel Approach", district: "Thane", state: "Maharashtra", type: "Highway", landAreaHectares: 210, affectedFamilies: 860, compensationDisbursed: 52, activeLegalDisputes: 21, documentationScore: 63, stakeholderResponsiveness: 5, lifecycleStage: "Sec 11/19 Notification", lat: 19.2183, lng: 72.9781, rehabProgress: 55, lastUpdated: "2026-12-04" },
  { id: "LP-GJ-011", name: "Dholera SIR Freight Rail Spur", district: "Ahmedabad", state: "Gujarat", type: "Industrial", landAreaHectares: 1240, affectedFamilies: 510, compensationDisbursed: 83, activeLegalDisputes: 6, documentationScore: 86, stakeholderResponsiveness: 8, lifecycleStage: "Award & Compensation", lat: 22.2587, lng: 72.1897, rehabProgress: 85, lastUpdated: "2026-11-25" },
  { id: "LP-MH-012", name: "Konkan Railway Chiplun-Ratnagiri Doubling", district: "Ratnagiri", state: "Maharashtra", type: "Rail", landAreaHectares: 670, affectedFamilies: 1190, compensationDisbursed: 48, activeLegalDisputes: 19, documentationScore: 61, stakeholderResponsiveness: 5, lifecycleStage: "Sec 11/19 Notification", lat: 17.5323, lng: 73.5162, rehabProgress: 51, lastUpdated: "2026-12-02" },
];

export function buildInitialProjects(): LandProject[] {
  return RAW_PROJECTS.map((seed) => {
    const calc = computeRiskAssessment({
      compensationDisbursed: seed.compensationDisbursed,
      activeLegalDisputes: seed.activeLegalDisputes,
      documentationScore: seed.documentationScore,
      affectedFamilies: seed.affectedFamilies,
      landAreaHectares: seed.landAreaHectares,
      lifecycleStage: seed.lifecycleStage,
      stakeholderResponsiveness: seed.stakeholderResponsiveness,
    });
    return {
      ...seed,
      riskScore: calc.riskScore,
      delayProbability: calc.delayProbability,
      predictedDelayMonths: calc.predictedDelayMonths,
    };
  });
}

export const INITIAL_GRIEVANCES: GrievanceRecord[] = [
  {
    id: "GRV-2026-104",
    projectId: "LP-MH-001",
    projectName: "Samruddhi Expressway Phase 2",
    citizenName: "Ramesh Patil",
    citizenEmail: "citizen@landpulse.in",
    district: "Nashik",
    category: "Compensation Delay",
    description: "Second installment of solatium award for Survey No. 142/B pending 45 days after verification.",
    status: "Under Review",
    submittedAt: "2026-11-29",
  },
  {
    id: "GRV-2026-098",
    projectId: "LP-MH-002",
    projectName: "Pune Outer Ring Road (West)",
    citizenName: "Ramesh Patil",
    citizenEmail: "citizen@landpulse.in",
    district: "Pune",
    category: "Land Valuation",
    description: "Requesting market-rate reassessment for irrigated agricultural parcel under RFCTLARR Sec 26.",
    status: "Pending",
    submittedAt: "2026-12-02",
  },
  {
    id: "GRV-2026-081",
    projectId: "LP-MH-006",
    projectName: "Navi Mumbai Airport Rail Link",
    citizenName: "Ramesh Patil",
    citizenEmail: "citizen@landpulse.in",
    district: "Raigad",
    category: "Rehabilitation",
    description: "Alternative plot allotment letter and transit allowance confirmation received.",
    status: "Resolved",
    submittedAt: "2026-11-15",
  },
];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: "AUD-9012",
    timestamp: "2026-12-04 09:42",
    actorName: "Dr. Arvind Kulkarni",
    actorRole: "admin",
    actionType: "Model Retrain",
    target: "XGBoost-RFCTLARR v3.4",
    summary: "Retrained ensemble on 14,820 district parcels; accuracy improved to 94.2%.",
    riskDelta: "+0.6% Acc",
  },
  {
    id: "AUD-9011",
    timestamp: "2026-12-03 16:18",
    actorName: "Priya Deshmukh, IAS",
    actorRole: "officer",
    actionType: "Simulation",
    target: "Pune Outer Ring Road (West)",
    summary: "Simulated clearing 18 Lok Adalat disputes & raising DBT disbursal to 75%.",
    riskDelta: "-24 pts",
  },
  {
    id: "AUD-9010",
    timestamp: "2026-12-03 11:05",
    actorName: "Priya Deshmukh, IAS",
    actorRole: "officer",
    actionType: "Prediction",
    target: "Nagpur-Goa Shaktipeeth Expressway",
    summary: "Generated SHAP delay attribution report flagging 38 active court stays.",
    riskDelta: "High Risk",
  },
  {
    id: "AUD-9009",
    timestamp: "2026-12-01 14:22",
    actorName: "Dr. Arvind Kulkarni",
    actorRole: "admin",
    actionType: "Assessment",
    target: "Thane-Borivali Twin Tunnel Approach",
    summary: "Updated Sec 11/19 notification baseline with revised joint measurement score.",
    riskDelta: "-4 pts",
  },
];

export const INITIAL_MODEL_METRICS: ModelMetrics = {
  version: "XGBoost-SHAP v3.4",
  accuracy: 94.2,
  f1Score: 0.91,
  rocAuc: 0.95,
  lastTrainedAt: "2026-12-04 09:42 UTC",
  trainingRows: 14820,
};

export const INITIAL_SETTINGS: AppSettings = {
  darkMode: false,
  emailAlerts: true,
  highRiskSms: true,
  weeklyDigest: false,
  apiEndpointUrl: "https://ml-gateway.landpulse.gov.in/v1/predict",
  lowRiskThreshold: 40,
  highRiskThreshold: 70,
  defaultDistrict: "Pune",
  compactTables: false,
};

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "NTF-1",
    title: "Critical Delay Alert: Shaktipeeth Expressway",
    message: "Risk score crossed 85/100 due to 38 pending court stays in Kolhapur.",
    projectId: "LP-MH-004",
    severity: "high",
    timestamp: "18m ago",
    read: false,
  },
  {
    id: "NTF-2",
    title: "High Risk: Pune Outer Ring Road (West)",
    message: "Compensation disbursal remains at 39%; 32 active disputes require tribunal review.",
    projectId: "LP-MH-002",
    severity: "high",
    timestamp: "2h ago",
    read: false,
  },
  {
    id: "NTF-3",
    title: "High Risk: Samruddhi Expressway Phase 2",
    message: "Predicted delay increased to 15.8 months in Nashik package.",
    projectId: "LP-MH-001",
    severity: "medium",
    timestamp: "5h ago",
    read: false,
  },
];