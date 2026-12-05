import {
  ALL_BENCHMARKS,
  BenchmarkType,
  MedicationBenchmark,
  VARIANCE_BAND_STEPS,
} from '../data/pharmaData';
import {
  AnnualBudgetImpactResult,
  ContractReimbursementResult,
  ForecastPoint,
  GpoContractParams,
  GpoContractResult,
  ManufacturerGoNoGoParams,
  ManufacturerGoNoGoResult,
  PbmContractParams,
  PbmContractResult,
  RegressionSummary,
  SensitivityMatrixRow,
  VarianceStats,
  applyAdjustment,
  calc340bCeilingFromAmpUra,
  calcAnnualBudgetImpact,
  calcBase100Index,
  calcContractReimbursement,
  calcDatasetVarianceRows,
  calcGpoContractAnalysis,
  calcManufacturerGoNoGo,
  calcPbmContractAnalysis,
  calcPercentChange,
  calcSensitivityMatrix,
  computeVarianceStats,
  generateForecastSeries,
  getHistoryBenchmarkValue,
  roundHalfUp,
} from './pricingMath';

export interface MathCheckFailure {
  category: string;
  checkName: string;
  actual: string;
  expected: string;
}

export interface MathAuditCategorySummary {
  id: string;
  label: string;
  checksRun: number;
  passed: number;
  failed: number;
}

export interface MathAuditReport {
  verifiedAtIso: string;
  totalChecks: number;
  passedChecks: number;
  failedChecks: number;
  isHealthy: boolean;
  categories: MathAuditCategorySummary[];
  failures: MathCheckFailure[];
}

const EPSILON = 1e-7;

function isNear(actual: number, expected: number, tol = EPSILON): boolean {
  return Number.isFinite(actual) && Number.isFinite(expected) && Math.abs(actual - expected) <= tol;
}

/**
 * Runtime guard for contract reimbursement calculations across AWP, WAC, NADAC, AMP, and 340B.
 */
export function verifyContractReimbursement(
  params: {
    med: MedicationBenchmark;
    activeBenchmark: BenchmarkType;
    adjustmentPct: number;
    dispensingFee: number;
    unitScope: 'unit' | 'package';
  },
  result: ContractReimbursementResult
): string[] {
  const errors: string[] = [];
  const mult = params.unitScope === 'package' ? params.med.packageSize : 1;
  const factor = (100 + params.adjustmentPct) / 100;

  if (!isNear(result.adjAwp, params.med.baseAwp * mult * factor)) {
    errors.push(`AWP adjustment mismatch for ${params.med.id}`);
  }
  if (!isNear(result.adjWac, params.med.baseWac * mult * factor)) {
    errors.push(`WAC adjustment mismatch for ${params.med.id}`);
  }
  if (!isNear(result.adjNadac, params.med.baseNadac * mult * factor)) {
    errors.push(`NADAC adjustment mismatch for ${params.med.id}`);
  }
  if (!isNear(result.adjAmp, params.med.baseAmp * mult * factor)) {
    errors.push(`AMP adjustment mismatch for ${params.med.id}`);
  }
  if (!isNear(result.adj340b, params.med.base340b * mult * factor)) {
    errors.push(`340B adjustment mismatch for ${params.med.id}`);
  }
  if (!isNear(result.activeTotalReimbursement, result.activeIngredientCost + result.feeComponent)) {
    errors.push(`Reimbursement total mismatch for ${params.med.id}`);
  }
  if (!isNear(result.spreadVsNadac, result.activeTotalReimbursement - result.baseNadac)) {
    errors.push(`Spread vs NADAC mismatch for ${params.med.id}`);
  }
  const expectedSpreadPct =
    result.baseNadac > 0 ? (result.spreadVsNadac / result.baseNadac) * 100 : 0;
  if (!isNear(result.spreadVsNadacPct, expectedSpreadPct, 1e-6)) {
    errors.push(`Spread percentage mismatch for ${params.med.id}`);
  }
  if (result.isBelowAcquisition !== (result.spreadVsNadac < 0)) {
    errors.push(`Acquisition floor flag mismatch for ${params.med.id}`);
  }
  return errors;
}

