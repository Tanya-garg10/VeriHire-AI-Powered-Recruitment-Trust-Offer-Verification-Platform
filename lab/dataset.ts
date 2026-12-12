import crypto from 'crypto';
import fsp from 'fs/promises';
import { parseCsv } from './csv';
import { extractJsonObject } from './json';
import { indicatorIds, INDICATOR_RULES } from './indicators';
import type {
  ColumnProfile,
  DatasetAnalysis,
  IndicatorStat,
  LabLabel,
  SampleRecord,
  SchemaFieldCoverage,
} from './types';

export interface NormalizedRecord {
  index: number;
  jobTitle: string;
  company: string;
  description: string;
  salary: string;
  experience: string;
  employmentType: string;
  applicationProcess: string;
  recruiterContact: string;
  paymentDemand: boolean | null;
  labelRaw: string;
  label: LabLabel | 'unknown' | null;
  explanation: string;
  annotatedIndicators: string[];
  recommendedAction: string;
  extraText: string;
}

export interface LoadedDataset {
  format: 'csv' | 'jsonl';
  schemaKind: 'adaption_prompt_completion' | 'tabular';
  records: NormalizedRecord[];
  rawHashes: string[];
  columns: ColumnProfile[];
  columnMap: Record<string, string | null>;
  labelColumn: string | null;
  invalidRows: number;
  warnings: string[];
}

type FieldKey =
  | 'jobTitle'
  | 'company'
  | 'description'
  | 'salary'
  | 'experience'
  | 'employmentType'
  | 'applicationProcess'
  | 'recruiterContact'
  | 'paymentDemand'
  | 'label'
  | 'explanation'
  | 'indicators'
  | 'recommendedAction';

const FIELD_ALIASES: Record<FieldKey, string[]> = {
  jobTitle: ['job_title', 'title', 'position', 'designation', 'role', 'job_role'],
  company: ['company_name', 'company', 'employer', 'organization', 'organisation'],
  description: ['job_description', 'description', 'posting', 'job_text', 'text', 'body'],
  salary: ['salary_or_stipend', 'salary', 'salary_range', 'compensation', 'stipend', 'ctc', 'pay'],
  experience: ['experience_required', 'required_experience', 'experience', 'experience_level'],
  employmentType: ['employment_type', 'job_type'],
  applicationProcess: ['application_process', 'how_to_apply', 'hiring_process', 'selection_process'],
  recruiterContact: ['recruiter_contact', 'contact', 'contact_details'],
  paymentDemand: ['payment_demand', 'asks_for_payment', 'fee_required', 'requires_payment'],
  label: ['label', 'fraudulent', 'is_fraud', 'is_fraudulent', 'classification', 'class', 'target'],
  explanation: ['explanation', 'reasoning', 'rationale'],
  indicators: ['suspicious_indicators', 'indicators', 'red_flags'],
  recommendedAction: ['recommended_action', 'action'],
};

const SCHEMA_LABELS: Array<{ key: FieldKey; label: string }> = [
  { key: 'jobTitle', label: 'Job title' },
  { key: 'company', label: 'Company' },
  { key: 'description', label: 'Description' },
  { key: 'salary', label: 'Salary' },
  { key: 'experience', label: 'Experience' },
  { key: 'applicationProcess', label: 'Application process' },
  { key: 'paymentDemand', label: 'Payment demand' },
  { key: 'label', label: 'Label' },
  { key: 'explanation', label: 'Explanation' },
];

const PROMPT_COLUMNS = ['enhanced_prompt', 'prompt', 'input', 'instruction'];
const COMPLETION_COLUMNS = ['enhanced_completion', 'completion', 'output', 'response'];
const EXTRA_TEXT_KEYS = ['requirements', 'benefits', 'company_profile'];

const FRAUD_WORDS = new Set(['1', 'true', 'fraud', 'fraudulent', 'fake', 'scam', 'spam', 'yes', 'malicious']);
const LEGIT_WORDS = new Set(['0', 'false', 'legitimate', 'legit', 'real', 'genuine', 'authentic', 'no', 'benign']);

