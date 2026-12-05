import React, { useMemo } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BenchmarkType,
  ForecastScenarioId,
  MedicationBenchmark,
} from '../data/pharmaData';
import {
  calcAnnualBudgetImpact,
  formatCompactCurrency,
  formatCurrency,
  formatSignedPct,
  generateForecastSeries,
} from '../utils/pricingMath';
import {
  verifyAnnualBudgetImpact,
  verifyForecastSeries,
} from '../utils/mathVerification';
import { CitationRef } from './CitationRef';
import { InfoTip } from './InfoTip';

interface PredictiveForecastProps {
  selectedMed: MedicationBenchmark;
  activeBenchmark: BenchmarkType;
  includeAmp340b: boolean;
  adjustmentPct: number;
  dispensingFee: number;
  unitScope: 'unit' | 'package';
  scenarioId: ForecastScenarioId;
  onChangeScenario: (id: ForecastScenarioId) => void;
  annualVolume: number;
  onChangeAnnualVolume: (vol: number) => void;
  onSelectCitation: (id: number) => void;
}

const VOLUME_PRESETS = [500, 2500, 5000, 25000];

export const PredictiveForecast: React.FC<PredictiveForecastProps> = ({
  selectedMed,
  activeBenchmark,
  includeAmp340b,
  adjustmentPct,
  dispensingFee,
  unitScope,
  scenarioId,
  onChangeScenario,
  annualVolume,
  onChangeAnnualVolume,
  onSelectCitation,
}) => {
  const activeScenario =
    selectedMed.scenarios.find((s) => s.id === scenarioId) ?? selectedMed.scenarios[0];

  const multiplier = unitScope === 'package' ? selectedMed.packageSize : 1;
  const decimals =
    unitScope === 'package'
      ? 2
      : activeBenchmark === '340B' && selectedMed.base340b < 1
      ? Math.max(selectedMed.precisionDecimals, 4)
      : selectedMed.precisionDecimals;

  const { series, summary } = useMemo(() => {
    const out = generateForecastSeries(
      selectedMed,
      activeScenario,
      activeBenchmark,
      adjustmentPct
    );
    const errs = verifyForecastSeries(out.series, out.summary);
    if (errs.length > 0) console.error('RxBench forecast invariant check failed:', errs);
    return out;
  }, [selectedMed, activeScenario, activeBenchmark, adjustmentPct]);

  const scaledSeries = useMemo(() => {
    return series.map((pt) => ({
      ...pt,
      awp: pt.awp * multiplier,
      wac: pt.wac * multiplier,
      nadac: pt.nadac * multiplier,
      selectedAdjusted: pt.selectedAdjusted * multiplier,
      ci80Band: pt.ci80Band
        ? ([pt.ci80Band[0] * multiplier, pt.ci80Band[1] * multiplier] as [number, number])
        : null,
      ci95Band: pt.ci95Band
        ? ([pt.ci95Band[0] * multiplier, pt.ci95Band[1] * multiplier] as [number, number])
        : null,
    }));
  }, [series, multiplier]);

  // 12-Month Budget Impact across AWP, WAC, NADAC (plus AMP & 340B when enabled)
  const budgetComparison = useMemo(() => {
    const res = calcAnnualBudgetImpact({
      med: selectedMed,
      forecastSeries: series,
      adjustmentPct,
      dispensingFee,
      annualVolume,
      includeAmp340b,
    });
    const errs = verifyAnnualBudgetImpact(res, annualVolume);
    if (errs.length > 0) console.error('RxBench budget impact check failed:', errs);
    return res;
  }, [selectedMed, series, adjustmentPct, dispensingFee, annualVolume, includeAmp340b]);

  return (
    <section id="forecast" className="py-8 bg-[#F8FAFC]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-medium text-slate-500">
              12-Month Forward Cost Projection · OLS Regression &amp; Regulatory Scenarios
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              Predictive Cost Analysis &amp; Budget Exposure
            </h2>
          </div>
          <p className="text-xs text-slate-600 max-w-md">
            Combines observed 24-month historical drift with policy/market scenario shocks and 80%/95% prediction intervals for{' '}
            <span className="font-mono font-semibold text-slate-900">
              {activeBenchmark} {formatSignedPct(adjustmentPct, 0)}
            </span>
            .
          </p>
        </div>

        {/* Scenario Selector Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {selectedMed.scenarios.map((sc) => {
            const isSelected = sc.id === activeScenario.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onChangeScenario(sc.id)}
                aria-pressed={isSelected}
                className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-white border-teal-700 ring-1 ring-teal-700'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-slate-900">
                    {sc.label}
                  </span>
                  <span className="font-mono text-xs text-teal-700">
                    Source [{sc.regulatoryCitationId}]
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  {sc.shortDesc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Main Predictive Grid: Fan Chart (7 cols) + Budget Impact Calculator (5 cols) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Fan Chart */}
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  12-Month Projected Trajectory ({activeBenchmark}{' '}
                  {formatSignedPct(adjustmentPct, 0)})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Shaded fan displays 80% and 95% statistical confidence intervals; amber line tracks unadjusted NADAC floor.
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-sm font-semibold text-slate-900">
                  Dec 27 Est: {formatCurrency(summary.projected12mUnit * multiplier, decimals)}
                </div>
                <div
                  className={`text-xs ${
                    summary.projected12mChangePct <= 0 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {formatSignedPct(summary.projected12mChangePct, 1)} vs. Dec 26
                </div>
              </div>
            </div>

            <div className="w-full h-[310px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={scaledSeries}
                  margin={{ top: 12, right: 16, left: 8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    stroke="#CBD5E1"
                  />
                  <YAxis
                    width={74}
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    tickFormatter={(v) => formatCurrency(Number(v), decimals > 2 ? 2 : 0)}
                    stroke="#CBD5E1"
                  />
                  <Tooltip
                    formatter={(value, name) => {
                      const key = String(name ?? '');
                      if (Array.isArray(value)) {
                        const label =
                          key === 'ci95Band' ? '95% Confidence Interval' : '80% Confidence Interval';
                        return [
                          `${formatCurrency(Number(value[0]), decimals)} – ${formatCurrency(Number(value[1]), decimals)}`,
                          label,
                        ];
                      }
                      if (key === 'selectedAdjusted') {
                        return [
                          formatCurrency(Number(value ?? 0), decimals),
                          `Projected ${activeBenchmark} ${formatSignedPct(adjustmentPct, 0)}`,
                        ];
                      }
                      if (key === 'nadac') {
                        return [
                          formatCurrency(Number(value ?? 0), decimals),
                          'Projected NADAC Floor',
                        ];
                      }
                      return [formatCurrency(Number(value ?? 0), decimals), key];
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
                    x="Dec 26"
                    stroke="#64748B"
                    strokeDasharray="4 3"
                    label={{
                      value: 'Forecast →',
                      position: 'insideTopRight',
                      fill: '#475569',
                      fontSize: 11,
                      fontFamily: 'Public Sans',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="ci95Band"
                    stroke="none"
                    fill="#0F766E"
                    fillOpacity={0.11}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="ci80Band"
                    stroke="none"
                    fill="#0F766E"
                    fillOpacity={0.18}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="selectedAdjusted"
                    stroke="#0F766E"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="nadac"
                    stroke="#B45309"
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Statistical Diagnostics Footer */}
            <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-slate-500 inline-flex items-center">
                  Historical OLS Slope
                  <InfoTip
                    term="Annualized OLS Slope"
                    explanation="Linear best-fit annual rate of change calculated across the past 24 months of observed prices before adding scenario shocks."
                  />
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums block mt-0.5">
                  {formatSignedPct(summary.annualizedSlopePct, 2)} / yr
                </span>
              </div>
              <div>
                <span className="text-slate-500 inline-flex items-center">
                  Model Fit (R²)
                  <InfoTip
                    term="R-Squared (R²)"
                    explanation="Measures how closely past prices followed a straight trend line (1.00 = perfectly steady trend, lower = more monthly volatility)."
                  />
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums block mt-0.5">
                  {summary.rSquared.toFixed(3)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Scenario Authority</span>
                <span className="font-medium text-slate-900 block mt-0.5">
                  {activeScenario.label}
                  <CitationRef
                    id={activeScenario.regulatoryCitationId}
                    onSelectCitation={onSelectCitation}
                  />
                </span>
              </div>
            </div>
          </div>

          {/* Annualized Budget Impact Calculator */}
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                12-Month Formulary Budget Impact Simulator
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Projected annual spend using {selectedMed.packageSize}-{selectedMed.unitLabel} fills at{' '}
                {formatSignedPct(adjustmentPct, 0)} + {formatCurrency(dispensingFee, 2)} fee under{' '}
                {activeScenario.label}.
              </p>

              {/* Volume Input & Presets (Flat hairline divider — no nested card box) */}
              <div className="mt-4 pt-4 pb-4 border-y border-slate-200">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label
                    htmlFor="annual-rx-volume"
                    className="text-xs font-medium text-slate-700"
                  >
                    Annual Prescription Volume (Rx / Year)
                  </label>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {(annualVolume * selectedMed.packageSize).toLocaleString()} {selectedMed.unitLabel}s/yr
                  </span>
                </div>
                <input
                  id="annual-rx-volume"
                  type="number"
                  min={10}
                  max={1000000}
                  step={100}
                  value={annualVolume}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    onChangeAnnualVolume(Number.isFinite(v) ? Math.max(10, Math.min(1000000, v)) : 100);
                  }}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-teal-700"
                />
                <div className="grid grid-cols-4 gap-1.5 mt-2.5">
                  {VOLUME_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onChangeAnnualVolume(preset)}
                      className={`py-1.5 text-xs font-mono tabular-nums rounded border transition-colors cursor-pointer ${
                        annualVolume === preset
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      {preset.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Comparative Budget Table */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2 pr-2">Contract Formula</th>
                      <th className="py-2 px-2 text-right">Est. / Rx</th>
                      <th className="py-2 px-2 text-right">Annual Spend</th>
                      <th className="py-2 pl-2 text-right">vs. NADAC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs font-mono tabular-nums">
                    {budgetComparison.rows.map((row) => {
                      const isActive = row.benchmark === activeBenchmark;
                      return (
                        <tr
                          key={row.benchmark}
                          className={isActive ? 'bg-teal-50/80 font-semibold text-slate-900' : 'text-slate-700'}
                        >
                          <td className="py-3 pr-2 font-sans">
                            <span className="font-mono font-semibold text-slate-900">
                              {row.benchmark} {formatSignedPct(adjustmentPct, 0)}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-right">
                            {formatCurrency(row.rxCost, 2)}
                          </td>
                          <td className="py-3 px-2 text-right text-slate-900">
                            {formatCompactCurrency(row.annualSpend)}
                          </td>
                          <td
                            className={`py-3 pl-2 text-right ${
                              row.deltaVsAcquisition < 0
                                ? 'text-red-700'
                                : row.deltaPct > 25
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {row.deltaVsAcquisition >= 0 ? '+' : ''}
                            {formatCompactCurrency(row.deltaVsAcquisition)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
              Projected unadjusted NADAC ingredient acquisition baseline:{' '}
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {formatCompactCurrency(budgetComparison.baselineAcquisitionSpend)}
              </span>{' '}
              for {annualVolume.toLocaleString()} fills (excluding off-invoice manufacturer rebates
              <CitationRef id={4} onSelectCitation={onSelectCitation} />
              ).
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
