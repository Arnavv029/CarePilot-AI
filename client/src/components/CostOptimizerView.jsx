import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BadgeDollarSign,
  BookmarkCheck,
  Building2,
  Calculator,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Pill,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "../services/api";

function formatINR(val) {
  return "₹" + Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

export default function CostOptimizerView({ user, onAskAI }) {
  const [subTab, setSubTab] = useState("quotation");

  // Dataset-backed ML Cost Estimator state
  const [catalog, setCatalog] = useState({
    treatments: [],
    cities: ["Bhopal", "Indore", "Jabalpur", "Gwalior", "Delhi", "Mumbai"],
    hospital_types: ["Government", "Trust", "Private"],
    room_categories: ["General Ward", "Semi-Private", "Private", "Deluxe"],
    accreditations: ["NABH", "Entry-Level NABH", "NABL lab tie-up", "Non-accredited"],
    complexities: ["Low", "Moderate", "High", "Critical"],
    genders: ["Female", "Male", "Other/Prefer not to say"],
  });

  const [formParams, setFormParams] = useState({
    treatment_name: "Total Knee Replacement",
    hospital_city:
      user?.profile?.city && user.profile.city.toLowerCase() !== "bengaluru"
        ? user.profile.city
        : "Bhopal",
    hospital_type: "Private",
    room_category: "Semi-Private",
    hospital_accreditation: "NABH",
    case_complexity: "Moderate",
    patient_age: 45,
    gender: "Female",
    comorbidity_count: 0,
    emergency_case: false,
    expected_length_of_stay_days: 3,
    expected_icu_days: 0,
    expected_diagnostic_tests: 3,
    expected_consultations: 3,
    has_insurance: true,
    insurance_coverage_pct: 75,
  });

  const [quotation, setQuotation] = useState(null);
  const [savedQuotations, setSavedQuotations] = useState([]);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  // OOP Insurance Calculator state
  const [calcInput, setCalcInput] = useState({
    procedure_cost: 45000,
    deductible_remaining: 5000,
    coinsurance_rate: 20,
    copay: 1000,
    oop_max_remaining: 150000,
    is_in_network: true,
  });
  const [estimate, setEstimate] = useState(null);

  // Benchmarks state
  const [procedures, setProcedures] = useState([]);
  const [medications, setMedications] = useState([]);
  const [procSearch, setProcSearch] = useState("");
  const [medSearch, setMedSearch] = useState("");

  useEffect(() => {
    api
      .getMLCostCatalog()
      .then((data) => {
        if (data?.treatments?.length > 0) {
          setCatalog(data);
          const defaultT =
            data.treatments.find((t) => t.treatment_name === "Total Knee Replacement") ||
            data.treatments[0];
          setFormParams((prev) => ({
            ...prev,
            treatment_name: defaultT.treatment_name,
            expected_length_of_stay_days: defaultT.default_stay_days,
            expected_icu_days: defaultT.default_icu_days,
            expected_diagnostic_tests: defaultT.default_diagnostic_tests,
            expected_consultations: defaultT.default_consultations,
          }));
        }
      })
      .catch(() => {});

    api
      .listQuotations()
      .then((data) => setSavedQuotations(data || []))
      .catch(() => {});
  }, []);

  const runEstimation = useCallback(async (payload) => {
    setQuoteError("");
    setQuoteLoading(true);
    try {
      const res = await api.predictMLCost(payload);
      setQuotation(res);
    } catch (err) {
      setQuoteError(err.message || "Could not compute cost estimate.");
    } finally {
      setQuoteLoading(false);
    }
  }, []);

  useEffect(() => {
    if (formParams.treatment_name) {
      runEstimation(formParams);
    }
  }, [formParams, runEstimation]);

  useEffect(() => {
    let active = true;
    api
      .estimateCost(calcInput)
      .then((res) => {
        if (active) setEstimate(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [calcInput]);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getProcedures(procSearch, "All"),
      api.getMedications(medSearch),
    ])
      .then(([p, m]) => {
        if (active) {
          setProcedures(p || []);
          setMedications(m || []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [procSearch, medSearch]);

  const handleSelectTreatment = (treatmentName) => {
    const tInfo = catalog.treatments.find((t) => t.treatment_name === treatmentName);
    setFormParams((prev) => ({
      ...prev,
      treatment_name: treatmentName,
      expected_length_of_stay_days: tInfo ? tInfo.default_stay_days : prev.expected_length_of_stay_days,
      expected_icu_days: tInfo ? tInfo.default_icu_days : prev.expected_icu_days,
      expected_diagnostic_tests: tInfo ? tInfo.default_diagnostic_tests : prev.expected_diagnostic_tests,
      expected_consultations: tInfo ? tInfo.default_consultations : prev.expected_consultations,
    }));
  };

  const handleSaveQuotation = async () => {
    if (!quotation) return;
    setSaveMessage("");
    try {
      const saved = await api.saveQuotation({
        treatment_name: quotation.treatment.treatment_name,
        city: quotation.parameters.city,
        hospital_category: quotation.parameters.hospital_type,
        room_category: quotation.parameters.room_category,
        min_total: quotation.summary.min_total,
        typical_total: quotation.summary.typical_total,
        max_total: quotation.summary.max_total,
        confidence_level: quotation.confidence.level,
        data_source: quotation.confidence.data_source,
        breakdown: quotation.breakdown,
      });
      setSavedQuotations((prev) => [saved, ...prev]);
      setSaveMessage("Quotation saved to your dashboard!");
      setTimeout(() => setSaveMessage(""), 2500);
    } catch {
      setSaveMessage("Sign in required to save quotations.");
    }
  };

  const handleDeleteSavedQuote = async (id) => {
    try {
      await api.deleteQuotation(id);
      setSavedQuotations((prev) => prev.filter((q) => q.id !== id));
    } catch {
      // Ignore error
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F8FAFC] p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Editorial Header & Sub-tabs */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 lg:flex-row lg:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              Medical Cost Estimator & Quotation Engine
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Generate itemized expense estimates across 20 procedures by city,
              hospital tier, room category, complexity & stay duration.
            </p>
          </div>
          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
            {[
              { id: "quotation", label: "Cost Quotation", icon: FileSpreadsheet },
              { id: "calculator", label: "Insurance OOP", icon: Calculator },
              { id: "benchmarks", label: "Procedures & Rx", icon: Pill },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    subTab === t.id
                      ? "bg-white text-[#0C546E] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Subtab 1: Dataset-Backed Cost Quotation */}
        {subTab === "quotation" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Controls */}
            <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-4">
              <h3 className="text-sm font-bold text-slate-900">
                Patient & Hospital Parameters
              </h3>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Treatment / Procedure
                </label>
                <select
                  value={formParams.treatment_name}
                  onChange={(e) => handleSelectTreatment(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                >
                  {catalog.treatments.map((t) => (
                    <option key={t.treatment_name} value={t.treatment_name}>
                      [{t.specialty}] {t.treatment_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    City
                  </label>
                  <select
                    value={formParams.hospital_city}
                    onChange={(e) =>
                      setFormParams({ ...formParams, hospital_city: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
                  >
                    {catalog.cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Hospital Category
                  </label>
                  <select
                    value={formParams.hospital_type}
                    onChange={(e) =>
                      setFormParams({ ...formParams, hospital_type: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
                  >
                    {catalog.hospital_types.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Room Category
                  </label>
                  <select
                    value={formParams.room_category}
                    onChange={(e) =>
                      setFormParams({ ...formParams, room_category: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
                  >
                    {catalog.room_categories.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Accreditation
                  </label>
                  <select
                    value={formParams.hospital_accreditation}
                    onChange={(e) =>
                      setFormParams({
                        ...formParams,
                        hospital_accreditation: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
                  >
                    {catalog.accreditations.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Complexity
                  </label>
                  <select
                    value={formParams.case_complexity}
                    onChange={(e) =>
                      setFormParams({
                        ...formParams,
                        case_complexity: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-xs"
                  >
                    {catalog.complexities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Age
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="110"
                    value={formParams.patient_age}
                    onChange={(e) =>
                      setFormParams({
                        ...formParams,
                        patient_age: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Comorbidities
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={formParams.comorbidity_count}
                    onChange={(e) =>
                      setFormParams({
                        ...formParams,
                        comorbidity_count: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Stay Days
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={formParams.expected_length_of_stay_days}
                    onChange={(e) =>
                      setFormParams({
                        ...formParams,
                        expected_length_of_stay_days: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    ICU Days
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={formParams.expected_icu_days}
                    onChange={(e) =>
                      setFormParams({
                        ...formParams,
                        expected_icu_days: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Diagnostic Tests
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={formParams.expected_diagnostic_tests}
                    onChange={(e) =>
                      setFormParams({
                        ...formParams,
                        expected_diagnostic_tests: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Consultations
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={formParams.expected_consultations}
                    onChange={(e) =>
                      setFormParams({
                        ...formParams,
                        expected_consultations: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={formParams.emergency_case}
                  onChange={(e) =>
                    setFormParams({ ...formParams, emergency_case: e.target.checked })
                  }
                  className="rounded border-slate-300 text-teal-700"
                />
                Emergency Admission Case
              </label>

              <div className="space-y-2.5 rounded-xl border border-teal-100 bg-teal-50/50 p-3">
                <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-teal-900">
                  <span>Apply Health Insurance Estimate</span>
                  <input
                    type="checkbox"
                    checked={formParams.has_insurance}
                    onChange={(e) =>
                      setFormParams({
                        ...formParams,
                        has_insurance: e.target.checked,
                      })
                    }
                    className="rounded border-teal-300 text-teal-700"
                  />
                </label>
                {formParams.has_insurance && (
                  <div>
                    <div className="flex justify-between text-[11px] text-teal-800">
                      <span>Expected Coverage</span>
                      <span className="font-bold">
                        {formParams.insurance_coverage_pct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="95"
                      step="5"
                      value={formParams.insurance_coverage_pct}
                      onChange={(e) =>
                        setFormParams({
                          ...formParams,
                          insurance_coverage_pct: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full accent-[#0C546E]"
                    />
                  </div>
                )}
              </div>

              {/* Saved Quotations */}
              {savedQuotations.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <div className="mb-2 text-xs font-bold text-slate-700">
                    Saved Quotations ({savedQuotations.length})
                  </div>
                  <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                    {savedQuotations.map((sq) => (
                      <div
                        key={sq.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-900">
                            {sq.treatment_name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {sq.city} • {sq.hospital_category} •{" "}
                            <strong className="text-teal-700">
                              {formatINR(sq.typical_total)}
                            </strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedQuote(sq.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Delete saved quotation"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Quotation Output */}
            <div className="space-y-5 lg:col-span-8">
              {quoteError && (
                <div className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                  {quoteError}
                </div>
              )}

              {quotation ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                          {quotation.treatment.specialty} •{" "}
                          {quotation.treatment.procedure_code}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                            quotation.confidence.level === "High"
                              ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                              : quotation.confidence.level === "Medium"
                              ? "bg-teal-50 text-teal-800 ring-teal-200"
                              : "bg-amber-50 text-amber-800 ring-amber-200"
                          }`}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          Confidence: {quotation.confidence.level}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">
                        {quotation.treatment.treatment_name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {quotation.treatment.disease} • {quotation.parameters.city} (
                        {quotation.parameters.city_tier}) •{" "}
                        {quotation.parameters.hospital_type} Hospital •{" "}
                        {quotation.parameters.room_category} Room
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleSaveQuotation}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <BookmarkCheck className="h-3.5 w-3.5 text-teal-700" />
                        Save Quote
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAskAI(
                            `For "${quotation.treatment.treatment_name}" (${quotation.treatment.disease}) in ${quotation.parameters.city} at a ${quotation.parameters.hospital_type} hospital (${quotation.parameters.room_category} room), the estimated total cost is ₹${quotation.summary.typical_total} (range ₹${quotation.summary.min_total}–₹${quotation.summary.max_total}). What steps can help reduce out-of-pocket expenses?`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C546E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094358]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Ask AI (EN / हिन्दी)
                      </button>
                    </div>
                  </div>

                  {saveMessage && (
                    <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                      {saveMessage}
                    </div>
                  )}

                  {/* Cost Range Summary Cards */}
                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl bg-[#F0F7FA] p-4 ring-1 ring-teal-200">
                      <div className="text-[11px] font-semibold text-teal-800">
                        Estimated Total Expense
                      </div>
                      <div className="mt-1 text-2xl font-extrabold text-[#0C546E]">
                        {formatINR(quotation.summary.typical_total)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600">
                        Range: {formatINR(quotation.summary.min_total)} –{" "}
                        {formatINR(quotation.summary.max_total)}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
                      <div className="text-[11px] font-semibold text-slate-600">
                        Your Estimated Out-of-Pocket
                      </div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">
                        {formatINR(quotation.summary.estimated_out_of_pocket)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-emerald-700">
                        Insurance est.:{" "}
                        {formatINR(quotation.summary.estimated_insurance_covered)}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-emerald-50/70 p-4 ring-1 ring-emerald-200">
                      <div className="text-[11px] font-semibold text-emerald-800">
                        Gov Hospital General Ward Ref
                      </div>
                      <div className="mt-1 text-2xl font-extrabold text-emerald-900">
                        {formatINR(quotation.summary.government_hospital_reference)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-emerald-700">
                        {quotation.summary.potential_savings_vs_selected > 0
                          ? `Potential savings: ${formatINR(
                              quotation.summary.potential_savings_vs_selected
                            )}`
                          : "Lowest hospital tier benchmark"}
                      </div>
                    </div>
                  </div>

                  {/* Itemized Breakdown Table */}
                  <div className="mt-6">
                    <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Itemized Cost Breakdown {quoteLoading && "(Updating...)"}
                    </h4>
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                          <tr>
                            <th className="px-4 py-2.5">Expense Component</th>
                            <th className="px-4 py-2.5 text-right">Min</th>
                            <th className="px-4 py-2.5 text-right">Estimated</th>
                            <th className="px-4 py-2.5 text-right">Max</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {quotation.breakdown.map((row) => (
                            <tr key={row.item} className="hover:bg-slate-50/60">
                              <td className="px-4 py-2.5 font-medium text-slate-800">
                                {row.item}
                              </td>
                              <td className="px-4 py-2.5 text-right text-slate-500">
                                {formatINR(row.min)}
                              </td>
                              <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                                {formatINR(row.typical)}
                              </td>
                              <td className="px-4 py-2.5 text-right text-slate-500">
                                {formatINR(row.max)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Potential Additional Expenses & Data Source Transparency */}
                  <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-amber-900">
                        <AlertCircle className="h-4 w-4 text-amber-600" />
                        Potential Additional Expenses
                      </div>
                      <ul className="mt-2 space-y-1.5 text-amber-950">
                        {quotation.potential_additional_expenses?.map((note) => (
                          <li key={note} className="flex items-start gap-1.5">
                            <span>•</span>
                            <span>{note}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-slate-800">
                        <Database className="h-4 w-4 text-teal-700" />
                        Data-Source Transparency
                      </div>
                      <p className="mt-2 font-semibold text-teal-800">
                        {quotation.confidence.data_source}
                        {quotation.confidence.official_reference_rate_inr
                          ? ` • Base Package: ${formatINR(
                              quotation.confidence.official_reference_rate_inr
                            )}`
                          : ""}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        {quotation.confidence.rate_status}.{" "}
                        {quotation.confidence.note}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                  Loading treatment cost estimator...
                </div>
              )}
            </div>
          </div>
        )}

        {/* Subtab 2: OOP Calculator */}
        {subTab === "calculator" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
              <h3 className="text-sm font-bold text-slate-900">
                Insurance Claim & Deductible Simulator
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <NumberField
                  label="Procedure Cost (₹)"
                  value={calcInput.procedure_cost}
                  onChange={(v) => setCalcInput({ ...calcInput, procedure_cost: v })}
                />
                <NumberField
                  label="Remaining Deductible (₹)"
                  value={calcInput.deductible_remaining}
                  onChange={(v) =>
                    setCalcInput({ ...calcInput, deductible_remaining: v })
                  }
                />
                <NumberField
                  label="Flat Copay (₹)"
                  value={calcInput.copay}
                  onChange={(v) => setCalcInput({ ...calcInput, copay: v })}
                />
                <NumberField
                  label="Coinsurance (%)"
                  max={100}
                  value={calcInput.coinsurance_rate}
                  onChange={(v) =>
                    setCalcInput({ ...calcInput, coinsurance_rate: v })
                  }
                />
                <NumberField
                  label="Coverage Cap Remaining (₹)"
                  value={calcInput.oop_max_remaining}
                  onChange={(v) =>
                    setCalcInput({ ...calcInput, oop_max_remaining: v })
                  }
                />
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Network Status
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCalcInput({ ...calcInput, is_in_network: true })
                      }
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                        calcInput.is_in_network
                          ? "border-teal-600 bg-teal-50 text-teal-900"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      Cashless Network
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCalcInput({ ...calcInput, is_in_network: false })
                      }
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                        !calcInput.is_in_network
                          ? "border-amber-500 bg-amber-50 text-amber-900"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      Out-of-Network
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
              <h3 className="text-sm font-bold text-slate-900">
                Insurance vs. Patient Share
              </h3>
              {estimate && (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-teal-50 p-4 ring-1 ring-teal-200">
                      <div className="text-xs font-medium text-teal-800">
                        You Pay
                      </div>
                      <div className="mt-1 text-2xl font-extrabold text-[#0C546E]">
                        {formatINR(estimate.estimated_patient_responsibility)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
                      <div className="text-xs font-medium text-slate-600">
                        Insurer Pays
                      </div>
                      <div className="mt-1 text-2xl font-extrabold text-slate-900">
                        {formatINR(estimate.estimated_plan_paid)}
                      </div>
                    </div>
                  </div>
                  <ul className="space-y-2 rounded-xl bg-emerald-50/70 p-4 text-xs text-emerald-950">
                    {estimate.optimization_tips?.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Subtab 3: Procedure & Generic Rx Benchmarks */}
        {subTab === "benchmarks" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Building2 className="h-4 w-4 text-teal-700" />
                  Hospital vs. Standalone Diagnostics
                </h3>
                <div className="relative w-52">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={procSearch}
                    onChange={(e) => setProcSearch(e.target.value)}
                    placeholder="Filter procedures..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs"
                  />
                </div>
              </div>
              {procedures.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold text-teal-700">
                        {p.category} • CPT {p.cpt_code}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">{p.name}</h4>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      Save {formatINR(p.potential_savings)}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-xs">
                    <span className="text-rose-700">
                      Hospital: <strong>{formatINR(p.hospital_avg_cost)}</strong>
                    </span>
                    <span className="text-emerald-700">
                      Standalone:{" "}
                      <strong>{formatINR(p.outpatient_center_avg_cost)}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <BadgeDollarSign className="h-4 w-4 text-teal-700" />
                  Branded vs. Generic Medicine Savings
                </h3>
                <div className="relative w-52">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={medSearch}
                    onChange={(e) => setMedSearch(e.target.value)}
                    placeholder="Filter medicines..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs"
                  />
                </div>
              </div>
              {medications.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {m.drug_class}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">
                        {m.brand_name} →{" "}
                        <span className="text-teal-700">{m.generic_name}</span>
                      </h4>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      Save {formatINR(m.monthly_savings)}/mo
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-600">{m.savings_tip}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function NumberField({ label, value, onChange, max = 10000000 }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-600">
        {label}
      </label>
      <input
        type="number"
        min="0"
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
      />
    </div>
  );
}