/**
 * Runtime guard for dispersion statistics (mean, median, range, sample stdDev, CV%).
 */
export function verifyVarianceStats(values: number[], stats: VarianceStats): string[] {
  const errors: string[] = [];
  if (values.length === 0) {
    if (stats.count !== 0 || stats.mean !== 0) {
      errors.push('Empty dataset stats must zero-initialize');
    }
    return errors;
  }
  if (stats.count !== values.length) errors.push('Count mismatch');
  if (stats.min > stats.median + EPSILON || stats.median > stats.max + EPSILON) {
    errors.push('Median outside [min, max]');
  }
  if (stats.min > stats.mean + EPSILON || stats.mean > stats.max + EPSILON) {
    errors.push('Mean outside [min, max]');
  }
  if (!isNear(stats.range, stats.max - stats.min)) {
    errors.push('Range mismatch');
  }
  if (stats.stdDev < 0 || !Number.isFinite(stats.stdDev)) {
    errors.push('Invalid standard deviation');
  }
  const expectedCv = stats.mean !== 0 ? (stats.stdDev / stats.mean) * 100 : 0;
  if (!isNear(stats.cvPct, expectedCv, 1e-6)) {
    errors.push('Coefficient of variation mismatch');
  }
  return errors;
}

/**
 * Runtime guard for the ±5% to ±20% sensitivity matrix (AWP, WAC, NADAC, AMP, 340B).
 */
export function verifySensitivityMatrix(
  med: MedicationBenchmark,
  unitScope: 'unit' | 'package',
  rows: SensitivityMatrixRow[]
): string[] {
  const errors: string[] = [];
  const mult = unitScope === 'package' ? med.packageSize : 1;
  const baseNadac = med.baseNadac * mult;

  if (rows.length !== VARIANCE_BAND_STEPS.length) {
    errors.push(`Expected ${VARIANCE_BAND_STEPS.length} sensitivity rows`);
  }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!isNear(row.awpSpread, row.awpAdj - baseNadac)) {
      errors.push(`AWP spread mismatch at ${row.pct}%`);
    }
    if (!isNear(row.wacSpread, row.wacAdj - baseNadac)) {
      errors.push(`WAC spread mismatch at ${row.pct}%`);
    }
    if (i > 0) {
      const prev = rows[i - 1];
      if (
        row.awpAdj < prev.awpAdj - EPSILON ||
        row.wacAdj < prev.wacAdj - EPSILON ||
        row.nadacAdj < prev.nadacAdj - EPSILON ||
        row.ampAdj < prev.ampAdj - EPSILON ||
        row.price340bAdj < prev.price340bAdj - EPSILON
      ) {
        errors.push(`Non-monotonic sensitivity progression at ${row.pct}%`);
      }
    }
  }
  return errors;
}

/**
 * Runtime guard for OLS forecast projections and confidence interval ordering.
 */
export function verifyForecastSeries(
  series: ForecastPoint[],
  summary: RegressionSummary
): string[] {
  const errors: string[] = [];
  if (series.length !== 18) {
    errors.push(`Expected 18 points (6 observed + 12 forecast), got ${series.length}`);
  }
  if (!Number.isFinite(summary.rSquared) || summary.rSquared < 0 || summary.rSquared > 1 + EPSILON) {
    errors.push(`R² out of bounds: ${summary.rSquared}`);
  }
  if (!Number.isFinite(summary.annualizedSlopePct)) {
    errors.push('Non-finite OLS slope');
  }

  const forecastPoints = series.filter((pt) => pt.isForecast);
  if (forecastPoints.length !== 12) {
    errors.push(`Expected 12 forecast months, got ${forecastPoints.length}`);
  }

  for (const pt of forecastPoints) {
    if (
      pt.ci95Low === null ||
      pt.ci80Low === null ||
      pt.ci80High === null ||
      pt.ci95High === null
    ) {
      errors.push(`Missing confidence interval at ${pt.month}`);
      continue;
    }
    if (
      pt.ci95Low < 0 ||
      pt.ci95Low > pt.ci80Low + EPSILON ||
      pt.ci80Low > pt.selectedAdjusted + EPSILON ||
      pt.selectedAdjusted > pt.ci80High + EPSILON ||
      pt.ci80High > pt.ci95High + EPSILON
    ) {
      errors.push(`Confidence interval nesting violated at ${pt.month}`);
    }
  }
  return errors;
}