export function normalizeLabel(raw: unknown): LabLabel | 'unknown' | null {
  if (raw === null || raw === undefined) return null;
  const v = String(raw).trim().toLowerCase();
  if (!v) return null;
  if (FRAUD_WORDS.has(v)) return 'fraudulent';
  if (LEGIT_WORDS.has(v)) return 'legitimate';
  return 'unknown';
}

function normKey(k: string): string {
  return k.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function toStr(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return v.map((x) => toStr(x)).filter(Boolean).join('; ');
  try {
    return JSON.stringify(v);
  } catch {
    return '';
  }
}

function toBool(v: unknown): boolean | null {
  if (typeof v === 'boolean') return v;
  const s = toStr(v).toLowerCase();
  if (['true', '1', 'yes', 'y'].includes(s)) return true;
  if (['false', '0', 'no', 'n'].includes(s)) return false;
  return null;
}

function tryJsonObject(cell: unknown): Record<string, unknown> | null {
  if (cell && typeof cell === 'object' && !Array.isArray(cell)) return cell as Record<string, unknown>;
  if (typeof cell !== 'string') return null;
  const t = cell.trim();
  if (!t.includes('{')) return null;
  // Only treat the cell as structured when it is (fenced) JSON, not prose that happens to contain braces.
  if (!/^(```(json)?\s*)?\{/i.test(t)) return null;
  return extractJsonObject(t);
}
function lowerKeys(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) out[normKey(k)] = v;
  return out;
}

/** Flatten one raw row (CSV or JSONL) into a single key space, expanding JSON prompt/completion cells. */
function flattenRow(row: Record<string, unknown>): { flat: Record<string, unknown>; embedded: boolean } {
  const base = lowerKeys(row);
  let embedded = false;
  const flat: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(base)) {
    if (PROMPT_COLUMNS.includes(k) || COMPLETION_COLUMNS.includes(k)) continue;
    flat[k] = v;
  }
  for (const col of PROMPT_COLUMNS) {
    if (!(col in base)) continue;
    const obj = tryJsonObject(base[col]);
    if (obj) {
      embedded = true;
      Object.assign(flat, lowerKeys(obj));
    } else if (typeof base[col] === 'string' && base[col] && !('description' in flat) && !('job_description' in flat)) {
      flat.description = base[col];
    }
  }
  for (const col of COMPLETION_COLUMNS) {
    if (!(col in base)) continue;
    const obj = tryJsonObject(base[col]);
    if (obj) {
      embedded = true;
      Object.assign(flat, lowerKeys(obj));
    }
  }
  return { flat, embedded };
}

function pick(flat: Record<string, unknown>, key: FieldKey): { value: unknown; column: string | null } {
  for (const alias of FIELD_ALIASES[key]) {
    if (alias in flat) return { value: flat[alias], column: alias };
  }
  return { value: undefined, column: null };
}

function normalizeRow(index: number, flat: Record<string, unknown>, used: Record<string, string | null>): NormalizedRecord {
  const get = (key: FieldKey) => {
    const { value, column } = pick(flat, key);
    if (column && !used[key]) used[key] = column;
    return value;
  };
  const labelRawValue = get('label');
  const indicatorsValue = get('indicators');
  const extraText = EXTRA_TEXT_KEYS.map((k) => toStr(flat[k])).filter(Boolean).join('\n');
  return {
    index,
    jobTitle: toStr(get('jobTitle')),
    company: toStr(get('company')),
    description: toStr(get('description')),
    salary: toStr(get('salary')),
    experience: toStr(get('experience')),
    employmentType: toStr(get('employmentType')),
    applicationProcess: toStr(get('applicationProcess')),
    recruiterContact: toStr(get('recruiterContact')),
    paymentDemand: toBool(get('paymentDemand')),
    labelRaw: toStr(labelRawValue),
    label: normalizeLabel(labelRawValue),
    explanation: toStr(get('explanation')),
    annotatedIndicators: Array.isArray(indicatorsValue)
      ? indicatorsValue.map((x) => toStr(x)).filter(Boolean)
      : toStr(indicatorsValue)
        ? [toStr(indicatorsValue)]
        : [],
    recommendedAction: toStr(get('recommendedAction')),
    extraText,
  };
}

function inferType(values: string[]): string {
  const sample = values.filter((v) => v.trim() !== '').slice(0, 200);
  if (sample.length === 0) return 'empty';
  if (sample.every((v) => /^(true|false)$/i.test(v))) return 'boolean';
  if (sample.every((v) => /^-?\d+(\.\d+)?$/.test(v))) return 'number';
  if (sample.every((v) => v.trim().startsWith('{') || v.trim().startsWith('['))) return 'json';
  return 'text';
}

export function parseDatasetText(
  text: string,
  format: 'csv' | 'jsonl',
): LoadedDataset {
  const warnings: string[] = [];
  let invalidRows = 0;
  const rawRows: Array<Record<string, unknown>> = [];
  const columnNames: string[] = [];

  if (format === 'csv') {
    const rows = parseCsv(text);
    if (rows.length === 0) throw new DatasetError('The CSV file is empty.');
    const header = rows[0].map((h) => h.trim());
    if (header.every((h) => h === '')) throw new DatasetError('The CSV header row is empty.');
    const dupes = header.filter((h, i) => header.indexOf(h) !== i);
    if (dupes.length) warnings.push(`Duplicate column names: ${[...new Set(dupes)].join(', ')}.`);
    columnNames.push(...header);
    for (let r = 1; r < rows.length; r += 1) {
      const cells = rows[r];
      if (cells.length !== header.length) {
        invalidRows += 1;
        if (invalidRows <= 3) warnings.push(`Row ${r + 1} has ${cells.length} fields; expected ${header.length}. Row skipped.`);
        continue;
      }
      const obj: Record<string, unknown> = {};
      header.forEach((h, i) => {
        obj[h] = cells[i];
      });
      rawRows.push(obj);
    }
  } else {
    const keys = new Set<string>();
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
    lines.forEach((line, i) => {
      if (!line.trim()) return;
      try {
        const parsed: unknown = JSON.parse(line);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
        const obj = parsed as Record<string, unknown>;
        Object.keys(obj).forEach((k) => keys.add(k));
        rawRows.push(obj);
      } catch {
        invalidRows += 1;
        if (invalidRows <= 3) warnings.push(`Line ${i + 1} is not a valid JSON object. Line skipped.`);
      }
    });
    columnNames.push(...keys);
  }

  if (invalidRows > 3) warnings.push(`${invalidRows - 3} additional invalid rows were skipped.`);
  if (rawRows.length === 0) {
    throw new DatasetError('No valid records were found in the file.');
  }

  const used: Record<string, string | null> = {};
  let embeddedCount = 0;
  const records: NormalizedRecord[] = [];
  const rawHashes: string[] = [];
  rawRows.forEach((raw, i) => {
    const { flat, embedded } = flattenRow(raw);
    if (embedded) embeddedCount += 1;
    records.push(normalizeRow(i, flat, used));
    rawHashes.push(crypto.createHash('sha1').update(JSON.stringify(raw)).digest('hex'));
  });

  const columns: ColumnProfile[] = columnNames.map((name) => {
    const values = rawRows.map((r) => toStr(r[name]));
    const missing = values.filter((v) => v === '').length;
    return {
      name,
      inferredType: inferType(values),
      missing,
      missingPct: round((missing / rawRows.length) * 100),
    };
  });

  const columnMap: Record<string, string | null> = {};
  for (const { key } of SCHEMA_LABELS) columnMap[key] = used[key] ?? null;

  return {
    format,
    schemaKind: embeddedCount > rawRows.length / 2 ? 'adaption_prompt_completion' : 'tabular',
    records,
    rawHashes,
    columns,
    columnMap,
    labelColumn: used.label ?? null,
    invalidRows,
    warnings,
  };
}

export class DatasetError extends Error {}

const cache = new Map<string, LoadedDataset>();

export async function loadDatasetFile(
  filePath: string,
  format: 'csv' | 'jsonl',
  cacheKey?: string,
): Promise<LoadedDataset> {
  if (cacheKey && cache.has(cacheKey)) {
    const hit = cache.get(cacheKey)!;
    cache.delete(cacheKey);
    cache.set(cacheKey, hit);
    return hit;
  }
  const buf = await fsp.readFile(filePath);
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    throw new DatasetError('The file is not valid UTF-8 text. Re-export the dataset as UTF-8.');
  }
  const loaded = parseDatasetText(text, format);
  if (cacheKey) {
    cache.set(cacheKey, loaded);
    while (cache.size > 3) cache.delete(cache.keys().next().value as string);
  }
  return loaded;
}

export function dropDatasetCache(key: string): void {
  cache.delete(key);
}

/** Text of the posting itself. Never includes label, explanation or annotated indicators. */
export function postingText(r: NormalizedRecord): string {
  return [
    r.jobTitle,
    r.company,
    r.description,
    r.salary,
    r.experience,
    r.employmentType,
    r.applicationProcess,
    r.recruiterContact,
    r.extraText,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Model input: posting fields only. Annotation fields (label, explanation, indicators, payment flag, action) are withheld. */
export function postingForModel(r: NormalizedRecord): Record<string, string> {
  const out: Record<string, string> = {};
  const set = (k: string, v: string) => {
    if (v) out[k] = v;
  };
  set('job_title', r.jobTitle);
  set('company_name', r.company);
  set('job_description', [r.description, r.extraText].filter(Boolean).join('\n'));
  set('salary_or_stipend', r.salary);
  set('experience_required', r.experience);
  set('employment_type', r.employmentType);
  set('application_process', r.applicationProcess);
  set('recruiter_contact', r.recruiterContact);
  return out;
}

export function textFingerprint(r: NormalizedRecord): string {
  const norm = postingText(r).toLowerCase().replace(/\s+/g, ' ').trim();
  return crypto.createHash('sha1').update(norm).digest('hex');
}

function round(n: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

const clip = (s: string, n = 500) => (s.length > n ? `${s.slice(0, n)}…` : s);

export function toSample(r: NormalizedRecord): SampleRecord {
  return {
    index: r.index,
    jobTitle: clip(r.jobTitle, 200),
    company: clip(r.company, 200),
    description: clip(r.description),
    salary: clip(r.salary, 200),
    experience: clip(r.experience, 100),
    applicationProcess: clip(r.applicationProcess),
    paymentDemand: r.paymentDemand,
    label: r.label,
    labelRaw: r.labelRaw,
    explanation: clip(r.explanation),
  };
}

export function analyzeDataset(ds: LoadedDataset): DatasetAnalysis {
  const { records } = ds;
  const total = records.length;
  const warnings = [...ds.warnings];

  let legitimate = 0;
  let fraudulent = 0;
  let unlabeled = 0;
  let unknownLabel = 0;
  const rawLabelCounts = new Map<string, number>();
  const payment = { annotatedTrue: 0, annotatedFalse: 0, notAnnotated: 0 };
  const indicatorCounts = new Map<string, IndicatorStat>(
    INDICATOR_RULES.map((r) => [
      r.id,
      { id: r.id, label: r.label, severity: r.severity, total: 0, fraudulent: 0, legitimate: 0, unlabeled: 0 },
    ]),
  );
  const textGroups = new Map<string, { count: number; labels: Set<string> }>();
  const fieldPresent: Record<string, number> = {};

  const present = (key: string, cond: boolean) => {
    if (cond) fieldPresent[key] = (fieldPresent[key] ?? 0) + 1;
  };

  for (const r of records) {
    if (r.label === 'legitimate') legitimate += 1;
    else if (r.label === 'fraudulent') fraudulent += 1;
    else if (r.label === 'unknown') unknownLabel += 1;
    else unlabeled += 1;
    if (r.label !== null) rawLabelCounts.set(r.labelRaw, (rawLabelCounts.get(r.labelRaw) ?? 0) + 1);

    if (r.paymentDemand === true) payment.annotatedTrue += 1;
    else if (r.paymentDemand === false) payment.annotatedFalse += 1;
    else payment.notAnnotated += 1;

    present('jobTitle', r.jobTitle !== '');
    present('company', r.company !== '');
    present('description', r.description !== '');
    present('salary', r.salary !== '');
    present('experience', r.experience !== '');
    present('applicationProcess', r.applicationProcess !== '');
    present('paymentDemand', r.paymentDemand !== null);
    present('label', r.label !== null);
    present('explanation', r.explanation !== '');

    for (const id of indicatorIds(postingText(r))) {
      const stat = indicatorCounts.get(id)!;
      stat.total += 1;
      if (r.label === 'fraudulent') stat.fraudulent += 1;
      else if (r.label === 'legitimate') stat.legitimate += 1;
      else stat.unlabeled += 1;
    }

    const fp = textFingerprint(r);
    const g = textGroups.get(fp) ?? { count: 0, labels: new Set<string>() };
    g.count += 1;
    if (r.label === 'legitimate' || r.label === 'fraudulent') g.labels.add(r.label);
    textGroups.set(fp, g);
  }

  const exactSeen = new Set<string>();
  let exactDuplicateRecords = 0;
  for (const h of ds.rawHashes) {
    if (exactSeen.has(h)) exactDuplicateRecords += 1;
    else exactSeen.add(h);
  }

  let duplicatedTextRecords = 0;
  let duplicateTextGroups = 0;
  let conflictingLabelGroups = 0;
  for (const g of textGroups.values()) {
    if (g.count > 1) {
      duplicatedTextRecords += g.count - 1;
      duplicateTextGroups += 1;
      if (g.labels.size > 1) conflictingLabelGroups += 1;
    }
  }

  const schemaFields: SchemaFieldCoverage[] = SCHEMA_LABELS.map(({ key, label }) => {
    const p = fieldPresent[key] ?? 0;
    return {
      field: key,
      label,
      sourceColumn: ds.columnMap[key] ?? null,
      present: p,
      missing: total - p,
      missingPct: round(((total - p) / total) * 100),
    };
  });

  if (ds.labelColumn === null) warnings.push('No label column was found. Classification metrics cannot be computed from this dataset.');
  if (unknownLabel > 0) warnings.push(`${unknownLabel} records have label values that are neither legitimate nor fraudulent.`);
  if (conflictingLabelGroups > 0) warnings.push(`${conflictingLabelGroups} groups of identical postings carry conflicting labels.`);
  if (duplicatedTextRecords > 0) warnings.push(`${duplicatedTextRecords} records repeat the text of another record.`);
  const missingCore = schemaFields.filter((f) => f.sourceColumn === null && f.field !== 'label');
  if (missingCore.length) warnings.push(`Schema fields not found in this file: ${missingCore.map((f) => f.label).join(', ')}.`);

  // Variety for the preview: both classes first, then anything else.
  const sample: NormalizedRecord[] = [];
  for (const wanted of ['fraudulent', 'legitimate'] as const) {
    sample.push(...records.filter((r) => r.label === wanted).slice(0, 4));
  }
  if (sample.length < 8) {
    const ids = new Set(sample.map((s) => s.index));
    sample.push(...records.filter((r) => !ids.has(r.index)).slice(0, 8 - sample.length));
  }

  return {
    format: ds.format,
    schemaKind: ds.schemaKind,
    totalRecords: total,
    invalidRows: ds.invalidRows,
    parseWarnings: ds.warnings,
    legitimate,
    fraudulent,
    unlabeled,
    unknownLabel,
    labelColumn: ds.labelColumn,
    labelDistribution: [...rawLabelCounts.entries()]
      .map(([label, count]) => ({ label: label || '(empty)', count }))
      .sort((a, b) => b.count - a.count),
    columns: ds.columns,
    schemaFields,
    duplicates: { exactDuplicateRecords, duplicatedTextRecords, duplicateTextGroups, conflictingLabelGroups },
    paymentDemand: payment,
    indicators: [...indicatorCounts.values()].filter((s) => s.total > 0).sort((a, b) => b.total - a.total),
    sampleRecords: sample.map(toSample),
    warnings,
    analyzedAt: new Date().toISOString(),
  };
}
