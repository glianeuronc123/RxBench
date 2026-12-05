import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Layers } from 'lucide-react';
import {
  ALL_BENCHMARKS,
  BenchmarkType,
  COMMERCIAL_BENCHMARKS,
  MedicationBenchmark,
} from '../data/pharmaData';
import {
  applyAdjustment,
  calcBase100Index,
  calcPercentChange,
  formatCurrency,
  formatSignedPct,
  getHistoryBenchmarkValue,
} from '../utils/pricingMath';
import { CitationRef } from './CitationRef';

interface HistoricalTrendsProps {
  medications: MedicationBenchmark[];
  selectedMed: MedicationBenchmark;
  onSelectMed: (id: string) => void;
  activeBenchmark: BenchmarkType;
  onChangeBenchmark: (b: BenchmarkType) => void;
  includeAmp340b: boolean;
  onToggleAmp340b: () => void;
  adjustmentPct: number;
  unitScope: 'unit' | 'package';
  onSelectCitation: (id: number) => void;
}

type Timeframe = '6M' | '12M' | '24M';
type DatasetMode = BenchmarkType | 'ALL';
type ComparisonMode = 'all_meds' | 'single_med';

interface OverlapPair {
  aLabel: string;
  bLabel: string;
  coincidentMonths: number;
  closeMonths: number;
  totalMonths: number;
  kind: 'exact' | 'close';
}

const DATASET_META: Record<
  BenchmarkType,
  {
    label: string;
    color: string;
    fill: string;
    dash?: string;
    citationId: number;
    desc: string;
  }
> = {
  AWP: {
    label: 'AWP',
    color: '#1D4ED8',
    fill: '#1D4ED8',
    dash: undefined,
    citationId: 1,
    desc: 'Average Wholesale Price (Compendium List)',
  },
  WAC: {
    label: 'WAC',
    color: '#0F766E',
    fill: '#0F766E',
    dash: '8 4',
    citationId: 6,
    desc: 'Wholesale Acquisition Cost (Manufacturer List)',
  },
  NADAC: {
    label: 'NADAC',
    color: '#B45309',
    fill: '#B45309',
    dash: undefined,
    citationId: 4,
    desc: 'CMS Retail Pharmacy Acquisition Survey',
  },
  AMP: {
    label: 'AMP',
    color: '#6D28D9',
    fill: '#6D28D9',
    dash: '5 3',
    citationId: 8,
    desc: 'Average Manufacturer Price (Statutory Est.)',
  },
  '340B': {
    label: '340B',
    color: '#BE123C',
    fill: '#BE123C',
    dash: '3 3',
    citationId: 9,
    desc: 'HRSA 340B Ceiling Price (max($0.01, AMP - URA))',
  },
};

const MED_SERIES_STYLES: Record<
  string,
  { color: string; dash?: string; styleLabel: string; laneSign: number }
> = {
  'eliquis-5mg': {
    color: '#1D4ED8',
    dash: undefined,
    styleLabel: 'Solid',
    laneSign: 1,
  },
  'humira-40mg': {
    color: '#0F766E',
    dash: '8 4',
    styleLabel: 'Dashed',
    laneSign: 0,
  },
  'atorvastatin-20mg': {
    color: '#B45309',
    dash: '3 3',
    styleLabel: 'Dotted',
    laneSign: -1,
  },
};

function detectSeriesOverlaps(
  seriesList: { id: string; label: string; values: number[] }[],
  ySpan: number
): OverlapPair[] {
  const pairs: OverlapPair[] = [];
  const safeSpan = Math.max(ySpan, 1e-6);
  const exactTol = safeSpan * 0.004; // within 0.4% of chart height -> visually coincident
  const closeTol = safeSpan * 0.032; // within 3.2% of chart height -> visually tight cluster

  for (let i = 0; i < seriesList.length; i++) {
    for (let j = i + 1; j < seriesList.length; j++) {
      const a = seriesList[i];
      const b = seriesList[j];
      const len = Math.min(a.values.length, b.values.length);
      let coincidentMonths = 0;
      let closeMonths = 0;

      for (let k = 0; k < len; k++) {
        const diff = Math.abs(a.values[k] - b.values[k]);
        if (diff <= exactTol) {
          coincidentMonths++;
          closeMonths++;
        } else if (diff <= closeTol) {
          closeMonths++;
        }
      }

      if (coincidentMonths >= 2) {
        pairs.push({
          aLabel: a.label,
          bLabel: b.label,
          coincidentMonths,
          closeMonths,
          totalMonths: len,
          kind: 'exact',
        });
      } else if (closeMonths >= Math.ceil(len * 0.4)) {
        pairs.push({
          aLabel: a.label,
          bLabel: b.label,
          coincidentMonths,
          closeMonths,
          totalMonths: len,
          kind: 'close',
        });
      }
    }
  }

  return pairs;
}