/**
 * Runtime guard for annualized budget impact math.
 */
export function verifyAnnualBudgetImpact(
  result: AnnualBudgetImpactResult,
  annualVolume: number
): string[] {
  const errors: string[] = [];
  if (!Number.isFinite(result.baselineAcquisitionSpend) || result.baselineAcquisitionSpend < 0) {
    errors.push('Invalid baseline acquisition spend');
  }
  for (const row of result.rows) {
    if (!isNear(row.annualSpend, row.rxCost * annualVolume, 1e-4)) {
      errors.push(`Annual spend mismatch for ${row.benchmark}`);
    }
    if (!isNear(row.deltaVsAcquisition, row.annualSpend - result.baselineAcquisitionSpend, 1e-4)) {
      errors.push(`Acquisition delta mismatch for ${row.benchmark}`);
    }
    const expPct = calcPercentChange(result.baselineAcquisitionSpend, row.annualSpend);
    if (!isNear(row.deltaPct, expPct, 1e-5)) {
      errors.push(`Acquisition delta % mismatch for ${row.benchmark}`);
    }
  }
  return errors;
}

/**
 * Runtime guard for Dispensing Pharmacy GPO contracting analysis.
 */
export function verifyGpoContractAnalysis(
  params: GpoContractParams,
  result: GpoContractResult
): string[] {
  const errors: string[] = [];
  const safeVol = Math.max(1, params.annualVolume);
  if (!isNear(result.annualGpoFee, Math.max(0, params.monthlyFeeUsd) * 12, 1e-6)) {
    errors.push('Annual GPO fee mismatch');
  }
  if (!isNear(result.gpoFeePerRx * safeVol, result.annualGpoFee, 1e-4)) {
    errors.push('Amortized GPO fee per Rx mismatch');
  }
  if (result.netCostMetRx > result.netCostMissedRx + EPSILON) {
    errors.push('Compliance-met cost cannot exceed compliance-missed cost');
  }
  if (!isNear(result.annualNetSavingsMet, (result.baselineNadacRx - result.netCostMetRx) * safeVol, 1e-3)) {
    errors.push('Annual GPO savings (met) identity mismatch');
  }
  if (!isNear(result.rebateAtRiskAnnual, result.annualNetSavingsMet - result.annualNetSavingsMissed, 1e-3)) {
    // Only exact when compliance rebate does not floor drug cost at 0
    if (result.invoiceRx - result.promptPaySavingsRx - result.complianceRebateRx >= 0) {
      errors.push('Rebate at risk mismatch vs met/missed savings delta');
    }
  }
  return errors;
}

/**
 * Runtime guard for Dispensing Pharmacy PBM network contracting analysis.
 */
export function verifyPbmContractAnalysis(
  params: PbmContractParams,
  result: PbmContractResult
): string[] {
  const errors: string[] = [];
  const safeVol = Math.max(1, params.annualVolume);
  if (!isNear(result.netReimbursementRx, Math.max(0, result.grossIngredientRx - result.clawbackRx + Math.max(0, params.dispensingFee)), 1e-6)) {
    errors.push('Net PBM reimbursement formula mismatch');
  }
  if (!isNear(result.grossMarginRx, result.netReimbursementRx - result.acquisitionCostRx, 1e-6)) {
    errors.push('PBM gross margin identity mismatch');
  }
  if (!isNear(result.netProfitRx, result.grossMarginRx - Math.max(0, params.costToDispense), 1e-6)) {
    errors.push('PBM net operating profit identity mismatch');
  }
  if (!isNear(result.annualNetProfit, result.netProfitRx * safeVol, 1e-3)) {
    errors.push('PBM annual net profit mismatch');
  }
  // Verify analytical operating break-even discount yields netProfitRx == 0 when above -100% floor
  if (
    result.breakEvenOperatingDiscountPct !== null &&
    result.breakEvenOperatingDiscountPct > -99.9 &&
    result.breakEvenOperatingDiscountPct < 500
  ) {
    const checkBe = calcPbmContractAnalysis({
      ...params,
      adjustmentPct: result.breakEvenOperatingDiscountPct,
    });
    if (!isNear(checkBe.netProfitRx, 0, 1e-4)) {
      errors.push(`Operating break-even discount did not zero netProfit (${checkBe.netProfitRx})`);
    }
  }
  return errors;
}

