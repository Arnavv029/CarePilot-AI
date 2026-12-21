import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ExternalLink,
  FileText,
  HelpCircle,
  Info,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { api } from "../services/api";

const CATEGORIES = [
  "All",
  "Health Insurance",
  "Financial Assistance",
  "Maternity and Child Healthcare",
  "Senior Citizen Healthcare",
  "Disability Support",
  "General Healthcare",
  "Other Healthcare Benefits",
];

const STATE_OPTIONS = [
  "All",
  "Central Government",
  "Madhya Pradesh",
  "Other States",
];

const INDIAN_STATES = [
  "Madhya Pradesh",
  "Maharashtra",
  "Uttar Pradesh",
  "Rajasthan",
  "Gujarat",
  "Delhi",
  "Karnataka",
  "Tamil Nadu",
  "West Bengal",
  "Bihar",
  "Other Indian State / UT",
];

const INITIAL_QUESTIONNAIRE = {
  age: "",
  gender: "",
  marital_status: "",
  state: "Madhya Pradesh",
  district: "Bhopal",
  residence_type: "",
  annual_income: "",
  social_category: "",
  disability_status: "",
  employment_status: "",
  minority_status: "",
  has_ayushman_card: "",
  seeking_general_health: true,
  seeking_health_insurance: false,
  seeking_maternity: false,
  seeking_child_health: false,
  seeking_senior_citizen: false,
  consent_given: false,
};

