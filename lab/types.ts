/**
 * Shared (server + browser) type definitions for the Adaption AI Lab.
 * This file must stay free of Node-only imports.
 */

export type LabLabel = 'legitimate' | 'fraudulent';
export type AssetKind = 'dataset' | 'model';
export type AssetStatus = 'processing' | 'ready' | 'failed';
export type DatasetRole = 'train' | 'test' | 'unspecified';

export interface AssetFile {
  name: string;
  size: number;
  sha256: string;
  format: string;
  addedAt: string;
}

export interface AssetSource {
  type: 'upload' | 'github';
  url?: string;
  ref?: string;
  path?: string;
}

export interface SchemaFieldCoverage {
  field: string;
  label: string;
  sourceColumn: string | null;
  present: number;
  missing: number;
  missingPct: number;
}

export interface IndicatorStat {
  id: string;
  label: string;
  severity: 'low' | 'medium' | 'high';
  total: number;
  fraudulent: number;
  legitimate: number;
  unlabeled: number;
}

export interface SampleRecord {
  index: number;
  jobTitle: string;
  company: string;
  description: string;
  salary: string;
  experience: string;
  applicationProcess: string;
  paymentDemand: boolean | null;
  label: LabLabel | 'unknown' | null;
  labelRaw: string;
  explanation: string;
}

export interface ColumnProfile {
  name: string;
  inferredType: string;
  missing: number;
  missingPct: number;
}

export interface DatasetAnalysis {
  format: 'csv' | 'jsonl';
  schemaKind: 'adaption_prompt_completion' | 'tabular';
  totalRecords: number;
  invalidRows: number;
  parseWarnings: string[];
  legitimate: number;
  fraudulent: number;
  unlabeled: number;
  unknownLabel: number;
  labelColumn: string | null;
  labelDistribution: Array<{ label: string; count: number }>;
  columns: ColumnProfile[];
  schemaFields: SchemaFieldCoverage[];
  duplicates: {
    exactDuplicateRecords: number;
    duplicatedTextRecords: number;
    duplicateTextGroups: number;
    conflictingLabelGroups: number;
  };
  paymentDemand: { annotatedTrue: number; annotatedFalse: number; notAnnotated: number };
  indicators: IndicatorStat[];
  sampleRecords: SampleRecord[];
  warnings: string[];
  analyzedAt: string;
}

export interface TrainingPoint {
  step: number;
  value: number;
}

export interface ModelInfo {
  kind: 'lora_adapter' | 'full_checkpoint' | 'unknown';
  kindEvidence: string[];
  checkpointFormats: string[];
  architecture: string | null;
  modelType: string | null;
  modelId: string | null;
  baseModel: string | null;
  peft: {
    type: string | null;
    taskType: string | null;
    rank: number | null;
    alpha: number | null;
    dropout: number | null;
    targetModules: string[];
  } | null;
  config: Record<string, string | number | boolean | null>;
  tensorSummary: {
    tensorCount: number;
    parameterCount: number;
    dtypes: Record<string, number>;
    loraTensors: number;
    metadata: Record<string, string>;
  } | null;
  training: {
    globalStep: number | null;
    epoch: number | null;
    numTrainEpochs: number | null;
    bestMetric: number | null;
    finalTrainLoss: number | null;
    finalEvalLoss: number | null;
    trainLoss: TrainingPoint[];
    evalLoss: TrainingPoint[];
  } | null;
  /** Reported only if the exported metadata itself contains a win-rate field. Not a classification metric. */
  reportedWinRate: { value: number; keyPath: string; source: string } | null;
  fileInventory: Array<{ name: string; size: number; role: string }>;
  missingRequired: string[];
  issues: string[];
  task: {
    taskType: string | null;
    family: 'generative' | 'sequence_classification' | 'unknown';
    note: string;
  };
  inspectedAt: string;
}

export interface LabAsset {
  id: string;
  kind: AssetKind;
  name: string;
  source: AssetSource;
  files: AssetFile[];
  createdAt: string;
  updatedAt: string;
  status: AssetStatus;
  error?: string;
  role?: DatasetRole;
  analysis?: DatasetAnalysis;
  modelInfo?: ModelInfo;
}

export type ImportStatus = 'queued' | 'running' | 'completed' | 'failed';

export interface ImportRecord {
  id: string;
  method: 'upload' | 'github';
  status: ImportStatus;
  label: string;
  startedAt: string;
  finishedAt?: string;
  progress: { stage: string; filesDone: number; filesTotal: number; bytesDone: number; bytesTotal: number };
  assetIds: string[];
  fileNames: string[];
  error?: string;
  warnings: string[];
  log: Array<{ at: string; message: string }>;
}

export interface ConfusionMatrix {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

export interface ClassificationMetrics {
  confusion: ConfusionMatrix;
  evaluated: number;
  invalid: number;
  coverage: number;
  accuracy: number | null;
  accuracyCi95: [number, number] | null;
  accuracyIncludingInvalid: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  specificity: number | null;
  falsePositiveRate: number | null;
  falseNegativeRate: number | null;
  balancedAccuracy: number | null;
  predictedFraudulent: number;
  predictedLegitimate: number;
  actualFraudulent: number;
  actualLegitimate: number;
}

export interface EvaluationError {
  kind: 'false_positive' | 'false_negative';
  index: number;
  jobTitle: string;
  company: string;
  excerpt: string;
  modelExplanation: string;
  ruleIndicators: string[];
}

export interface EvaluationRecord {
  id: string;
  status: 'running' | 'completed' | 'failed';
  createdAt: string;
  finishedAt?: string;
  modelAssetId: string;
  modelName: string;
  testDatasetId: string;
  testDatasetName: string;
  trainDatasetId?: string;
  requestedSamples: number;
  sampledRecords: number;
  excludedForLeakage: number;
  leakageChecked: boolean;
  seed: number;
  inferenceEndpointHost: string | null;
  inferenceModelName: string | null;
  progress: { done: number; total: number };
  metrics?: ClassificationMetrics;
  invalidBreakdown?: Record<string, number>;
  errors: EvaluationError[];
  winRate: ModelInfo['reportedWinRate'];
  error?: string;
  notes: string[];
}

export interface RuleEvidence {
  id: string;
  label: string;
  severity: 'low' | 'medium' | 'high';
  excerpts: string[];
}

export interface PredictionResult {
  id: string;
  createdAt: string;
  modelAssetId: string;
  modelName: string;
  inputSource: { type: 'pasted' } | { type: 'dataset'; datasetId: string; datasetName: string; index: number };
  inputExcerpt: string;
  outputStatus: 'valid' | 'invalid_output' | 'unmapped_label' | 'error';
  predictedLabel: LabLabel | null;
  rawLabel: string | null;
  modelIndicators: string[];
  modelExplanation: string | null;
  modelRecommendedAction: string | null;
  issues: string[];
  ruleEvidence: RuleEvidence[];
  policyAction: string;
  risk: { supported: false; reason: string };
  confidence: { supported: false; reason: string };
  groundTruth: LabLabel | 'unknown' | null;
  rawOutputExcerpt: string | null;
  error?: string;
  inferenceEndpointHost: string | null;
  latencyMs: number | null;
}

export interface LabStatus {
  inference: {
    configured: boolean;
    host: string | null;
    modelName: string | null;
    setupHint: string;
  };
  github: { tokenConfigured: boolean };
  storage: { persistent: boolean; note: string };
  limits: {
    maxDatasetMb: number;
    maxModelMb: number;
    maxEvalSamples: number;
  };
  formats: { dataset: string[]; model: string[] };
  admin: { email: string | null };
}