/**
 * Runtime guard for Drug Manufacturer Go/No-Go GTN waterfall & 5-year DCF model.
 */
export function verifyManufacturerGoNoGo(
  params: ManufacturerGoNoGoParams,
  result: ManufacturerGoNoGoResult
): string[] {
  const errors: string[] = [];
  const waterfallNet =
    result.targetWacUnit -
    result.wholesalerDeductionUnit -
    result.commercialRebateDeductionUnit -
    result.statutory340bDeductionUnit -
    result.federalMedicareDeductionUnit;
  if (!isNear(waterfallNet, result.blendedNetUnit, 1e-5)) {
    errors.push(`GTN waterfall conservation error: ${waterfallNet} vs ${result.blendedNetUnit}`);
  }
  if (!isNear(result.gtnRealizationPct + result.gtnDiscountPct, 100, 1e-6)) {
    errors.push('GTN realization + discount must equal 100%');
  }
  if (!isNear(result.unitContribution, result.blendedNetUnit - Math.max(0, params.unitCogs), 1e-6)) {
    errors.push('Unit contribution margin mismatch');
  }
  if (result.cashFlowSchedule.length !== 6) {
    errors.push(`Expected 6 cash flow rows (Yr 0..5), got ${result.cashFlowSchedule.length}`);
  }
  const sumDiscounted = result.cashFlowSchedule.reduce((acc, y) => acc + y.discountedCashFlowUsd, 0);
  if (!isNear(sumDiscounted, result.npv5YrUsd, 1e-2)) {
    errors.push('5-Year NPV does not equal sum of discounted cash flows');
  }
  const sumUndiscounted = result.cashFlowSchedule.reduce((acc, y) => acc + y.cashFlowUsd, 0);
  if (!isNear(sumUndiscounted, result.cumulativeUndiscounted5YrUsd, 1e-2)) {
    errors.push('5-Year cumulative undiscounted cash flow mismatch');
  }
  return errors;
}

/**
 * Full deterministic JavaScript verification audit across all 5 benchmarks
 * (AWP, WAC, NADAC, AMP, 340B), all medications, sensitivity tiers, datasets,
 * historical indices, OLS forecasts, annual budget models, and stakeholder
 * GPO / PBM / Manufacturer Go-No-Go decision engines.
 */
