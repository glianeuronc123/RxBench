import {
  BenchmarkType,
  ForecastScenarioConfig,
  MedicationBenchmark,
  VARIANCE_BAND_STEPS,
  WholesaleDatasetRecord,
} from '../data/pharmaData';

export interface VarianceStats {
  count: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  range: number;
  stdDev: number;
  cvPct: number;
}

export interface ContractReimbursementResult {
  multiplier: number;
  decimals: number;
  baseAwp: number;
  baseWac: number;
  baseNadac: number;
  baseAmp: number;
  base340b: number;
  adjAwp: number;
  adjWac: number;
  adjNadac: number;
  adjAmp: number;
  adj340b: number;
  activeBase: number;
  activeIngredientCost: number;
  feeComponent: number;
  activeTotalReimbursement: number;
  spreadVsNadac: number;
  spreadVsNadacPct: number;
  isBelowAcquisition: boolean;
  awpToWacRatio: number;
  awpToNadacRatio: number;
  nadacDiscountOffAwpPct: number;
  ampDiscountOffWacPct: number;
  discount340bOffAmpPct: number;
}

export interface SensitivityMatrixRow {
  pct: number;
  awpAdj: number;
  wacAdj: number;
  nadacAdj: number;
  ampAdj: number;
  price340bAdj: number;
  awpSpread: number;
  awpSpreadPct: number;
  wacSpread: number;
  wacSpreadPct: number;
}

export interface DatasetVarianceRow {
  dataset: WholesaleDatasetRecord;
  primaryValue: number;
  awpValue: number | null;
  wacValue: number | null;
  nadacOrFedValue: number | null;
  ampOr340bValue: number | null;
  vsNadacPct: number;
  isBaseNadac: boolean;
  metricLabel: string;
  fill: string;
  shortName: string;
}

export interface ForecastPoint {
  month: string;
  isForecast: boolean;
  awp: number;
  wac: number;
  nadac: number;
  amp: number;
  price340b: number;
  selectedAdjusted: number;
  ci80Low: number | null;
  ci80High: number | null;
  ci95Low: number | null;
  ci95High: number | null;
  ci95Band: [number, number] | null;
  ci80Band: [number, number] | null;
}

export interface RegressionSummary {
  annualizedSlopePct: number;
  rSquared: number;
  residualStdErr: number;
  projected12mUnit: number;
  projected12mChangePct: number;
}

export interface BudgetImpactRow {
  benchmark: BenchmarkType;
  avgUnit: number;
  rxCost: number;
  annualSpend: number;
  deltaVsAcquisition: number;
  deltaPct: number;
}

export interface AnnualBudgetImpactResult {
  baselineAcquisitionSpend: number;
  rows: BudgetImpactRow[];
}

/**
 * Financial half-away-from-zero rounding with epsilon guard against IEEE-754
 * binary representation artifacts (e.g. 0.0225 * 90 = 2.0249999999999999 -> 2.03).
 */
export function roundHalfUp(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  const sign = value < 0 ? -1 : 1;
  const shifted = Math.abs(value) * factor + 1e-11;
  return (sign * Math.floor(shifted + 0.5)) / factor;
}

/**
 * HRSA 42 CFR §10.10 statutory 340B Ceiling Price formula:
 * 340B Ceiling = max($0.01 Penny Pricing floor, AMP - URA).
 */
export function calc340bCeilingFromAmpUra(
  ampUnit: number,
  uraUnit: number,
  decimals = 4
): number {
  const raw = ampUnit - uraUnit;
  if (!Number.isFinite(raw) || raw <= 0.01) {
    return 0.01;
  }
  return roundHalfUp(raw, decimals);
}

export function getMedBasePrice(
  med: MedicationBenchmark,
  benchmark: BenchmarkType
): number {
  switch (benchmark) {
    case 'AWP':
      return med.baseAwp;
    case 'WAC':
      return med.baseWac;
    case 'NADAC':
      return med.baseNadac;
    case 'AMP':
      return med.baseAmp;
    case '340B':
      return med.base340b;
  }
}

export function getHistoryBenchmarkValue(
  pt: { awp: number; wac: number; nadac: number; amp: number; price340b: number },
  benchmark: BenchmarkType
): number {
  switch (benchmark) {
    case 'AWP':
      return pt.awp;
    case 'WAC':
      return pt.wac;
    case 'NADAC':
      return pt.nadac;
    case 'AMP':
      return pt.amp;
    case '340B':
      return pt.price340b;
  }
}

export function applyAdjustment(basePrice: number, adjustmentPct: number): number {
  const adjusted = (basePrice * (100 + adjustmentPct)) / 100;
  return Math.max(0, adjusted);
}

export function calcPercentChange(startValue: number, endValue: number): number {
  if (!Number.isFinite(startValue) || startValue <= 0) return 0;
  return ((endValue - startValue) / startValue) * 100;
}

export function calcBase100Index(value: number, startValue: number): number {
  if (!Number.isFinite(startValue) || startValue <= 0) return 100;
  return roundHalfUp((value / startValue) * 100, 2);
}

export function formatCurrency(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const effectiveDecimals = abs > 0 && abs < 1 ? Math.max(decimals, 4) : decimals;
  const rounded = roundHalfUp(value, effectiveDecimals);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: effectiveDecimals,
    maximumFractionDigits: effectiveDecimals,
  }).format(rounded);
}

export function formatCompactCurrency(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `$${roundHalfUp(value / 1_000_000, 2).toFixed(2)}M`;
  }
  if (abs >= 10_000) {
    return `$${roundHalfUp(value / 1_000, 1).toFixed(1)}K`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(roundHalfUp(value, 0));
}

export function formatSignedPct(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = roundHalfUp(value, decimals);
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  const sign = normalized > 0 ? '+' : '';
  return `${sign}${normalized.toFixed(decimals)}%`;
}

