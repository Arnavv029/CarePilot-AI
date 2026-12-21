import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Info,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
} from "lucide-react";
import { api } from "../services/api";

const INSURANCE_TYPES = [
  "All",
  "Family Floater",
  "Individual",
  "Senior Citizen",
  "High Coverage",
];

const COVERAGE_TIERS = [
  { label: "All Coverage Amounts", value: "All" },
  { label: "₹5 Lakh and above", value: "500000" },
  { label: "₹10 Lakh and above", value: "1000000" },
  { label: "₹25 Lakh and above", value: "2500000" },
];

const SIMPLE_INSURANCE_TERMS = [
  {
    term: "Sum Insured (Coverage Amount)",
    meaning:
      "The maximum total amount the insurance company will pay for your hospital bills in one policy year.",
  },
  {
    term: "Waiting Period",
    meaning:
      "Time you must wait after buying a policy before claiming certain illnesses (usually 30 days initial, 24 months specific ailments, up to 36 months for pre-existing diseases per IRDAI rules).",
  },
  {
    term: "Room Rent Limit",
    meaning:
      "The daily limit on hospital room charges. Plans with 'No room rent capping' let you pick a single private room without extra percentage deductions on your overall bill.",
  },
  {
    term: "Co-Payment (Co-Pay)",
    meaning:
      "A fixed percentage of the approved claim bill you pay from your pocket. 0% co-payment means the insurer covers the full admissible amount up to Sum Insured.",
  },
  {
    term: "Cashless Network Hospital",
    meaning:
      "Empanelled hospitals where the insurer settles approved medical bills directly with the hospital instead of you paying everything upfront.",
  },
];