export function runFullMathAudit(medications: MedicationBenchmark[]): MathAuditReport {
  const failures: MathCheckFailure[] = [];
  const categories: MathAuditCategorySummary[] = [];

  const runCategory = (
    id: string,
    label: string,
    fn: (check: (name: string, passed: boolean, actual?: string, expected?: string) => void) => void
  ) => {
    let checksRun = 0;
    let passed = 0;
    let failed = 0;
    fn((name, ok, actual = '', expected = '') => {
      checksRun++;
      if (ok) {
        passed++;
      } else {
        failed++;
        failures.push({ category: label, checkName: name, actual, expected });
      }
    });
    categories.push({ id, label, checksRun, passed, failed });
  };

  // 1. Dataset integrity, financial rounding & statutory AMP/340B formula checks
  runCategory('dataset', 'Dataset Integrity, Rounding & 340B Statutory Formula', (check) => {
    check('roundHalfUp(2.025, 2) === 2.03', roundHalfUp(0.0225 * 90, 2) === 2.03, String(roundHalfUp(0.0225 * 90, 2)), '2.03');
    check('roundHalfUp(-1.005, 2) === -1.01', roundHalfUp(-1.005, 2) === -1.01, String(roundHalfUp(-1.005, 2)), '-1.01');
    check('applyAdjustment floor >= 0', applyAdjustment(10, -150) === 0, String(applyAdjustment(10, -150)), '0');
    check('HRSA Penny Pricing floor ($0.01)', calc340bCeilingFromAmpUra(100, 120, 2) === 0.01);

    for (const med of medications) {
      const medispan = med.datasets.find((d) => d.id === 'medispan');
      const nadac = med.datasets.find((d) => d.id === 'cms-nadac');
      const ampDs = med.datasets.find((d) => d.id === 'cms-amp');
      const hrsaDs = med.datasets.find((d) => d.id === 'hrsa-340b');
      const last = med.history[med.history.length - 1];

      check(`${med.id}: baseAwp matches Medi-Span`, Boolean(medispan && isNear(med.baseAwp, medispan.awpUnit ?? -1)));
      check(`${med.id}: baseWac matches Medi-Span`, Boolean(medispan && isNear(med.baseWac, medispan.wacUnit ?? -1)));
      check(`${med.id}: baseNadac matches CMS NADAC`, Boolean(nadac && isNear(med.baseNadac, nadac.nadacUnit ?? -1)));
      check(`${med.id}: baseAmp matches CMS AMP dataset`, Boolean(ampDs && isNear(med.baseAmp, ampDs.ampUnit ?? -1)));
      check(`${med.id}: base340b matches HRSA 340B dataset`, Boolean(hrsaDs && isNear(med.base340b, hrsaDs.price340bUnit ?? -1)));
      check(
        `${med.id}: 340B = max($0.01, AMP - URA)`,
        isNear(calc340bCeilingFromAmpUra(med.baseAmp, med.statutoryUraUnit, med.precisionDecimals), med.base340b, 1e-4)
      );
      check(
        `${med.id}: Dec 26 history matches all 5 bases`,
        isNear(last.awp, med.baseAwp) &&
          isNear(last.wac, med.baseWac) &&
          isNear(last.nadac, med.baseNadac) &&
          isNear(last.amp, med.baseAmp) &&
          isNear(last.price340b, med.base340b)
      );
      if (med.marketTier !== 'Multi-Source Generic') {
        check(`${med.id}: Brand AWP = 1.20× WAC`, isNear(med.baseAwp, roundHalfUp(med.baseWac * 1.2, 2), 0.01));
      } else {
        check(
          `${med.id}: Generic 340B = 87% of AMP (13% URA)`,
          isNear(med.base340b, roundHalfUp(med.baseAmp * 0.87, 4), 1e-4)
        );
      }
    }
  });

  // 2. Contract Reimbursement & ±5-20% Unit/Package Invariance across all 5 benchmarks
  runCategory('reimbursement', 'Contract Reimbursement & ±5–20% Matrix (5 Benchmarks)', (check) => {
    for (const med of medications) {
      for (const scope of ['unit', 'package'] as const) {
        const matrix = calcSensitivityMatrix(med, scope);
        const matrixErrors = verifySensitivityMatrix(med, scope, matrix);
        check(`${med.id} (${scope}) sensitivity matrix`, matrixErrors.length === 0, matrixErrors.join('; '), '0 errors');
      }

      for (const pct of VARIANCE_BAND_STEPS) {
        for (const bench of ALL_BENCHMARKS) {
          const unitRes = calcContractReimbursement({
            med,
            activeBenchmark: bench,
            adjustmentPct: pct,
            dispensingFee: med.typicalContractPreset.dispensingFee,
            unitScope: 'unit',
          });
          const pkgRes = calcContractReimbursement({
            med,
            activeBenchmark: bench,
            adjustmentPct: pct,
            dispensingFee: med.typicalContractPreset.dispensingFee,
            unitScope: 'package',
          });
          const errs = [
            ...verifyContractReimbursement(
              {
                med,
                activeBenchmark: bench,
                adjustmentPct: pct,
                dispensingFee: med.typicalContractPreset.dispensingFee,
                unitScope: 'unit',
              },
              unitRes
            ),
            ...verifyContractReimbursement(
              {
                med,
                activeBenchmark: bench,
                adjustmentPct: pct,
                dispensingFee: med.typicalContractPreset.dispensingFee,
                unitScope: 'package',
              },
              pkgRes
            ),
          ];
          const unitPkgMatch = isNear(
            unitRes.activeTotalReimbursement * med.packageSize,
            pkgRes.activeTotalReimbursement,
            1e-6
          );
          check(
            `${med.id} ${bench} ${pct}% unit/pkg invariance`,
            errs.length === 0 && unitPkgMatch,
            errs.join('; ') || `${unitRes.activeTotalReimbursement * med.packageSize} vs ${pkgRes.activeTotalReimbursement}`,
            'exact match'
          );
        }
      }
    }
  });

  // 3. Wholesale & Federal Dataset Dispersion Statistics
  runCategory('variance', 'Wholesale & Federal Dataset Dispersion (σ & CV%)', (check) => {
    for (const med of medications) {
      for (const includeAmp340b of [false, true]) {
        for (const scope of ['unit', 'package'] as const) {
          const rows = calcDatasetVarianceRows(med, scope, includeAmp340b);
          const awpVals = rows.map((r) => r.awpValue).filter((v): v is number => v !== null);
          const allVals = rows.map((r) => r.primaryValue).filter((v) => v > 0);
          const awpStats = computeVarianceStats(awpVals);
          const allStats = computeVarianceStats(allVals);

          const awpErrs = verifyVarianceStats(awpVals, awpStats);
          const allErrs = verifyVarianceStats(allVals, allStats);
          check(`${med.id} (${scope}, amp340b=${includeAmp340b}) AWP dispersion`, awpErrs.length === 0, awpErrs.join('; '), '0 errors');
          check(`${med.id} (${scope}, amp340b=${includeAmp340b}) full dispersion`, allErrs.length === 0, allErrs.join('; '), '0 errors');
        }
      }
      const unitAll = computeVarianceStats(calcDatasetVarianceRows(med, 'unit', true).map((r) => r.primaryValue));
      const pkgAll = computeVarianceStats(calcDatasetVarianceRows(med, 'package', true).map((r) => r.primaryValue));
      check(`${med.id} CV% scale invariance`, isNear(unitAll.cvPct, pkgAll.cvPct, 1e-6), `${unitAll.cvPct} vs ${pkgAll.cvPct}`, 'equal');
    }
  });

  // 4. Historical Base-100 Indexing & Period Change Math (all 5 benchmarks)
  runCategory('history', 'Historical Trends & Base-100 Indexing (5 Benchmarks)', (check) => {
    for (const med of medications) {
      for (const bench of ALL_BENCHMARKS) {
        const first = getHistoryBenchmarkValue(med.history[0], bench);
        const last = getHistoryBenchmarkValue(med.history[med.history.length - 1], bench);

        const startIdx = calcBase100Index(first, first);
        const endIdx = calcBase100Index(last, first);
        const pct = roundHalfUp(calcPercentChange(first, last), 2);
        check(`${med.id} ${bench} Base-100 anchor`, startIdx === 100, String(startIdx), '100');
        check(`${med.id} ${bench} Index Δ == % Change`, isNear(endIdx - 100, pct, 0.01), String(endIdx - 100), String(pct));
      }
    }
  });

  // 5. OLS Forecast, Confidence Intervals & Annual Budget Impact (all 5 benchmarks)
  runCategory('forecast', 'OLS Forecasts, CI Bounds & Budget Impact (5 Benchmarks)', (check) => {
    for (const med of medications) {
      for (const sc of med.scenarios) {
        for (const bench of ALL_BENCHMARKS) {
          for (const adj of [-20, 0, 20]) {
            const { series, summary } = generateForecastSeries(med, sc, bench, adj);
            const fcErrs = verifyForecastSeries(series, summary);
            check(`${med.id}/${sc.id}/${bench}/${adj}% forecast`, fcErrs.length === 0, fcErrs.join('; '), '0 errors');

            const budget = calcAnnualBudgetImpact({
              med,
              forecastSeries: series,
              adjustmentPct: adj,
              dispensingFee: med.typicalContractPreset.dispensingFee,
              annualVolume: med.defaultAnnualRxVolume,
              includeAmp340b: true,
            });
            const budgetErrs = verifyAnnualBudgetImpact(budget, med.defaultAnnualRxVolume);
            check(`${med.id}/${sc.id}/${bench}/${adj}% budget`, budgetErrs.length === 0, budgetErrs.join('; '), '0 errors');
          }
        }
      }
    }
  });

  // 6. Stakeholder Decision Engines (GPO, PBM, Manufacturer Go/No-Go DCF)
  runCategory('stakeholders', 'GPO Procurement, PBM Contracting & Manufacturer Go/No-Go DCF', (check) => {
    for (const med of medications) {
      const gpoParams: GpoContractParams = {
        med,
        ...med.stakeholderDefaults.gpo,
        annualVolume: med.defaultAnnualRxVolume,
      };
      const gpoRes = calcGpoContractAnalysis(gpoParams);
      const gpoErrs = verifyGpoContractAnalysis(gpoParams, gpoRes);
      check(`${med.id}: GPO procurement & rebate-at-risk math`, gpoErrs.length === 0, gpoErrs.join('; '), '0 errors');

      // Validate PBM contract against both CMS NADAC and GPO Net Acquisition Cost
      for (const acqSource of [
        { label: 'NADAC', cost: med.baseNadac * med.packageSize },
        { label: 'GPO-Net', cost: gpoRes.netCostMetRx },
      ]) {
        const pbmParams: PbmContractParams = {
          med,
          ...med.stakeholderDefaults.pbm,
          acquisitionCostRx: acqSource.cost,
          annualVolume: med.defaultAnnualRxVolume,
        };
        const pbmRes = calcPbmContractAnalysis(pbmParams);
        const pbmErrs = verifyPbmContractAnalysis(pbmParams, pbmRes);
        check(
          `${med.id}: PBM contract & break-even (${acqSource.label})`,
          pbmErrs.length === 0,
          pbmErrs.join('; '),
          '0 errors'
        );
      }

      // Validate Manufacturer Go/No-Go GTN waterfall & 5-year DCF NPV across default + erosion stress case
      for (const erosionShift of [0, 8]) {
        const mfgParams: ManufacturerGoNoGoParams = {
          targetWacUnit: med.baseWac,
          unitCogs: med.stakeholderDefaults.manufacturer.unitCogs,
          commercialRebatePct: med.stakeholderDefaults.manufacturer.commercialRebatePct,
          wholesalerFeePct: med.stakeholderDefaults.manufacturer.wholesalerFeePct,
          commercialMixPct: med.stakeholderDefaults.manufacturer.commercialMixPct,
          stat340bMedicaidMixPct: med.stakeholderDefaults.manufacturer.stat340bMedicaidMixPct,
          federalMedicareMixPct: med.stakeholderDefaults.manufacturer.federalMedicareMixPct,
          statutory340bUnit: med.base340b,
          federalNetPriceUnit: med.stakeholderDefaults.manufacturer.federalNetPriceUnit,
          upfrontCapexMillions: med.stakeholderDefaults.manufacturer.upfrontCapexMillions,
          annualFixedSgaMillions: med.stakeholderDefaults.manufacturer.annualFixedSgaMillions,
          annualTargetUnits: med.stakeholderDefaults.manufacturer.annualTargetUnits,
          annualPriceErosionPct: med.stakeholderDefaults.manufacturer.annualPriceErosionPct + erosionShift,
          waccPct: med.stakeholderDefaults.manufacturer.waccPct,
        };
        const mfgRes = calcManufacturerGoNoGo(mfgParams);
        const mfgErrs = verifyManufacturerGoNoGo(mfgParams, mfgRes);
        check(
          `${med.id}: Manufacturer GTN & 5-yr DCF (+${erosionShift}% erosion)`,
          mfgErrs.length === 0,
          mfgErrs.join('; '),
          '0 errors'
        );
      }
    }
  });

  const totalChecks = categories.reduce((acc, c) => acc + c.checksRun, 0);
  const passedChecks = categories.reduce((acc, c) => acc + c.passed, 0);
  const failedChecks = categories.reduce((acc, c) => acc + c.failed, 0);

  return {
    verifiedAtIso: new Date().toISOString(),
    totalChecks,
    passedChecks,
    failedChecks,
    isHealthy: failedChecks === 0 && totalChecks > 0,
    categories,
    failures,
  };
}
