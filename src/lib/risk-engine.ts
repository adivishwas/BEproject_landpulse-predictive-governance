export type RiskCategory = "Low" | "Medium" | "High";
export type ProjectType = "Highway" | "Rail" | "Metro" | "Industrial";
export type LifecycleStage =
  | "SIA"
  | "Sec 11/19 Notification"
  | "Award & Compensation"
  | "Possession";

export interface RiskInput {
  compensationDisbursed: number; // 0-100
  activeLegalDisputes: number; // 0-60
  documentationScore: number; // 0-100
  affectedFamilies: number;
  landAreaHectares: number;
  lifecycleStage: LifecycleStage;
  stakeholderResponsiveness?: number; // 1-10, default 6
}

export interface ShapDriver {
  feature: string;
  impact: number; // positive increases risk, negative reduces risk
  detail: string;
}

export interface RiskAssessmentResult {
  riskScore: number; // 0-100
  delayProbability: number; // 0-100
  predictedDelayMonths: number;
  category: RiskCategory;
  shapDrivers: ShapDriver[];
  recommendations: string[];
}

export function getRiskCategory(
  riskScore: number,
  lowThreshold = 40,
  highThreshold = 70,
): RiskCategory {
  if (riskScore >= highThreshold) return "High";
  if (riskScore >= lowThreshold) return "Medium";
  return "Low";
}

export function computeRiskAssessment(
  input: RiskInput,
  thresholds?: { low: number; high: number },
): RiskAssessmentResult {
  const comp = Math.max(0, Math.min(100, input.compensationDisbursed));
  const disputes = Math.max(0, Math.min(60, input.activeLegalDisputes));
  const docs = Math.max(0, Math.min(100, input.documentationScore));
  const responsiveness = Math.max(1, Math.min(10, input.stakeholderResponsiveness ?? 6));

  // Feature contributions anchored around a 32-point baseline
  const disputeImpact = Math.round(Math.min(34, disputes * 1.15));
  const compLagImpact = Math.round((100 - comp) * 0.32) - 8;
  const docImpact = Math.round((65 - docs) * 0.28);
  const stakeholderImpact = Math.round((6 - responsiveness) * 2.6);
  const scaleImpact =
    input.affectedFamilies > 1500 ? 7 : input.affectedFamilies > 700 ? 3 : -2;
  const stageMap: Record<LifecycleStage, number> = {
    SIA: 5,
    "Sec 11/19 Notification": 3,
    "Award & Compensation": 1,
    Possession: -6,
  };
  const stageImpact = stageMap[input.lifecycleStage];

  const rawScore =
    32 +
    disputeImpact +
    compLagImpact +
    docImpact +
    stakeholderImpact +
    scaleImpact +
    stageImpact;
  const riskScore = Math.max(8, Math.min(98, Math.round(rawScore)));
  const delayProbability = Math.max(6, Math.min(97, Math.round(riskScore * 0.96 + 2)));
  const predictedDelayMonths = Number(
    Math.max(0.5, (riskScore / 100) * 16 + disputes * 0.14).toFixed(1),
  );

  const shapDrivers: ShapDriver[] = [
    {
      feature: "Pending Court Disputes",
      impact: disputeImpact,
      detail: `${disputes} active land title & compensation petitions`,
    },
    {
      feature: "Compensation Disbursal Lag",
      impact: compLagImpact,
      detail: `${comp}% of R&R award amount disbursed to PAFs`,
    },
    {
      feature: "Documentation Completeness",
      impact: docImpact,
      detail: `${docs}% verified 7/12 extracts & joint measurement sheets`,
    },
    {
      feature: "Stakeholder Responsiveness",
      impact: stakeholderImpact,
      detail: `Gram Sabha & LAO coordination index ${responsiveness}/10`,
    },
    {
      feature: "Affected Family Scale",
      impact: scaleImpact,
      detail: `${input.affectedFamilies.toLocaleString("en-IN")} families across ${input.landAreaHectares} ha`,
    },
    {
      feature: `Stage: ${input.lifecycleStage}`,
      impact: stageImpact,
      detail: "RFCTLARR Act 2013 statutory progression weight",
    },
  ].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

  const recommendations: string[] = [];
  if (disputes >= 10) {
    recommendations.push(
      `Convene a Fast-Track Lok Adalat & Special Land Acquisition Tribunal camp to clear ${disputes} pending petitions.`,
    );
  }
  if (comp < 65) {
    recommendations.push(
      `Expedite Direct Benefit Transfer (DBT) escrow disbursement to lift compensation coverage from ${comp}% above 80%.`,
    );
  }
  if (docs < 75) {
    recommendations.push(
      `Deploy Talathi-level digitization squads to resolve missing 7/12 mutation entries and Joint Measurement Surveys (${docs}% complete).`,
    );
  }
  if (responsiveness < 6) {
    recommendations.push(
      "Schedule bi-weekly Gram Sabha grievance hearings with the District Collector and R&R Administrator.",
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      "Project is tracking within low-risk tolerances. Maintain monthly escrow audits and digital possession handovers.",
    );
  }

  const category = getRiskCategory(
    riskScore,
    thresholds?.low ?? 40,
    thresholds?.high ?? 70,
  );

  return {
    riskScore,
    delayProbability,
    predictedDelayMonths,
    category,
    shapDrivers,
    recommendations,
  };
}