export const HistoricalTrends: React.FC<HistoricalTrendsProps> = ({
  medications,
  selectedMed,
  onSelectMed,
  activeBenchmark,
  onChangeBenchmark,
  includeAmp340b,
  onToggleAmp340b,
  adjustmentPct,
  unitScope,
  onSelectCitation,
}) => {
  const [timeframe, setTimeframe] = useState<Timeframe>('24M');
  const [showAllBenchmarks, setShowAllBenchmarks] = useState<boolean>(false);
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>('all_meds');
  const [showCorridor, setShowCorridor] = useState<boolean>(true);
  const [useLogScale, setUseLogScale] = useState<boolean>(false);
  const [separateOverlaps, setSeparateOverlaps] = useState<boolean>(true);
  const [hoveredSeries, setHoveredSeries] = useState<string | null>(null);

  const datasetMode: DatasetMode = showAllBenchmarks ? 'ALL' : activeBenchmark;
  const effectiveSingleDataset: BenchmarkType = activeBenchmark;
  const datasetButtons: DatasetMode[] = [
    ...(includeAmp340b ? ALL_BENCHMARKS : COMMERCIAL_BENCHMARKS),
    'ALL',
  ];

  const handleSelectDatasetMode = (mode: DatasetMode) => {
    if (mode === 'ALL') {
      setShowAllBenchmarks(true);
      setComparisonMode('single_med');
    } else {
      setShowAllBenchmarks(false);
      onChangeBenchmark(mode);
    }
  };

  const handleSelectComparisonMode = (mode: ComparisonMode) => {
    setComparisonMode(mode);
    if (mode === 'all_meds' && showAllBenchmarks) {
      setShowAllBenchmarks(false);
    }
  };

  const sliceCount = timeframe === '6M' ? 6 : timeframe === '12M' ? 12 : 24;
  const multiplier = unitScope === 'package' ? selectedMed.packageSize : 1;
  const decimals =
    unitScope === 'package'
      ? 2
      : effectiveSingleDataset === '340B' && selectedMed.base340b < 1
      ? Math.max(selectedMed.precisionDecimals, 4)
      : selectedMed.precisionDecimals;
  const corridorPct = Math.max(5, Math.abs(adjustmentPct) || 10);

  // 1. Single-Medication Detailed Series + Overlap Detection + Optional Visual Lane Separation
  const selectedHistory = useMemo(
    () => selectedMed.history.slice(-sliceCount),
    [selectedMed, sliceCount]
  );

  const singleMedComputed = useMemo(() => {
    const rawRows = selectedHistory.map((pt) => {
      const awp = pt.awp * multiplier;
      const wac = pt.wac * multiplier;
      const nadac = pt.nadac * multiplier;
      const amp = pt.amp * multiplier;
      const price340b = pt.price340b * multiplier;
      const anchor = getHistoryBenchmarkValue(pt, effectiveSingleDataset) * multiplier;
      const lowBand = applyAdjustment(anchor, -corridorPct);
      const highBand = applyAdjustment(anchor, corridorPct);
      const contractLine = applyAdjustment(anchor, adjustmentPct);

      return {
        month: pt.month,
        awp,
        wac,
        nadac,
        amp,
        price340b,
        contractLine,
        corridorBand: [lowBand, highBand] as [number, number],
        eventNote: pt.eventNote,
      };
    });

    const visibleKeys: { key: 'awp' | 'wac' | 'nadac' | 'amp' | 'price340b'; label: string }[] = [];
    if (datasetMode === 'ALL' || datasetMode === 'AWP') visibleKeys.push({ key: 'awp', label: 'AWP' });
    if (datasetMode === 'ALL' || datasetMode === 'WAC') visibleKeys.push({ key: 'wac', label: 'WAC' });
    if (datasetMode === 'ALL' || datasetMode === 'NADAC') visibleKeys.push({ key: 'nadac', label: 'NADAC' });
    if (includeAmp340b && (datasetMode === 'ALL' || datasetMode === 'AMP')) {
      visibleKeys.push({ key: 'amp', label: 'AMP' });
    }
    if (includeAmp340b && (datasetMode === 'ALL' || datasetMode === '340B')) {
      visibleKeys.push({ key: 'price340b', label: '340B' });
    }

    const allVals: number[] = [];
    for (const r of rawRows) {
      for (const vk of visibleKeys) {
        allVals.push(r[vk.key]);
      }
    }
    const minVal = allVals.length ? Math.min(...allVals) : 0;
    const maxVal = allVals.length ? Math.max(...allVals) : 1;
    const span = Math.max(maxVal - minVal, maxVal * 0.05, 0.001);

    const overlaps = detectSeriesOverlaps(
      visibleKeys.map((vk) => ({
        id: vk.key,
        label: vk.label,
        values: rawRows.map((r) => r[vk.key]),
      })),
      span
    );

    const hasOverlaps = overlaps.length > 0;
    const offsetStep = separateOverlaps && hasOverlaps && !useLogScale ? span * 0.016 : 0;
    const laneOrder: Record<string, number> = {
      awp: 2,
      wac: 1,
      amp: 0,
      nadac: -1,
      price340b: -2,
    };

    const chartData = rawRows.map((r) => {
      // Only offset keys that are actually colliding at this month
      const monthVals = visibleKeys.map((vk) => ({ key: vk.key, val: r[vk.key] }));
      const plotMap: Record<string, number> = {};
      let overlapCountAtMonth = 0;

      for (const item of monthVals) {
        const collides = monthVals.some(
          (other) => other.key !== item.key && Math.abs(other.val - item.val) <= span * 0.032
        );
        if (collides) overlapCountAtMonth++;
        const nudge = collides ? (laneOrder[item.key] ?? 0) * offsetStep : 0;
        plotMap[`${item.key}_plot`] = Math.max(0.0001, item.val + nudge);
      }

      return {
        ...r,
        ...plotMap,
        hasOverlapAtMonth: overlapCountAtMonth >= 2,
      };
    });

    const pad = span * 0.12;
    const yDomain: [number, number] = [
      Math.max(0, minVal - pad),
      maxVal + pad,
    ];

    const wideSpreadLogRecommended =
      !useLogScale && minVal > 0 && maxVal / minVal > 12;

    return {
      chartData,
      overlaps,
      yDomain,
      wideSpreadLogRecommended,
    };
  }, [
    selectedHistory,
    multiplier,
    effectiveSingleDataset,
    corridorPct,
    adjustmentPct,
    datasetMode,
    includeAmp340b,
    separateOverlaps,
    useLogScale,
  ]);

  // 2. All 3 Medications Normalized Index Series (Base 100) + Overlap Detection + Visual Lane Separation
  const multiMedComputed = useMemo(() => {
    const slicedByMed = medications.map((m) => ({
      med: m,
      points: m.history.slice(-sliceCount),
    }));

    const baseMonths = slicedByMed[0]?.points ?? [];
    const rawRows = baseMonths.map((refPt, idx) => {
      const row: Record<string, string | number> = { month: refPt.month };
      for (const entry of slicedByMed) {
        const pt = entry.points[idx];
        const firstPt = entry.points[0];
        const val = getHistoryBenchmarkValue(pt, effectiveSingleDataset);
        const startVal = getHistoryBenchmarkValue(firstPt, effectiveSingleDataset);
        const indexVal = calcBase100Index(val, startVal);
        const medMult = unitScope === 'package' ? entry.med.packageSize : 1;
        row[entry.med.id] = indexVal;
        row[`${entry.med.id}_raw`] = val * medMult;
      }
      return row;
    });

    const allIdxVals: number[] = [];
    for (const row of rawRows) {
      for (const m of medications) {
        allIdxVals.push(Number(row[m.id]));
      }
    }
    const minIdx = allIdxVals.length ? Math.min(...allIdxVals) : 98;
    const maxIdx = allIdxVals.length ? Math.max(...allIdxVals) : 102;
    const rawSpan = maxIdx - minIdx;
    const displaySpan = Math.max(rawSpan, 4); // ensure flat Base-100 lines never hug chart edges

    const overlaps = detectSeriesOverlaps(
      medications.map((m) => ({
        id: m.id,
        label: m.brandName,
        values: rawRows.map((r) => Number(r[m.id])),
      })),
      displaySpan
    );

    const hasOverlaps = overlaps.length > 0;
    const laneOffset = separateOverlaps && hasOverlaps ? Math.max(displaySpan * 0.028, 0.22) : 0;

    const chartData = rawRows.map((r) => {
      const out: Record<string, string | number | boolean> = { ...r };
      const vals = medications.map((m) => ({ id: m.id, val: Number(r[m.id]) }));

      // Group coincident/close series at this month and assign symmetric micro-lanes
      const collidingIds = new Set<string>();
      for (let i = 0; i < vals.length; i++) {
        for (let j = i + 1; j < vals.length; j++) {
          if (Math.abs(vals[i].val - vals[j].val) <= Math.max(displaySpan * 0.03, 0.2)) {
            collidingIds.add(vals[i].id);
            collidingIds.add(vals[j].id);
          }
        }
      }

      const collidingList = vals.filter((v) => collidingIds.has(v.id));
      for (const item of vals) {
        if (collidingIds.has(item.id) && laneOffset > 0) {
          const posIdx = collidingList.findIndex((c) => c.id === item.id);
          const centered = posIdx - (collidingList.length - 1) / 2;
          out[`${item.id}_plot`] = Number((item.val + centered * laneOffset).toFixed(3));
        } else {
          out[`${item.id}_plot`] = item.val;
        }
      }

      out.hasOverlapAtMonth = collidingIds.size >= 2;
      out.overlapCount = collidingIds.size;
      return out;
    });

    const pad = Math.max(displaySpan * 0.16, 1.5);
    const yDomain: [number, number] = [
      Math.floor((minIdx - pad) * 2) / 2,
      Math.ceil((maxIdx + pad) * 2) / 2,
    ];

    return {
      chartData,
      overlaps,
      yDomain,
    };
  }, [medications, sliceCount, effectiveSingleDataset, unitScope, separateOverlaps]);

  // 3. Individual Small-Multiples Series for All 3 Medications
  const smallMultiples = useMemo(() => {
    return medications.map((med) => {
      const pts = med.history.slice(-sliceCount);
      const medMult = unitScope === 'package' ? med.packageSize : 1;
      const sampleVal = getHistoryBenchmarkValue(pts[pts.length - 1], effectiveSingleDataset) * medMult;
      const medDecimals =
        unitScope === 'package'
          ? 2
          : sampleVal < 1
          ? Math.max(med.precisionDecimals, 4)
          : med.precisionDecimals;
      const series = pts.map((pt) => ({
        month: pt.month,
        value: getHistoryBenchmarkValue(pt, effectiveSingleDataset) * medMult,
      }));
      const firstVal = series[0]?.value ?? 0;
      const lastVal = series[series.length - 1]?.value ?? 0;
      const changePct = calcPercentChange(firstVal, lastVal);

      return {
        med,
        series,
        firstVal,
        lastVal,
        changePct,
        decimals: medDecimals,
      };
    });
  }, [medications, sliceCount, effectiveSingleDataset, unitScope]);

  const periodStats = useMemo(() => {
    const first = selectedHistory[0];
    const last = selectedHistory[selectedHistory.length - 1];

    return {
      awpPct: calcPercentChange(first.awp, last.awp),
      wacPct: calcPercentChange(first.wac, last.wac),
      nadacPct: calcPercentChange(first.nadac, last.nadac),
      ampPct: calcPercentChange(first.amp, last.amp),
      price340bPct: calcPercentChange(first.price340b, last.price340b),
      startMonth: first.month,
      endMonth: last.month,
      events: selectedHistory.filter((h) => Boolean(h.eventNote)),
    };
  }, [selectedHistory]);

  const activeMeta = DATASET_META[effectiveSingleDataset];
  const activeOverlaps =
    comparisonMode === 'all_meds'
      ? multiMedComputed.overlaps
      : singleMedComputed.overlaps;

  const getLineOpacity = (key: string) =>
    hoveredSeries === null || hoveredSeries === key ? 1 : 0.22;

  return (
    <section id="trends" className="py-12 border-b border-slate-200 bg-white">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header + Primary AWP / WAC / NADAC / AMP / 340B Dataset Toggle */}
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5 mb-6">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Verified Historical Pricing Series · {periodStats.startMonth} – {periodStats.endMonth}
            </p>
            <h2 className="font-display text-2xl font-bold text-slate-900 mt-1">
              Historical Pricing Trends Across All Three Medications
            </h2>
          </div>

          {/* Primary Interactive Controls Row */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Prominent Dataset Switcher (AWP | WAC | NADAC | AMP | 340B | All) */}
            <div
              role="group"
              aria-label="Select pricing data set"
              className="inline-flex flex-wrap items-center p-1 bg-slate-100 rounded-md border border-slate-200"
            >
              {datasetButtons.map((mode) => {
                const isActive = datasetMode === mode;
                const label =
                  mode === 'ALL' ? (includeAmp340b ? 'All 5' : 'All 3') : mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleSelectDatasetMode(mode)}
                    aria-pressed={isActive}
                    className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Dedicated AMP & 340B Visibility Toggle */}
            <button
              type="button"
              onClick={onToggleAmp340b}
              aria-pressed={includeAmp340b}
              className={`px-3 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                includeAmp340b
                  ? 'bg-violet-50 text-violet-900 border-violet-300 hover:bg-violet-100'
                  : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
              }`}
            >
              AMP &amp; 340B: {includeAmp340b ? 'On' : 'Off'}
            </button>

            {/* Chart Mode Switcher: All 3 Meds Indexed vs Single Med USD */}
            <div
              role="group"
              aria-label="Chart comparison scope"
              className="inline-flex items-center p-1 bg-slate-100 rounded-md border border-slate-200"
            >
              <button
                type="button"
                onClick={() => handleSelectComparisonMode('all_meds')}
                aria-pressed={comparisonMode === 'all_meds'}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  comparisonMode === 'all_meds'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All 3 Medications
              </button>
              <button
                type="button"
                onClick={() => handleSelectComparisonMode('single_med')}
                aria-pressed={comparisonMode === 'single_med'}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  comparisonMode === 'single_med'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {selectedMed.brandName} Detail
              </button>
            </div>

            {/* Timeframe Selector */}
            <div
              role="group"
              aria-label="Timeframe"
              className="inline-flex items-center p-1 bg-slate-100 rounded-md border border-slate-200"
            >
              {(['6M', '12M', '24M'] as Timeframe[]).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  aria-pressed={timeframe === tf}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    timeframe === tf
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Interactive Historical Chart Container */}
        <div className="border border-slate-200 rounded-lg bg-[#F8FAFC] p-4 sm:p-6">
          {/* Sub-header & View-Specific Options */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200">
            <div>
              {comparisonMode === 'all_meds' ? (
                <>
                  <h3 className="text-sm font-semibold text-slate-900">
                    3-Medication Indexed Price Trajectory — {activeMeta.label} Dataset
                    <CitationRef
                      id={activeMeta.citationId}
                      onSelectCitation={onSelectCitation}
                    />
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Indexed to 100 at {periodStats.startMonth} for cross-drug trend comparison; hover a legend item to isolate a single line, or hover any month for exact USD figures.
                  </p>
                </>
              ) : (
                <>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {selectedMed.brandName} ({selectedMed.strengthForm}) —{' '}
                    {datasetMode === 'ALL'
                      ? includeAmp340b
                        ? 'AWP, WAC, NADAC, AMP & 340B'
                        : 'AWP vs. WAC vs. NADAC'
                      : `${activeMeta.label} (${activeMeta.desc})`}
                    <CitationRef
                      id={activeMeta.citationId}
                      onSelectCitation={onSelectCitation}
                    />
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {unitScope === 'package'
                      ? `Per ${selectedMed.packageSize}-${selectedMed.unitLabel} package`
                      : `Per ${selectedMed.unitLabel}`}{' '}
                    · Hover any legend label to highlight a series; shaded corridor shows ±{corridorPct}% around {effectiveSingleDataset}.
                  </p>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeOverlaps.length > 0 && !(comparisonMode === 'single_med' && useLogScale) && (
                <button
                  type="button"
                  onClick={() => setSeparateOverlaps((prev) => !prev)}
                  aria-pressed={separateOverlaps}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    separateOverlaps
                      ? 'bg-teal-50 text-teal-900 border-teal-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Separate Overlaps: {separateOverlaps ? 'On' : 'Off'}</span>
                </button>
              )}

              {comparisonMode === 'single_med' && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowCorridor((prev) => !prev)}
                    aria-pressed={showCorridor}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      showCorridor
                        ? 'bg-teal-50 text-teal-800 border-teal-200'
                        : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                    }`}
                  >
                    ±{corridorPct}% Band: {showCorridor ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseLogScale((prev) => !prev)}
                    aria-pressed={useLogScale}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      useLogScale
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                    }`}
                  >
                    Scale: {useLogScale ? 'Log' : 'Linear'}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Explicit Overlap Indicator Banner whenever lines coincide or cluster tightly */}
          {activeOverlaps.length > 0 && (
            <div className="mb-4 px-3.5 py-2.5 bg-amber-50/80 border border-amber-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-950">
              <div className="leading-relaxed">
                <span className="font-semibold">Overlap Detected:</span>{' '}
                {activeOverlaps.map((pair, idx) => (
                  <span key={`${pair.aLabel}-${pair.bLabel}`}>
                    {idx > 0 ? ' · ' : ''}
                    <span className="font-medium">
                      {pair.aLabel} &amp; {pair.bLabel}
                    </span>{' '}
                    {pair.kind === 'exact'
                      ? `share coincident values (${pair.coincidentMonths}/${pair.totalMonths} mos)`
                      : `track within 3% of chart range (${pair.closeMonths}/${pair.totalMonths} mos)`}
                  </span>
                ))}
                {separateOverlaps && !(comparisonMode === 'single_med' && useLogScale)
                  ? ' — visual lane offset & distinct dash patterns applied (tooltips show exact un-offset values).'
                  : ' — differentiated by distinct line styles (solid, dashed, dotted).'}
              </div>
              {comparisonMode === 'single_med' && singleMedComputed.wideSpreadLogRecommended && (
                <button
                  type="button"
                  onClick={() => setUseLogScale(true)}
                  className="px-2.5 py-1 text-xs font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                >
                  Use Log Scale
                </button>
              )}
            </div>
          )}

          {/* Interactive Hover-to-Isolate Legend Strip with Explicit Stroke Pattern Key */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mb-3 text-xs text-slate-700">
            {comparisonMode === 'all_meds' ? (
              medications.map((med) => {
                const st = MED_SERIES_STYLES[med.id];
                const isIsolated = hoveredSeries === med.id;
                return (
                  <button
                    key={med.id}
                    type="button"
                    onClick={() => onSelectMed(med.id)}
                    onMouseEnter={() => setHoveredSeries(med.id)}
                    onMouseLeave={() => setHoveredSeries(null)}
                    className={`inline-flex items-center gap-2 cursor-pointer transition-opacity ${
                      isIsolated || med.id === selectedMed.id
                        ? 'font-semibold text-slate-900'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <svg width="24" height="8" aria-hidden="true" className="shrink-0">
                      <line
                        x1="0"
                        y1="4"
                        x2="24"
                        y2="4"
                        stroke={st.color}
                        strokeWidth="2.5"
                        strokeDasharray={st.dash}
                      />
                    </svg>
                    <span>
                      {med.brandName} ({st.styleLabel})
                    </span>
                  </button>
                );
              })
            ) : (
              <>
                {(
                  [
                    { key: 'awp', bench: 'AWP' as BenchmarkType, label: 'AWP (Solid)', show: datasetMode === 'ALL' || datasetMode === 'AWP' },
                    { key: 'wac', bench: 'WAC' as BenchmarkType, label: 'WAC (Dashed)', show: datasetMode === 'ALL' || datasetMode === 'WAC' },
                    { key: 'nadac', bench: 'NADAC' as BenchmarkType, label: 'NADAC (Solid)', show: datasetMode === 'ALL' || datasetMode === 'NADAC' },
                    { key: 'amp', bench: 'AMP' as BenchmarkType, label: 'AMP (Med-Dash)', show: includeAmp340b && (datasetMode === 'ALL' || datasetMode === 'AMP') },
                    { key: 'price340b', bench: '340B' as BenchmarkType, label: '340B (Dotted)', show: includeAmp340b && (datasetMode === 'ALL' || datasetMode === '340B') },
                  ]
                )
                  .filter((s) => s.show)
                  .map((s) => {
                    const meta = DATASET_META[s.bench];
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onMouseEnter={() => setHoveredSeries(s.key)}
                        onMouseLeave={() => setHoveredSeries(null)}
                        onClick={() =>
                          setHoveredSeries((curr) => (curr === s.key ? null : s.key))
                        }
                        className={`inline-flex items-center gap-2 cursor-pointer transition-opacity ${
                          hoveredSeries === s.key
                            ? 'font-semibold text-slate-900'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        <svg width="24" height="8" aria-hidden="true" className="shrink-0">
                          <line
                            x1="0"
                            y1="4"
                            x2="24"
                            y2="4"
                            stroke={meta.color}
                            strokeWidth="2.5"
                            strokeDasharray={meta.dash}
                          />
                        </svg>
                        <span>{s.label}</span>
                      </button>
                    );
                  })}
                {adjustmentPct !== 0 && (
                  <span className="inline-flex items-center gap-2 font-mono text-slate-600">
                    <svg width="24" height="8" aria-hidden="true" className="shrink-0">
                      <line
                        x1="0"
                        y1="4"
                        x2="24"
                        y2="4"
                        stroke="#0F172A"
                        strokeWidth="2"
                        strokeDasharray="5 4"
                      />
                    </svg>
                    Contract ({effectiveSingleDataset} {formatSignedPct(adjustmentPct, 0)})
                  </span>
                )}
              </>
            )}
          </div>

          {/* Responsive Chart Viewport */}
          <div className="w-full h-[290px] sm:h-[370px]">
            <ResponsiveContainer width="100%" height="100%">
              {comparisonMode === 'all_meds' ? (
                <ComposedChart
                  data={multiMedComputed.chartData}
                  margin={{ top: 14, right: 16, left: 4, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="month"
                    minTickGap={26}
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    stroke="#CBD5E1"
                  />
                  <YAxis
                    width={54}
                    domain={multiMedComputed.yDomain}
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    tickFormatter={(v) => `${Number(v).toFixed(0)}`}
                    stroke="#CBD5E1"
                  />
                  <ReferenceLine
                    y={100}
                    stroke="#94A3B8"
                    strokeDasharray="4 3"
                    label={{
                      value: 'Base 100',
                      position: 'insideTopRight',
                      fill: '#64748B',
                      fontSize: 10,
                      fontFamily: 'IBM Plex Mono',
                    }}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0]?.payload as Record<string, unknown> | undefined;
                      if (!row) return null;
                      const hasOverlap = Boolean(row.hasOverlapAtMonth);

                      return (
                        <div className="bg-white border border-slate-300 rounded-md p-3 shadow-sm text-xs font-mono">
                          <div className="font-semibold text-slate-900 mb-1.5 flex items-center justify-between gap-4">
                            <span>{String(label)}</span>
                            <span className="text-slate-500">{activeMeta.label}</span>
                          </div>
                          <div className="space-y-1">
                            {medications.map((med) => {
                              const idxVal = Number(row[med.id] ?? 100);
                              const rawUsd = Number(row[`${med.id}_raw`] ?? 0);
                              const medDec =
                                unitScope === 'package'
                                  ? 2
                                  : rawUsd < 1
                                  ? 4
                                  : med.precisionDecimals;
                              const delta = idxVal - 100;
                              const st = MED_SERIES_STYLES[med.id];
                              return (
                                <div
                                  key={med.id}
                                  className="flex items-center justify-between gap-4 tabular-nums"
                                >
                                  <span className="inline-flex items-center gap-1.5 font-sans text-slate-800">
                                    <span
                                      className="w-2.5 h-0.5 inline-block"
                                      style={{ backgroundColor: st.color }}
                                    />
                                    {med.brandName}
                                  </span>
                                  <span className="text-slate-900">
                                    {formatCurrency(rawUsd, medDec)} · Idx {idxVal.toFixed(1)} (
                                    {formatSignedPct(delta, 1)})
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                          {hasOverlap && (
                            <div className="mt-2 pt-1.5 border-t border-slate-200 font-sans text-[11px] text-amber-800">
                              Coincident index values at {String(label)} (exact values shown above)
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                  {medications.map((med, medIdx) => {
                    const st = MED_SERIES_STYLES[med.id];
                    return (
                      <Line
                        key={med.id}
                        type="monotone"
                        dataKey={`${med.id}_plot`}
                        name={med.brandName}
                        stroke={st.color}
                        strokeWidth={
                          hoveredSeries === med.id
                            ? 3.2
                            : med.id === selectedMed.id
                            ? 2.6
                            : 2.2
                        }
                        strokeDasharray={st.dash}
                        strokeOpacity={getLineOpacity(med.id)}
                        dot={(dotProps) => {
                          const { cx, cy, index, payload } = dotProps as {
                            cx?: number;
                            cy?: number;
                            index?: number;
                            payload?: Record<string, unknown>;
                          };
                          if (cx === undefined || cy === undefined || index === undefined) {
                            return <g key={`empty-${med.id}-${index}`} />;
                          }
                          // Render distinct endpoint & periodic markers (every 6th month + last month) so stacked/offset lines stay visually distinct
                          const isMilestone =
                            index === 0 ||
                            index === multiMedComputed.chartData.length - 1 ||
                            index % 6 === 0;
                          if (!isMilestone) return <g key={`skip-${med.id}-${index}`} />;

                          const isOverlapPt = Boolean(payload?.hasOverlapAtMonth);
                          if (medIdx === 0) {
                            return (
                              <circle
                                key={`dot-${med.id}-${index}`}
                                cx={cx}
                                cy={cy}
                                r={isOverlapPt ? 4 : 3.2}
                                fill="#FFFFFF"
                                stroke={st.color}
                                strokeWidth={2}
                                opacity={getLineOpacity(med.id)}
                              />
                            );
                          }
                          if (medIdx === 1) {
                            return (
                              <rect
                                key={`dot-${med.id}-${index}`}
                                x={cx - 3.2}
                                y={cy - 3.2}
                                width={6.4}
                                height={6.4}
                                fill="#FFFFFF"
                                stroke={st.color}
                                strokeWidth={2}
                                opacity={getLineOpacity(med.id)}
                              />
                            );
                          }
                          return (
                            <polygon
                              key={`dot-${med.id}-${index}`}
                              points={`${cx},${cy - 4} ${cx + 4},${cy + 3.2} ${cx - 4},${cy + 3.2}`}
                              fill="#FFFFFF"
                              stroke={st.color}
                              strokeWidth={1.8}
                              opacity={getLineOpacity(med.id)}
                            />
                          );
                        }}
                        activeDot={{ r: 5, strokeWidth: 2, fill: '#FFFFFF', stroke: st.color }}
                        isAnimationActive={false}
                      />
                    );
                  })}
                </ComposedChart>
              ) : (
                <ComposedChart
                  data={singleMedComputed.chartData}
                  margin={{ top: 14, right: 16, left: 4, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="month"
                    minTickGap={26}
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    stroke="#CBD5E1"
                  />
                  <YAxis
                    scale={useLogScale ? 'log' : 'auto'}
                    domain={useLogScale ? ['auto', 'auto'] : singleMedComputed.yDomain}
                    width={68}
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                    tickFormatter={(v) => formatCurrency(Number(v), decimals > 2 ? 2 : 0)}
                    stroke="#CBD5E1"
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0]?.payload as Record<string, unknown> | undefined;
                      if (!row) return null;

                      const entries: { key: string; label: string; color: string; val: number }[] = [];
                      if (datasetMode === 'ALL' || datasetMode === 'AWP') {
                        entries.push({ key: 'awp', label: 'AWP', color: '#1D4ED8', val: Number(row.awp) });
                      }
                      if (datasetMode === 'ALL' || datasetMode === 'WAC') {
                        entries.push({ key: 'wac', label: 'WAC', color: '#0F766E', val: Number(row.wac) });
                      }
                      if (datasetMode === 'ALL' || datasetMode === 'NADAC') {
                        entries.push({ key: 'nadac', label: 'NADAC', color: '#B45309', val: Number(row.nadac) });
                      }
                      if (includeAmp340b && (datasetMode === 'ALL' || datasetMode === 'AMP')) {
                        entries.push({ key: 'amp', label: 'AMP (Est.)', color: '#6D28D9', val: Number(row.amp) });
                      }
                      if (includeAmp340b && (datasetMode === 'ALL' || datasetMode === '340B')) {
                        entries.push({ key: 'price340b', label: '340B Ceiling', color: '#BE123C', val: Number(row.price340b) });
                      }

                      const corridor = row.corridorBand as [number, number] | undefined;

                      return (
                        <div className="bg-white border border-slate-300 rounded-md p-3 shadow-sm text-xs font-mono">
                          <div className="font-semibold text-slate-900 mb-1.5">
                            {String(label)} · {selectedMed.brandName}
                          </div>
                          <div className="space-y-1">
                            {entries.map((en) => {
                              const fmtDec = en.val > 0 && en.val < 1 ? 4 : decimals;
                              return (
                                <div
                                  key={en.key}
                                  className="flex items-center justify-between gap-4 tabular-nums"
                                >
                                  <span className="inline-flex items-center gap-1.5 font-sans text-slate-800">
                                    <span
                                      className="w-2.5 h-0.5 inline-block"
                                      style={{ backgroundColor: en.color }}
                                    />
                                    {en.label}
                                  </span>
                                  <span className="text-slate-900">
                                    {formatCurrency(en.val, fmtDec)}
                                  </span>
                                </div>
                              );
                            })}
                            {adjustmentPct !== 0 && (
                              <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 tabular-nums">
                                <span className="font-sans text-slate-700">
                                  Contract ({effectiveSingleDataset} {formatSignedPct(adjustmentPct, 0)})
                                </span>
                                <span className="font-semibold text-slate-900">
                                  {formatCurrency(Number(row.contractLine ?? 0), decimals)}
                                </span>
                              </div>
                            )}
                            {showCorridor && corridor && (
                              <div className="flex items-center justify-between gap-4 text-[11px] text-slate-500 tabular-nums">
                                <span className="font-sans">±{corridorPct}% Band</span>
                                <span>
                                  {formatCurrency(corridor[0], decimals)} – {formatCurrency(corridor[1], decimals)}
                                </span>
                              </div>
                            )}
                          </div>
                          {Boolean(row.hasOverlapAtMonth) && (
                            <div className="mt-2 pt-1.5 border-t border-slate-200 font-sans text-[11px] text-amber-800">
                              Close/overlapping series at {String(label)} (exact values shown above)
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />

                  {showCorridor && (
                    <Area
                      type="monotone"
                      dataKey="corridorBand"
                      stroke="none"
                      fill={activeMeta.fill}
                      fillOpacity={0.1}
                      isAnimationActive={false}
                    />
                  )}

                  {(datasetMode === 'ALL' || datasetMode === 'AWP') && (
                    <Line
                      type="monotone"
                      dataKey="awp_plot"
                      stroke="#1D4ED8"
                      strokeWidth={hoveredSeries === 'awp' ? 3.2 : 2.3}
                      strokeOpacity={getLineOpacity('awp')}
                      dot={false}
                      activeDot={{ r: 4.5, fill: '#FFFFFF', stroke: '#1D4ED8', strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  )}

                  {(datasetMode === 'ALL' || datasetMode === 'WAC') && (
                    <Line
                      type="monotone"
                      dataKey="wac_plot"
                      stroke="#0F766E"
                      strokeWidth={hoveredSeries === 'wac' ? 3.2 : 2.3}
                      strokeDasharray="8 4"
                      strokeOpacity={getLineOpacity('wac')}
                      dot={false}
                      activeDot={{ r: 4.5, fill: '#FFFFFF', stroke: '#0F766E', strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  )}

                  {(datasetMode === 'ALL' || datasetMode === 'NADAC') && (
                    <Line
                      type="monotone"
                      dataKey="nadac_plot"
                      stroke="#B45309"
                      strokeWidth={hoveredSeries === 'nadac' ? 3.2 : 2.3}
                      strokeOpacity={getLineOpacity('nadac')}
                      dot={false}
                      activeDot={{ r: 4.5, fill: '#FFFFFF', stroke: '#B45309', strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  )}

                  {includeAmp340b && (datasetMode === 'ALL' || datasetMode === 'AMP') && (
                    <Line
                      type="monotone"
                      dataKey="amp_plot"
                      stroke="#6D28D9"
                      strokeWidth={hoveredSeries === 'amp' ? 3.2 : 2.3}
                      strokeDasharray="5 3"
                      strokeOpacity={getLineOpacity('amp')}
                      dot={false}
                      activeDot={{ r: 4.5, fill: '#FFFFFF', stroke: '#6D28D9', strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  )}

                  {includeAmp340b && (datasetMode === 'ALL' || datasetMode === '340B') && (
                    <Line
                      type="monotone"
                      dataKey="price340b_plot"
                      stroke="#BE123C"
                      strokeWidth={hoveredSeries === 'price340b' ? 3.2 : 2.3}
                      strokeDasharray="3 3"
                      strokeOpacity={getLineOpacity('price340b')}
                      dot={false}
                      activeDot={{ r: 4.5, fill: '#FFFFFF', stroke: '#BE123C', strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  )}

                  {adjustmentPct !== 0 && (
                    <Line
                      type="monotone"
                      dataKey="contractLine"
                      stroke="#0F172A"
                      strokeWidth={1.8}
                      strokeDasharray="5 4"
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                </ComposedChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3-Medication Responsive Small-Multiples Grid (Auto-Scaled Individual USD Trends) */}
        <div className="mt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Individual Medication Trends — {activeMeta.label} ({timeframe}, Actual USD)
            </h3>
            <span className="text-xs text-slate-500">
              Each chart scales to its native unit range; select any medication to inspect full variance analytics.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {smallMultiples.map(({ med, series, lastVal, changePct, decimals: medDecimals }) => {
              const isSelected = med.id === selectedMed.id;
              const strokeColor = MED_SERIES_STYLES[med.id].color;

              return (
                <div
                  key={med.id}
                  onClick={() => onSelectMed(med.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectMed(med.id);
                    }
                  }}
                  className={`rounded-lg border p-4 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                    isSelected
                      ? 'bg-white border-slate-900'
                      : 'bg-[#F8FAFC] border-slate-200 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-slate-900 truncate">
                        {med.brandName}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {med.strengthForm} · {activeMeta.label}
                        {effectiveSingleDataset === '340B' && med.isPennyPriced340b
                          ? ' (Penny Floor)'
                          : ''}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {formatCurrency(lastVal, medDecimals)}
                      </div>
                      <div
                        className={`text-xs ${
                          changePct < 0
                            ? 'text-emerald-700'
                            : changePct > 0
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {formatSignedPct(changePct, 1)} ({timeframe})
                      </div>
                    </div>
                  </div>

                  <div className="w-full h-[128px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={series}
                        margin={{ top: 6, right: 6, left: 0, bottom: 2 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="month"
                          minTickGap={42}
                          tick={{ fontSize: 10, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                          stroke="#CBD5E1"
                        />
                        <YAxis
                          width={58}
                          domain={['dataMin * 0.985', 'dataMax * 1.015']}
                          tickCount={3}
                          tick={{ fontSize: 10, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                          tickFormatter={(v) =>
                            formatCurrency(Number(v), medDecimals > 2 ? 3 : 0)
                          }
                          stroke="#CBD5E1"
                        />
                        <Tooltip
                          formatter={(val) => [
                            formatCurrency(Number(val ?? 0), medDecimals),
                            `${med.brandName} ${activeMeta.label}`,
                          ]}
                          contentStyle={{
                            backgroundColor: '#FFFFFF',
                            border: '1px solid #CBD5E1',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontFamily: 'IBM Plex Mono, monospace',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke={strokeColor}
                          strokeWidth={2}
                          fill={strokeColor}
                          fillOpacity={0.09}
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Medication Period Summary & Annotated Market Events */}
        <div className="mt-6 pt-5 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div
            className={`lg:col-span-7 grid gap-4 ${
              includeAmp340b ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-3'
            }`}
          >
            <div>
              <span className="text-xs text-slate-500 block">
                AWP ({timeframe})
                <CitationRef id={1} onSelectCitation={onSelectCitation} />
              </span>
              <span className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5 block">
                {formatSignedPct(periodStats.awpPct, 2)}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">
                WAC ({timeframe})
                <CitationRef id={6} onSelectCitation={onSelectCitation} />
              </span>
              <span className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5 block">
                {formatSignedPct(periodStats.wacPct, 2)}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">
                NADAC ({timeframe})
                <CitationRef id={4} onSelectCitation={onSelectCitation} />
              </span>
              <span className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5 block">
                {formatSignedPct(periodStats.nadacPct, 2)}
              </span>
            </div>
            {includeAmp340b && (
              <>
                <div>
                  <span className="text-xs text-slate-500 block">
                    AMP ({timeframe})
                    <CitationRef id={8} onSelectCitation={onSelectCitation} />
                  </span>
                  <span className="font-mono text-base font-semibold text-violet-900 tabular-nums mt-0.5 block">
                    {formatSignedPct(periodStats.ampPct, 2)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">
                    340B ({timeframe})
                    <CitationRef id={9} onSelectCitation={onSelectCitation} />
                  </span>
                  <span className="font-mono text-base font-semibold text-rose-900 tabular-nums mt-0.5 block">
                    {formatSignedPct(periodStats.price340bPct, 2)}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="lg:col-span-5 lg:border-l lg:pl-5 border-slate-200">
            <span className="text-xs font-semibold text-slate-700 block mb-1">
              Observed Market &amp; Policy Milestones — {selectedMed.brandName} ({timeframe})
            </span>
            {periodStats.events.length > 0 ? (
              <ul className="space-y-1 text-xs text-slate-600">
                {periodStats.events.map((ev) => (
                  <li key={ev.isoDate}>
                    <span className="font-mono text-slate-900">{ev.month}:</span>{' '}
                    {ev.eventNote}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                No major list-price reset events recorded in the selected {timeframe} window.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