function SchemeLogo({ src, alt, size = "md" }) {
  const [failed, setFailed] = useState(false);
  const boxClass =
    size === "lg"
      ? "h-16 w-16 rounded-2xl p-2"
      : size === "sm"
      ? "h-10 w-10 rounded-lg p-1"
      : "h-12 w-12 rounded-xl p-1.5";

  if (!src || failed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center border border-slate-200 bg-white text-xs font-bold text-[#0C546E] ${boxClass}`}
      >
        GOV
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-slate-200 bg-white ${boxClass}`}
    >
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className="h-full w-full object-contain"
      />
    </div>
  );
}

export default function GovernmentSchemesView({ user, onRequireLogin }) {
  // Simple clear view tabs: "browse" | "details" | "finder" | "saved"
  const [viewMode, setViewMode] = useState("browse");

  // Browse / Search / Filter state
  const [schemes, setSchemes] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [integrationInfo, setIntegrationInfo] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedState, setSelectedState] = useState("All");
  const [selectedLevel, setSelectedLevel] = useState("All");
  const [sortOrder, setSortOrder] = useState("alpha");

  // Saved Schemes state
  const [savedSchemes, setSavedSchemes] = useState([]);
  const [savedIdsSet, setSavedIdsSet] = useState(new Set());
  const [saveToast, setSaveToast] = useState("");

  // Selected Scheme Details state
  const [detailScheme, setDetailScheme] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showApplyInstructions, setShowApplyInstructions] = useState(true);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  // 5-Step Eligibility Questionnaire state
  const [wizardStep, setWizardStep] = useState(1);
  const [answers, setAnswers] = useState({
    ...INITIAL_QUESTIONNAIRE,
    age: user?.profile?.age ? String(user.profile.age) : "",
    district:
      user?.profile?.city && user.profile.city.toLowerCase() !== "bengaluru"
        ? user.profile.city
        : "Bhopal",
  });
  const [checkingEligibility, setCheckingEligibility] = useState(false);
  const [eligibilityResult, setEligibilityResult] = useState(null);
  const [eligibilityError, setEligibilityError] = useState("");
  const [eligibilityHistory, setEligibilityHistory] = useState([]);

  const loadSavedSchemes = useCallback(async () => {
    if (!user) {
      setSavedSchemes([]);
      setSavedIdsSet(new Set());
      return;
    }
    try {
      const list = await api.listSavedSchemes();
      const arr = Array.isArray(list) ? list : [];
      setSavedSchemes(arr);
      setSavedIdsSet(new Set(arr.map((row) => row.scheme?.id)));
    } catch {
      // Ignore
    }
  }, [user]);

  const loadSchemes = useCallback(
    async (pageNum = 1, append = false) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setErrorMsg("");

      try {
        const res = await api.listSchemes({
          q: searchQuery.trim(),
          category: selectedCategory,
          state: selectedState,
          government_level: selectedLevel,
          sort: sortOrder,
          page: pageNum,
          page_size: 6,
        });
        const rows = res?.schemes || [];
        setTotalCount(res?.total_count || 0);
        setHasMore(Boolean(res?.has_more));
        setPage(pageNum);
        if (res?.integration) setIntegrationInfo(res.integration);
        setSchemes((prev) => (append ? [...prev, ...rows] : rows));
      } catch (err) {
        setErrorMsg(
          err.message ||
            "Could not load government healthcare schemes right now. Please try again."
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [searchQuery, selectedCategory, selectedState, selectedLevel, sortOrder]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSchemes(1, false);
    }, 200);
    return () => clearTimeout(timer);
  }, [loadSchemes]);

  useEffect(() => {
    loadSavedSchemes();
    if (user) {
      api
        .getSchemeEligibilityHistory()
        .then((h) => setEligibilityHistory(Array.isArray(h) ? h : []))
        .catch(() => {});
    }
  }, [loadSavedSchemes, user]);

  const showToast = (msg) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(""), 3000);
  };

  const handleOpenDetails = async (slugOrId) => {
    setViewMode("details");
    setDetailLoading(true);
    setShowApplyInstructions(true);
    setOpenFaqIdx(0);
    try {
      const data = await api.getSchemeDetail(slugOrId);
      setDetailScheme(data);
    } catch (err) {
      setErrorMsg(err.message || "Could not load scheme details.");
      setViewMode("browse");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleSave = async (schemeId) => {
    if (!user) {
      if (onRequireLogin) onRequireLogin();
      else showToast("Please log in to save schemes to your account.");
      return;
    }
    try {
      if (savedIdsSet.has(schemeId)) {
        await api.removeSavedScheme(schemeId);
        showToast("Removed from your saved schemes.");
      } else {
        await api.saveScheme(schemeId);
        showToast("Scheme saved to your CarePilot account.");
      }
      await loadSavedSchemes();
      if (detailScheme && detailScheme.id === schemeId) {
        setDetailScheme((prev) => ({ ...prev, is_saved: !prev.is_saved }));
      }
    } catch (err) {
      setErrorMsg(err.message || "Could not update saved schemes.");
    }
  };

  const handleCheckEligibility = async (e) => {
    e.preventDefault();
    setEligibilityError("");
    if (!answers.consent_given) {
      setEligibilityError(
        "Please tick the consent box first so we can check matching schemes."
      );
      return;
    }

    setCheckingEligibility(true);
    try {
      const payload = {
        ...answers,
        age: answers.age !== "" ? Number(answers.age) : null,
        annual_income:
          answers.annual_income !== "" ? Number(answers.annual_income) : null,
      };
      const res = await api.checkSchemeEligibility(payload);
      setEligibilityResult(res);
      if (user) {
        api
          .getSchemeEligibilityHistory()
          .then((h) => setEligibilityHistory(Array.isArray(h) ? h : []))
          .catch(() => {});
      }
    } catch (err) {
      setEligibilityError(
        err.message || "Could not check eligibility. Please check your entries."
      );
    } finally {
      setCheckingEligibility(false);
    }
  };

  const eligibleMatches = (eligibilityResult?.results || []).filter(
    (r) => r.status === "Potentially Eligible"
  );
  const insufficientMatches = (eligibilityResult?.results || []).filter(
    (r) => r.status === "Insufficient Information"
  );
  const notEligibleMatches = (eligibilityResult?.results || []).filter(
    (r) => r.status === "Not Eligible Based on Provided Information"
  );

  return (
    <div className="h-full overflow-y-auto bg-[#F8FAFC] p-5 sm:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Clean Plain Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">
              Government Healthcare Schemes
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Discover government healthcare schemes and find benefits that may
              be available to you.
            </p>
          </div>

          {viewMode !== "browse" && (
            <button
              type="button"
              onClick={() => setViewMode("browse")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to All Schemes
            </button>
          )}
        </div>

        {/* Simple Tab Bar (3 Main Actions) */}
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
            <div className="text-sm font-bold">Browse All Schemes</div>
            <div
              className={`mt-0.5 text-xs ${
                viewMode === "browse" || viewMode === "details"
                  ? "text-sky-100"
                  : "text-slate-500"
              }`}
            >
              Search {totalCount} verified govt schemes
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode("finder");
              setEligibilityError("");
            }}
            className={`rounded-xl border px-4 py-3.5 text-left transition ${
              viewMode === "finder"
                ? "border-[#0C546E] bg-[#0C546E] text-white"
                : "border-slate-200 bg-white text-slate-800 hover:border-[#0C546E]/50"
            }`}
          >
            <div className="flex items-center gap-1.5 text-sm font-bold">
              <Sparkles className="h-4 w-4" />
              Find Schemes for Me
            </div>
            <div
              className={`mt-0.5 text-xs ${
                viewMode === "finder" ? "text-sky-100" : "text-slate-500"
              }`}
            >
              Answer 5 easy steps to check fit
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!user && onRequireLogin) {
                onRequireLogin();
                return;
              }
              setViewMode("saved");
            }}
            className={`rounded-xl border px-4 py-3.5 text-left transition ${
              viewMode === "saved"
                ? "border-[#0C546E] bg-[#0C546E] text-white"
                : "border-slate-200 bg-white text-slate-800 hover:border-[#0C546E]/50"
            }`}
          >
            <div className="flex items-center gap-1.5 text-sm font-bold">
              <BookmarkCheck className="h-4 w-4" />
              Saved Schemes ({savedSchemes.length})
            </div>
            <div
              className={`mt-0.5 text-xs ${
                viewMode === "saved" ? "text-sky-100" : "text-slate-500"
              }`}
            >
              View schemes you bookmarked
            </div>
          </button>
        </div>

        {/* Notices */}
        {saveToast && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{saveToast}</span>
          </div>
        )}
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* ============================================================ */}
        {/* 1. BROWSE, SEARCH & FILTER                                   */}
        {/* ============================================================ */}
        {viewMode === "browse" && (
          <div className="space-y-5">
            {/* Simple Search & Filter Box */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                <div className="relative lg:col-span-5">
                  <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search scheme name or benefit (e.g., maternity, cancer)..."
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] py-2.5 pl-10 pr-3 text-xs text-slate-900 focus:border-[#0C546E] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="lg:col-span-3">
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    aria-label="Category filter"
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs text-slate-800 focus:border-[#0C546E] focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c === "All" ? "Category: All Categories" : c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={selectedState}
                    onChange={(e) => setSelectedState(e.target.value)}
                    aria-label="State filter"
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs text-slate-800 focus:border-[#0C546E] focus:outline-none"
                  >
                    {STATE_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st === "All" ? "State: All" : st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={`${selectedLevel}:${sortOrder}`}
                    onChange={(e) => {
                      const [lvl, srt] = e.target.value.split(":");
                      setSelectedLevel(lvl);
                      setSortOrder(srt);
                    }}
                    aria-label="Sort and government level"
                    className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs text-slate-800 focus:border-[#0C546E] focus:outline-none"
                  >
                    <option value="All:alpha">All Govts • A–Z</option>
                    <option value="Central:alpha">Central Govt Only</option>
                    <option value="State:alpha">State Govt Only</option>
                    <option value="All:recent">Recently Verified</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Showing <strong>{schemes.length}</strong> of{" "}
                <strong>{totalCount}</strong> schemes
              </span>
              {integrationInfo && (
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0C546E]" />
                  Verified from{" "}
                  <a
                    href={integrationInfo.portal_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#0C546E] hover:underline"
                  >
                    myScheme.gov.in
                  </a>{" "}
                  & official govt portals
                </span>
              )}
            </div>

            {/* Loading Skeletons */}
            {loading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex gap-3">
                      <div className="h-12 w-12 rounded-xl bg-slate-200" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-3/4 rounded bg-slate-200" />
                        <div className="h-3 w-1/2 rounded bg-slate-100" />
                      </div>
                    </div>
                    <div className="mt-4 h-3 w-full rounded bg-slate-100" />
                    <div className="mt-2 h-3 w-5/6 rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : schemes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <h3 className="text-sm font-bold text-slate-900">
                  No schemes found
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Try a simpler search word or reset the Category / State
                  filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("All");
                    setSelectedState("All");
                    setSelectedLevel("All");
                  }}
                  className="mt-4 rounded-xl bg-[#0C546E] px-4 py-2 text-xs font-semibold text-white"
                >
                  Show All Schemes
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {schemes.map((scheme) => {
                    const isSaved = savedIdsSet.has(scheme.id);
                    return (
                      <div
                        key={scheme.id}
                        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-[#0C546E]/50"
                      >
                        <div>
                          {/* Official Scheme Logo + Header */}
                          <div className="flex items-start gap-3.5">
                            <SchemeLogo
                              src={scheme.logo_url}
                              alt={scheme.name}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="rounded-md bg-[#F0F7FA] px-2 py-0.5 font-semibold text-[#0C546E]">
                                  {scheme.category}
                                </span>
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <MapPin className="h-3 w-3" />
                                  {scheme.government_level === "Central"
                                    ? "All India"
                                    : (scheme.applicable_states || []).join(", ")}
                                </span>
                              </div>
                              <h3
                                onClick={() => handleOpenDetails(scheme.slug)}
                                className="mt-1.5 cursor-pointer text-base font-bold leading-snug text-slate-950 hover:text-[#0C546E]"
                              >
                                {scheme.name}
                              </h3>
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                {scheme.department}
                              </p>
                            </div>
                          </div>

                          <p className="mt-3 text-xs leading-relaxed text-slate-600">
                            {scheme.short_description}
                          </p>

                          <div className="mt-3 rounded-xl bg-[#FAFBFD] p-3 text-xs">
                            <div className="font-semibold text-emerald-700">
                              Benefit: {scheme.main_benefit}
                            </div>
                            <div className="mt-1 text-slate-600">
                              <strong>Who can apply:</strong>{" "}
                              {scheme.eligibility_summary}
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center gap-2.5 pt-2">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(scheme.slug)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0C546E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#094358]"
                          >
                            View Details
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleSave(scheme.id)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                              isSaved
                                ? "border-[#0C546E] bg-[#F0F7FA] text-[#0C546E]"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            {isSaved ? (
                              <>
                                <BookmarkCheck className="h-4 w-4" />
                                Saved
                              </>
                            ) : (
                              <>
                                <Bookmark className="h-4 w-4" />
                                Save Scheme
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {hasMore && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => loadSchemes(page + 1, true)}
                      className="rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-xs font-semibold text-slate-800 hover:border-[#0C546E]"
                    >
                      {loadingMore
                        ? "Loading..."
                        : `Load More (${schemes.length} of ${totalCount})`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* 2. SCHEME DETAILS PAGE                                       */}
        {/* ============================================================ */}
        {viewMode === "details" && (
          <div>
            {detailLoading || !detailScheme ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                Loading scheme information...
              </div>
            ) : (
              <div className="space-y-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
                    <div className="flex items-start gap-4">
                      <SchemeLogo
                        src={detailScheme.logo_url}
                        alt={detailScheme.name}
                        size="lg"
                      />
                      <div className="max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="rounded-md bg-[#F0F7FA] px-2.5 py-0.5 font-semibold text-[#0C546E]">
                            {detailScheme.category}
                          </span>
                          <span className="text-slate-500">
                            {detailScheme.government_level} Govt •{" "}
                            {(detailScheme.applicable_states || []).join(", ")}
                          </span>
                        </div>
                        <h2 className="mt-2 text-2xl font-bold text-slate-950">
                          {detailScheme.name}
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                          {detailScheme.department}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2.5 lg:flex-col">
                      <button
                        type="button"
                        onClick={() => setShowApplyInstructions((v) => !v)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0C546E] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#094358]"
                      >
                        <ClipboardCheck className="h-4 w-4" />
                        How to Apply
                      </button>

                      <a
                        href={detailScheme.application_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        Visit Official Website
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>

                      <button
                        type="button"
                        onClick={() => handleToggleSave(detailScheme.id)}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold ${
                          detailScheme.is_saved
                            ? "border-[#0C546E] bg-[#F0F7FA] text-[#0C546E]"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        {detailScheme.is_saved ? (
                          <>
                            <BookmarkCheck className="h-4 w-4" />
                            Saved Scheme
                          </>
                        ) : (
                          <>
                            <Bookmark className="h-4 w-4" />
                            Save Scheme
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-slate-700">
                    {detailScheme.description}
                  </p>

                  <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <span>
                      <strong>Note:</strong> CarePilot AI provides verified
                      scheme information and links you to the official government
                      website. Applications are submitted only on the official
                      government portal or designated health centre.
                    </span>
                  </div>
                </div>

                {/* Simple Numbered Application Steps */}
                {showApplyInstructions && (
                  <div className="rounded-2xl border border-[#CBE3EC] bg-white p-6">
                    <h3 className="text-base font-bold text-slate-950">
                      How to Apply — Simple Steps
                    </h3>
                    <ol className="mt-3 space-y-2.5">
                      {(detailScheme.application_process || []).map(
                        (stepText, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-3 rounded-xl bg-[#FAFBFD] p-3 text-xs text-slate-700"
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0C546E] text-[11px] font-bold text-white">
                              {i + 1}
                            </span>
                            <span className="pt-0.5 leading-relaxed">
                              {stepText}
                            </span>
                          </li>
                        )
                      )}
                    </ol>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {/* Benefits & Objectives */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-slate-950">
                        Main Benefits
                      </h3>
                      <ul className="mt-2.5 space-y-2">
                        {(detailScheme.benefits || []).map((b, i) => (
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

                    {detailScheme.objectives?.length > 0 && (
                      <div className="border-t border-slate-100 pt-4">
                        <h3 className="text-sm font-bold text-slate-950">
                          Main Objectives
                        </h3>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                          {detailScheme.objectives.map((obj, i) => (
                            <li key={i}>{obj}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Eligibility & Documents */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-slate-950">
                        Who Can Apply & Eligibility
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {detailScheme.eligibility_description}
                      </p>

                      {detailScheme.who_can_apply?.length > 0 && (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                          {detailScheme.who_can_apply.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      )}

                      {detailScheme.exclusions?.length > 0 && (
                        <div className="mt-3 rounded-lg bg-rose-50/70 p-3 text-xs text-rose-900">
                          <strong>Who Cannot Apply:</strong>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4">
                            {detailScheme.exclusions.map((ex, i) => (
                              <li key={i}>{ex}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    <div className="border-t border-slate-100 pt-4">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
                        <FileText className="h-4 w-4 text-[#0C546E]" />
                        Documents Needed
                      </h3>
                      <ul className="mt-2 space-y-1.5">
                        {(detailScheme.required_documents || []).map(
                          (doc, i) => (
                            <li
                              key={i}
                              className="rounded-lg bg-[#FAFBFD] px-3 py-2 text-xs text-slate-700"
                            >
                              • {doc}
                            </li>
                          )
                        )}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* FAQs & Source */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                  {detailScheme.faqs?.length > 0 && (
                    <div>
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
                        <HelpCircle className="h-4 w-4 text-[#0C546E]" />
                        Common Questions
                      </h3>
                      <div className="mt-3 space-y-2">
                        {detailScheme.faqs.map((faq, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-slate-200"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOpenFaqIdx(openFaqIdx === idx ? -1 : idx)
                              }
                              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-900"
                            >
                              <span>{faq.q}</span>
                              <ChevronDown
                                className={`h-4 w-4 text-slate-400 transition ${
                                  openFaqIdx === idx ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                            {openFaqIdx === idx && (
                              <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
                                {faq.a}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <div>
                      Official Source:{" "}
                      <a
                        href={detailScheme.official_source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#0C546E] hover:underline"
                      >
                        {detailScheme.source_name}
                      </a>
                    </div>
                    <div>
                      Last verified: {detailScheme.last_verified_at}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* 3. FIND SCHEMES FOR ME — SIMPLE 5-STEP WIZARD                */}
        {/* ============================================================ */}
        {viewMode === "finder" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-xl font-bold text-slate-950">
                Find Government Schemes for Me
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Answer a few simple questions and discover government healthcare
                schemes that may match your profile.
              </p>

              <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#F0F7FA] p-3.5 text-xs text-slate-700">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0C546E]" />
                <span>
                  Every question is optional—you may skip anything you prefer
                  not to share. We never ask for Aadhaar numbers, bank accounts,
                  or passwords.
                </span>
              </div>

              {/* Clean Progress Steps */}
              <div className="mt-6 grid grid-cols-5 gap-2">
                {[
                  "1. Basic Info",
                  "2. Location",
                  "3. Income & Social",
                  "4. Health Needs",
                  "5. Review",
                ].map((label, idx) => {
                  const num = idx + 1;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setWizardStep(num)}
                      className={`rounded-xl border px-2 py-2.5 text-center text-xs font-semibold transition ${
                        wizardStep === num
                          ? "border-[#0C546E] bg-[#0C546E] text-white"
                          : wizardStep > num
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-[#FAFBFD] text-slate-600"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleCheckEligibility} className="mt-6 space-y-5">
                {eligibilityError && (
                  <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                    <AlertCircle className="h-4 w-4 text-rose-600" />
                    <span>{eligibilityError}</span>
                  </div>
                )}

                {wizardStep === 1 && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        How old are you? (Optional)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="120"
                        value={answers.age}
                        onChange={(e) =>
                          setAnswers({ ...answers, age: e.target.value })
                        }
                        placeholder="e.g., 35 or 72"
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Gender (Optional)
                      </label>
                      <select
                        value={answers.gender}
                        onChange={(e) =>
                          setAnswers({ ...answers, gender: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      >
                        <option value="">Prefer not to say</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Marital Status (Optional)
                      </label>
                      <select
                        value={answers.marital_status}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            marital_status: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      >
                        <option value="">Skip / Optional</option>
                        <option value="Single">Single</option>
                        <option value="Married">Married</option>
                        <option value="Widowed">Widowed</option>
                      </select>
                    </div>
                  </div>
                )}

                {wizardStep === 2 && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Which State do you live in?
                      </label>
                      <select
                        value={answers.state}
                        onChange={(e) =>
                          setAnswers({ ...answers, state: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      >
                        <option value="">Skip state</option>
                        {INDIAN_STATES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        District / City (Optional)
                      </label>
                      <input
                        type="text"
                        value={answers.district}
                        onChange={(e) =>
                          setAnswers({ ...answers, district: e.target.value })
                        }
                        placeholder="e.g., Bhopal"
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Village or City Area? (Optional)
                      </label>
                      <select
                        value={answers.residence_type}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            residence_type: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      >
                        <option value="">Skip / Optional</option>
                        <option value="Urban">Urban (City / Town)</option>
                        <option value="Rural">Rural (Village)</option>
                      </select>
                    </div>
                  </div>
                )}

                {wizardStep === 3 && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Yearly Family Income ₹ (Optional)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={answers.annual_income}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            annual_income: e.target.value,
                          })
                        }
                        placeholder="e.g., 100000"
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Social Category (Optional)
                      </label>
                      <select
                        value={answers.social_category}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            social_category: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      >
                        <option value="">Prefer not to say</option>
                        <option value="General">General</option>
                        <option value="OBC">OBC</option>
                        <option value="SC">SC</option>
                        <option value="ST">ST</option>
                        <option value="EWS">EWS / BPL</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Disability Support Needed? (Optional)
                      </label>
                      <select
                        value={answers.disability_status}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            disability_status: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      >
                        <option value="">Prefer not to say</option>
                        <option value="no">No</option>
                        <option value="yes">Yes (Has Disability / UDID)</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Work / Employment (Optional)
                      </label>
                      <select
                        value={answers.employment_status}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            employment_status: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      >
                        <option value="">Skip / Optional</option>
                        <option value="Unemployed">Unemployed / Homemaker</option>
                        <option value="Construction / Daily Wage Worker">
                          Construction / Daily Wage Worker
                        </option>
                        <option value="Self-Employed / Farmer">
                          Self-Employed / Farmer
                        </option>
                        <option value="Private Salaried">Private Job</option>
                        <option value="Government / PSU Employee">
                          Government Employee
                        </option>
                        <option value="Retired / Senior Citizen">
                          Retired / Senior Citizen
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Minority Status (Optional)
                      </label>
                      <select
                        value={answers.minority_status}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            minority_status: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      >
                        <option value="">Prefer not to say</option>
                        <option value="no">No</option>
                        <option value="yes">Yes</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Already have an Ayushman Card?
                      </label>
                      <select
                        value={answers.has_ayushman_card}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            has_ayushman_card: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#FAFBFD] px-3 py-2.5 text-xs"
                      >
                        <option value="">Not sure</option>
                        <option value="no">No</option>
                        <option value="yes">Yes</option>
                      </select>
                    </div>
                  </div>
                )}

                {wizardStep === 4 && (
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-slate-700">
                      What healthcare help are you looking for? (Select any)
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {[
                        {
                          key: "seeking_general_health",
                          label: "General healthcare support (OPD / Medicines)",
                        },
                        {
                          key: "seeking_health_insurance",
                          label: "Health insurance for hospital treatment",
                        },
                        {
                          key: "seeking_maternity",
                          label: "Maternity care & delivery support",
                        },
                        {
                          key: "seeking_child_health",
                          label: "Child & teenager healthcare",
                        },
                        {
                          key: "seeking_senior_citizen",
                          label: "Senior citizen healthcare (Age 70+)",
                        },
                      ].map((opt) => (
                        <label
                          key={opt.key}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-xs font-medium ${
                            answers[opt.key]
                              ? "border-[#0C546E] bg-[#F0F7FA] text-slate-950"
                              : "border-slate-200 bg-[#FAFBFD] text-slate-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(answers[opt.key])}
                            onChange={(e) =>
                              setAnswers({
                                ...answers,
                                [opt.key]: e.target.checked,
                              })
                            }
                            className="rounded border-slate-300 text-[#0C546E]"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {wizardStep === 5 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 text-xs sm:grid-cols-4">
                      <div>
                        <span className="text-slate-400">Age</span>
                        <div className="font-semibold text-slate-900">
                          {answers.age || "Not entered"}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-400">Gender</span>
                        <div className="font-semibold text-slate-900">
                          {answers.gender || "Not entered"}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-400">State</span>
                        <div className="font-semibold text-slate-900">
                          {answers.state || "Not entered"}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-400">Income</span>
                        <div className="font-semibold text-slate-900">
                          {answers.annual_income
                            ? `₹${Number(answers.annual_income).toLocaleString(
                                "en-IN"
                              )}`
                            : "Not entered"}
                        </div>
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#CBE3EC] bg-[#F0F7FA] p-4 text-xs text-slate-800">
                      <input
                        type="checkbox"
                        checked={answers.consent_given}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            consent_given: e.target.checked,
                          })
                        }
                        className="mt-0.5 rounded border-slate-300 text-[#0C546E]"
                      />
                      <span>
                        <strong>I agree & give consent:</strong> Please check my
                        answers against official scheme rules. I understand these
                        results are only preliminary guidance and final approval
                        is made by the concerned government department.
                      </span>
                    </label>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={wizardStep === 1}
                    onClick={() => setWizardStep((s) => Math.max(1, s - 1))}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"
                  >
                    Back
                  </button>

                  {wizardStep < 5 ? (
                    <button
                      type="button"
                      onClick={() => setWizardStep((s) => Math.min(5, s + 1))}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C546E] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#094358]"
                    >
                      Next Step
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={checkingEligibility}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#0C546E] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#094358] disabled:opacity-60"
                    >
                      <UserCheck className="h-4 w-4" />
                      {checkingEligibility ? "Checking..." : "Show My Results"}
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Matching Results */}
            {eligibilityResult && (
              <div className="space-y-5">
                <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <div>
                    <strong>Important:</strong> {eligibilityResult.disclaimer}
                  </div>
                </div>

                {eligibleMatches.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-base font-bold text-slate-950">
                      Potentially Eligible Schemes ({eligibleMatches.length})
                    </h3>
                    {eligibleMatches.map((item) => (
                      <div
                        key={item.scheme_id}
                        className="rounded-2xl border border-emerald-200 bg-white p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <SchemeLogo
                              src={item.logo_url}
                              alt={item.scheme_name}
                              size="sm"
                            />
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                  Potentially Eligible
                                </span>
                                {item.requires_manual_verification && (
                                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                                    Needs Portal / Dept Verification
                                  </span>
                                )}
                              </div>
                              <h4 className="mt-1.5 text-base font-bold text-slate-950">
                                {item.scheme_name}
                              </h4>
                            </div>
                          </div>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(item.slug)}
                              className="rounded-xl bg-[#0C546E] px-3.5 py-2 text-xs font-semibold text-white"
                            >
                              How to Apply
                            </button>
                            <a
                              href={item.application_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Official Site
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>

                        <div className="rounded-xl bg-[#FAFBFD] p-3 text-xs">
                          <div className="font-semibold text-slate-800">
                            Why this matches you:
                          </div>
                          <ul className="mt-1 space-y-1 text-slate-600">
                            {item.matched_conditions.map((c, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                <span>{c}</span>
                              </li>
                            ))}
                          </ul>
                          {item.manual_verification_note && (
                            <p className="mt-2 text-[11px] text-amber-800">
                              <strong>Verification Note:</strong>{" "}
                              {item.manual_verification_note}
                            </p>
                          )}
                        </div>

                        <div className="text-xs font-medium text-slate-700">
                          <strong>Benefit:</strong> {item.main_benefit}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {insufficientMatches.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-base font-bold text-slate-950">
                      Needs More Information ({insufficientMatches.length})
                    </h3>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {insufficientMatches.map((item) => (
                        <div
                          key={item.scheme_id}
                          className="rounded-2xl border border-amber-200 bg-white p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                              Insufficient Information
                            </span>
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(item.slug)}
                              className="text-xs font-semibold text-[#0C546E] hover:underline"
                            >
                              View Details
                            </button>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <SchemeLogo
                              src={item.logo_url}
                              alt={item.scheme_name}
                              size="sm"
                            />
                            <h4 className="text-sm font-bold text-slate-900">
                              {item.scheme_name}
                            </h4>
                          </div>
                          <ul className="list-disc pl-4 text-xs text-amber-900">
                            {item.missing_information.map((m, i) => (
                              <li key={i}>{m}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {notEligibleMatches.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-700">
                      Not Eligible Based on Provided Information (
                      {notEligibleMatches.length})
                    </h3>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {notEligibleMatches.map((item) => (
                        <div
                          key={item.scheme_id}
                          className="rounded-xl border border-slate-200 bg-white p-4 text-xs"
                        >
                          <div className="font-bold text-slate-900">
                            {item.scheme_name}
                          </div>
                          <ul className="mt-1 list-disc pl-4 text-slate-500">
                            {item.failed_conditions.map((f, i) => (
                              <li key={i}>{f}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {user && eligibilityHistory.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-bold text-slate-950">
                  Your Previous Eligibility Checks
                </h3>
                <div className="mt-2 divide-y divide-slate-100 text-xs">
                  {eligibilityHistory.slice(0, 5).map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between py-2"
                    >
                      <span className="font-medium text-slate-800">
                        {h.answers?.state || "India"} •{" "}
                        {h.results?.counts?.potentially_eligible || 0} matching
                        scheme(s)
                      </span>
                      <span className="text-slate-400">
                        {new Date(h.created_at).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* 4. SAVED SCHEMES                                             */}
        {/* ============================================================ */}
        {viewMode === "saved" && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-950">
              Saved Government Schemes ({savedSchemes.length})
            </h2>

            {savedSchemes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <Bookmark className="mx-auto h-9 w-9 text-slate-300" />
                <h3 className="mt-3 text-sm font-bold text-slate-900">
                  No saved schemes yet
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Click “Save Scheme” on any scheme to keep it here for quick
                  access.
                </p>
                <button
                  type="button"
                  onClick={() => setViewMode("browse")}
                  className="mt-4 rounded-xl bg-[#0C546E] px-4 py-2 text-xs font-semibold text-white"
                >
                  Browse Schemes
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {savedSchemes.map((row) => {
                  const s = row.scheme;
                  if (!s) return null;
                  return (
                    <div
                      key={row.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <div className="flex items-start gap-3">
                        <SchemeLogo src={s.logo_url} alt={s.name} />
                        <div>
                          <span className="rounded-md bg-[#F0F7FA] px-2 py-0.5 text-[11px] font-semibold text-[#0C546E]">
                            {s.category}
                          </span>
                          <h3 className="mt-1.5 text-base font-bold text-slate-950">
                            {s.name}
                          </h3>
                          <p className="mt-1 text-xs text-slate-600">
                            {s.main_benefit}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(s.slug)}
                          className="flex-1 rounded-xl bg-[#0C546E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094358]"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSave(s.id)}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
