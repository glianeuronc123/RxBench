import React from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  ALL_BENCHMARKS,
  BenchmarkType,
  COMMERCIAL_BENCHMARKS,
  MedicationBenchmark,
  VARIANCE_BAND_STEPS,
} from '../data/pharmaData';
import {
  calcContractReimbursement,
  formatCurrency,
  formatSignedPct,
} from '../utils/pricingMath';
import { verifyContractReimbursement } from '../utils/mathVerification';
import { CitationRef } from './CitationRef';

interface BenchmarkSimulatorProps {
  medications: MedicationBenchmark[];
  selectedMed: MedicationBenchmark;
  onSelectMed: (id: string) => void;
  activeBenchmark: BenchmarkType;
  onChangeBenchmark: (b: BenchmarkType) => void;
  includeAmp340b: boolean;
  onToggleAmp340b: () => void;
  adjustmentPct: number;
  onChangeAdjustment: (pct: number) => void;
  dispensingFee: number;
  onChangeDispensingFee: (fee: number) => void;
  unitScope: 'unit' | 'package';
  onChangeUnitScope: (scope: 'unit' | 'package') => void;
  onApplyTypicalContract: () => void;
  onResetControls: () => void;
  onSelectCitation: (id: number) => void;
}

export const BenchmarkSimulator: React.FC<BenchmarkSimulatorProps> = ({
  medications,
  selectedMed,
  onSelectMed,
  activeBenchmark,
  onChangeBenchmark,
  includeAmp340b,
  onToggleAmp340b,
  adjustmentPct,
  onChangeAdjustment,
  dispensingFee,
  onChangeDispensingFee,
  unitScope,
  onChangeUnitScope,
  onApplyTypicalContract,
  onResetControls,
  onSelectCitation,
}) => {
  const reimbursementParams = {
    med: selectedMed,
    activeBenchmark,
    adjustmentPct,
    dispensingFee,
    unitScope,
  };
  const metrics = calcContractReimbursement(reimbursementParams);
  const mathErrors = verifyContractReimbursement(reimbursementParams, metrics);
  if (mathErrors.length > 0) {
    console.error('RxBench contract reimbursement invariant violation:', mathErrors);
  }

  const {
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
    activeTotalReimbursement,
    spreadVsNadac,
    spreadVsNadacPct,
    isBelowAcquisition,
    awpToWacRatio,
    nadacDiscountOffAwpPct,
    ampDiscountOffWacPct,
    discount340bOffAmpPct,
  } = metrics;

  const availableBenchmarks = includeAmp340b ? ALL_BENCHMARKS : COMMERCIAL_BENCHMARKS;
  const scopeLabel =
    unitScope === 'package'
      ? `per ${selectedMed.packageSize}-${selectedMed.unitLabel} pkg`
      : `per ${selectedMed.unitLabel}`;
  const decimals340b =
    unitScope === 'package'
      ? 2
      : base340b < 1
      ? Math.max(decimals, 4)
      : decimals;

  return (
    <section id="benchmarks" className="pt-8 pb-12 border-b border-slate-200 bg-white">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Hero Header */}
        <div className="max-w-3xl mb-8">
          <p className="text-xs font-medium text-slate-500 mb-2">
            National Pharmaceutical Pricing Compendium · AWP, WAC, NADAC, AMP &amp; 340B · ±5% to ±20% Modeling
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance]">
            Pharmaceutical Pricing Benchmark &amp; Variance Analytics
          </h1>
          <p className="mt-3 text-base text-slate-600 leading-relaxed max-w-2xl">
            Evaluate ingredient cost spreads across Medi-Span
            <CitationRef id={1} onSelectCitation={onSelectCitation} />, First Databank
            <CitationRef id={2} onSelectCitation={onSelectCitation} />, Red Book
            <CitationRef id={3} onSelectCitation={onSelectCitation} />, CMS NADAC
            <CitationRef id={4} onSelectCitation={onSelectCitation} />, statutory AMP
            <CitationRef id={8} onSelectCitation={onSelectCitation} />, and HRSA 340B ceiling prices
            <CitationRef id={9} onSelectCitation={onSelectCitation} /> with real-time ±5%–20% reimbursement sensitivity.
          </p>
        </div>

        {/* 3 Medication Selector Tabs + Unit/Package & AMP/340B Toggles */}
        <div className="mb-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Select Reference Medication (3 Market Archetypes)
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              {/* AMP & 340B Federal Pricing Toggle */}
              <button
                type="button"
                onClick={onToggleAmp340b}
                aria-pressed={includeAmp340b}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                  includeAmp340b
                    ? 'bg-violet-50 text-violet-900 border-violet-300 hover:bg-violet-100'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                AMP &amp; 340B Pricing: {includeAmp340b ? 'On' : 'Off'}
              </button>

              {/* Per Unit vs Per Package Toggle */}
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-md border border-slate-200">
                <button
                  type="button"
                  onClick={() => onChangeUnitScope('unit')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    unitScope === 'unit'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Per Unit
                </button>
                <button
                  type="button"
                  onClick={() => onChangeUnitScope('package')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    unitScope === 'package'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Per Package ({selectedMed.packageSize} {selectedMed.unitLabel}s)
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {medications.map((med) => {
              const isSelected = med.id === selectedMed.id;
              return (
                <button
                  key={med.id}
                  type="button"
                  onClick={() => onSelectMed(med.id)}
                  aria-pressed={isSelected}
                  className={`text-left p-4 rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-[#F8FAFC] text-slate-900 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-display text-base font-bold truncate">
                    {med.brandName}
                  </div>
                  <p
                    className={`text-xs mt-0.5 truncate ${
                      isSelected ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {med.genericName} · {med.strengthForm}
                  </p>
                  <div
                    className={`mt-3 pt-3 border-t flex items-center justify-between text-xs ${
                      isSelected
                        ? 'border-slate-700 text-slate-300'
                        : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    <span className="truncate">{med.marketTier}</span>
                    <span className="font-mono tabular-nums shrink-0">
                      NDC {med.ndc11}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Medication Context + ±5-20% Contract Control Workbench */}
        <div className="border border-slate-200 rounded-lg bg-[#F8FAFC] p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left column: Medication Metadata & Clinical Context */}
            <div className="lg:col-span-5">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{selectedMed.marketTier}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{selectedMed.ndc11}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedMed.typicalSupplyDays}-day supply</span>
              </div>
              <h3 className="font-display text-xl font-bold text-slate-900 mt-1">
                {selectedMed.brandName} ({selectedMed.genericName}) {selectedMed.strengthForm}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {selectedMed.manufacturer} · {selectedMed.therapeuticClass} · {selectedMed.packageDescription}
              </p>
              <p className="text-sm text-slate-600 leading-relaxed mt-3">
                {selectedMed.clinicalPricingSummary}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed mt-2">
                <span className="font-semibold text-slate-700">Public Data Reference:</span>{' '}
                {selectedMed.publicDataNote}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onApplyTypicalContract}
                  className="px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Apply Typical Contract: {selectedMed.typicalContractPreset.label}
                </button>
                <button
                  type="button"
                  onClick={onResetControls}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset Base (0%)</span>
                </button>
              </div>
            </div>

            {/* Right column: Interactive ±5% to ±20% Pricing Controls */}
            <div className="lg:col-span-7 lg:pl-6 lg:border-l border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-teal-700" aria-hidden="true" />
                  <span className="text-sm font-semibold text-slate-900">
                    Reimbursement Formula &amp; ±5–20% Modifier
                  </span>
                </div>
                <span className="font-mono text-sm font-semibold text-teal-800 tabular-nums">
                  {activeBenchmark} {formatSignedPct(adjustmentPct, 0)}
                  {dispensingFee > 0 ? ` + ${formatCurrency(dispensingFee, 2)} fee` : ''}
                </span>
              </div>

              {/* Benchmark Basis & Dispensing Fee Row */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 mb-5">
                <div className="sm:col-span-7">
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Contract Basis Benchmark
                  </label>
                  <div
                    className={`grid gap-1 p-1 bg-white rounded-md border border-slate-200 ${
                      includeAmp340b ? 'grid-cols-5' : 'grid-cols-3'
                    }`}
                  >
                    {availableBenchmarks.map((bench) => (
                      <button
                        key={bench}
                        type="button"
                        onClick={() => onChangeBenchmark(bench)}
                        className={`py-1.5 px-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                          activeBenchmark === bench
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                        }`}
                      >
                        {bench}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-5">
                  <label
                    htmlFor="dispensing-fee-input"
                    className="block text-xs font-medium text-slate-600 mb-1.5"
                  >
                    Dispensing Fee (USD / Rx)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="dispensing-fee-input"
                      type="number"
                      min={0}
                      max={35}
                      step={0.25}
                      value={dispensingFee}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onChangeDispensingFee(Number.isFinite(val) ? Math.max(0, Math.min(35, val)) : 0);
                      }}
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-teal-700"
                    />
                    <button
                      type="button"
                      onClick={() => onChangeDispensingFee(10.5)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      title="Set typical Medicaid professional dispensing fee ($10.50)"
                    >
                      $10.50
                    </button>
                  </div>
                </div>
              </div>

              {/* ±20% Precision Slider */}
              <div className="mb-3">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="variance-slider" className="font-medium text-slate-600">
                    Price Variance Adjustment (-20% to +20%)
                  </label>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatSignedPct(adjustmentPct, 0)}
                  </span>
                </div>
                <input
                  id="variance-slider"
                  type="range"
                  min={-20}
                  max={20}
                  step={1}
                  value={adjustmentPct}
                  onChange={(e) => onChangeAdjustment(Number(e.target.value))}
                  className="rx-slider"
                />
              </div>

              {/* Discrete ±5%, ±10%, ±15%, ±20% Step Buttons */}
              <div className="grid grid-cols-5 sm:grid-cols-9 gap-1.5 mt-3">
                {VARIANCE_BAND_STEPS.map((step) => {
                  const isActive = adjustmentPct === step;
                  return (
                    <button
                      key={step}
                      type="button"
                      onClick={() => onChangeAdjustment(step)}
                      className={`py-1.5 px-1 text-xs font-mono font-medium tabular-nums rounded border transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {step === 0 ? '0%' : `${step > 0 ? '+' : ''}${step}%`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Live KPI Grid (4 Commercial KPIs, or 6 KPIs when AMP & 340B is On) */}
        <div
          className={`mt-6 grid grid-cols-1 sm:grid-cols-2 border border-slate-200 rounded-lg bg-white overflow-hidden ${
            includeAmp340b ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
          }`}
        >
          {/* KPI 1: AWP */}
          <div className="p-5 border-b sm:border-r border-slate-200">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium text-blue-700">
                AWP {adjustmentPct !== 0 ? formatSignedPct(adjustmentPct, 0) : 'Base'}
                <CitationRef id={1} onSelectCitation={onSelectCitation} />
              </span>
              <span>{scopeLabel}</span>
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatCurrency(adjAwp, decimals)}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
              Base: {formatCurrency(baseAwp, decimals)} · Delta:{' '}
              <span className={adjAwp - baseAwp < 0 ? 'text-emerald-700' : adjAwp - baseAwp > 0 ? 'text-amber-700' : 'text-slate-600'}>
                {adjAwp - baseAwp >= 0 ? '+' : ''}
                {formatCurrency(adjAwp - baseAwp, decimals)}
              </span>
            </div>
          </div>

          {/* KPI 2: WAC */}
          <div className="p-5 border-b lg:border-r border-slate-200">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium text-teal-700">
                WAC {adjustmentPct !== 0 ? formatSignedPct(adjustmentPct, 0) : 'Base'}
                <CitationRef id={6} onSelectCitation={onSelectCitation} />
              </span>
              <span>{scopeLabel}</span>
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatCurrency(adjWac, decimals)}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
              Base: {formatCurrency(baseWac, decimals)} · Ratio: {awpToWacRatio.toFixed(2)}× AWP
            </div>
          </div>

          {/* KPI 3: NADAC */}
          <div
            className={`p-5 border-b border-slate-200 ${
              includeAmp340b ? 'sm:border-r lg:border-r-0' : 'sm:border-r'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium text-amber-700">
                NADAC {adjustmentPct !== 0 ? formatSignedPct(adjustmentPct, 0) : 'Base'}
                <CitationRef id={4} onSelectCitation={onSelectCitation} />
              </span>
              <span>{scopeLabel}</span>
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatCurrency(adjNadac, decimals)}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
              Floor: {formatCurrency(baseNadac, decimals)} · {nadacDiscountOffAwpPct.toFixed(1)}% off AWP
            </div>
          </div>

          {/* KPI 4 (Optional): AMP */}
          {includeAmp340b && (
            <div className="p-5 border-b lg:border-b-0 lg:border-r border-slate-200">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-medium text-violet-700">
                  AMP {adjustmentPct !== 0 ? formatSignedPct(adjustmentPct, 0) : 'Base'}
                  <CitationRef id={8} onSelectCitation={onSelectCitation} />
                </span>
                <span>{scopeLabel}</span>
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {formatCurrency(adjAmp, decimals)}
              </div>
              <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                Base: {formatCurrency(baseAmp, decimals)} · {ampDiscountOffWacPct.toFixed(1)}% off WAC
              </div>
            </div>
          )}

          {/* KPI 5 (Optional): 340B Ceiling */}
          {includeAmp340b && (
            <div className="p-5 border-b sm:border-b-0 sm:border-r border-slate-200">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-medium text-rose-700">
                  340B Ceiling {adjustmentPct !== 0 ? formatSignedPct(adjustmentPct, 0) : 'Base'}
                  <CitationRef id={9} onSelectCitation={onSelectCitation} />
                </span>
                <span>{selectedMed.isPennyPriced340b ? 'Penny Floor' : scopeLabel}</span>
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {formatCurrency(adj340b, decimals340b)}
              </div>
              <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                Base: {formatCurrency(base340b, decimals340b)} ·{' '}
                {selectedMed.isPennyPriced340b
                  ? 'HRSA $0.01 Penny Rule'
                  : `${discount340bOffAmpPct.toFixed(1)}% off AMP`}
              </div>
            </div>
          )}

          {/* KPI Final: Active Contract Net & Acquisition Spread */}
          <div className="p-5 bg-slate-50/70">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-900">
                Contract Net ({activeBenchmark} {formatSignedPct(adjustmentPct, 0)})
              </span>
              <span>incl. fee</span>
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatCurrency(
                activeTotalReimbursement,
                activeBenchmark === '340B' ? decimals340b : decimals
              )}
            </div>
            <div className="mt-1.5 text-xs font-mono tabular-nums flex items-center justify-between gap-2">
              <span
                className={
                  isBelowAcquisition
                    ? 'text-red-700 font-medium'
                    : 'text-emerald-700 font-medium'
                }
              >
                {isBelowAcquisition ? 'Below NADAC' : 'Above NADAC'}:{' '}
                {spreadVsNadac >= 0 ? '+' : ''}
                {formatCurrency(spreadVsNadac, decimals)}
              </span>
              <span className="text-slate-500">{formatSignedPct(spreadVsNadacPct, 1)}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