export function calcContractReimbursement(params: {
  med: MedicationBenchmark;
  activeBenchmark: BenchmarkType;
  adjustmentPct: number;
  dispensingFee: number;
  unitScope: 'unit' | 'package';
}): ContractReimbursementResult {
  const { med, activeBenchmark, adjustmentPct, dispensingFee, unitScope } = params;
  const multiplier = unitScope === 'package' ? med.packageSize : 1;
  const decimals = unitScope === 'package' ? 2 : med.precisionDecimals;

  const baseAwp = med.baseAwp * multiplier;
  const baseWac = med.baseWac * multiplier;
  const baseNadac = med.baseNadac * multiplier;
  const baseAmp = med.baseAmp * multiplier;
  const base340b = med.base340b * multiplier;

  const adjAwp = applyAdjustment(baseAwp, adjustmentPct);
  const adjWac = applyAdjustment(baseWac, adjustmentPct);
  const adjNadac = applyAdjustment(baseNadac, adjustmentPct);
  const adjAmp = applyAdjustment(baseAmp, adjustmentPct);
  const adj340b = applyAdjustment(base340b, adjustmentPct);

  const activeBase = getMedBasePrice(med, activeBenchmark) * multiplier;
  const activeIngredientCost = applyAdjustment(activeBase, adjustmentPct);
  const feeComponent =
    unitScope === 'package' ? dispensingFee : dispensingFee / med.packageSize;
  const activeTotalReimbursement = activeIngredientCost + feeComponent;
  const spreadVsNadac = activeTotalReimbursement - baseNadac;
  const spreadVsNadacPct = calcPercentChange(baseNadac, activeTotalReimbursement);
  const isBelowAcquisition = spreadVsNadac < 0;

  return {
    multiplier,
    decimals,
    baseAwp,
    baseWac,
    baseNadac,
    baseAmp,
    base340b,
    adjAwp,
    adjWac,
    adjNadac,
    adjAmp,
    adj340b,
    activeBase,
    activeIngredientCost,
    feeComponent,
    activeTotalReimbursement,
    spreadVsNadac,
    spreadVsNadacPct,
    isBelowAcquisition,
    awpToWacRatio: baseWac > 0 ? baseAwp / baseWac : 0,
    awpToNadacRatio: baseNadac > 0 ? baseAwp / baseNadac : 0,
    nadacDiscountOffAwpPct: baseAwp > 0 ? ((baseAwp - baseNadac) / baseAwp) * 100 : 0,
    ampDiscountOffWacPct: baseWac > 0 ? ((baseWac - baseAmp) / baseWac) * 100 : 0,
    discount340bOffAmpPct: baseAmp > 0 ? ((baseAmp - base340b) / baseAmp) * 100 : 0,
  };
}

