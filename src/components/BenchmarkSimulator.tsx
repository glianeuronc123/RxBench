import React, { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal } from 'lucide-react';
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
import { InfoTip } from './InfoTip';

interface BenchmarkSimulatorProps {
  selectedMed: MedicationBenchmark;
  activeBenchmark: BenchmarkType;
  onChangeBenchmark: (b: BenchmarkType) => void;
  includeAmp340b: boolean;
  adjustmentPct: number;
  onChangeAdjustment: (pct: number) => void;
  dispensingFee: number;
  onChangeDispensingFee: (fee: number) => void;
  unitScope: 'unit' | 'package';
  onApplyTypicalContract: () => void;
  onResetControls: () => void;
  onSelectCitation: (id: number) => void;
}

export const BenchmarkSimulator: React.FC<BenchmarkSimulatorProps> = ({
  selectedMed,
  activeBenchmark,
  onChangeBenchmark,
  includeAmp340b,
  adjustmentPct,
  onChangeAdjustment,
  dispensingFee,
  onChangeDispensingFee,
  unitScope,
  onApplyTypicalContract,
  onResetControls,
  onSelectCitation,
}) => {
  const [showDataNotes, setShowDataNotes] = useState(false);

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

  const kpiCards: {
    id: BenchmarkType;
    label: string;
    colorClass: string;
    citationId: number;
    tipTerm: string;
    tipText: string;
    value: string;
    subline: string;
    scopeText: string;
  }[] = [
    {
      id: 'AWP',
      label: `AWP ${adjustmentPct !== 0 ? formatSignedPct(adjustmentPct, 0) : 'Base'}`,
      colorClass: 'text-blue-700',
      citationId: 1,
      tipTerm: 'AWP (Average Wholesale Price)',
      tipText:
        'Published sticker benchmark used by PBMs to structure percentage discounts (typically 1.20× WAC for brand drugs). Not an actual transaction price.',
      value: formatCurrency(adjAwp, decimals),
      subline: `Base ${formatCurrency(baseAwp, decimals)}`,
      scopeText: scopeLabel,
    },
    {
      id: 'WAC',
      label: `WAC ${adjustmentPct !== 0 ? formatSignedPct(adjustmentPct, 0) : 'Base'}`,
      colorClass: 'text-teal-700',
      citationId: 6,
      tipTerm: 'WAC (Wholesale Acquisition Cost)',
      tipText:
        'Manufacturer list price to wholesalers before prompt-pay discounts or off-invoice rebates, defined in Social Security Act §1927(k)(11).',
      value: formatCurrency(adjWac, decimals),
      subline: `Base ${formatCurrency(baseWac, decimals)} · ${awpToWacRatio.toFixed(2)}× AWP`,
      scopeText: scopeLabel,
    },
    {
      id: 'NADAC',
      label: `NADAC ${adjustmentPct !== 0 ? formatSignedPct(adjustmentPct, 0) : 'Base'}`,
      colorClass: 'text-amber-700',
      citationId: 4,
      tipTerm: 'NADAC (National Average Drug Acquisition Cost)',
      tipText:
        'CMS nationwide survey of actual retail community pharmacy invoice prices. Serves as a transparent proxy for pharmacy acquisition cost.',
      value: formatCurrency(adjNadac, decimals),
      subline: `Floor ${formatCurrency(baseNadac, decimals)} · ${nadacDiscountOffAwpPct.toFixed(1)}% off AWP`,
      scopeText: scopeLabel,
    },
    ...(includeAmp340b
      ? [
          {
            id: 'AMP' as BenchmarkType,
            label: `AMP ${adjustmentPct !== 0 ? formatSignedPct(adjustmentPct, 0) : 'Base'}`,
            colorClass: 'text-violet-700',
            citationId: 8,
            tipTerm: 'AMP (Average Manufacturer Price)',
            tipText:
              'Average price wholesalers pay manufacturers for retail-channel drugs under Medicaid law. Used as the base for statutory Medicaid rebates and 340B ceilings.',
            value: formatCurrency(adjAmp, decimals),
            subline: `Base ${formatCurrency(baseAmp, decimals)} · ${ampDiscountOffWacPct.toFixed(1)}% off WAC`,
            scopeText: scopeLabel,
          },
          {
            id: '340B' as BenchmarkType,
            label: `340B ${adjustmentPct !== 0 ? formatSignedPct(adjustmentPct, 0) : 'Base'}`,
            colorClass: 'text-rose-700',
            citationId: 9,
            tipTerm: 'HRSA 340B Ceiling Price',
            tipText:
              'Statutory maximum price for safety-net covered entities: max($0.01, AMP minus Medicaid Unit Rebate Amount). Cumulative inflation penalties can trigger the $0.01 Penny Floor.',
            value: formatCurrency(adj340b, decimals340b),
            subline: selectedMed.isPennyPriced340b
              ? 'HRSA $0.01 Penny Floor'
              : `Base ${formatCurrency(base340b, decimals340b)} · ${discount340bOffAmpPct.toFixed(1)}% off AMP`,
            scopeText: selectedMed.isPennyPriced340b ? 'Penny Floor' : scopeLabel,
          },
        ]
      : []),
  ];

  return (
    <section id="benchmarks" className="py-8 border-b border-slate-200 bg-[#F8FAFC]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Clickable Benchmark KPI Strip + Active Contract Result */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Live Benchmark Prices — Click Any Benchmark to Set Contract Basis
            </h2>
            <span className="text-xs text-slate-500">
              {selectedMed.brandName} · {selectedMed.packageDescription} · {selectedMed.typicalSupplyDays}-day supply
            </span>
          </div>

          <div
            className={`grid grid-cols-1 sm:grid-cols-2 border border-slate-200 rounded-lg bg-white overflow-hidden ${
              includeAmp340b ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
            }`}
          >
            {kpiCards.map((card) => {
              const isSelected = activeBenchmark === card.id;
              return (
                <div
                  key={card.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onChangeBenchmark(card.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onChangeBenchmark(card.id);
                    }
                  }}
                  aria-pressed={isSelected}
                  className={`p-5 border-b sm:border-r border-slate-200 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal-700 ${
                    isSelected
                      ? 'bg-teal-50/60 ring-1 ring-inset ring-teal-700'
                      : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className={`font-semibold ${card.colorClass} inline-flex items-center`}>
                      <span>{card.label}</span>
                      <CitationRef id={card.citationId} onSelectCitation={onSelectCitation} />
                      <InfoTip term={card.tipTerm} explanation={card.tipText} />
                    </span>
                    <span className="truncate">{card.scopeText}</span>
                  </div>
                  <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {card.value}
                  </div>
                  <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums flex items-center justify-between gap-2">
                    <span className="truncate">{card.subline}</span>
                    {isSelected && (
                      <span className="font-sans font-semibold text-teal-800 shrink-0">Active</span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Final Summary Tile: Active Contract Net & Acquisition Spread */}
            <div className="p-5 bg-slate-900 text-white flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                <span className="font-semibold text-white">
                  Contract Net ({activeBenchmark} {formatSignedPct(adjustmentPct, 0)})
                </span>
                <span>incl. fee</span>
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                {formatCurrency(
                  activeTotalReimbursement,
                  activeBenchmark === '340B' ? decimals340b : decimals
                )}
              </div>
              <div className="mt-1.5 text-xs font-mono tabular-nums flex items-center justify-between gap-2">
                <span
                  className={
                    isBelowAcquisition
                      ? 'text-rose-300 font-semibold'
                      : 'text-emerald-300 font-semibold'
                  }
                >
                  {isBelowAcquisition ? 'Below NADAC' : 'Above NADAC'}:{' '}
                  {spreadVsNadac >= 0 ? '+' : ''}
                  {formatCurrency(spreadVsNadac, decimals)}
                </span>
                <span className="text-slate-300">{formatSignedPct(spreadVsNadacPct, 1)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Streamlined Interactive Contract Simulator & Concise Drug Brief */}
        <div className="border border-slate-200 rounded-lg bg-white p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 cols: Interactive ±5% to ±20% Controls */}
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-teal-700" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Reimbursement Formula &amp; ±5–20% Modifier
                  </h3>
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
                    className={`grid gap-1 p-1 bg-slate-100 rounded-md border border-slate-200 ${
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
                            : 'text-slate-600 hover:text-slate-900 hover:bg-white'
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
                        onChangeDispensingFee(
                          Number.isFinite(val) ? Math.max(0, Math.min(35, val)) : 0
                        );
                      }}
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-teal-700"
                    />
                    <button
                      type="button"
                      onClick={() => onChangeDispensingFee(10.5)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      title="Apply typical Medicaid professional dispensing fee ($10.50)"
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

            {/* Right 5 cols: Concise Drug Summary & Quick Presets */}
            <div className="lg:col-span-5 lg:pl-6 lg:border-l border-slate-200 space-y-3">
              <div>
                <p className="text-xs text-slate-500">
                  {selectedMed.manufacturer} · {selectedMed.therapeuticClass}
                </p>
                <p className="text-sm text-slate-700 leading-relaxed mt-1.5">
                  {selectedMed.clinicalPricingSummary}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onApplyTypicalContract}
                  className="px-3 py-2 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Apply Typical: {selectedMed.typicalContractPreset.label}
                </button>
                <button
                  type="button"
                  onClick={onResetControls}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset 0%</span>
                </button>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowDataNotes((prev) => !prev)}
                  aria-expanded={showDataNotes}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <span>Public Pricing Verification Notes</span>
                  {showDataNotes ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
                {showDataNotes && (
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                    {selectedMed.publicDataNote}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
