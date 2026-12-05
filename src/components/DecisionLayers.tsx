import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Factory,
  Handshake,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  ALL_BENCHMARKS,
  BenchmarkType,
  COMMERCIAL_BENCHMARKS,
  MedicationBenchmark,
} from '../data/pharmaData';
import {
  calcGpoContractAnalysis,
  calcManufacturerGoNoGo,
  calcPbmContractAnalysis,
  formatCompactCurrency,
  formatCurrency,
  formatSignedPct,
  roundHalfUp,
} from '../utils/pricingMath';
import {
  verifyGpoContractAnalysis,
  verifyManufacturerGoNoGo,
  verifyPbmContractAnalysis,
} from '../utils/mathVerification';
import { CitationRef } from './CitationRef';
import { InfoTip } from './InfoTip';

interface DecisionLayersProps {
  selectedMed: MedicationBenchmark;
  activeBenchmark: BenchmarkType;
  includeAmp340b: boolean;
  adjustmentPct: number;
  dispensingFee: number;
  annualVolume: number;
  onChangeAnnualVolume: (v: number) => void;
  onSelectCitation: (id: number) => void;
}

type StakeholderLayerId = 'gpo' | 'pbm' | 'manufacturer';

export const DecisionLayers: React.FC<DecisionLayersProps> = ({
  selectedMed,
  activeBenchmark,
  includeAmp340b,
  adjustmentPct,
  dispensingFee,
  annualVolume,
  onChangeAnnualVolume,
  onSelectCitation,
}) => {
  const [activeLayer, setActiveLayer] = useState<StakeholderLayerId>('gpo');

  // --- Layer 1: Dispensing Pharmacy GPO Contracting State ---
  const [gpoBasis, setGpoBasis] = useState<'WAC' | 'NADAC'>(
    selectedMed.stakeholderDefaults.gpo.basis
  );
  const [gpoInvoiceDiscount, setGpoInvoiceDiscount] = useState<number>(
    selectedMed.stakeholderDefaults.gpo.invoiceDiscountPct
  );
  const [gpoComplianceRebate, setGpoComplianceRebate] = useState<number>(
    selectedMed.stakeholderDefaults.gpo.complianceRebatePct
  );
  const [gpoPromptPay, setGpoPromptPay] = useState<number>(
    selectedMed.stakeholderDefaults.gpo.promptPayPct
  );
  const [gpoMonthlyFee, setGpoMonthlyFee] = useState<number>(
    selectedMed.stakeholderDefaults.gpo.monthlyFeeUsd
  );
  const [gpoMinCompliance, setGpoMinCompliance] = useState<number>(
    selectedMed.stakeholderDefaults.gpo.minCompliancePct
  );

  // --- Layer 2: Dispensing Pharmacy PBM Contracting State ---
  const [pbmBenchmark, setPbmBenchmark] = useState<BenchmarkType>(
    selectedMed.stakeholderDefaults.pbm.benchmark
  );
  const [pbmAdjustmentPct, setPbmAdjustmentPct] = useState<number>(
    selectedMed.stakeholderDefaults.pbm.adjustmentPct
  );
  const [pbmDispensingFee, setPbmDispensingFee] = useState<number>(
    selectedMed.stakeholderDefaults.pbm.dispensingFee
  );
  const [pbmClawbackPct, setPbmClawbackPct] = useState<number>(
    selectedMed.stakeholderDefaults.pbm.gerBerClawbackPct
  );
  const [pbmCostToDispense, setPbmCostToDispense] = useState<number>(
    selectedMed.stakeholderDefaults.pbm.costToDispense
  );
  const [pbmUseGpoNetCost, setPbmUseGpoNetCost] = useState<boolean>(true);

  // --- Layer 3: Drug Manufacturer Go / No-Go State ---
  const [mfgWacUnit, setMfgWacUnit] = useState<number>(selectedMed.baseWac);
  const [mfgUnitCogs, setMfgUnitCogs] = useState<number>(
    selectedMed.stakeholderDefaults.manufacturer.unitCogs
  );
  const [mfgCommRebatePct, setMfgCommRebatePct] = useState<number>(
    selectedMed.stakeholderDefaults.manufacturer.commercialRebatePct
  );
  const [mfgWholesalerFeePct, setMfgWholesalerFeePct] = useState<number>(
    selectedMed.stakeholderDefaults.manufacturer.wholesalerFeePct
  );
  const [mfg340bMixPct, setMfg340bMixPct] = useState<number>(
    selectedMed.stakeholderDefaults.manufacturer.stat340bMedicaidMixPct
  );
  const [mfgFederalMixPct, setMfgFederalMixPct] = useState<number>(
    selectedMed.stakeholderDefaults.manufacturer.federalMedicareMixPct
  );
  const [mfgCapexM, setMfgCapexM] = useState<number>(
    selectedMed.stakeholderDefaults.manufacturer.upfrontCapexMillions
  );
  const [mfgSgaM, setMfgSgaM] = useState<number>(
    selectedMed.stakeholderDefaults.manufacturer.annualFixedSgaMillions
  );
  const [mfgAnnualUnitsM, setMfgAnnualUnitsM] = useState<number>(
    selectedMed.stakeholderDefaults.manufacturer.annualTargetUnits / 1_000_000
  );
  const [mfgErosionPct, setMfgErosionPct] = useState<number>(
    selectedMed.stakeholderDefaults.manufacturer.annualPriceErosionPct
  );
  const [mfgWaccPct, setMfgWaccPct] = useState<number>(
    selectedMed.stakeholderDefaults.manufacturer.waccPct
  );

  // Reset layer defaults cleanly whenever selected medication changes
  useEffect(() => {
    const d = selectedMed.stakeholderDefaults;
    setGpoBasis(d.gpo.basis);
    setGpoInvoiceDiscount(d.gpo.invoiceDiscountPct);
    setGpoComplianceRebate(d.gpo.complianceRebatePct);
    setGpoPromptPay(d.gpo.promptPayPct);
    setGpoMonthlyFee(d.gpo.monthlyFeeUsd);
    setGpoMinCompliance(d.gpo.minCompliancePct);

    setPbmBenchmark(d.pbm.benchmark);
    setPbmAdjustmentPct(d.pbm.adjustmentPct);
    setPbmDispensingFee(d.pbm.dispensingFee);
    setPbmClawbackPct(d.pbm.gerBerClawbackPct);
    setPbmCostToDispense(d.pbm.costToDispense);

    setMfgWacUnit(selectedMed.baseWac);
    setMfgUnitCogs(d.manufacturer.unitCogs);
    setMfgCommRebatePct(d.manufacturer.commercialRebatePct);
    setMfgWholesalerFeePct(d.manufacturer.wholesalerFeePct);
    setMfg340bMixPct(d.manufacturer.stat340bMedicaidMixPct);
    setMfgFederalMixPct(d.manufacturer.federalMedicareMixPct);
    setMfgCapexM(d.manufacturer.upfrontCapexMillions);
    setMfgSgaM(d.manufacturer.annualFixedSgaMillions);
    setMfgAnnualUnitsM(d.manufacturer.annualTargetUnits / 1_000_000);
    setMfgErosionPct(d.manufacturer.annualPriceErosionPct);
    setMfgWaccPct(d.manufacturer.waccPct);
  }, [selectedMed]);

  // Keep PBM benchmark valid if AMP & 340B are toggled off globally
  useEffect(() => {
    if (!includeAmp340b && (pbmBenchmark === 'AMP' || pbmBenchmark === '340B')) {
      setPbmBenchmark('AWP');
    }
  }, [includeAmp340b, pbmBenchmark]);

  const commercialMixPct = Math.max(0, 100 - mfg340bMixPct - mfgFederalMixPct);

  // --- Deterministic Math Computations + Runtime Invariant Guards ---
  const gpoResult = useMemo(() => {
    const params = {
      med: selectedMed,
      basis: gpoBasis,
      invoiceDiscountPct: gpoInvoiceDiscount,
      complianceRebatePct: gpoComplianceRebate,
      promptPayPct: gpoPromptPay,
      monthlyFeeUsd: gpoMonthlyFee,
      minCompliancePct: gpoMinCompliance,
      annualVolume,
    };
    const res = calcGpoContractAnalysis(params);
    verifyGpoContractAnalysis(params, res);
    return res;
  }, [
    selectedMed,
    gpoBasis,
    gpoInvoiceDiscount,
    gpoComplianceRebate,
    gpoPromptPay,
    gpoMonthlyFee,
    gpoMinCompliance,
    annualVolume,
  ]);

  const activePbmAcquisitionCostRx = pbmUseGpoNetCost
    ? gpoResult.netCostMetRx
    : selectedMed.baseNadac * selectedMed.packageSize;

  const pbmResult = useMemo(() => {
    const params = {
      med: selectedMed,
      benchmark: pbmBenchmark,
      adjustmentPct: pbmAdjustmentPct,
      dispensingFee: pbmDispensingFee,
      gerBerClawbackPct: pbmClawbackPct,
      costToDispense: pbmCostToDispense,
      acquisitionCostRx: activePbmAcquisitionCostRx,
      annualVolume,
    };
    const res = calcPbmContractAnalysis(params);
    verifyPbmContractAnalysis(params, res);
    return res;
  }, [
    selectedMed,
    pbmBenchmark,
    pbmAdjustmentPct,
    pbmDispensingFee,
    pbmClawbackPct,
    pbmCostToDispense,
    activePbmAcquisitionCostRx,
    annualVolume,
  ]);

  const mfgResult = useMemo(() => {
    const params = {
      targetWacUnit: mfgWacUnit,
      unitCogs: mfgUnitCogs,
      commercialRebatePct: mfgCommRebatePct,
      wholesalerFeePct: mfgWholesalerFeePct,
      commercialMixPct,
      stat340bMedicaidMixPct: mfg340bMixPct,
      federalMedicareMixPct: mfgFederalMixPct,
      statutory340bUnit: selectedMed.base340b,
      federalNetPriceUnit: selectedMed.stakeholderDefaults.manufacturer.federalNetPriceUnit,
      upfrontCapexMillions: mfgCapexM,
      annualFixedSgaMillions: mfgSgaM,
      annualTargetUnits: Math.max(10_000, Math.round(mfgAnnualUnitsM * 1_000_000)),
      annualPriceErosionPct: mfgErosionPct,
      waccPct: mfgWaccPct,
    };
    const res = calcManufacturerGoNoGo(params);
    verifyManufacturerGoNoGo(params, res);
    return res;
  }, [
    selectedMed,
    mfgWacUnit,
    mfgUnitCogs,
    mfgCommRebatePct,
    mfgWholesalerFeePct,
    commercialMixPct,
    mfg340bMixPct,
    mfgFederalMixPct,
    mfgCapexM,
    mfgSgaM,
    mfgAnnualUnitsM,
    mfgErosionPct,
    mfgWaccPct,
  ]);

  // --- Preset Handlers ---
  const applyGpoPreset = (preset: 'pva' | 'psao' | 'spot') => {
    const isGeneric = selectedMed.marketTier === 'Multi-Source Generic';
    if (preset === 'pva') {
      setGpoBasis(isGeneric ? 'NADAC' : 'WAC');
      setGpoInvoiceDiscount(isGeneric ? -8.0 : -4.8);
      setGpoComplianceRebate(isGeneric ? 14.0 : 1.8);
      setGpoPromptPay(2.0);
      setGpoMonthlyFee(550);
      setGpoMinCompliance(88);
    } else if (preset === 'psao') {
      setGpoBasis(isGeneric ? 'NADAC' : 'WAC');
      setGpoInvoiceDiscount(isGeneric ? -4.5 : -3.5);
      setGpoComplianceRebate(isGeneric ? 8.0 : 1.0);
      setGpoPromptPay(1.5);
      setGpoMonthlyFee(250);
      setGpoMinCompliance(80);
    } else {
      setGpoBasis('NADAC');
      setGpoInvoiceDiscount(0);
      setGpoComplianceRebate(0);
      setGpoPromptPay(0);
      setGpoMonthlyFee(0);
      setGpoMinCompliance(0);
    }
  };

  const applyPbmPreset = (preset: 'retail' | 'medicaid' | 'preferred' | 'sync_top') => {
    if (preset === 'sync_top') {
      setPbmBenchmark(activeBenchmark);
      setPbmAdjustmentPct(adjustmentPct);
      setPbmDispensingFee(dispensingFee);
      return;
    }
    const isGeneric = selectedMed.marketTier === 'Multi-Source Generic';
    if (preset === 'retail') {
      setPbmBenchmark('AWP');
      setPbmAdjustmentPct(isGeneric ? -85 : -18);
      setPbmDispensingFee(1.5);
      setPbmClawbackPct(1.5);
    } else if (preset === 'medicaid') {
      setPbmBenchmark('NADAC');
      setPbmAdjustmentPct(0);
      setPbmDispensingFee(10.5);
      setPbmClawbackPct(0);
    } else {
      setPbmBenchmark('AWP');
      setPbmAdjustmentPct(isGeneric ? -89 : -21);
      setPbmDispensingFee(0.5);
      setPbmClawbackPct(3.0);
    }
  };

  const applyMfgPreset = (preset: 'default' | 'low_wac' | 'stress') => {
    const d = selectedMed.stakeholderDefaults.manufacturer;
    if (preset === 'default') {
      setMfgWacUnit(selectedMed.baseWac);
      setMfgUnitCogs(d.unitCogs);
      setMfgCommRebatePct(d.commercialRebatePct);
      setMfgWholesalerFeePct(d.wholesalerFeePct);
      setMfg340bMixPct(d.stat340bMedicaidMixPct);
      setMfgFederalMixPct(d.federalMedicareMixPct);
      setMfgCapexM(d.upfrontCapexMillions);
      setMfgSgaM(d.annualFixedSgaMillions);
      setMfgAnnualUnitsM(d.annualTargetUnits / 1_000_000);
      setMfgErosionPct(d.annualPriceErosionPct);
      setMfgWaccPct(d.waccPct);
    } else if (preset === 'low_wac') {
      // Transparent Low-WAC / Low-Rebate strategy (common for biosimilars & direct-to-payer launches)
      setMfgWacUnit(roundHalfUp(selectedMed.baseWac * 0.45, selectedMed.precisionDecimals));
      setMfgCommRebatePct(Math.max(5, Math.round(d.commercialRebatePct * 0.25)));
      setMfgWholesalerFeePct(d.wholesalerFeePct);
      setMfgErosionPct(Math.max(2, d.annualPriceErosionPct - 2));
    } else {
      // Margin Squeeze / High 340B & Price Erosion Stress Test
      setMfgWacUnit(selectedMed.baseWac);
      setMfgCommRebatePct(Math.min(85, d.commercialRebatePct + 12));
      setMfg340bMixPct(Math.min(45, d.stat340bMedicaidMixPct + 12));
      setMfgErosionPct(Math.min(25, d.annualPriceErosionPct + 7));
    }
  };

  // --- Chart Datasets ---
  const gpoChartData = useMemo(
    () => [
      {
        name: 'Spot NADAC',
        perRx: roundHalfUp(gpoResult.baselineNadacRx, 2),
        annual: roundHalfUp(gpoResult.annualBaselineSpend, 0),
        fill: '#64748B',
      },
      {
        name: 'GPO Invoice',
        perRx: roundHalfUp(gpoResult.invoiceRx, 2),
        annual: roundHalfUp(gpoResult.invoiceRx * annualVolume, 0),
        fill: '#1D4ED8',
      },
      {
        name: 'Net (Met)',
        perRx: roundHalfUp(gpoResult.netCostMetRx, 2),
        annual: roundHalfUp(gpoResult.annualNetSpendMet, 0),
        fill: '#0F766E',
      },
      {
        name: 'Net (Missed)',
        perRx: roundHalfUp(gpoResult.netCostMissedRx, 2),
        annual: roundHalfUp(gpoResult.annualNetSpendMissed, 0),
        fill: '#B45309',
      },
    ],
    [gpoResult, annualVolume]
  );

  const pbmBridgeData = useMemo(
    () => [
      {
        label: 'Gross Reimb.',
        value: roundHalfUp(pbmResult.grossReimbursementRx, 2),
        fill: '#1D4ED8',
      },
      {
        label: 'Net Reimb.',
        value: roundHalfUp(pbmResult.netReimbursementRx, 2),
        fill: '#0F766E',
      },
      {
        label: pbmUseGpoNetCost ? 'GPO Cost' : 'NADAC Cost',
        value: roundHalfUp(pbmResult.acquisitionCostRx, 2),
        fill: '#B45309',
      },
      {
        label: 'Cost + CTD',
        value: roundHalfUp(pbmResult.acquisitionCostRx + pbmCostToDispense, 2),
        fill: '#475569',
      },
    ],
    [pbmResult, pbmUseGpoNetCost, pbmCostToDispense]
  );

  const mfgGtnChartData = useMemo(
    () => [
      {
        stage: 'List WAC',
        amount: roundHalfUp(mfgResult.targetWacUnit, selectedMed.precisionDecimals),
        fill: '#1D4ED8',
      },
      {
        stage: 'Comm. Net',
        amount: roundHalfUp(mfgResult.commercialNetUnit, selectedMed.precisionDecimals),
        fill: '#0284C7',
      },
      {
        stage: 'Blended Net',
        amount: roundHalfUp(mfgResult.blendedNetUnit, selectedMed.precisionDecimals),
        fill: '#0F766E',
      },
      {
        stage: 'Unit COGS',
        amount: roundHalfUp(mfgUnitCogs, selectedMed.precisionDecimals),
        fill: '#B45309',
      },
      {
        stage: 'Unit Margin',
        amount: roundHalfUp(mfgResult.unitContribution, selectedMed.precisionDecimals),
        fill: mfgResult.unitContribution >= 0 ? '#15803D' : '#DC2626',
      },
    ],
    [mfgResult, mfgUnitCogs, selectedMed.precisionDecimals]
  );

  const mfgCashFlowChartData = useMemo(
    () =>
      mfgResult.cashFlowSchedule.map((row) => ({
        label: row.label,
        annualCfM: roundHalfUp(row.cashFlowUsd / 1_000_000, 2),
        cumDiscM: roundHalfUp(row.cumulativeDiscountedUsd / 1_000_000, 2),
        cumUndiscM: roundHalfUp(row.cumulativeUndiscountedUsd / 1_000_000, 2),
      })),
    [mfgResult]
  );

  const pbmBenchmarkOptions = includeAmp340b ? ALL_BENCHMARKS : COMMERCIAL_BENCHMARKS;
  const unitDecimals = selectedMed.precisionDecimals;

  const gpoVerdict =
    gpoResult.decisionSignal === 'favorable'
      ? {
          label: 'Favorable to Contract',
          tone: 'bg-emerald-50 border-emerald-200 text-emerald-950',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />,
          detail: `Net annual savings of ${formatCompactCurrency(gpoResult.annualNetSavingsMet)} vs. spot NADAC after fixed fees, with comfortable volume cushion above break-even.`,
        }
      : gpoResult.decisionSignal === 'marginal'
      ? {
          label: 'Volume-Dependent (Marginal)',
          tone: 'bg-amber-50 border-amber-200 text-amber-950',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />,
          detail: `Positive net savings (${formatCompactCurrency(gpoResult.annualNetSavingsMet)}/yr), but close to the monthly break-even threshold or vulnerable to compliance rebate forfeiture.`,
        }
      : {
          label: 'Unfavorable vs. Spot NADAC',
          tone: 'bg-red-50 border-red-200 text-red-950',
          icon: <XCircle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />,
          detail: `Effective GPO net cost exceeds CMS NADAC baseline by ${formatCurrency(Math.abs(gpoResult.netSavingsPerRxMet), 2)}/Rx. Renegotiate invoice discount or monthly fee.`,
        };

  const pbmVerdict =
    pbmResult.decisionSignal === 'accept'
      ? {
          label: 'Accept Contract — Profitable After CTD',
          tone: 'bg-emerald-50 border-emerald-200 text-emerald-950',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />,
          detail: `Generates ${formatCurrency(pbmResult.netProfitRx, 2)}/Rx net operating profit (${formatCompactCurrency(pbmResult.annualNetProfit)}/yr) after ${formatCurrency(pbmCostToDispense, 2)}/Rx cost to dispense.`,
        }
      : pbmResult.decisionSignal === 'negotiate'
      ? {
          label: 'Negotiate Fee / Terms — Below Cost to Dispense',
          tone: 'bg-amber-50 border-amber-200 text-amber-950',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />,
          detail: `Covers drug acquisition (+${formatCurrency(pbmResult.grossMarginRx, 2)}/Rx gross), but falls short of the ${formatCurrency(pbmCostToDispense, 2)}/Rx dispensing overhead by ${formatCurrency(Math.abs(pbmResult.netProfitRx), 2)}/Rx.`,
        }
      : {
          label: 'Reject / Appeal — Underwater on Acquisition Cost',
          tone: 'bg-red-50 border-red-200 text-red-950',
          icon: <XCircle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />,
          detail: `Net PBM reimbursement (${formatCurrency(pbmResult.netReimbursementRx, 2)}) is below pharmacy acquisition cost (${formatCurrency(pbmResult.acquisitionCostRx, 2)}), losing ${formatCurrency(Math.abs(pbmResult.grossMarginRx), 2)}/Rx before overhead.`,
        };

  const mfgVerdict =
    mfgResult.decisionSignal === 'go'
      ? {
          label: 'GO — Positive 5-Year NPV & Viable Unit Economics',
          tone: 'bg-emerald-50 border-emerald-200 text-emerald-950',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />,
          detail: `Blended net realization of ${mfgResult.gtnRealizationPct.toFixed(1)}% delivers ${formatCompactCurrency(mfgResult.npv5YrUsd)} 5-yr NPV at ${mfgWaccPct.toFixed(1)}% WACC with payback in ${mfgResult.paybackYears?.toFixed(1)} years.`,
        }
      : mfgResult.decisionSignal === 'conditional'
      ? {
          label: 'CONDITIONAL — Positive Unit Margin, Payback / NPV Risk',
          tone: 'bg-amber-50 border-amber-200 text-amber-950',
          icon: <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />,
          detail: `Unit contribution is positive (${formatCurrency(mfgResult.unitContribution, unitDecimals)}/unit), but 5-year discounted returns (${formatCompactCurrency(mfgResult.npv5YrUsd)} NPV) do not recover CapEx and SG&A within 5 years.`,
        }
      : {
          label: 'NO-GO — Unviable Gross-to-Net / CapEx Economics',
          tone: 'bg-red-50 border-red-200 text-red-950',
          icon: <XCircle className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />,
          detail:
            mfgResult.unitContribution <= 0
              ? `Blended net realized price (${formatCurrency(mfgResult.blendedNetUnit, unitDecimals)}) falls below unit COGS (${formatCurrency(mfgUnitCogs, unitDecimals)}).`
              : `Deeply negative 5-year NPV (${formatCompactCurrency(mfgResult.npv5YrUsd)}) under current rebate, 340B mix, and erosion assumptions.`,
        };

  const formatUnitsCompact = (units: number | null) => {
    if (units === null) return 'Never';
    if (units >= 1_000_000) return `${(units / 1_000_000).toFixed(2)}M`;
    if (units >= 1_000) return `${(units / 1_000).toFixed(1)}K`;
    return units.toLocaleString();
  };

  return (
    <section id="decisions" className="py-8 bg-[#F8FAFC]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header + Stakeholder Layer Switcher */}
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Stakeholder Decision Layers · {selectedMed.brandName} ({selectedMed.strengthForm}) · NDC {selectedMed.ndc11}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              Pharmacy Contracting (GPO &amp; PBM) &amp; Manufacturer Go/No-Go Analysis
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Stakeholder decision layers"
            className="inline-flex flex-wrap items-center p-1 bg-white rounded-md border border-slate-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeLayer === 'gpo'}
              onClick={() => setActiveLayer('gpo')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeLayer === 'gpo'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Handshake className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pharmacy · GPO Contracting</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeLayer === 'pbm'}
              onClick={() => setActiveLayer('pbm')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeLayer === 'pbm'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pharmacy · PBM Network</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeLayer === 'manufacturer'}
              onClick={() => setActiveLayer('manufacturer')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeLayer === 'manufacturer'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Factory className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Manufacturer · Go / No-Go</span>
            </button>
          </div>
        </div>

        {/* ================================================================ */}
        {/* LAYER 1: DISPENSING PHARMACY — GPO / WHOLESALER CONTRACTING      */}
        {/* ================================================================ */}
        {activeLayer === 'gpo' && (
          <div className="space-y-6">
            {/* Decision Banner */}
            <div className={`px-4 py-3.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${gpoVerdict.tone}`}>
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5">{gpoVerdict.icon}</div>
                <div>
                  <p className="text-sm font-semibold">
                    GPO Contracting Signal: {gpoVerdict.label}
                    <CitationRef id={4} onSelectCitation={onSelectCitation} />
                    <CitationRef id={10} onSelectCitation={onSelectCitation} />
                  </p>
                  <p className="text-xs mt-0.5 opacity-90">{gpoVerdict.detail}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => applyGpoPreset('pva')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white/90 hover:bg-white text-slate-800 border border-slate-300 rounded cursor-pointer whitespace-nowrap"
                >
                  National PVA Tier
                </button>
                <button
                  type="button"
                  onClick={() => applyGpoPreset('psao')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white/90 hover:bg-white text-slate-800 border border-slate-300 rounded cursor-pointer whitespace-nowrap"
                >
                  Independent PSAO
                </button>
                <button
                  type="button"
                  onClick={() => applyGpoPreset('spot')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white/90 hover:bg-white text-slate-800 border border-slate-300 rounded cursor-pointer whitespace-nowrap"
                >
                  Direct Spot Baseline
                </button>
              </div>
            </div>

            {/* 4-Column KPI Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500">Effective Net Cost / Rx (Met)</p>
                <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
                  {formatCurrency(gpoResult.netCostMetRx, 2)}
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  {formatSignedPct(gpoResult.effectiveDiscountVsNadacPct, 1)} vs. NADAC ({formatCurrency(gpoResult.baselineNadacRx, 2)})
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500">Annual Net Savings (Compliance Met)</p>
                <p
                  className={`font-mono text-xl font-bold tabular-nums mt-1 ${
                    gpoResult.annualNetSavingsMet >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {gpoResult.annualNetSavingsMet >= 0 ? '+' : ''}
                  {formatCompactCurrency(gpoResult.annualNetSavingsMet)}
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  {formatCurrency(gpoResult.netSavingsPerRxMet, 2)}/Rx · {annualVolume.toLocaleString()} Rx/yr
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500 inline-flex items-center">
                  Rebate at Risk
                  <InfoTip
                    term="Compliance Rebate at Risk"
                    explanation="Quarterly off-invoice wholesaler rebate forfeited if the pharmacy misses the prime-vendor generic compliance minimum."
                  />
                </p>
                <p className="font-mono text-xl font-bold text-amber-700 tabular-nums mt-1">
                  {formatCompactCurrency(gpoResult.rebateAtRiskAnnual)}
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  Net if missed: {gpoResult.annualNetSavingsMissed >= 0 ? '+' : ''}
                  {formatCompactCurrency(gpoResult.annualNetSavingsMissed)}/yr
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500">Fee Break-Even Volume</p>
                <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
                  {gpoResult.breakEvenMonthlyRx === null
                    ? 'Unreachable'
                    : `${gpoResult.breakEvenMonthlyRx.toLocaleString()} Rx/mo`}
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  Current: {Math.round(annualVolume / 12).toLocaleString()} Rx/mo · Fee {formatCurrency(gpoMonthlyFee, 0)}/mo
                </p>
              </div>
            </div>

            {/* Interactive Controls + Visual Cost Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left 5 cols: GPO Contract Parameters */}
              <div className="lg:col-span-5 p-5 bg-white border border-slate-200 rounded-lg flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <h3 className="text-sm font-semibold text-slate-900">
                      GPO / Wholesaler Contract Terms
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        const d = selectedMed.stakeholderDefaults.gpo;
                        setGpoBasis(d.basis);
                        setGpoInvoiceDiscount(d.invoiceDiscountPct);
                        setGpoComplianceRebate(d.complianceRebatePct);
                        setGpoPromptPay(d.promptPayPct);
                        setGpoMonthlyFee(d.monthlyFeeUsd);
                        setGpoMinCompliance(d.minCompliancePct);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  </div>

                  {/* Invoice Pricing Basis */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-700">Wholesaler Invoice Basis</span>
                    <div className="inline-flex p-0.5 bg-slate-200/80 rounded border border-slate-300">
                      {(['WAC', 'NADAC'] as const).map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setGpoBasis(b)}
                          aria-pressed={gpoBasis === b}
                          className={`px-3 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                            gpoBasis === b ? 'bg-slate-900 text-white' : 'text-slate-700 hover:text-slate-900'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Upfront Invoice Discount */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label htmlFor="gpo-inv-disc" className="font-medium text-slate-700">
                        Upfront Invoice Adjustment ({gpoBasis})
                      </label>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatSignedPct(gpoInvoiceDiscount, 1)}
                      </span>
                    </div>
                    <input
                      id="gpo-inv-disc"
                      type="range"
                      min={-25}
                      max={2}
                      step={0.5}
                      value={gpoInvoiceDiscount}
                      onChange={(e) => setGpoInvoiceDiscount(Number(e.target.value))}
                      className="rx-slider"
                    />
                  </div>

                  {/* Volume / Generic Compliance Rebate */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label htmlFor="gpo-rebate" className="font-medium text-slate-700">
                        Off-Invoice Compliance Rebate (≥{gpoMinCompliance}% Share)
                      </label>
                      <span className="font-mono font-semibold text-teal-800 tabular-nums">
                        {gpoComplianceRebate.toFixed(1)}%
                      </span>
                    </div>
                    <input
                      id="gpo-rebate"
                      type="range"
                      min={0}
                      max={20}
                      step={0.5}
                      value={gpoComplianceRebate}
                      onChange={(e) => setGpoComplianceRebate(Number(e.target.value))}
                      className="rx-slider"
                    />
                  </div>

                  {/* Prompt-Pay Discount */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label htmlFor="gpo-prompt" className="font-medium text-slate-700">
                        Prompt-Pay EFT Discount
                      </label>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {gpoPromptPay.toFixed(2)}%
                      </span>
                    </div>
                    <input
                      id="gpo-prompt"
                      type="range"
                      min={0}
                      max={3}
                      step={0.25}
                      value={gpoPromptPay}
                      onChange={(e) => setGpoPromptPay(Number(e.target.value))}
                      className="rx-slider"
                    />
                  </div>

                  {/* Monthly GPO Fee + Annual Volume */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label htmlFor="gpo-fee" className="block text-xs font-medium text-slate-700 mb-1">
                        GPO Fee ($/month)
                      </label>
                      <input
                        id="gpo-fee"
                        type="number"
                        min={0}
                        max={5000}
                        step={50}
                        value={gpoMonthlyFee}
                        onChange={(e) => setGpoMonthlyFee(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="gpo-vol" className="block text-xs font-medium text-slate-700 mb-1">
                        Annual Volume (Rx/yr)
                      </label>
                      <input
                        id="gpo-vol"
                        type="number"
                        min={100}
                        max={250000}
                        step={200}
                        value={annualVolume}
                        onChange={(e) => onChangeAnnualVolume(Math.max(100, Number(e.target.value) || 100))}
                        className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                      />
                    </div>
                  </div>
                </div>

                {/* Compliance Lock-In Note */}
                <div className="pt-3 border-t border-slate-200 text-xs text-slate-600 leading-relaxed">
                  <span className="font-semibold text-slate-800">Lock-In Exposure:</span>{' '}
                  Missing the {gpoMinCompliance}% prime-vendor generic compliance threshold forfeits{' '}
                  <span className="font-mono font-semibold text-amber-800">
                    {formatCurrency(gpoResult.complianceRebateRx, 2)}/Rx
                  </span>{' '}
                  ({formatCompactCurrency(gpoResult.rebateAtRiskAnnual)}/yr) while the{' '}
                  {formatCurrency(gpoResult.annualGpoFee, 0)}/yr membership fee remains fixed.
                </div>
              </div>

              {/* Right 7 cols: Acquisition Cost Comparison Chart + Unit Ledger */}
              <div className="lg:col-span-7 p-5 bg-white border border-slate-200 rounded-lg flex flex-col justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Per-Prescription Net Acquisition Cost — Spot NADAC vs. GPO Scenarios
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Per {selectedMed.packageDescription} · Includes amortized GPO fee ({formatCurrency(gpoResult.gpoFeePerRx, 2)}/Rx)
                  </p>
                </div>

                <div className="w-full h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={gpoChartData} margin={{ top: 10, right: 16, left: 6, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        stroke="#CBD5E1"
                      />
                      <YAxis
                        width={68}
                        tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                        tickFormatter={(v) => formatCurrency(Number(v), selectedMed.baseNadac * selectedMed.packageSize < 10 ? 2 : 0)}
                        stroke="#CBD5E1"
                      />
                      <Tooltip
                        formatter={(val: unknown) => [formatCurrency(Number(val ?? 0), 2), 'Cost per Rx']}
                        contentStyle={{
                          borderRadius: '6px',
                          borderColor: '#CBD5E1',
                          fontSize: '12px',
                          fontFamily: 'IBM Plex Mono',
                        }}
                      />
                      <ReferenceLine
                        y={gpoResult.baselineNadacRx}
                        stroke="#64748B"
                        strokeDasharray="4 3"
                      />
                      <Bar dataKey="perRx" radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}>
                        {gpoChartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Compact Cost Bridge Table */}
                <div className="overflow-x-auto border-t border-slate-200 pt-3">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 border-b border-slate-200">
                        <th className="py-1.5 font-medium">Procurement Component</th>
                        <th className="py-1.5 font-medium text-right">Per Rx</th>
                        <th className="py-1.5 font-medium text-right">Annualized ({annualVolume.toLocaleString()} Rx)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 font-mono tabular-nums">
                      <tr>
                        <td className="py-1.5 font-sans text-slate-700">CMS NADAC Spot Baseline</td>
                        <td className="py-1.5 text-right text-slate-900">{formatCurrency(gpoResult.baselineNadacRx, 2)}</td>
                        <td className="py-1.5 text-right text-slate-900">{formatCompactCurrency(gpoResult.annualBaselineSpend)}</td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-sans text-slate-700">
                          GPO Invoice ({gpoBasis} {formatSignedPct(gpoInvoiceDiscount, 1)})
                        </td>
                        <td className="py-1.5 text-right text-slate-900">{formatCurrency(gpoResult.invoiceRx, 2)}</td>
                        <td className="py-1.5 text-right text-slate-900">{formatCompactCurrency(gpoResult.invoiceRx * annualVolume)}</td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-sans text-slate-700">Less Prompt-Pay ({gpoPromptPay.toFixed(2)}%) &amp; Rebate ({gpoComplianceRebate.toFixed(1)}%)</td>
                        <td className="py-1.5 text-right text-emerald-700">
                          -{formatCurrency(gpoResult.promptPaySavingsRx + gpoResult.complianceRebateRx, 2)}
                        </td>
                        <td className="py-1.5 text-right text-emerald-700">
                          -{formatCompactCurrency((gpoResult.promptPaySavingsRx + gpoResult.complianceRebateRx) * annualVolume)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1.5 font-sans text-slate-700">Plus Fixed GPO Membership Fee</td>
                        <td className="py-1.5 text-right text-slate-700">+{formatCurrency(gpoResult.gpoFeePerRx, 2)}</td>
                        <td className="py-1.5 text-right text-slate-700">+{formatCurrency(gpoResult.annualGpoFee, 0)}</td>
                      </tr>
                      <tr className="font-semibold bg-white">
                        <td className="py-2 font-sans text-slate-900">Net GPO Acquisition (Compliance Met)</td>
                        <td className="py-2 text-right text-teal-800">{formatCurrency(gpoResult.netCostMetRx, 2)}</td>
                        <td className="py-2 text-right text-teal-800">{formatCompactCurrency(gpoResult.annualNetSpendMet)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* LAYER 2: DISPENSING PHARMACY — PBM NETWORK CONTRACTING           */}
        {/* ================================================================ */}
        {activeLayer === 'pbm' && (
          <div className="space-y-6">
            {/* Decision Banner */}
            <div className={`px-4 py-3.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${pbmVerdict.tone}`}>
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5">{pbmVerdict.icon}</div>
                <div>
                  <p className="text-sm font-semibold">
                    PBM Network Signal: {pbmVerdict.label}
                    <CitationRef id={1} onSelectCitation={onSelectCitation} />
                    <CitationRef id={10} onSelectCitation={onSelectCitation} />
                  </p>
                  <p className="text-xs mt-0.5 opacity-90">{pbmVerdict.detail}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => applyPbmPreset('retail')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white/90 hover:bg-white text-slate-800 border border-slate-300 rounded cursor-pointer whitespace-nowrap"
                >
                  Commercial Retail
                </button>
                <button
                  type="button"
                  onClick={() => applyPbmPreset('medicaid')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white/90 hover:bg-white text-slate-800 border border-slate-300 rounded cursor-pointer whitespace-nowrap"
                >
                  Medicaid Cost-Plus
                </button>
                <button
                  type="button"
                  onClick={() => applyPbmPreset('preferred')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white/90 hover:bg-white text-slate-800 border border-slate-300 rounded cursor-pointer whitespace-nowrap"
                >
                  Aggressive Preferred
                </button>
                <button
                  type="button"
                  onClick={() => applyPbmPreset('sync_top')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded cursor-pointer whitespace-nowrap"
                >
                  Sync Top Simulator
                </button>
              </div>
            </div>

            {/* 4-Column KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500">Net PBM Reimbursement / Rx</p>
                <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
                  {formatCurrency(pbmResult.netReimbursementRx, 2)}
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  After -{formatCurrency(pbmResult.clawbackRx, 2)} GER/BER clawback
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500">Gross Margin / Rx</p>
                <p
                  className={`font-mono text-xl font-bold tabular-nums mt-1 ${
                    pbmResult.grossMarginRx >= 0 ? 'text-slate-900' : 'text-red-700'
                  }`}
                >
                  {pbmResult.grossMarginRx >= 0 ? '+' : ''}
                  {formatCurrency(pbmResult.grossMarginRx, 2)}
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  {pbmResult.grossMarginPct.toFixed(1)}% vs. {pbmUseGpoNetCost ? 'GPO Net' : 'CMS NADAC'}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500 inline-flex items-center">
                  Net Operating Profit / Rx
                  <InfoTip
                    term="Net Operating Profit (After CTD)"
                    explanation="Gross margin minus the pharmacy's Cost to Dispense (pharmacist labor, facility, packaging, and overhead per prescription)."
                  />
                </p>
                <p
                  className={`font-mono text-xl font-bold tabular-nums mt-1 ${
                    pbmResult.netProfitRx > 0
                      ? 'text-emerald-700'
                      : pbmResult.grossMarginRx >= 0
                      ? 'text-amber-700'
                      : 'text-red-700'
                  }`}
                >
                  {pbmResult.netProfitRx >= 0 ? '+' : ''}
                  {formatCurrency(pbmResult.netProfitRx, 2)}
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  Annual: {pbmResult.annualNetProfit >= 0 ? '+' : ''}
                  {formatCompactCurrency(pbmResult.annualNetProfit)}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500 inline-flex items-center">
                  Operating Break-Even
                  <InfoTip
                    term="Break-Even Reimbursement Floor"
                    explanation="Exact discount level where net PBM payment equals drug cost + dispensing overhead. Anything steeper loses money per fill."
                  />
                </p>
                <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
                  {pbmResult.breakEvenOperatingDiscountPct !== null
                    ? `${pbmBenchmark} ${formatSignedPct(pbmResult.breakEvenOperatingDiscountPct, 1)}`
                    : '—'}
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  Underwater below:{' '}
                  {pbmResult.breakEvenDrugDiscountPct !== null
                    ? `${pbmBenchmark} ${formatSignedPct(pbmResult.breakEvenDrugDiscountPct, 1)}`
                    : '—'}
                </p>
              </div>
            </div>

            {/* Interactive Controls + Margin Sensitivity & Bridge */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left 5 cols: PBM Contract Inputs */}
              <div className="lg:col-span-5 p-5 bg-white border border-slate-200 rounded-lg flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <h3 className="text-sm font-semibold text-slate-900">
                      PBM Reimbursement &amp; Pharmacy Overhead
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        const d = selectedMed.stakeholderDefaults.pbm;
                        setPbmBenchmark(d.benchmark);
                        setPbmAdjustmentPct(d.adjustmentPct);
                        setPbmDispensingFee(d.dispensingFee);
                        setPbmClawbackPct(d.gerBerClawbackPct);
                        setPbmCostToDispense(d.costToDispense);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  </div>

                  {/* Cross-Layer Acquisition Source Toggle */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-700">Pharmacy Acquisition Cost</span>
                    <div className="inline-flex p-0.5 bg-slate-200/80 rounded border border-slate-300">
                      <button
                        type="button"
                        onClick={() => setPbmUseGpoNetCost(true)}
                        aria-pressed={pbmUseGpoNetCost}
                        className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                          pbmUseGpoNetCost ? 'bg-teal-800 text-white' : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        GPO Net ({formatCurrency(gpoResult.netCostMetRx, 2)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPbmUseGpoNetCost(false)}
                        aria-pressed={!pbmUseGpoNetCost}
                        className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                          !pbmUseGpoNetCost ? 'bg-slate-900 text-white' : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        CMS NADAC ({formatCurrency(selectedMed.baseNadac * selectedMed.packageSize, 2)})
                      </button>
                    </div>
                  </div>

                  {/* PBM Benchmark Selector */}
                  <div>
                    <span className="block text-xs font-medium text-slate-700 mb-1.5">
                      PBM Contract Benchmark
                    </span>
                    <div className="inline-flex flex-wrap gap-1 p-1 bg-slate-200/70 rounded border border-slate-300">
                      {pbmBenchmarkOptions.map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setPbmBenchmark(b)}
                          aria-pressed={pbmBenchmark === b}
                          className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                            pbmBenchmark === b ? 'bg-slate-900 text-white' : 'text-slate-700 hover:text-slate-900'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Ingredient Discount Slider */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label htmlFor="pbm-adj" className="font-medium text-slate-700">
                        Ingredient Reimbursement ({pbmBenchmark} ± %)
                      </label>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatSignedPct(pbmAdjustmentPct, 1)}
                      </span>
                    </div>
                    <input
                      id="pbm-adj"
                      type="range"
                      min={-92}
                      max={20}
                      step={0.5}
                      value={pbmAdjustmentPct}
                      onChange={(e) => setPbmAdjustmentPct(Number(e.target.value))}
                      className="rx-slider"
                    />
                  </div>

                  {/* GER/BER Clawback Slider */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label htmlFor="pbm-clawback" className="font-medium text-slate-700 inline-flex items-center">
                        GER / BER Effective Rate Clawback
                        <InfoTip
                          term="GER / BER True-Up Clawback"
                          explanation="Generic or Brand Effective Rate reconciliation where a PBM retroactively recoups reimbursement above an aggregate contract target."
                        />
                      </label>
                      <span className="font-mono font-semibold text-amber-800 tabular-nums">
                        -{pbmClawbackPct.toFixed(1)}%
                      </span>
                    </div>
                    <input
                      id="pbm-clawback"
                      type="range"
                      min={0}
                      max={8}
                      step={0.25}
                      value={pbmClawbackPct}
                      onChange={(e) => setPbmClawbackPct(Number(e.target.value))}
                      className="rx-slider"
                    />
                  </div>

                  {/* Dispensing Fee + Cost to Dispense */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="pbm-fee" className="block text-xs font-medium text-slate-700 mb-1">
                        PBM Dispensing Fee ($/Rx)
                      </label>
                      <input
                        id="pbm-fee"
                        type="number"
                        min={0}
                        max={25}
                        step={0.25}
                        value={pbmDispensingFee}
                        onChange={(e) => setPbmDispensingFee(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="pbm-ctd" className="block text-xs font-medium text-slate-700 mb-1">
                        Cost to Dispense ($/Rx)
                      </label>
                      <input
                        id="pbm-ctd"
                        type="number"
                        min={0}
                        max={120}
                        step={0.5}
                        value={pbmCostToDispense}
                        onChange={(e) => setPbmCostToDispense(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 text-xs text-slate-600 leading-relaxed">
                  <span className="font-semibold text-slate-800">Negotiation Floor:</span>{' '}
                  To cover both drug acquisition and {formatCurrency(pbmCostToDispense, 2)}/Rx dispensing cost at {pbmClawbackPct.toFixed(1)}% GER/BER clawback, reimbursement must stay above{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {pbmResult.breakEvenOperatingDiscountPct !== null
                      ? `${pbmBenchmark} ${formatSignedPct(pbmResult.breakEvenOperatingDiscountPct, 1)}`
                      : 'N/A'}
                  </span>
                  .
                </div>
              </div>

              {/* Right 7 cols: Dual Visual — Margin Sensitivity Curve + Per-Rx Cost Stack */}
              <div className="lg:col-span-7 p-5 bg-white border border-slate-200 rounded-lg flex flex-col justify-between gap-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Operating Profit &amp; Underwater Sensitivity Across {pbmBenchmark} Contract Discounts
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Per-Rx Gross Margin vs. Net Operating Profit (after {formatCurrency(pbmCostToDispense, 2)} CTD) around current {formatSignedPct(pbmAdjustmentPct, 1)} offer
                  </p>
                </div>

                <div className="w-full h-[210px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={pbmResult.sensitivityCurve}
                      margin={{ top: 10, right: 16, left: 6, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis
                        dataKey="adjustmentPct"
                        tickFormatter={(v) => formatSignedPct(Number(v), 0)}
                        tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                        stroke="#CBD5E1"
                      />
                      <YAxis
                        width={68}
                        tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                        tickFormatter={(v) => formatCurrency(Number(v), 0)}
                        stroke="#CBD5E1"
                      />
                      <ReferenceLine y={0} stroke="#DC2626" strokeDasharray="4 3" />
                      <Tooltip
                        labelFormatter={(lbl) => `${pbmBenchmark} ${formatSignedPct(Number(lbl), 1)}`}
                        formatter={(val: unknown, name: unknown) => [
                          formatCurrency(Number(val ?? 0), 2),
                          String(name ?? ''),
                        ]}
                        contentStyle={{
                          borderRadius: '6px',
                          borderColor: '#CBD5E1',
                          fontSize: '12px',
                          fontFamily: 'IBM Plex Mono',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="grossMarginRx"
                        name="Gross Margin / Rx"
                        stroke="#1D4ED8"
                        strokeWidth={2.2}
                        strokeDasharray="6 3"
                        dot={{ r: 3 }}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="netProfitRx"
                        name="Net Operating Profit / Rx"
                        stroke="#0F766E"
                        strokeWidth={2.6}
                        dot={{ r: 3.5 }}
                        isAnimationActive={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>

                {/* Per-Rx Reimbursement vs Cost Breakdown (Flat hairline grid, no nested cards) */}
                <div className="border-t border-slate-200 pt-4">
                  <p className="text-xs font-medium text-slate-700 mb-3">
                    Per-Prescription Reimbursement vs. Pharmacy Total Cost ({selectedMed.packageDescription})
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                    {pbmBridgeData.map((item) => (
                      <div key={item.label} className="py-1 sm:px-3 first:sm:pl-0 last:sm:pr-0">
                        <p className="text-[11px] text-slate-500">{item.label}</p>
                        <p className="font-mono text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                          {formatCurrency(item.value, 2)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* LAYER 3: DRUG MANUFACTURER — GO / NO-GO PRODUCTION & LAUNCH DCF  */}
        {/* ================================================================ */}
        {activeLayer === 'manufacturer' && (
          <div className="space-y-6">
            {/* Decision Banner */}
            <div className={`px-4 py-3.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${mfgVerdict.tone}`}>
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5">{mfgVerdict.icon}</div>
                <div>
                  <p className="text-sm font-semibold">
                    Manufacturer Decision Signal: {mfgVerdict.label}
                    <CitationRef id={8} onSelectCitation={onSelectCitation} />
                    <CitationRef id={9} onSelectCitation={onSelectCitation} />
                    <CitationRef id={10} onSelectCitation={onSelectCitation} />
                  </p>
                  <p className="text-xs mt-0.5 opacity-90">{mfgVerdict.detail}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => applyMfgPreset('default')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white/90 hover:bg-white text-slate-800 border border-slate-300 rounded cursor-pointer whitespace-nowrap"
                >
                  Baseline Market Model
                </button>
                <button
                  type="button"
                  onClick={() => applyMfgPreset('low_wac')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white/90 hover:bg-white text-slate-800 border border-slate-300 rounded cursor-pointer whitespace-nowrap"
                >
                  Low-WAC / Low-Rebate
                </button>
                <button
                  type="button"
                  onClick={() => applyMfgPreset('stress')}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white/90 hover:bg-white text-slate-800 border border-slate-300 rounded cursor-pointer whitespace-nowrap"
                >
                  340B &amp; Erosion Stress
                </button>
              </div>
            </div>

            {/* 4-Column KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500 inline-flex items-center">
                  Blended Net Price
                  <InfoTip
                    term="Gross-to-Net (GTN) Realized Price"
                    explanation="Average revenue kept by the manufacturer per unit after commercial PBM rebates, wholesaler fees, 340B/Medicaid discounts, and federal ceilings."
                  />
                </p>
                <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
                  {formatCurrency(mfgResult.blendedNetUnit, unitDecimals)}
                  <span className="text-xs font-sans font-normal text-slate-500"> /{selectedMed.unitLabel}</span>
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  {mfgResult.gtnRealizationPct.toFixed(1)}% of WAC (-{mfgResult.gtnDiscountPct.toFixed(1)}% GTN)
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500">Unit Contribution Margin</p>
                <p
                  className={`font-mono text-xl font-bold tabular-nums mt-1 ${
                    mfgResult.unitContribution > 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatCurrency(mfgResult.unitContribution, unitDecimals)}
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  {mfgResult.unitGrossMarginPct.toFixed(1)}% gross margin · COGS {formatCurrency(mfgUnitCogs, unitDecimals)}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500 inline-flex items-center">
                  5-Year NPV ({mfgWaccPct.toFixed(1)}% WACC)
                  <InfoTip
                    term="5-Year Net Present Value (NPV)"
                    explanation="Sum of projected 5-year operating cash flows discounted back to today at WACC, minus upfront R&D/plant CapEx. Positive NPV supports a Go decision."
                  />
                </p>
                <p
                  className={`font-mono text-xl font-bold tabular-nums mt-1 ${
                    mfgResult.npv5YrUsd > 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {mfgResult.npv5YrUsd >= 0 ? '+' : ''}
                  {formatCompactCurrency(mfgResult.npv5YrUsd)}
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  Undiscounted 5-yr: {formatCompactCurrency(mfgResult.cumulativeUndiscounted5YrUsd)}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs font-medium text-slate-500">Payback &amp; OpEx Break-Even</p>
                <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
                  {mfgResult.paybackYears !== null ? `${mfgResult.paybackYears.toFixed(1)} yrs` : '> 5 yrs'}
                </p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  OpEx BE: {formatUnitsCompact(mfgResult.breakEvenAnnualUnits)} {selectedMed.unitLabel}s/yr
                </p>
              </div>
            </div>

            {/* Interactive Inputs + GTN & 5-Year DCF Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left 5 cols: Manufacturer Economics Inputs */}
              <div className="lg:col-span-5 p-5 bg-white border border-slate-200 rounded-lg space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Launch Pricing, GTN Stack &amp; Plant Investment
                  </h3>
                  <button
                    type="button"
                    onClick={() => applyMfgPreset('default')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>

                {/* Target WAC & COGS */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="mfg-wac" className="block text-xs font-medium text-slate-700 mb-1">
                      Target List WAC ($/{selectedMed.unitLabel})
                    </label>
                    <input
                      id="mfg-wac"
                      type="number"
                      min={0.01}
                      step={selectedMed.baseWac < 1 ? 0.005 : selectedMed.baseWac > 100 ? 50 : 0.25}
                      value={mfgWacUnit}
                      onChange={(e) => setMfgWacUnit(Math.max(0.01, Number(e.target.value) || 0.01))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="mfg-cogs" className="block text-xs font-medium text-slate-700 mb-1">
                      Unit COGS ($/{selectedMed.unitLabel})
                    </label>
                    <input
                      id="mfg-cogs"
                      type="number"
                      min={0}
                      step={selectedMed.baseWac < 1 ? 0.002 : selectedMed.baseWac > 100 ? 10 : 0.05}
                      value={mfgUnitCogs}
                      onChange={(e) => setMfgUnitCogs(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>
                </div>

                {/* Commercial PBM Rebate % */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="mfg-rebate" className="font-medium text-slate-700">
                      Commercial PBM Rebates &amp; Admin Fees
                    </label>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {mfgCommRebatePct.toFixed(0)}%
                    </span>
                  </div>
                  <input
                    id="mfg-rebate"
                    type="range"
                    min={0}
                    max={85}
                    step={1}
                    value={mfgCommRebatePct}
                    onChange={(e) => setMfgCommRebatePct(Number(e.target.value))}
                    className="rx-slider"
                  />
                </div>

                {/* Payer Channel Mix (Flat hairline divider — no nested card box) */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">Payer Channel Mix (100% Total)</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      Commercial: {commercialMixPct.toFixed(0)}%
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <label htmlFor="mfg-340b-mix" className="text-slate-600">
                        340B / Medicaid Share (Net {formatCurrency(selectedMed.base340b, unitDecimals)})
                      </label>
                      <span className="font-mono font-semibold text-rose-700 tabular-nums">
                        {mfg340bMixPct.toFixed(0)}%
                      </span>
                    </div>
                    <input
                      id="mfg-340b-mix"
                      type="range"
                      min={0}
                      max={60}
                      step={1}
                      value={mfg340bMixPct}
                      onChange={(e) => {
                        const next340b = Number(e.target.value);
                        setMfg340bMixPct(next340b);
                        if (next340b + mfgFederalMixPct > 100) {
                          setMfgFederalMixPct(100 - next340b);
                        }
                      }}
                      className="rx-slider"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <label htmlFor="mfg-fed-mix" className="text-slate-600">
                        Medicare / Federal Share (Net {formatCurrency(selectedMed.stakeholderDefaults.manufacturer.federalNetPriceUnit, unitDecimals)})
                      </label>
                      <span className="font-mono font-semibold text-teal-800 tabular-nums">
                        {mfgFederalMixPct.toFixed(0)}%
                      </span>
                    </div>
                    <input
                      id="mfg-fed-mix"
                      type="range"
                      min={0}
                      max={Math.max(0, 100 - mfg340bMixPct)}
                      step={1}
                      value={mfgFederalMixPct}
                      onChange={(e) => setMfgFederalMixPct(Number(e.target.value))}
                      className="rx-slider"
                    />
                  </div>
                </div>

                {/* Capital, SG&A, Volume, Erosion */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="mfg-capex" className="block text-xs font-medium text-slate-700 mb-1">
                      Upfront R&amp;D / Plant CapEx ($M)
                    </label>
                    <input
                      id="mfg-capex"
                      type="number"
                      min={0}
                      max={2500}
                      step={5}
                      value={mfgCapexM}
                      onChange={(e) => setMfgCapexM(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="mfg-sga" className="block text-xs font-medium text-slate-700 mb-1">
                      Annual Fixed SG&amp;A ($M/yr)
                    </label>
                    <input
                      id="mfg-sga"
                      type="number"
                      min={0}
                      max={500}
                      step={1}
                      value={mfgSgaM}
                      onChange={(e) => setMfgSgaM(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="mfg-vol" className="block text-xs font-medium text-slate-700 mb-1">
                      Annual Demand (Millions {selectedMed.unitLabel}s)
                    </label>
                    <input
                      id="mfg-vol"
                      type="number"
                      min={0.05}
                      max={2000}
                      step={selectedMed.baseWac > 100 ? 0.05 : 5}
                      value={roundHalfUp(mfgAnnualUnitsM, 3)}
                      onChange={(e) => setMfgAnnualUnitsM(Math.max(0.01, Number(e.target.value) || 0.01))}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="mfg-erosion" className="block text-xs font-medium text-slate-700 mb-1">
                      Annual Net Price Erosion (%/yr)
                    </label>
                    <input
                      id="mfg-erosion"
                      type="number"
                      min={-10}
                      max={35}
                      step={0.5}
                      value={mfgErosionPct}
                      onChange={(e) => setMfgErosionPct(Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* Right 7 cols: GTN Unit Bridge + 5-Year DCF Trajectory */}
              <div className="lg:col-span-7 p-5 bg-white border border-slate-200 rounded-lg flex flex-col justify-between gap-5">
                {/* Chart A: Gross-to-Net Per Unit Bridge */}
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Gross-to-Net (GTN) Unit Realization vs. Unit COGS
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Per {selectedMed.unitLabel} · Deductions: Wholesaler (-{formatCurrency(mfgResult.wholesalerDeductionUnit, unitDecimals)}), Commercial Rebates (-{formatCurrency(mfgResult.commercialRebateDeductionUnit, unitDecimals)}), 340B/Medicaid (-{formatCurrency(mfgResult.statutory340bDeductionUnit, unitDecimals)}), Federal (-{formatCurrency(mfgResult.federalMedicareDeductionUnit, unitDecimals)})
                  </p>
                  <div className="w-full h-[165px] mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={mfgGtnChartData} margin={{ top: 8, right: 12, left: 6, bottom: 2 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#475569' }} stroke="#CBD5E1" />
                        <YAxis
                          width={64}
                          tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                          tickFormatter={(v) => formatCurrency(Number(v), unitDecimals > 2 ? 3 : 0)}
                          stroke="#CBD5E1"
                        />
                        <Tooltip
                          formatter={(val: unknown) => [formatCurrency(Number(val ?? 0), unitDecimals), 'Per Unit']}
                          contentStyle={{
                            borderRadius: '6px',
                            borderColor: '#CBD5E1',
                            fontSize: '12px',
                            fontFamily: 'IBM Plex Mono',
                          }}
                        />
                        <ReferenceLine y={0} stroke="#94A3B8" />
                        <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false}>
                          {mfgGtnChartData.map((entry) => (
                            <Cell key={entry.stage} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart B: 5-Year Cumulative Discounted Cash Flow & Payback Curve */}
                <div className="border-t border-slate-200 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        5-Year Cumulative Cash Flow &amp; Discounted NPV Trajectory ($M)
                      </h3>
                      <p className="text-xs text-slate-500">
                        WACC {mfgWaccPct.toFixed(1)}% · Net Price Erosion -{mfgErosionPct.toFixed(1)}%/yr · 5-Yr ROI {formatSignedPct(mfgResult.roi5YrPct, 0)}
                      </p>
                    </div>
                  </div>

                  <div className="w-full h-[185px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={mfgCashFlowChartData} margin={{ top: 8, right: 12, left: 6, bottom: 2 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} stroke="#CBD5E1" />
                        <YAxis
                          width={64}
                          tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono' }}
                          tickFormatter={(v) => `$${Number(v).toFixed(0)}M`}
                          stroke="#CBD5E1"
                        />
                        <ReferenceLine y={0} stroke="#0F172A" strokeDasharray="4 3" />
                        <Tooltip
                          formatter={(val: unknown, name: unknown) => [
                            `$${Number(val ?? 0).toFixed(2)}M`,
                            String(name ?? ''),
                          ]}
                          contentStyle={{
                            borderRadius: '6px',
                            borderColor: '#CBD5E1',
                            fontSize: '12px',
                            fontFamily: 'IBM Plex Mono',
                          }}
                        />
                        <Bar
                          dataKey="annualCfM"
                          name="Annual Cash Flow ($M)"
                          fill="#CBD5E1"
                          radius={[3, 3, 0, 0]}
                          maxBarSize={36}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="cumUndiscM"
                          name="Cumulative Cash Flow ($M)"
                          stroke="#1D4ED8"
                          strokeWidth={2.2}
                          strokeDasharray="6 3"
                          dot={{ r: 3 }}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="cumDiscM"
                          name="Cumulative Discounted NPV ($M)"
                          stroke="#0F766E"
                          strokeWidth={2.6}
                          dot={{ r: 3.5 }}
                          isAnimationActive={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