export function computeVarianceStats(values: number[]): VarianceStats {
  if (values.length === 0) {
    return { count: 0, mean: 0, median: 0, min: 0, max: 0, range: 0, stdDev: 0, cvPct: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;
  const mean = sorted.reduce((acc, v) => acc + v, 0) / count;
  const mid = Math.floor(count / 2);
  const median = count % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const min = sorted[0];
  const max = sorted[count - 1];
  const range = max - min;
  const variance =
    count > 1
      ? sorted.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (count - 1)
      : 0;
  const stdDev = Math.sqrt(variance);
  const cvPct = mean !== 0 ? (stdDev / mean) * 100 : 0;

  return { count, mean, median, min, max, range, stdDev, cvPct };
}

export function calcDatasetVarianceRows(
  med: MedicationBenchmark,
  unitScope: 'unit' | 'package',
  includeAmp340b = true
): DatasetVarianceRow[] {
  const multiplier = unitScope === 'package' ? med.packageSize : 1;
  const baseNadacScaled = med.baseNadac * multiplier;

  const filteredDatasets = includeAmp340b
    ? med.datasets
    : med.datasets.filter((ds) => !ds.isFederalAmp340b);

  return filteredDatasets.map((ds) => {
    const awpValue = ds.awpUnit !== null ? ds.awpUnit * multiplier : null;
    const wacValue = ds.wacUnit !== null ? ds.wacUnit * multiplier : null;
    const ampOr340bValue =
      ds.ampUnit !== null
        ? ds.ampUnit * multiplier
        : ds.price340bUnit !== null
        ? ds.price340bUnit * multiplier
        : null;
    const nadacOrFedValue =
      ds.nadacUnit !== null
        ? ds.nadacUnit * multiplier
        : ds.federalCeilingUnit !== null
        ? ds.federalCeilingUnit * multiplier
        : null;
    const primaryValue = awpValue ?? ampOr340bValue ?? nadacOrFedValue ?? 0;
    const vsNadacPct = calcPercentChange(baseNadacScaled, primaryValue);
    const metricLabel =
      ds.awpUnit !== null
        ? 'AWP'
        : ds.nadacUnit !== null
        ? 'NADAC'
        : ds.ampUnit !== null
        ? 'AMP (Est.)'
        : ds.price340bUnit !== null
        ? '340B Ceiling'
        : ds.id === 'cms-mfp'
        ? 'CMS IRA MFP'
        : 'VA FSS Ceiling';
    const fill =
      ds.awpUnit !== null
        ? '#1D4ED8'
        : ds.nadacUnit !== null
        ? '#B45309'
        : ds.ampUnit !== null
        ? '#6D28D9'
        : ds.price340bUnit !== null
        ? '#BE123C'
        : '#0F766E';
    const shortName = ds.sourceName
      .replace('Micromedex ', '')
      .replace('VA Federal Supply Schedule', 'VA FSS')
      .replace('CMS IRA Medicare MFP', 'CMS IRA MFP')
      .replace('CMS Statutory AMP (Est.)', 'CMS AMP')
      .replace('HRSA 340B Ceiling (Est.)', 'HRSA 340B')
      .replace('HRSA 340B Penny Price', 'HRSA 340B');

    return {
      dataset: ds,
      primaryValue,
      awpValue,
      wacValue,
      nadacOrFedValue,
      ampOr340bValue,
      vsNadacPct,
      isBaseNadac: ds.id === 'cms-nadac',
      metricLabel,
      fill,
      shortName,
    };
  });
}

export function calcSensitivityMatrix(
  med: MedicationBenchmark,
  unitScope: 'unit' | 'package'
): SensitivityMatrixRow[] {
  const multiplier = unitScope === 'package' ? med.packageSize : 1;
  const baseAwpScaled = med.baseAwp * multiplier;
  const baseWacScaled = med.baseWac * multiplier;
  const baseNadacScaled = med.baseNadac * multiplier;
  const baseAmpScaled = med.baseAmp * multiplier;
  const base340bScaled = med.base340b * multiplier;

  return VARIANCE_BAND_STEPS.map((pct) => {
    const awpAdj = applyAdjustment(baseAwpScaled, pct);
    const wacAdj = applyAdjustment(baseWacScaled, pct);
    const nadacAdj = applyAdjustment(baseNadacScaled, pct);
    const ampAdj = applyAdjustment(baseAmpScaled, pct);
    const price340bAdj = applyAdjustment(base340bScaled, pct);

    const awpSpread = awpAdj - baseNadacScaled;
    const wacSpread = wacAdj - baseNadacScaled;

    return {
      pct,
      awpAdj,
      wacAdj,
      nadacAdj,
      ampAdj,
      price340bAdj,
      awpSpread,
      awpSpreadPct: calcPercentChange(baseNadacScaled, awpAdj),
      wacSpread,
      wacSpreadPct: calcPercentChange(baseNadacScaled, wacAdj),
    };
  });
}

function fitLinearRegression(values: number[]): {
  slope: number;
  intercept: number;
  rSquared: number;
  residualStdErr: number;
} {
  const n = values.length;
  if (n < 2) {
    return { slope: 0, intercept: values[0] ?? 0, rSquared: 0, residualStdErr: 0 };
  }

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }

  const denom = n * sumXX - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;

  const meanY = sumY / n;
  let ssTot = 0;
  let ssRes = 0;

  for (let i = 0; i < n; i++) {
    const predicted = intercept + slope * i;
    ssTot += Math.pow(values[i] - meanY, 2);
    ssRes += Math.pow(values[i] - predicted, 2);
  }

  const rSquared = ssTot > 1e-12 ? Math.max(0, 1 - ssRes / ssTot) : 1;
  const residualStdErr = n > 2 ? Math.sqrt(ssRes / (n - 2)) : 0;

  return { slope, intercept, rSquared, residualStdErr };
}

const FORECAST_MONTHS = [
  'Jan 27',
  'Feb 27',
  'Mar 27',
  'Apr 27',
  'May 27',
  'Jun 27',
  'Jul 27',
  'Aug 27',
  'Sep 27',
  'Oct 27',
  'Nov 27',
  'Dec 27',
];

export function generateForecastSeries(
  med: MedicationBenchmark,
  scenario: ForecastScenarioConfig,
  activeBenchmark: BenchmarkType,
  adjustmentPct: number
): {
  series: ForecastPoint[];
  summary: RegressionSummary;
} {
  const history = med.history;
  const n = history.length;

  const awpFit = fitLinearRegression(history.map((h) => h.awp));
  const wacFit = fitLinearRegression(history.map((h) => h.wac));
  const nadacFit = fitLinearRegression(history.map((h) => h.nadac));
  const ampFit = fitLinearRegression(history.map((h) => h.amp));
  const p340bFit = fitLinearRegression(history.map((h) => h.price340b));

  const last = history[n - 1];

  const tailStart = Math.max(0, n - 6);
  const series: ForecastPoint[] = history.slice(tailStart).map((pt) => {
    const rawBench = getHistoryBenchmarkValue(pt, activeBenchmark);
    const adj = applyAdjustment(rawBench, adjustmentPct);
    return {
      month: pt.month,
      isForecast: false,
      awp: pt.awp,
      wac: pt.wac,
      nadac: pt.nadac,
      amp: pt.amp,
      price340b: pt.price340b,
      selectedAdjusted: adj,
      ci80Low: null,
      ci80High: null,
      ci95Low: null,
      ci95High: null,
      ci95Band: null,
      ci80Band: null,
    };
  });

  const lastHist = series[series.length - 1];
  lastHist.ci80Low = lastHist.selectedAdjusted;
  lastHist.ci80High = lastHist.selectedAdjusted;
  lastHist.ci95Low = lastHist.selectedAdjusted;
  lastHist.ci95High = lastHist.selectedAdjusted;
  lastHist.ci80Band = [lastHist.selectedAdjusted, lastHist.selectedAdjusted];
  lastHist.ci95Band = [lastHist.selectedAdjusted, lastHist.selectedAdjusted];

  const monthlyAwpDelta = awpFit.slope + (last.awp * (scenario.annualAwpDriftDelta / 100)) / 12;
  const monthlyWacDelta = wacFit.slope + (last.wac * (scenario.annualWacDriftDelta / 100)) / 12;
  const monthlyNadacDelta =
    nadacFit.slope + (last.nadac * (scenario.annualNadacDriftDelta / 100)) / 12;
  const monthlyAmpDelta = ampFit.slope + (last.amp * (scenario.annualAmpDriftDelta / 100)) / 12;
  const monthly340bDelta =
    p340bFit.slope + (last.price340b * (scenario.annual340bDriftDelta / 100)) / 12;

  const activeFit =
    activeBenchmark === 'AWP'
      ? awpFit
      : activeBenchmark === 'WAC'
      ? wacFit
      : activeBenchmark === 'NADAC'
      ? nadacFit
      : activeBenchmark === 'AMP'
      ? ampFit
      : p340bFit;

  const baseActiveLast = getHistoryBenchmarkValue(last, activeBenchmark);
  const precision =
    activeBenchmark === '340B' && baseActiveLast < 1
      ? Math.max(med.precisionDecimals, 4)
      : med.precisionDecimals;

  const effectiveSe =
    Math.max(activeFit.residualStdErr, baseActiveLast * 0.012) *
    scenario.volatilityMultiplier;

  const adjMultiplier = (100 + adjustmentPct) / 100;

  for (let h = 1; h <= 12; h++) {
    const predAwp = Math.max(last.awp * 0.3, last.awp + monthlyAwpDelta * h);
    const predWac = Math.max(last.wac * 0.3, last.wac + monthlyWacDelta * h);
    const predNadac = Math.max(last.nadac * 0.3, last.nadac + monthlyNadacDelta * h);
    const predAmp = Math.max(last.amp * 0.3, last.amp + monthlyAmpDelta * h);
    // Respect HRSA $0.01 Penny Pricing statutory floor for 340B
    const pred340b = med.isPennyPriced340b
      ? 0.01
      : Math.max(0.01, last.price340b + monthly340bDelta * h);

    const activePred =
      activeBenchmark === 'AWP'
        ? predAwp
        : activeBenchmark === 'WAC'
        ? predWac
        : activeBenchmark === 'NADAC'
        ? predNadac
        : activeBenchmark === 'AMP'
        ? predAmp
        : pred340b;

    const adjPred = Math.max(0, activePred * adjMultiplier);
    const horizonScale = Math.sqrt(h / 3);
    const half80 = 1.28 * effectiveSe * adjMultiplier * horizonScale;
    const half95 = 1.96 * effectiveSe * adjMultiplier * horizonScale;

    const ci80Low = roundHalfUp(Math.max(0, adjPred - half80), precision);
    const ci80High = roundHalfUp(adjPred + half80, precision);
    const ci95Low = roundHalfUp(Math.max(0, adjPred - half95), precision);
    const ci95High = roundHalfUp(adjPred + half95, precision);

    series.push({
      month: FORECAST_MONTHS[h - 1],
      isForecast: true,
      awp: roundHalfUp(predAwp, med.precisionDecimals),
      wac: roundHalfUp(predWac, med.precisionDecimals),
      nadac: roundHalfUp(predNadac, med.precisionDecimals),
      amp: roundHalfUp(predAmp, med.precisionDecimals),
      price340b: roundHalfUp(pred340b, Math.max(med.precisionDecimals, pred340b < 1 ? 4 : 2)),
      selectedAdjusted: roundHalfUp(adjPred, precision),
      ci80Low,
      ci80High,
      ci95Low,
      ci95High,
      ci80Band: [ci80Low, ci80High],
      ci95Band: [ci95Low, ci95High],
    });
  }

  const finalPoint = series[series.length - 1];
  const initialAdjusted = applyAdjustment(baseActiveLast, adjustmentPct);
  const projected12mChangePct = calcPercentChange(
    initialAdjusted,
    finalPoint.selectedAdjusted
  );

  return {
    series,
    summary: {
      annualizedSlopePct:
        baseActiveLast > 0 ? ((activeFit.slope * 12) / baseActiveLast) * 100 : 0,
      rSquared: activeFit.rSquared,
      residualStdErr: effectiveSe * adjMultiplier,
      projected12mUnit: finalPoint.selectedAdjusted,
      projected12mChangePct,
    },
  };
}

export function calcAnnualBudgetImpact(params: {
  med: MedicationBenchmark;
  forecastSeries: ForecastPoint[];
  adjustmentPct: number;
  dispensingFee: number;
  annualVolume: number;
  includeAmp340b?: boolean;
}): AnnualBudgetImpactResult {
  const {
    med,
    forecastSeries,
    adjustmentPct,
    dispensingFee,
    annualVolume,
    includeAmp340b = true,
  } = params;
  const forecastPoints = forecastSeries.filter((pt) => pt.isForecast);
  const count = forecastPoints.length || 1;

  const avgAwpUnit = forecastPoints.reduce((acc, p) => acc + p.awp, 0) / count;
  const avgWacUnit = forecastPoints.reduce((acc, p) => acc + p.wac, 0) / count;
  const avgNadacUnit = forecastPoints.reduce((acc, p) => acc + p.nadac, 0) / count;
  const avgAmpUnit = forecastPoints.reduce((acc, p) => acc + p.amp, 0) / count;
  const avg340bUnit = forecastPoints.reduce((acc, p) => acc + p.price340b, 0) / count;

  const baselineAcquisitionSpend = avgNadacUnit * med.packageSize * annualVolume;

  const buildRow = (benchmark: BenchmarkType, avgUnit: number): BudgetImpactRow => {
    const adjUnit = applyAdjustment(avgUnit, adjustmentPct);
    const rxCost = adjUnit * med.packageSize + dispensingFee;
    const annualSpend = rxCost * annualVolume;
    const deltaVsAcquisition = annualSpend - baselineAcquisitionSpend;
    const deltaPct = calcPercentChange(baselineAcquisitionSpend, annualSpend);

    return {
      benchmark,
      avgUnit,
      rxCost,
      annualSpend,
      deltaVsAcquisition,
      deltaPct,
    };
  };

  const rows: BudgetImpactRow[] = [
    buildRow('AWP', avgAwpUnit),
    buildRow('WAC', avgWacUnit),
    buildRow('NADAC', avgNadacUnit),
  ];

  if (includeAmp340b) {
    rows.push(buildRow('AMP', avgAmpUnit), buildRow('340B', avg340bUnit));
  }

  return {
    baselineAcquisitionSpend,
    rows,
  };
}

export function buildCsvReport(
  med: MedicationBenchmark,
  activeBenchmark: BenchmarkType,
  adjustmentPct: number,
  dispensingFee: number,
  includeAmp340b = true
): string {
  const sensitivityUnit = calcSensitivityMatrix(med, 'unit');
  const sensitivityPkg = calcSensitivityMatrix(med, 'package');
  const datasets = includeAmp340b
    ? med.datasets
    : med.datasets.filter((d) => !d.isFederalAmp340b);

  const rows: string[][] = [
    ['RxBench Pharmaceutical Pricing Benchmark Report'],
    ['Medication', `${med.brandName} (${med.genericName}) ${med.strengthForm}`],
    ['NDC-11', med.ndc11],
    ['Package', `${med.packageSize} ${med.unitLabel}s (${med.packageDescription})`],
    [
      'Active Model',
      `${activeBenchmark} ${adjustmentPct >= 0 ? '+' : ''}${adjustmentPct}% + $${roundHalfUp(dispensingFee, 2).toFixed(2)} Dispensing Fee`,
    ],
    [],
    ['National Wholesale & Federal Dataset Variance'],
    [
      'Source',
      'Publisher',
      'AWP Unit ($)',
      'WAC Unit ($)',
      'NADAC Unit ($)',
      ...(includeAmp340b ? ['AMP Unit ($)', '340B Unit ($)'] : []),
      'Federal Ceiling ($)',
      'Effective Date',
      'Citation',
    ],
    ...datasets.map((d) => [
      d.sourceName,
      d.publisher,
      d.awpUnit !== null ? roundHalfUp(d.awpUnit, med.precisionDecimals).toFixed(med.precisionDecimals) : '',
      d.wacUnit !== null ? roundHalfUp(d.wacUnit, med.precisionDecimals).toFixed(med.precisionDecimals) : '',
      d.nadacUnit !== null ? roundHalfUp(d.nadacUnit, med.precisionDecimals).toFixed(med.precisionDecimals) : '',
      ...(includeAmp340b
        ? [
            d.ampUnit !== null ? roundHalfUp(d.ampUnit, med.precisionDecimals).toFixed(med.precisionDecimals) : '',
            d.price340bUnit !== null ? roundHalfUp(d.price340bUnit, Math.max(med.precisionDecimals, d.price340bUnit < 1 ? 4 : 2)).toFixed(Math.max(med.precisionDecimals, d.price340bUnit < 1 ? 4 : 2)) : '',
          ]
        : []),
      d.federalCeilingUnit !== null
        ? roundHalfUp(d.federalCeilingUnit, med.precisionDecimals).toFixed(med.precisionDecimals)
        : '',
      d.effectiveDate,
      `[${d.citationId}]`,
    ]),
    [],
    ['±5% to ±20% Sensitivity Matrix (Per Unit & Package)'],
    [
      'Adjustment (%)',
      'AWP Unit ($)',
      'WAC Unit ($)',
      'NADAC Unit ($)',
      ...(includeAmp340b ? ['AMP Unit ($)', '340B Unit ($)'] : []),
      'AWP Pkg ($)',
      'WAC Pkg ($)',
      'NADAC Pkg ($)',
      ...(includeAmp340b ? ['AMP Pkg ($)', '340B Pkg ($)'] : []),
    ],
    ...sensitivityUnit.map((u, idx) => {
      const p = sensitivityPkg[idx];
      return [
        `${u.pct >= 0 ? '+' : ''}${u.pct}%`,
        roundHalfUp(u.awpAdj, med.precisionDecimals).toFixed(med.precisionDecimals),
        roundHalfUp(u.wacAdj, med.precisionDecimals).toFixed(med.precisionDecimals),
        roundHalfUp(u.nadacAdj, med.precisionDecimals).toFixed(med.precisionDecimals),
        ...(includeAmp340b
          ? [
              roundHalfUp(u.ampAdj, med.precisionDecimals).toFixed(med.precisionDecimals),
              roundHalfUp(u.price340bAdj, Math.max(med.precisionDecimals, u.price340bAdj < 1 ? 4 : 2)).toFixed(Math.max(med.precisionDecimals, u.price340bAdj < 1 ? 4 : 2)),
            ]
          : []),
        roundHalfUp(p.awpAdj, 2).toFixed(2),
        roundHalfUp(p.wacAdj, 2).toFixed(2),
        roundHalfUp(p.nadacAdj, 2).toFixed(2),
        ...(includeAmp340b
          ? [
              roundHalfUp(p.ampAdj, 2).toFixed(2),
              roundHalfUp(p.price340bAdj, 2).toFixed(2),
            ]
          : []),
      ];
    }),
    [],
    ['24-Month Historical Pricing Series'],
    ['Month', 'AWP Unit ($)', 'WAC Unit ($)', 'NADAC Unit ($)', ...(includeAmp340b ? ['AMP Unit ($)', '340B Unit ($)'] : [])],
    ...med.history.map((h) => [
      h.month,
      roundHalfUp(h.awp, med.precisionDecimals).toFixed(med.precisionDecimals),
      roundHalfUp(h.wac, med.precisionDecimals).toFixed(med.precisionDecimals),
      roundHalfUp(h.nadac, med.precisionDecimals).toFixed(med.precisionDecimals),
      ...(includeAmp340b
        ? [
            roundHalfUp(h.amp, med.precisionDecimals).toFixed(med.precisionDecimals),
            roundHalfUp(h.price340b, Math.max(med.precisionDecimals, h.price340b < 1 ? 4 : 2)).toFixed(Math.max(med.precisionDecimals, h.price340b < 1 ? 4 : 2)),
          ]
        : []),
    ]),
  ];

  return rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

// ============================================================================
// Stakeholder Decision Layer Calculators (GPO, PBM, Manufacturer Go/No-Go)
// ============================================================================

export type GpoDecisionSignal = 'favorable' | 'marginal' | 'unfavorable';

export interface GpoContractParams {
  med: MedicationBenchmark;
  basis: 'WAC' | 'NADAC';
  invoiceDiscountPct: number; // e.g., -4.5 means 4.5% off basis
  complianceRebatePct: number; // e.g., 1.5 means 1.5% off invoice when compliance met
  promptPayPct: number; // e.g., 1.5 means 1.5% prompt-pay discount off invoice
  monthlyFeeUsd: number;
  minCompliancePct: number;
  annualVolume: number;
}

export interface GpoContractResult {
  baselineNadacRx: number;
  basisRx: number;
  invoiceRx: number;
  promptPaySavingsRx: number;
  complianceRebateRx: number;
  gpoFeePerRx: number;
  netCostMetRx: number;
  netCostMissedRx: number;
  grossSavingsPerRx: number;
  netSavingsPerRxMet: number;
  netSavingsPerRxMissed: number;
  effectiveDiscountVsNadacPct: number;
  annualBaselineSpend: number;
  annualNetSpendMet: number;
  annualNetSpendMissed: number;
  annualNetSavingsMet: number;
  annualNetSavingsMissed: number;
  annualGpoFee: number;
  rebateAtRiskAnnual: number;
  breakEvenMonthlyRx: number | null;
  decisionSignal: GpoDecisionSignal;
}

export function calcGpoContractAnalysis(params: GpoContractParams): GpoContractResult {
  const {
    med,
    basis,
    invoiceDiscountPct,
    complianceRebatePct,
    promptPayPct,
    monthlyFeeUsd,
    annualVolume,
  } = params;

  const safeVolume = Math.max(1, annualVolume);
  const safeMonthlyFee = Math.max(0, monthlyFeeUsd);
  const safeRebatePct = Math.max(0, Math.min(50, complianceRebatePct));
  const safePromptPct = Math.max(0, Math.min(10, promptPayPct));

  const baselineNadacRx = med.baseNadac * med.packageSize;
  const basisRx = (basis === 'WAC' ? med.baseWac : med.baseNadac) * med.packageSize;
  const invoiceRx = applyAdjustment(basisRx, invoiceDiscountPct);

  const promptPaySavingsRx = invoiceRx * (safePromptPct / 100);
  const complianceRebateRx = invoiceRx * (safeRebatePct / 100);
  const annualGpoFee = safeMonthlyFee * 12;
  const gpoFeePerRx = annualGpoFee / safeVolume;

  const drugCostBeforeFeeMet = Math.max(0, invoiceRx - promptPaySavingsRx - complianceRebateRx);
  const drugCostBeforeFeeMissed = Math.max(0, invoiceRx - promptPaySavingsRx);

  const netCostMetRx = drugCostBeforeFeeMet + gpoFeePerRx;
  const netCostMissedRx = drugCostBeforeFeeMissed + gpoFeePerRx;

  const grossSavingsPerRx = baselineNadacRx - drugCostBeforeFeeMet;
  const netSavingsPerRxMet = baselineNadacRx - netCostMetRx;
  const netSavingsPerRxMissed = baselineNadacRx - netCostMissedRx;

  const annualBaselineSpend = baselineNadacRx * safeVolume;
  const annualNetSpendMet = netCostMetRx * safeVolume;
  const annualNetSpendMissed = netCostMissedRx * safeVolume;
  const annualNetSavingsMet = annualBaselineSpend - annualNetSpendMet;
  const annualNetSavingsMissed = annualBaselineSpend - annualNetSpendMissed;
  const rebateAtRiskAnnual = complianceRebateRx * safeVolume;

  const effectiveDiscountVsNadacPct = calcPercentChange(baselineNadacRx, netCostMetRx);
  const breakEvenMonthlyRx =
    grossSavingsPerRx > 1e-9
      ? safeMonthlyFee === 0
        ? 0
        : Math.ceil(safeMonthlyFee / grossSavingsPerRx)
      : null;

  let decisionSignal: GpoDecisionSignal = 'unfavorable';
  if (annualNetSavingsMet > 0 && grossSavingsPerRx > 0) {
    const monthlyVol = safeVolume / 12;
    if (safeMonthlyFee === 0 || (breakEvenMonthlyRx !== null && monthlyVol >= breakEvenMonthlyRx * 1.15)) {
      decisionSignal = 'favorable';
    } else {
      decisionSignal = 'marginal';
    }
  }

  return {
    baselineNadacRx,
    basisRx,
    invoiceRx,
    promptPaySavingsRx,
    complianceRebateRx,
    gpoFeePerRx,
    netCostMetRx,
    netCostMissedRx,
    grossSavingsPerRx,
    netSavingsPerRxMet,
    netSavingsPerRxMissed,
    effectiveDiscountVsNadacPct,
    annualBaselineSpend,
    annualNetSpendMet,
    annualNetSpendMissed,
    annualNetSavingsMet,
    annualNetSavingsMissed,
    annualGpoFee,
    rebateAtRiskAnnual,
    breakEvenMonthlyRx,
    decisionSignal,
  };
}

export type PbmDecisionSignal = 'accept' | 'negotiate' | 'reject';

export interface PbmContractParams {
  med: MedicationBenchmark;
  benchmark: BenchmarkType;
  adjustmentPct: number;
  dispensingFee: number;
  gerBerClawbackPct: number; // % clawback applied to ingredient reimbursement
  costToDispense: number; // pharmacy operational CTD per Rx
  acquisitionCostRx: number; // either CMS NADAC or GPO net cost per Rx
  annualVolume: number;
}

export interface PbmSensitivityPoint {
  adjustmentPct: number;
  netReimbursementRx: number;
  grossMarginRx: number;
  netProfitRx: number;
}

export interface PbmContractResult {
  basePkgPrice: number;
  grossIngredientRx: number;
  grossReimbursementRx: number;
  clawbackRx: number;
  netReimbursementRx: number;
  acquisitionCostRx: number;
  grossMarginRx: number;
  grossMarginPct: number;
  netProfitRx: number;
  netProfitMarginPct: number;
  annualRevenue: number;
  annualGrossProfit: number;
  annualNetProfit: number;
  breakEvenDrugDiscountPct: number | null;
  breakEvenOperatingDiscountPct: number | null;
  isUnderwater: boolean;
  coversDispensingCost: boolean;
  sensitivityCurve: PbmSensitivityPoint[];
  decisionSignal: PbmDecisionSignal;
}

export function calcPbmContractAnalysis(params: PbmContractParams): PbmContractResult {
  const {
    med,
    benchmark,
    adjustmentPct,
    dispensingFee,
    gerBerClawbackPct,
    costToDispense,
    acquisitionCostRx,
    annualVolume,
  } = params;

  const safeVolume = Math.max(1, annualVolume);
  const safeClawbackPct = Math.max(0, Math.min(50, gerBerClawbackPct));
  const safeFee = Math.max(0, dispensingFee);
  const safeCtd = Math.max(0, costToDispense);
  const safeAcq = Math.max(0, acquisitionCostRx);

  const basePkgPrice = getMedBasePrice(med, benchmark) * med.packageSize;
  const clawbackMultiplier = 1 - safeClawbackPct / 100;

  const evalAtAdjustment = (adjPct: number) => {
    const grossIng = applyAdjustment(basePkgPrice, adjPct);
    const clawback = grossIng * (safeClawbackPct / 100);
    const netReimb = Math.max(0, grossIng - clawback + safeFee);
    const grossMargin = netReimb - safeAcq;
    const netProfit = grossMargin - safeCtd;
    return { grossIng, clawback, netReimb, grossMargin, netProfit };
  };

  const current = evalAtAdjustment(adjustmentPct);
  const grossReimbursementRx = current.grossIng + safeFee;
  const grossMarginPct =
    current.netReimb > 0 ? (current.grossMargin / current.netReimb) * 100 : 0;
  const netProfitMarginPct =
    current.netReimb > 0 ? (current.netProfit / current.netReimb) * 100 : 0;

  const denom = basePkgPrice * clawbackMultiplier;
  const breakEvenDrugDiscountPct =
    denom > 1e-9 ? ((safeAcq - safeFee) / denom - 1) * 100 : null;
  const breakEvenOperatingDiscountPct =
    denom > 1e-9 ? ((safeAcq + safeCtd - safeFee) / denom - 1) * 100 : null;

  const isUnderwater = current.grossMargin < 0;
  const coversDispensingCost = current.netProfit >= 0;

  let decisionSignal: PbmDecisionSignal = 'reject';
  if (current.netProfit > 0) {
    decisionSignal = 'accept';
  } else if (current.grossMargin >= 0) {
    decisionSignal = 'negotiate';
  }

  // Build 9-point sensitivity curve centered near current adjustmentPct
  const offsets = [-12, -9, -6, -3, 0, 3, 6, 9, 12];
  const seen = new Set<number>();
  const sensitivityCurve: PbmSensitivityPoint[] = [];
  for (const off of offsets) {
    const candidate = Math.max(-95, Math.min(25, roundHalfUp(adjustmentPct + off, 1)));
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    const pt = evalAtAdjustment(candidate);
    sensitivityCurve.push({
      adjustmentPct: candidate,
      netReimbursementRx: roundHalfUp(pt.netReimb, 2),
      grossMarginRx: roundHalfUp(pt.grossMargin, 2),
      netProfitRx: roundHalfUp(pt.netProfit, 2),
    });
  }
  sensitivityCurve.sort((a, b) => a.adjustmentPct - b.adjustmentPct);

  return {
    basePkgPrice,
    grossIngredientRx: current.grossIng,
    grossReimbursementRx,
    clawbackRx: current.clawback,
    netReimbursementRx: current.netReimb,
    acquisitionCostRx: safeAcq,
    grossMarginRx: current.grossMargin,
    grossMarginPct,
    netProfitRx: current.netProfit,
    netProfitMarginPct,
    annualRevenue: current.netReimb * safeVolume,
    annualGrossProfit: current.grossMargin * safeVolume,
    annualNetProfit: current.netProfit * safeVolume,
    breakEvenDrugDiscountPct,
    breakEvenOperatingDiscountPct,
    isUnderwater,
    coversDispensingCost,
    sensitivityCurve,
    decisionSignal,
  };
}

export type ManufacturerDecisionSignal = 'go' | 'conditional' | 'no_go';

export interface ManufacturerGoNoGoParams {
  targetWacUnit: number;
  unitCogs: number;
  commercialRebatePct: number;
  wholesalerFeePct: number;
  commercialMixPct: number;
  stat340bMedicaidMixPct: number;
  federalMedicareMixPct: number;
  statutory340bUnit: number;
  federalNetPriceUnit: number;
  upfrontCapexMillions: number;
  annualFixedSgaMillions: number;
  annualTargetUnits: number;
  annualPriceErosionPct: number;
  waccPct: number;
}

export interface ManufacturerCashFlowYear {
  year: number;
  label: string;
  netPriceUnit: number;
  revenueUsd: number;
  cogsUsd: number;
  sgaUsd: number;
  cashFlowUsd: number;
  discountedCashFlowUsd: number;
  cumulativeUndiscountedUsd: number;
  cumulativeDiscountedUsd: number;
}

export interface ManufacturerGoNoGoResult {
  targetWacUnit: number;
  commercialNetUnit: number;
  stat340bNetUnit: number;
  federalNetUnit: number;
  wholesalerDeductionUnit: number;
  commercialRebateDeductionUnit: number;
  statutory340bDeductionUnit: number;
  federalMedicareDeductionUnit: number;
  blendedNetUnit: number;
  gtnRealizationPct: number;
  gtnDiscountPct: number;
  unitContribution: number;
  unitGrossMarginPct: number;
  year1RevenueUsd: number;
  year1GrossProfitUsd: number;
  year1OperatingIncomeUsd: number;
  breakEvenAnnualUnits: number | null;
  npv5YrUsd: number;
  cumulativeUndiscounted5YrUsd: number;
  paybackYears: number | null;
  roi5YrPct: number;
  cashFlowSchedule: ManufacturerCashFlowYear[];
  decisionSignal: ManufacturerDecisionSignal;
}

export function calcManufacturerGoNoGo(
  params: ManufacturerGoNoGoParams
): ManufacturerGoNoGoResult {
  const safeWac = Math.max(0.0001, params.targetWacUnit);
  const safeCogs = Math.max(0, params.unitCogs);
  const safeWholesalerPct = Math.max(0, Math.min(40, params.wholesalerFeePct));
  const safeCommRebatePct = Math.max(0, Math.min(95, params.commercialRebatePct));

  // Normalize channel mix defensively so weights strictly sum to 1.0
  const raw340b = Math.max(0, Math.min(100, params.stat340bMedicaidMixPct));
  const rawFed = Math.max(0, Math.min(100 - raw340b, params.federalMedicareMixPct));
  const rawComm = Math.max(0, 100 - raw340b - rawFed);

  const wComm = rawComm / 100;
  const w340b = raw340b / 100;
  const wFed = rawFed / 100;

  const totalCommDeductionPct = Math.min(100, safeWholesalerPct + safeCommRebatePct);
  const commercialNetUnit = Math.max(0, safeWac * (1 - totalCommDeductionPct / 100));
  const stat340bNetUnit = Math.max(0.01, Math.min(safeWac, params.statutory340bUnit));
  const federalNetUnit = Math.max(0, Math.min(safeWac, params.federalNetPriceUnit));

  const blendedNetUnit =
    wComm * commercialNetUnit + w340b * stat340bNetUnit + wFed * federalNetUnit;

  // Exact additive GTN waterfall deductions per unit
  const commercialTotalDeduction = wComm * (safeWac - commercialNetUnit);
  const wholesalerDeductionUnit = wComm * Math.min(safeWac, safeWac * (safeWholesalerPct / 100));
  const commercialRebateDeductionUnit = Math.max(
    0,
    commercialTotalDeduction - wholesalerDeductionUnit
  );
  const statutory340bDeductionUnit = w340b * (safeWac - stat340bNetUnit);
  const federalMedicareDeductionUnit = wFed * (safeWac - federalNetUnit);

  const gtnRealizationPct = (blendedNetUnit / safeWac) * 100;
  const gtnDiscountPct = 100 - gtnRealizationPct;

  const unitContribution = blendedNetUnit - safeCogs;
  const unitGrossMarginPct =
    blendedNetUnit > 0 ? (unitContribution / blendedNetUnit) * 100 : 0;

  const capexUsd = Math.max(0, params.upfrontCapexMillions) * 1_000_000;
  const fixedSgaUsd = Math.max(0, params.annualFixedSgaMillions) * 1_000_000;
  const safeUnits = Math.max(1, params.annualTargetUnits);
  const safeErosionPct = Math.max(-15, Math.min(40, params.annualPriceErosionPct));
  const safeWacc = Math.max(0, Math.min(35, params.waccPct)) / 100;

  const breakEvenAnnualUnits =
    unitContribution > 1e-9 ? Math.ceil(fixedSgaUsd / unitContribution) : null;

  const cashFlowSchedule: ManufacturerCashFlowYear[] = [
    {
      year: 0,
      label: 'Yr 0 (CapEx)',
      netPriceUnit: blendedNetUnit,
      revenueUsd: 0,
      cogsUsd: 0,
      sgaUsd: 0,
      cashFlowUsd: -capexUsd,
      discountedCashFlowUsd: -capexUsd,
      cumulativeUndiscountedUsd: -capexUsd,
      cumulativeDiscountedUsd: -capexUsd,
    },
  ];

  let cumUndiscounted = -capexUsd;
  let cumDiscounted = -capexUsd;
  let paybackYears: number | null = capexUsd === 0 ? 0 : null;

  for (let yr = 1; yr <= 5; yr++) {
    const erosionFactor = Math.pow(1 - safeErosionPct / 100, yr - 1);
    const yrNetPrice = Math.max(0.01, blendedNetUnit * erosionFactor);
    const yrRevenue = yrNetPrice * safeUnits;
    const yrCogs = safeCogs * safeUnits;
    const yrCashFlow = yrRevenue - yrCogs - fixedSgaUsd;
    const discountFactor = Math.pow(1 + safeWacc, yr);
    const yrDiscounted = yrCashFlow / discountFactor;

    const prevCumUndiscounted = cumUndiscounted;
    cumUndiscounted += yrCashFlow;
    cumDiscounted += yrDiscounted;

    if (paybackYears === null && prevCumUndiscounted < 0 && cumUndiscounted >= 0 && yrCashFlow > 0) {
      paybackYears = roundHalfUp(yr - 1 + -prevCumUndiscounted / yrCashFlow, 2);
    }

    cashFlowSchedule.push({
      year: yr,
      label: `Year ${yr}`,
      netPriceUnit: yrNetPrice,
      revenueUsd: yrRevenue,
      cogsUsd: yrCogs,
      sgaUsd: fixedSgaUsd,
      cashFlowUsd: yrCashFlow,
      discountedCashFlowUsd: yrDiscounted,
      cumulativeUndiscountedUsd: cumUndiscounted,
      cumulativeDiscountedUsd: cumDiscounted,
    });
  }

  const yr1 = cashFlowSchedule[1];
  const npv5YrUsd = cumDiscounted;
  const cumulativeUndiscounted5YrUsd = cumUndiscounted;
  const roi5YrPct = capexUsd > 0 ? (cumulativeUndiscounted5YrUsd / capexUsd) * 100 : 0;

  let decisionSignal: ManufacturerDecisionSignal = 'conditional';
  if (unitContribution <= 0 || npv5YrUsd < -capexUsd * 0.5) {
    decisionSignal = 'no_go';
  } else if (npv5YrUsd > 0 && paybackYears !== null && paybackYears <= 5) {
    decisionSignal = 'go';
  }

  return {
    targetWacUnit: safeWac,
    commercialNetUnit,
    stat340bNetUnit,
    federalNetUnit,
    wholesalerDeductionUnit,
    commercialRebateDeductionUnit,
    statutory340bDeductionUnit,
    federalMedicareDeductionUnit,
    blendedNetUnit,
    gtnRealizationPct,
    gtnDiscountPct,
    unitContribution,
    unitGrossMarginPct,
    year1RevenueUsd: yr1.revenueUsd,
    year1GrossProfitUsd: yr1.revenueUsd - yr1.cogsUsd,
    year1OperatingIncomeUsd: yr1.cashFlowUsd,
    breakEvenAnnualUnits,
    npv5YrUsd,
    cumulativeUndiscounted5YrUsd,
    paybackYears,
    roi5YrPct,
    cashFlowSchedule,
    decisionSignal,
  };
}