function InsurerLogo({ src, name, size = "md" }) {
  const [failed, setFailed] = useState(false);
  const box =
    size === "lg"
      ? "h-16 w-24 rounded-xl p-2"
      : size === "sm"
      ? "h-10 w-14 rounded-lg p-1"
      : "h-12 w-16 rounded-xl p-1.5";

  if (!src || failed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center border border-slate-200 bg-white text-[10px] font-bold text-[#0C546E] ${box}`}
      >
        INSURER
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-slate-200 bg-white ${box}`}
    >
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className="h-full w-full object-contain"
      />
    </div>
  );
}

export default function InsuranceView({ user }) {
  // Tabs: "browse" | "finder" | "compare" | "details"
  const [viewMode, setViewMode] = useState("browse");

  // Catalogue & Filters state
  const [companies, setCompanies] = useState([]);
  const [allPlans, setAllPlans] = useState([]);
  const [plans, setPlans] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [disclaimer, setDisclaimer] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState("All");
  const [selectedCoverage, setSelectedCoverage] = useState("All");
  const [selectedCompany, setSelectedCompany] = useState("All");

  // Compare state (up to 3 plans)
  const [compareIds, setCompareIds] = useState([]);
  const [compareResult, setCompareResult] = useState(null);
  const [compareLoading, setCompareLoading] = useState(false);

  // Plan Details & Network City state
  const [detailPlan, setDetailPlan] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [networkCity, setNetworkCity] = useState("Bhopal");

  // Find Insurance for Me Questionnaire state
  const [finderForm, setFinderForm] = useState({
    age: user?.profile?.age ? String(user.profile.age) : "",
    state: "Madhya Pradesh",
    city:
      user?.profile?.city && user.profile.city.toLowerCase() !== "bengaluru"
        ? user.profile.city
        : "Bhopal",
    family_members: "1",
    who_needs_insurance: "self",
    annual_budget: "15000",
    desired_coverage: "1000000",
    has_existing_insurance: "no",
    has_pre_existing_conditions: "no",
    pre_existing_details: "",
    consent_given: false,
  });
  const [findingPlans, setFindingPlans] = useState(false);
  const [matchResult, setMatchResult] = useState(null);
  const [finderError, setFinderError] = useState("");

  useEffect(() => {
    api
      .listInsuranceCompanies()
      .then((list) => setCompanies(Array.isArray(list) ? list : []))
      .catch(() => {});
    api
      .listInsurancePlans()
      .then((res) => {
        if (Array.isArray(res?.plans)) setAllPlans(res.plans);
      })
      .catch(() => {});
  }, []);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await api.listInsurancePlans({
        q: searchQuery.trim(),
        type: selectedType,
        min_coverage: selectedCoverage,
        company: selectedCompany,
      });
      setPlans(res?.plans || []);
      setTotalCount(res?.total_count || 0);
      if (res?.disclaimer) setDisclaimer(res.disclaimer);
    } catch (err) {
      setErrorMsg(
        err.message || "Could not load health insurance plans right now."
      );
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedType, selectedCoverage, selectedCompany]);

  useEffect(() => {
    const t = setTimeout(() => loadPlans(), 200);
    return () => clearTimeout(t);
  }, [loadPlans]);

  const handleOpenDetails = async (slugOrId) => {
    setViewMode("details");
    setDetailLoading(true);
    setErrorMsg("");
    try {
      const data = await api.getInsurancePlanDetail(slugOrId, networkCity);
      setDetailPlan(data);
    } catch (err) {
      setErrorMsg(err.message || "Failed to load plan details.");
      setViewMode("browse");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleChangeNetworkCity = async (nextCity) => {
    setNetworkCity(nextCity);
    if (!detailPlan?.slug) return;
    try {
      const res = await api.getInsuranceNetworkHospitals(detailPlan.slug, nextCity);
      setDetailPlan((prev) =>
        prev ? { ...prev, network_hospitals: res?.hospitals || [] } : prev
      );
    } catch {
      // Keep existing list on network hiccup
    }
  };

  const handleToggleCompare = (planId) => {
    setCompareIds((prev) => {
      if (prev.includes(planId)) return prev.filter((id) => id !== planId);
      if (prev.length >= 3) return prev;
      return [...prev, planId];
    });
  };

  const handleRunComparison = useCallback(async (idsOverride = null) => {
    const ids = idsOverride || compareIds;
    if (ids.length < 2) return;
    setViewMode("compare");
    setCompareLoading(true);
    setErrorMsg("");
    try {
      const res = await api.compareInsurancePlans(ids);
      setCompareResult(res);
    } catch (err) {
      setErrorMsg(err.message || "Could not compare selected plans.");
    } finally {
      setCompareLoading(false);
    }
  }, [compareIds]);

  const handleFindInsurance = async (e) => {
    e.preventDefault();
    setFinderError("");

    if (
      finderForm.has_pre_existing_conditions === "yes" &&
      !finderForm.consent_given
    ) {
      setFinderError(
        "Please tick the consent box before submitting pre-existing health condition details."
      );
      return;
    }

    setFindingPlans(true);
    try {
      const res = await api.findInsurancePlans({
        ...finderForm,
        age: finderForm.age !== "" ? Number(finderForm.age) : null,
        family_members: Number(finderForm.family_members || 1),
        annual_budget:
          finderForm.annual_budget !== ""
            ? Number(finderForm.annual_budget)
            : null,
        desired_coverage:
          finderForm.desired_coverage !== ""
            ? Number(finderForm.desired_coverage)
            : null,
      });
      setMatchResult(res);
    } catch (err) {
      setFinderError(
        err.message || "Could not match plans. Please check your inputs."
      );
    } finally {
      setFindingPlans(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F8FAFC] p-5 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Simple Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">
              Health Insurance Guide & Plan Compare
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Explore health insurance plans from verified insurers, understand
              key terms simply, compare up to 3 plans, and check network
              hospitals.
            </p>
          </div>

          {viewMode === "details" && (
            <button
              type="button"
              onClick={() => setViewMode("browse")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Plans
            </button>
          )}
        </div>

        {/* Simple Top Tab Bar */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setViewMode("browse")}
            className={`rounded-xl border px-4 py-3.5 text-left transition ${
              viewMode === "browse" || viewMode === "details"
                ? "border-[#0C546E] bg-[#0C546E] text-white"
                : "border-slate-200 bg-white text-slate-800 hover:border-[#0C546E]/50"
            }`}
          >
            <div className="text-sm font-bold">Browse Insurance Plans</div>
            <div
              className={`mt-0.5 text-xs ${
                viewMode === "browse" || viewMode === "details"
                  ? "text-sky-100"
                  : "text-slate-500"
              }`}
            >
              Explore {totalCount} plans from {companies.length || 4} insurers
            </div>
          </button>

          <button
            type="button"
            onClick={() => setViewMode("finder")}
            className={`rounded-xl border px-4 py-3.5 text-left transition ${
              viewMode === "finder"
                ? "border-[#0C546E] bg-[#0C546E] text-white"
                : "border-slate-200 bg-white text-slate-800 hover:border-[#0C546E]/50"
            }`}
          >
            <div className="flex items-center gap-1.5 text-sm font-bold">
              <Sparkles className="h-4 w-4" />
              Find Insurance for Me
            </div>
            <div
              className={`mt-0.5 text-xs ${
                viewMode === "finder" ? "text-sky-100" : "text-slate-500"
              }`}
            >
              Match plans to your family & budget
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (compareIds.length >= 2) handleRunComparison();
              else setViewMode("compare");
            }}
            className={`rounded-xl border px-4 py-3.5 text-left transition ${
              viewMode === "compare"
                ? "border-[#0C546E] bg-[#0C546E] text-white"
                : "border-slate-200 bg-white text-slate-800 hover:border-[#0C546E]/50"
            }`}
          >
            <div className="flex items-center gap-1.5 text-sm font-bold">
              <Scale className="h-4 w-4" />
              Compare Plans ({compareIds.length}/3)
            </div>
            <div
              className={`mt-0.5 text-xs ${
                viewMode === "compare" ? "text-sky-100" : "text-slate-500"
              }`}
            >
              Side-by-side differences & benefits
            </div>
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* ============================================================ */}
        {/* A. BROWSE & FILTER INSURANCE PLANS                           */}
        {/* ============================================================ */}
        {viewMode === "browse" && (
          <div className="space-y-5">
            {/* Clickable Insurance Companies Strip */}
            {companies.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-600">
                  Browse by Insurance Company
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  <button
                    type="button"
                    onClick={() => setSelectedCompany("All")}
                    className={`flex items-center justify-center rounded-xl border px-3 py-3 text-xs font-bold transition ${
                      selectedCompany === "All"
                        ? "border-[#0C546E] bg-[#F0F7FA] text-[#0C546E]"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    All Insurers ({allPlans.length || totalCount})
                  </button>
                  {companies.map((c) => {
                    const active = selectedCompany === c.slug;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          setSelectedCompany(active ? "All" : c.slug)
                        }
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                          active
                            ? "border-[#0C546E] bg-[#F0F7FA] ring-1 ring-[#0C546E]/30"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <InsurerLogo
                          src={c.logo_url}
                          name={c.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-900">
                            {c.name.split(" Insurance")[0].split(" General")[0]}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            View plans
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Search & Filters */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                <div className="relative lg:col-span-5">
                  <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search plan or company (e.g., Optima, ReAssure, Star)..."
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] py-2.5 pl-10 pr-3 text-xs text-slate-900 focus:border-[#0C546E] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={selectedType}
                    onChange={(e) => setSelectedType(e.target.value)}
                    aria-label="Filter by insurance type"
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs text-slate-800"
                  >
                    {INSURANCE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t === "All" ? "Type: All" : t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={selectedCoverage}
                    onChange={(e) => setSelectedCoverage(e.target.value)}
                    aria-label="Filter by coverage amount"
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs text-slate-800"
                  >
                    {COVERAGE_TIERS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <select
                    value={selectedCompany}
                    onChange={(e) => setSelectedCompany(e.target.value)}
                    aria-label="Filter by insurance company"
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs text-slate-800"
                  >
                    <option value="All">Company: All Insurers</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Sticky Compare Bar when 1-3 plans selected */}
            {compareIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBE3EC] bg-[#F0F7FA] px-4 py-3 text-xs">
                <div className="font-semibold text-slate-900">
                  {compareIds.length} plan(s) selected for comparison (pick up
                  to 3 plans)
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCompareIds([])}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={compareIds.length < 2}
                    onClick={handleRunComparison}
                    className="rounded-lg bg-[#0C546E] px-4 py-1.5 font-semibold text-white hover:bg-[#094358] disabled:bg-slate-300"
                  >
                    Compare Selected ({compareIds.length})
                  </button>
                </div>
              </div>
            )}

            {/* Loading / Empty / Plans Grid */}
            {loading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                  />
                ))}
              </div>
            ) : plans.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <h3 className="text-sm font-bold text-slate-900">
                  No insurance plans match your filters
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedType("All");
                    setSelectedCoverage("All");
                    setSelectedCompany("All");
                  }}
                  className="mt-4 rounded-xl bg-[#0C546E] px-4 py-2 text-xs font-semibold text-white"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {plans.map((plan) => {
                  const isPicked = compareIds.includes(plan.id);
                  const maxCompareReached = !isPicked && compareIds.length >= 3;
                  return (
                    <div
                      key={plan.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-[#0C546E]/50"
                    >
                      <div>
                        <div className="flex items-start gap-3.5">
                          <InsurerLogo
                            src={plan.company_logo}
                            name={plan.company_name}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-md bg-[#F0F7FA] px-2 py-0.5 text-[11px] font-semibold text-[#0C546E]">
                                {plan.insurance_type}
                              </span>
                              <span className="text-xs font-bold text-emerald-700">
                                {plan.coverage_display}
                              </span>
                            </div>
                            <h3
                              onClick={() => handleOpenDetails(plan.slug)}
                              className="mt-1.5 cursor-pointer text-base font-bold text-slate-950 hover:text-[#0C546E]"
                            >
                              {plan.plan_name}
                            </h3>
                            <p className="text-[11px] font-medium text-slate-500">
                              {plan.company_name}
                            </p>
                          </div>
                        </div>

                        <p className="mt-3 text-xs leading-relaxed text-slate-600">
                          {plan.short_description}
                        </p>

                        <div className="mt-3 space-y-1.5 rounded-xl bg-[#FAFBFD] p-3 text-xs">
                          <div>
                            <span className="font-semibold text-slate-800">
                              Premium Info:{" "}
                            </span>
                            <span className="text-slate-600">
                              {plan.premium_info}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold text-slate-800">
                              Room Rent:{" "}
                            </span>
                            <span className="text-slate-600">
                              {plan.room_rent_limits}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold text-slate-800">
                              Waiting Period:{" "}
                            </span>
                            <span className="text-slate-600">
                              {plan.waiting_period_summary}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(plan.slug)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0C546E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094358]"
                        >
                          View Plan Details
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={maxCompareReached}
                          onClick={() => handleToggleCompare(plan.id)}
                          className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                            isPicked
                              ? "border-[#0C546E] bg-[#F0F7FA] text-[#0C546E]"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                          }`}
                        >
                          {isPicked ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              In Compare
                            </>
                          ) : (
                            "+ Compare"
                          )}
                        </button>

                        <a
                          href={plan.purchase_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Buy Plan
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* B. FIND INSURANCE FOR ME                                     */}
        {/* ============================================================ */}
        {viewMode === "finder" && (
          <div className="space-y-6">
            <form
              onSubmit={handleFindInsurance}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5"
            >
              <div>
                <h2 className="text-xl font-bold text-slate-950">
                  Find Health Insurance for Me
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Answer these simple questions so we can match plans cleanly
                  and explain why each plan fits you.
                </p>
              </div>

              {finderError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                  <AlertCircle className="h-4 w-4 text-rose-600" />
                  <span>{finderError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Your Age (or Eldest Member)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={finderForm.age}
                    onChange={(e) =>
                      setFinderForm({ ...finderForm, age: e.target.value })
                    }
                    placeholder="e.g., 32 or 65"
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Who Needs Insurance?
                  </label>
                  <select
                    value={finderForm.who_needs_insurance}
                    onChange={(e) =>
                      setFinderForm({
                        ...finderForm,
                        who_needs_insurance: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  >
                    <option value="self">Self (Individual)</option>
                    <option value="family">Family (Self + Spouse / Kids)</option>
                    <option value="parents">Parents / Senior Citizens</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Number of Family Members
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="15"
                    value={finderForm.family_members}
                    onChange={(e) =>
                      setFinderForm({
                        ...finderForm,
                        family_members: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    State & City
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={finderForm.state}
                      onChange={(e) =>
                        setFinderForm({ ...finderForm, state: e.target.value })
                      }
                      placeholder="State"
                      className="rounded-xl border border-slate-200 bg-[#FAFBFD] px-2.5 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={finderForm.city}
                      onChange={(e) =>
                        setFinderForm({ ...finderForm, city: e.target.value })
                      }
                      placeholder="City"
                      className="rounded-xl border border-slate-200 bg-[#FAFBFD] px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Yearly Budget (₹) — Indicative
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={finderForm.annual_budget}
                    onChange={(e) =>
                      setFinderForm({
                        ...finderForm,
                        annual_budget: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Desired Coverage Amount
                  </label>
                  <select
                    value={finderForm.desired_coverage}
                    onChange={(e) =>
                      setFinderForm({
                        ...finderForm,
                        desired_coverage: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  >
                    <option value="500000">₹5,00,000 (5 Lakh)</option>
                    <option value="1000000">₹10,00,000 (10 Lakh)</option>
                    <option value="1500000">₹15,00,000 (15 Lakh)</option>
                    <option value="2500000">₹25,00,000 (25 Lakh)</option>
                    <option value="5000000">₹50,00,000 (50 Lakh)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Existing Health Insurance?
                  </label>
                  <select
                    value={finderForm.has_existing_insurance}
                    onChange={(e) =>
                      setFinderForm({
                        ...finderForm,
                        has_existing_insurance: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  >
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Pre-Existing Medical Conditions?
                  </label>
                  <select
                    value={finderForm.has_pre_existing_conditions}
                    onChange={(e) =>
                      setFinderForm({
                        ...finderForm,
                        has_pre_existing_conditions: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  >
                    <option value="no">No / Skip</option>
                    <option value="yes">Yes (e.g., Diabetes, BP)</option>
                  </select>
                </div>
              </div>

              {finderForm.has_pre_existing_conditions === "yes" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Brief Condition Name (Optional, helps highlight waiting
                    periods)
                  </label>
                  <input
                    type="text"
                    value={finderForm.pre_existing_details}
                    onChange={(e) =>
                      setFinderForm({
                        ...finderForm,
                        pre_existing_details: e.target.value,
                      })
                    }
                    placeholder="e.g., Mild Hypertension or Type 2 Diabetes"
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                </div>
              )}

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#CBE3EC] bg-[#F0F7FA] p-3.5 text-xs text-slate-800">
                <input
                  type="checkbox"
                  checked={finderForm.consent_given}
                  onChange={(e) =>
                    setFinderForm({
                      ...finderForm,
                      consent_given: e.target.checked,
                    })
                  }
                  className="mt-0.5 rounded border-slate-300 text-[#0C546E]"
                />
                <span>
                  <strong>Consent:</strong> I allow CarePilot AI to match
                  plans using the details entered above. I understand CarePilot
                  AI does not sell insurance and final quotes & underwriting are
                  decided by the insurer.
                </span>
              </label>

              <button
                type="submit"
                disabled={findingPlans}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0C546E] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#094358] disabled:opacity-60"
              >
                <UserCheck className="h-4 w-4" />
                {findingPlans ? "Matching Plans..." : "Find Matching Plans"}
              </button>
            </form>

            {/* Matching Results */}
            {matchResult && (
              <div className="space-y-4">
                {(matchResult.matches || []).map((m) => (
                  <div
                    key={m.plan_id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5">
                        <InsurerLogo
                          src={m.company_logo}
                          name={m.company_name}
                          size="sm"
                        />
                        <div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              m.match_status === "Strong Match"
                                ? "bg-emerald-100 text-emerald-800"
                                : m.match_status.startsWith("Good")
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {m.match_status}
                          </span>
                          <h3 className="mt-1.5 text-base font-bold text-slate-950">
                            {m.plan_name}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {m.company_name} • {m.coverage_display}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(m.slug)}
                          className="rounded-xl bg-[#0C546E] px-3.5 py-2 text-xs font-semibold text-white"
                        >
                          Plan Details
                        </button>
                        <a
                          href={m.purchase_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Buy This Plan
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>

                    {m.match_reasons?.length > 0 && (
                      <div className="rounded-xl bg-[#FAFBFD] p-3 text-xs">
                        <div className="font-semibold text-slate-800">
                          Why this fits your requirements:
                        </div>
                        <ul className="mt-1 space-y-1 text-slate-600">
                          {m.match_reasons.map((r, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span>{r}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {m.caution_notes?.length > 0 && (
                      <div className="rounded-xl bg-amber-50/70 p-3 text-xs text-amber-900">
                        <strong>Things to check carefully:</strong>
                        <ul className="mt-1 list-disc pl-4">
                          {m.caution_notes.map((c, i) => (
                            <li key={i}>{c}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {m.failed_conditions?.length > 0 && (
                      <div className="rounded-xl bg-rose-50/70 p-3 text-xs text-rose-900">
                        <strong>Does not match:</strong>{" "}
                        {m.failed_conditions.join(" • ")}
                      </div>
                    )}

                    {m.network_hospital_count > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Accepted at {m.network_hospital_count} local hospitals (e.g.,{" "}
                        {m.network_hospitals_preview
                          .map((h) => h.name)
                          .join(", ")}
                        )
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* C. COMPARE UP TO 3 PLANS                                     */}
        {/* ============================================================ */}
        {viewMode === "compare" && (
          <div className="space-y-5">
            {/* Built-in Plan Picker so users can select or change plans right here */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-950">
                    Select 2 or 3 Plans to Compare ({compareIds.length}/3)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tap any plans below to add or remove them from the
                    comparison table.
                  </p>
                </div>
                <div className="flex gap-2">
                  {compareIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCompareIds([]);
                        setCompareResult(null);
                      }}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={compareIds.length < 2}
                    onClick={() => handleRunComparison()}
                    className="rounded-lg bg-[#0C546E] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#094358] disabled:bg-slate-300"
                  >
                    Compare Selected
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(allPlans.length > 0 ? allPlans : plans).map((p) => {
                  const checked = compareIds.includes(p.id);
                  const disabled = !checked && compareIds.length >= 3;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        const next = checked
                          ? compareIds.filter((id) => id !== p.id)
                          : [...compareIds, p.id];
                        setCompareIds(next);
                        if (next.length >= 2) handleRunComparison(next);
                        else setCompareResult(null);
                      }}
                      className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left text-xs transition ${
                        checked
                          ? "border-[#0C546E] bg-[#F0F7FA] text-slate-950"
                          : "border-slate-200 bg-[#FAFBFD] text-slate-700 hover:border-slate-300 disabled:opacity-40"
                      }`}
                    >
                      <InsurerLogo
                        src={p.company_logo}
                        name={p.company_name}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold">{p.plan_name}</div>
                        <div className="truncate text-[10px] text-slate-500">
                          {p.company_name} • {p.coverage_display}
                        </div>
                      </div>
                      {checked && <Check className="h-4 w-4 shrink-0 text-[#0C546E]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {compareIds.length < 2 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                Select at least <strong>2 plans</strong> above to view a
                side-by-side comparison of premiums, waiting periods, room rent
                rules, benefits & exclusions.
              </div>
            ) : compareLoading || !compareResult ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                Preparing side-by-side comparison...
              </div>
            ) : (
              <>
                {compareResult.key_differences?.length > 0 && (
                  <div className="rounded-2xl border border-[#CBE3EC] bg-[#F0F7FA] p-5">
                    <h3 className="text-sm font-bold text-slate-950">
                      Key Differences to Help You Choose
                    </h3>
                    <ul className="mt-2 space-y-1 text-xs text-slate-700">
                      {compareResult.key_differences.map((d, i) => (
                        <li key={i}>• {d}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#FAFBFD]">
                        <th className="w-44 px-4 py-4 font-bold text-slate-700">
                          Feature
                        </th>
                        {compareResult.plans.map((p) => (
                          <th key={p.id} className="px-4 py-4 align-top">
                            <div className="flex items-center gap-2.5">
                              <InsurerLogo
                                src={p.company_logo}
                                name={p.company_name}
                                size="sm"
                              />
                              <div>
                                <div className="text-sm font-bold text-slate-950">
                                  {p.plan_name}
                                </div>
                                <div className="text-[11px] font-medium text-slate-500">
                                  {p.company_name}
                                </div>
                              </div>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[
                        { label: "Coverage Amount", key: "coverage_display" },
                        { label: "Premium Info (Indicative)", key: "premium_info" },
                        { label: "Hospital Network", key: "hospital_network" },
                        { label: "Waiting Periods", key: "waiting_period" },
                        { label: "Room Rent Limits", key: "room_rent_limits" },
                        {
                          label: "Pre-Existing Disease Coverage",
                          key: "pre_existing_disease_coverage",
                        },
                        { label: "Co-Payment", key: "co_payment_info" },
                      ].map((row) => (
                        <tr key={row.key}>
                          <td className="px-4 py-3 font-semibold text-slate-700">
                            {row.label}
                          </td>
                          {compareResult.plans.map((p) => (
                            <td
                              key={p.id}
                              className="px-4 py-3 align-top text-slate-700"
                            >
                              {p[row.key]}
                            </td>
                          ))}
                        </tr>
                      ))}

                      <tr>
                        <td className="px-4 py-3 font-semibold text-slate-700">
                          Major Benefits
                        </td>
                        {compareResult.plans.map((p) => (
                          <td key={p.id} className="px-4 py-3 align-top">
                            <ul className="list-disc space-y-1 pl-4 text-slate-600">
                              {(p.benefits || []).map((b, i) => (
                                <li key={i}>{b}</li>
                              ))}
                            </ul>
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <td className="px-4 py-3 font-semibold text-slate-700">
                          Key Exclusions
                        </td>
                        {compareResult.plans.map((p) => (
                          <td key={p.id} className="px-4 py-3 align-top">
                            <ul className="list-disc space-y-1 pl-4 text-slate-500">
                              {(p.exclusions || []).map((ex, i) => (
                                <li key={i}>{ex}</li>
                              ))}
                            </ul>
                          </td>
                        ))}
                      </tr>

                      <tr className="bg-[#FAFBFD]">
                        <td className="px-4 py-3 font-semibold text-slate-700">
                          Official Website
                        </td>
                        {compareResult.plans.map((p) => (
                          <td key={p.id} className="px-4 py-3">
                            <a
                              href={p.purchase_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C546E] px-4 py-2 font-semibold text-white hover:bg-[#094358]"
                            >
                              Buy This Plan
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* D. PLAN DETAILS PAGE (+ SIMPLE TERMS & NETWORK HOSPITALS)    */}
        {/* ============================================================ */}
        {viewMode === "details" && (
          <div>
            {detailLoading || !detailPlan ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                Loading full insurance plan details...
              </div>
            ) : (
              <div className="space-y-5">
                {/* Summary Header */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="flex items-start gap-4">
                      <InsurerLogo
                        src={detailPlan.company?.logo_url}
                        name={detailPlan.company?.name}
                        size="lg"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="rounded-md bg-[#F0F7FA] px-2.5 py-0.5 font-semibold text-[#0C546E]">
                            {detailPlan.insurance_type}
                          </span>
                          <span className="text-slate-500">
                            {detailPlan.company?.irdai_registration_info}
                          </span>
                        </div>
                        <h2 className="mt-1.5 text-2xl font-bold text-slate-950">
                          {detailPlan.plan_name}
                        </h2>
                        <p className="text-xs font-medium text-slate-500">
                          {detailPlan.company?.name} • Sum Insured:{" "}
                          <strong className="text-emerald-700">
                            {detailPlan.coverage_display}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <a
                        href={detailPlan.purchase_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0C546E] px-6 py-3 text-xs font-semibold text-white hover:bg-[#094358]"
                      >
                        Buy This Plan on Official Site
                        <ExternalLink className="h-4 w-4" />
                      </a>
                      <span className="text-center text-[11px] text-slate-500">
                        Opens {detailPlan.company?.name} website
                      </span>
                    </div>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-slate-700">
                    {detailPlan.description}
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-[#FAFBFD] p-3.5 text-xs">
                      <div className="text-slate-500">
                        Premium Information (Indicative)
                      </div>
                      <div className="mt-1 font-semibold text-slate-900">
                        {detailPlan.premium_info}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAFBFD] p-3.5 text-xs">
                      <div className="text-slate-500">Room Rent Policy</div>
                      <div className="mt-1 font-semibold text-slate-900">
                        {detailPlan.room_rent_limits}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAFBFD] p-3.5 text-xs">
                      <div className="text-slate-500">Co-Payment</div>
                      <div className="mt-1 font-semibold text-slate-900">
                        {detailPlan.co_payment_info}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Benefits, Waiting Periods & Exclusions */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-slate-950">
                        Coverage & Main Benefits
                      </h3>
                      <ul className="mt-2.5 space-y-2">
                        {(detailPlan.benefits || []).map((b, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-xs text-slate-700"
                          >
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="border-t border-slate-100 pt-4">
                      <h3 className="text-sm font-bold text-slate-950">
                        Waiting Periods
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">
                        {detailPlan.waiting_period_summary}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        <strong>Pre-Existing Diseases:</strong>{" "}
                        {detailPlan.pre_existing_disease_coverage}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-slate-950">
                        Key Exclusions (Not Covered)
                      </h3>
                      <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-slate-600">
                        {(detailPlan.exclusions || []).map((ex, i) => (
                          <li key={i}>{ex}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="border-t border-slate-100 pt-4">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
                        <FileText className="h-4 w-4 text-[#0C546E]" />
                        How to Claim & Required Documents
                      </h3>
                      <ol className="mt-2 space-y-1.5 text-xs text-slate-700">
                        {(detailPlan.claim_procedure || []).map((step, i) => (
                          <li key={i}>
                            <strong>{i + 1}.</strong> {step}
                          </li>
                        ))}
                      </ol>
                      <div className="mt-3 rounded-xl bg-[#FAFBFD] p-3 text-xs text-slate-600">
                        <strong>Documents Needed:</strong>{" "}
                        {(detailPlan.required_documents || []).join(" • ")}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Network Hospitals Integration (from CarePilot Hospital Module) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-[#0C546E]" />
                      <div>
                        <h3 className="text-sm font-bold text-slate-950">
                          Network Hospitals Accepting Cashless Care (CarePilot
                          Directory)
                        </h3>
                        <p className="text-xs text-slate-500">
                          {detailPlan.network_hospital_info}
                        </p>
                      </div>
                    </div>

                    <select
                      value={networkCity}
                      onChange={(e) => handleChangeNetworkCity(e.target.value)}
                      aria-label="Filter network hospitals by city"
                      className="rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <option value="Bhopal">City: Bhopal</option>
                      <option value="">All Supported Cities</option>
                    </select>
                  </div>

                  {detailPlan.network_hospitals?.length > 0 ? (
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {detailPlan.network_hospitals.map((h) => (
                        <div
                          key={h.id}
                          className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3.5 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-slate-900">
                              {h.name}
                            </span>
                            <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {h.rating}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500">
                            {h.area}, {h.city} • {h.accreditation}
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px]">
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                              Cashless Supported
                            </span>
                            {h.has_24x7_emergency && (
                              <span className="rounded bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-700">
                                24x7 ER
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">
                      Check the complete hospital locator on the insurer's
                      official website.
                    </p>
                  )}
                </div>

                {/* Simple Insurance Terms Explained for Beginners */}
                <div className="rounded-2xl border border-[#CBE3EC] bg-white p-6">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[#0C546E]" />
                    <h3 className="text-sm font-bold text-slate-950">
                      Complicated Insurance Terms Explained Simply
                    </h3>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {SIMPLE_INSURANCE_TERMS.map((item) => (
                      <div
                        key={item.term}
                        className="rounded-xl bg-[#FAFBFD] p-3.5 text-xs"
                      >
                        <div className="font-bold text-[#0C546E]">
                          {item.term}
                        </div>
                        <p className="mt-1 leading-relaxed text-slate-600">
                          {item.meaning}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span>
                      Official Source:{" "}
                      <a
                        href={detailPlan.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#0C546E] hover:underline"
                      >
                        {detailPlan.source_url}
                      </a>
                    </span>
                    <span>Last verified: {detailPlan.last_verified_at}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
