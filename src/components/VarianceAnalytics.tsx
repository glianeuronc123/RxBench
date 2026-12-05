import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BenchmarkType,
  MedicationBenchmark,
} from '../data/pharmaData';
import {
  applyAdjustment,
  calcDatasetVarianceRows,
  calcSensitivityMatrix,
  computeVarianceStats,
  formatCurrency,
  formatSignedPct,
  getMedBasePrice,
} from '../utils/pricingMath';
import {
  verifySensitivityMatrix,
  verifyVarianceStats,
} from '../utils/mathVerification';
import { CitationRef } from './CitationRef';
import { InfoTip } from './InfoTip';

interface VarianceAnalyticsProps {
  selectedMed: MedicationBenchmark;
  activeBenchmark: BenchmarkType;
  includeAmp340b: boolean;
  adjustmentPct: number;
  onSelectAdjustment: (pct: number) => void;
  unitScope: 'unit' | 'package';
  onSelectCitation: (id: number) => void;
}

type VarianceSubView = 'datasets' | 'matrix';

export const VarianceAnalytics: React.FC<VarianceAnalyticsProps> = ({
  selectedMed,
  activeBenchmark,
  includeAmp340b,
  adjustmentPct,
  onSelectAdjustment,
  unitScope,
  onSelectCitation,
}) => {
  const [subView, setSubView] = useState<VarianceSubView>('datasets');

  const multiplier = unitScope === 'package' ? selectedMed.packageSize : 1;
  const decimals = unitScope === 'package' ? 2 : selectedMed.precisionDecimals;

  const datasetRows = useMemo(
    () => calcDatasetVarianceRows(selectedMed, unitScope, includeAmp340b),
    [selectedMed, unitScope, includeAmp340b]
  );

  const sensitivityRows = useMemo(
    () => calcSensitivityMatrix(selectedMed, unitScope),
    [selectedMed, unitScope]
  );

  const awpValues = useMemo(
    () =>
      datasetRows
        .map((r) => r.awpValue)
        .filter((v): v is number => v !== null),
    [datasetRows]
  );

  const allPrimaryValues = useMemo(
    () => datasetRows.map((r) => r.primaryValue).filter((v) => v > 0),
    [datasetRows]
  );

  const awpStats = useMemo(() => {
    const stats = computeVarianceStats(awpValues);
    const errs = verifyVarianceStats(awpValues, stats);
    if (errs.length > 0) console.error('RxBench AWP dispersion check failed:', errs);
    return stats;
  }, [awpValues]);

  const marketStats = useMemo(() => {
    const stats = computeVarianceStats(allPrimaryValues);
    const errs = verifyVarianceStats(allPrimaryValues, stats);
    if (errs.length > 0) console.error('RxBench market dispersion check failed:', errs);
    return stats;
  }, [allPrimaryValues]);

  useMemo(() => {
    const errs = verifySensitivityMatrix(selectedMed, unitScope, sensitivityRows);
    if (errs.length > 0) console.error('RxBench sensitivity matrix check failed:', errs);
    return errs;
  }, [selectedMed, unitScope, sensitivityRows]);

  const chartData = useMemo(
    () =>
      datasetRows.map((r) => ({
        name: r.shortName,
        fullName: r.dataset.sourceName,
        value: r.primaryValue,
        wacVal: r.wacValue,
        metricLabel: r.metricLabel,
        fill: r.fill,
        spreadVsNadacPct: r.vsNadacPct,
      })),
    [datasetRows]
  );

  const activeContractValue = useMemo(() => {
    const base = getMedBasePrice(selectedMed, activeBenchmark);
    return applyAdjustment(base * multiplier, adjustmentPct);
  }, [selectedMed, activeBenchmark, adjustmentPct, multiplier]);

  const baseNadacScaled = selectedMed.baseNadac * multiplier;
  const baseAwpScaled = selectedMed.baseAwp * multiplier;

  return (
    <section id="variance" className="py-10 bg-white">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Cross-Compendium Dispersion · {selectedMed.brandName} ({selectedMed.ndc11})
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              National Wholesale &amp; Federal Dataset Variance
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Variance detail view"
            className="inline-flex items-center p-1 bg-slate-100 rounded-md border border-slate-200 self-start md:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'datasets'}
              onClick={() => setSubView('datasets')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                subView === 'datasets'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              National Datasets ({datasetRows.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'matrix'}
              onClick={() => setSubView('matrix')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                subView === 'matrix'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ±5%–20% Sensitivity Matrix
            </button>
          </div>
        </div>

        {/* Statistical Dispersion Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 border border-slate-200 rounded-lg bg-[#F8FAFC] divide-y sm:divide-y-0 sm:divide-x divide-slate-200 mb-6">
          <div className="p-4">
            <span className="text-xs text-slate-500 inline-flex items-center">
              Compendium AWP Mean
              <InfoTip
                term="Compendium AWP Mean & CV%"
                explanation="Average AWP across Medi-Span, First Databank, and Red Book. Low CV% means commercial publishers agree closely."
              />
            </span>
            <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums mt-1 block">
              {formatCurrency(awpStats.mean, decimals)}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              CV {awpStats.cvPct.toFixed(2)}% across 3 publishers
            </span>
          </div>
          <div className="p-4">
            <span className="text-xs text-slate-500 block">Cross-Source Range</span>
            <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums mt-1 block">
              {formatCurrency(marketStats.range, decimals)}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {formatCurrency(marketStats.min, decimals)} – {formatCurrency(marketStats.max, decimals)}
            </span>
          </div>
          <div className="p-4">
            <span className="text-xs text-slate-500 inline-flex items-center">
              Market Dispersion (σ)
              <InfoTip
                term="Standard Deviation (σ) & CV%"
                explanation="Measures how widely prices spread between commercial list benchmarks and federal/retail acquisition floors."
              />
            </span>
            <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums mt-1 block">
              {formatCurrency(marketStats.stdDev, decimals)}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              CV {marketStats.cvPct.toFixed(1)}% across {datasetRows.length} sources
            </span>
          </div>
          <div className="p-4">
            <span className="text-xs text-slate-500 block">AWP-to-NADAC Spread</span>
            <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums mt-1 block">
              {(baseAwpScaled / baseNadacScaled).toFixed(2)}×
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              +{formatCurrency(baseAwpScaled - baseNadacScaled, decimals)} list spread
            </span>
          </div>
          <div className="p-4 col-span-2 lg:col-span-1">
            <span className="text-xs text-slate-500 block">Active Target Line</span>
            <span className="font-mono text-lg font-semibold text-teal-800 tabular-nums mt-1 block">
              {formatCurrency(activeContractValue, decimals)}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {activeBenchmark} {formatSignedPct(adjustmentPct, 0)}
            </span>
          </div>
        </div>

        {/* Focused Sub-View 1: Dataset Breakdown Table + Visual Chart */}
        {subView === 'datasets' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            {/* Table: 7 cols */}
            <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  National Wholesale &amp; Federal Dataset Breakdown
                </h3>
                <span className="text-xs text-slate-500 font-mono">
                  {unitScope === 'package'
                    ? `Package (${selectedMed.packageSize} ${selectedMed.unitLabel}s)`
                    : `Per ${selectedMed.unitLabel}`}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                      <th className="py-2.5 px-4">Data Source</th>
                      <th className="py-2.5 px-3 text-right">AWP</th>
                      <th className="py-2.5 px-3 text-right">WAC</th>
                      {includeAmp340b && (
                        <th className="py-2.5 px-3 text-right">AMP / 340B</th>
                      )}
                      <th className="py-2.5 px-3 text-right">NADAC / Fed.</th>
                      <th className="py-2.5 px-3 text-right">vs. NADAC</th>
                      <th className="py-2.5 px-4 text-right">Effective</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {datasetRows.map((row) => {
                      const ds = row.dataset;
                      return (
                        <tr
                          key={ds.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">
                              {ds.sourceName}
                              <CitationRef
                                id={ds.citationId}
                                onSelectCitation={onSelectCitation}
                              />
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {ds.publisher} · {ds.updateCadence}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                            {row.awpValue !== null
                              ? formatCurrency(row.awpValue, decimals)
                              : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                            {row.wacValue !== null
                              ? formatCurrency(row.wacValue, decimals)
                              : '—'}
                          </td>
                          {includeAmp340b && (
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                              {row.ampOr340bValue !== null
                                ? formatCurrency(
                                    row.ampOr340bValue,
                                    row.ampOr340bValue < 1 && unitScope === 'unit'
                                      ? Math.max(decimals, 4)
                                      : decimals
                                  )
                                : '—'}
                            </td>
                          )}
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                            {row.nadacOrFedValue !== null
                              ? formatCurrency(row.nadacOrFedValue, decimals)
                              : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-xs">
                            {row.isBaseNadac ? (
                              <span className="text-slate-500">Baseline (0.0%)</span>
                            ) : (
                              <span
                                className={
                                  row.vsNadacPct < 0
                                    ? 'text-teal-700 font-medium'
                                    : row.vsNadacPct > 100
                                    ? 'text-red-700 font-medium'
                                    : 'text-slate-700'
                                }
                              >
                                {formatSignedPct(row.vsNadacPct, 1)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {ds.effectiveDate}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Chart: 5 cols */}
            <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Wholesale &amp; Federal Benchmark Comparison
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dashed line shows active {activeBenchmark} {formatSignedPct(adjustmentPct, 0)} target ({formatCurrency(activeContractValue, decimals)}).
                </p>
              </div>

              <div className="flex-1 min-h-[280px] w-full">
                <ResponsiveContainer width="100%" height={includeAmp340b ? 315 : 265}>
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                      tickFormatter={(v) => formatCurrency(Number(v), decimals > 2 ? 2 : 0)}
                      stroke="#CBD5E1"
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={116}
                      tick={{ fontSize: 11, fill: '#334155' }}
                      stroke="#CBD5E1"
                    />
                    <Tooltip
                      formatter={(val, _name, item) => {
                        const payload = item?.payload as
                          | { metricLabel?: string; fullName?: string }
                          | undefined;
                        return [
                          `${formatCurrency(Number(val ?? 0), decimals)} (${payload?.metricLabel ?? ''})`,
                          payload?.fullName ?? '',
                        ];
                      }}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #CBD5E1',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontFamily: 'IBM Plex Mono, monospace',
                      }}
                    />
                    <ReferenceLine
                      x={activeContractValue}
                      stroke="#0F766E"
                      strokeWidth={2}
                      strokeDasharray="4 3"
                    />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20} isAnimationActive={false}>
                      {chartData.map((entry, idx) => (
                        <Cell key={`bar-${idx}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-blue-700 inline-block" aria-hidden="true" />
                  AWP
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-700 inline-block" aria-hidden="true" />
                  NADAC
                </span>
                {includeAmp340b && (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-violet-700 inline-block" aria-hidden="true" />
                      AMP (Est.)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-rose-700 inline-block" aria-hidden="true" />
                      340B Ceiling
                    </span>
                  </>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" aria-hidden="true" />
                  MFP / FSS
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Focused Sub-View 2: Interactive ±5% to ±20% Contract Sensitivity Matrix */}
        {subView === 'matrix' && (
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  ±5% to ±20% Reimbursement Sensitivity Matrix
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any row to immediately apply that adjustment tier to the live Contract Net KPI above.
                </p>
              </div>
              <span className="text-xs font-mono text-teal-800 font-semibold">
                Selected tier: {formatSignedPct(adjustmentPct, 0)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-4">Variance Tier</th>
                    <th className="py-2.5 px-3 text-right">AWP Adjusted</th>
                    <th className="py-2.5 px-3 text-right">WAC Adjusted</th>
                    <th className="py-2.5 px-3 text-right">NADAC Adjusted</th>
                    {includeAmp340b && (
                      <>
                        <th className="py-2.5 px-3 text-right">AMP Adjusted</th>
                        <th className="py-2.5 px-3 text-right">340B Adjusted</th>
                      </>
                    )}
                    <th className="py-2.5 px-3 text-right">AWP vs. NADAC</th>
                    <th className="py-2.5 px-4 text-right">WAC vs. NADAC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm font-mono tabular-nums">
                  {sensitivityRows.map((row) => {
                    const isCurrent = row.pct === adjustmentPct;
                    const p340bDec =
                      unitScope === 'package'
                        ? 2
                        : row.price340bAdj < 1
                        ? Math.max(decimals, 4)
                        : decimals;

                    return (
                      <tr
                        key={row.pct}
                        onClick={() => onSelectAdjustment(row.pct)}
                        className={`cursor-pointer transition-colors ${
                          isCurrent
                            ? 'bg-teal-50/90 text-slate-900 font-semibold'
                            : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <td className="py-2.5 px-4 font-sans">
                          <span className="font-mono font-semibold">
                            {row.pct === 0 ? 'Base (0%)' : formatSignedPct(row.pct, 0)}
                          </span>
                          {row.pct === -20 && (
                            <span className="text-xs text-slate-500 ml-2">Deep Discount</span>
                          )}
                          {row.pct === 20 && (
                            <span className="text-xs text-slate-500 ml-2">Upper Ceiling</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {formatCurrency(row.awpAdj, decimals)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {formatCurrency(row.wacAdj, decimals)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {formatCurrency(row.nadacAdj, decimals)}
                        </td>
                        {includeAmp340b && (
                          <>
                            <td className="py-2.5 px-3 text-right text-violet-900">
                              {formatCurrency(row.ampAdj, decimals)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-rose-900">
                              {formatCurrency(row.price340bAdj, p340bDec)}
                            </td>
                          </>
                        )}
                        <td
                          className={`py-2.5 px-3 text-right text-xs ${
                            row.awpSpread < 0 ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {row.awpSpread >= 0 ? '+' : ''}
                          {formatCurrency(row.awpSpread, decimals)} (
                          {formatSignedPct(row.awpSpreadPct, 1)})
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right text-xs ${
                            row.wacSpread < 0 ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {row.wacSpread >= 0 ? '+' : ''}
                          {formatCurrency(row.wacSpread, decimals)} (
                          {formatSignedPct(row.wacSpreadPct, 1)})
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
