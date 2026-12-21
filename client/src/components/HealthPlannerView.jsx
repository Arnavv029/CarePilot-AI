import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../services/api";

const ITEM_TYPE_LABELS = {
  consultation: "Consultation",
  diagnostic: "Lab / Scan",
  treatment: "Treatment",
  medicine: "Medicines",
  follow_up: "Follow-Up",
};

const BLOOD_GROUPS = ["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const INSURANCE_PLANS = [
  "",
  "PPO",
  "HDHP / HSA",
  "HMO",
  "Ayushman Bharat / PM-JAY",
  "Mediclaim / Private TPA",
  "Uninsured / Self-Pay",
];

function formatINR(val) {
  return (
    "₹" +
    Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })
  );
}

function getDateUrgency(dateStr) {
  if (!dateStr) return null;
  const todayStr = new Date().toISOString().split("T")[0];
  if (dateStr < todayStr) return "overdue";
  if (dateStr === todayStr) return "today";
  return "upcoming";
}

export default function HealthPlannerView({ user, onUserUpdated }) {
  const [subTab, setSubTab] = useState("plans"); // "plans" | "reminders" | "profile"
  const [plans, setPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [plannerError, setPlannerError] = useState("");
  const [plannerNotice, setPlannerNotice] = useState("");

  // Smart Treatment Budget Generator state
  const [showBudgetGenerator, setShowBudgetGenerator] = useState(true);
  const [mlCatalog, setMlCatalog] = useState({
    treatments: [],
    cities: ["Bhopal", "Indore", "Jabalpur", "Gwalior", "Delhi", "Mumbai"],
    hospital_types: ["Private", "Trust", "Government"],
    room_categories: ["General Ward", "Semi-Private", "Private", "Deluxe"],
    complexities: ["Low", "Moderate", "High", "Critical"],
  });
  const [budgetForm, setBudgetForm] = useState({
    treatment_name: "Total Knee Replacement",
    hospital_city:
      user?.profile?.city && user.profile.city.toLowerCase() !== "bengaluru"
        ? user.profile.city
        : "Bhopal",
    hospital_type: "Private",
    room_category: "Semi-Private",
    case_complexity: "Moderate",
    has_insurance: Boolean(
      user?.profile?.insurance_plan_type &&
        user.profile.insurance_plan_type !== "Uninsured / Self-Pay"
    ),
    insurance_coverage_pct: 70,
    start_date: new Date().toISOString().split("T")[0],
    custom_title: "",
  });
  const [budgetPreview, setBudgetPreview] = useState(null);
  const [generatingBudget, setGeneratingBudget] = useState(false);

  // Manual Plan Creation state
  const [showManualForm, setShowManualForm] = useState(false);
  const [newPlan, setNewPlan] = useState({
    title: "",
    condition_or_goal: "",
    estimated_budget: "15000",
    target_date: "",
    notes: "",
  });

  // Plan Editing & Item Editing state
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [editPlanDraft, setEditPlanDraft] = useState({});
  const [newItemByPlan, setNewItemByPlan] = useState({});
  const [editingItemId, setEditingItemId] = useState(null);
  const [editItemDraft, setEditItemDraft] = useState({});

  // Unified Scheduled Appointments & Follow-Up Reminders state
  const [remindersPayload, setRemindersPayload] = useState({
    today: new Date().toISOString().split("T")[0],
    counts: { total: 0, overdue: 0, today: 0, soon: 0 },
    reminders: [],
  });
  const [reminderFilter, setReminderFilter] = useState("all"); // "all" | "due" | "follow_up" | "appointments"
  const [quickReminder, setQuickReminder] = useState({
    plan_id: "",
    title: "",
    scheduled_date: new Date().toISOString().split("T")[0],
    estimated_cost: "",
  });

  // Consent-Controlled Health Profile state
  const [profileForm, setProfileForm] = useState({
    full_name: user?.profile?.full_name || "",
    city:
      user?.profile?.city && user.profile.city.toLowerCase() !== "bengaluru"
        ? user.profile.city
        : "Bhopal",
    preferred_language: user?.profile?.preferred_language || "auto",
    age: user?.profile?.age || "",
    blood_group: user?.profile?.blood_group || "",
    allergies: user?.profile?.allergies || "",
    chronic_conditions: user?.profile?.chronic_conditions || "",
    emergency_contact: user?.profile?.emergency_contact || "",
    insurance_plan_type: user?.profile?.insurance_plan_type || "",
    preferred_network: user?.profile?.preferred_network || "In-Network",
    deductible_remaining: user?.profile?.deductible_remaining ?? "",
    coinsurance_rate: user?.profile?.coinsurance_rate ?? "",
    oop_max_remaining: user?.profile?.oop_max_remaining ?? "",
    health_data_consent: Boolean(user?.profile?.health_data_consent),
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState("");

  const flashNotice = (msg) => {
    setPlannerNotice(msg);
    setTimeout(() => setPlannerNotice(""), 3500);
  };

  const loadPlannerData = useCallback(async () => {
    setLoadingPlans(true);
    try {
      const [planList, remData] = await Promise.all([
        api.listHealthPlans(),
        api.getUnifiedReminders().catch(() => null),
      ]);
      const normalizedPlans = Array.isArray(planList) ? planList : [];
      setPlans(normalizedPlans);
      if (normalizedPlans.length > 0) {
        setQuickReminder((prev) => ({
          ...prev,
          plan_id: prev.plan_id || String(normalizedPlans[0].id),
        }));
      }
      if (remData) {
        setRemindersPayload(remData);
      }
    } catch {
      setPlans([]);
    } finally {
      setLoadingPlans(false);
    }
  }, []);

  useEffect(() => {
    loadPlannerData();
    api
      .getMLCostCatalog()
      .then((data) => {
        if (data?.treatments?.length) {
          setMlCatalog(data);
          setBudgetForm((prev) => ({
            ...prev,
            treatment_name:
              data.treatments.find(
                (t) => t.treatment_name === "Total Knee Replacement"
              )?.treatment_name || data.treatments[0].treatment_name,
          }));
        }
      })
      .catch(() => {});
  }, [loadPlannerData]);

  // Aggregate metrics across all plans
  const stats = useMemo(() => {
    let activeCount = 0;
    let completedCount = 0;
    let totalBudget = 0;
    let totalPlanned = 0;
    let totalActual = 0;
    const byCategory = {
      consultation: { planned: 0, actual: 0 },
      diagnostic: { planned: 0, actual: 0 },
      treatment: { planned: 0, actual: 0 },
      medicine: { planned: 0, actual: 0 },
      follow_up: { planned: 0, actual: 0 },
    };

    for (const p of plans) {
      if (p.status === "completed") completedCount += 1;
      else activeCount += 1;
      totalBudget += Number(p.estimated_budget || 0);
      for (const item of p.items || []) {
        const est = Number(item.estimated_cost || 0);
        const act = Number(item.actual_cost || 0);
        totalPlanned += est;
        totalActual += act;
        const cat = byCategory[item.item_type];
        if (cat) {
          cat.planned += est;
          cat.actual += act;
        }
      }
    }
    return {
      activeCount,
      completedCount,
      totalBudget,
      totalPlanned,
      totalActual,
      byCategory,
    };
  }, [plans]);

  const filteredReminders = useMemo(() => {
    const list = remindersPayload.reminders || [];
    if (reminderFilter === "due") {
      return list.filter(
        (r) => r.urgency === "overdue" || r.urgency === "today"
      );
    }
    if (reminderFilter === "follow_up") {
      return list.filter((r) => r.source === "health_plan");
    }
    if (reminderFilter === "appointments") {
      return list.filter(
        (r) => r.source === "appointment" || r.source === "lab_booking"
      );
    }
    return list;
  }, [remindersPayload.reminders, reminderFilter]);

  const handleGenerateBudgetPreview = async (createImmediately = false) => {
    setPlannerError("");
    setGeneratingBudget(true);
    try {
      const res = await api.generatePlanBudget({
        ...budgetForm,
        create_plan: createImmediately,
      });
      setBudgetPreview(res.budget_preview);
      if (createImmediately && res.plan) {
        setPlans((prev) => [res.plan, ...prev]);
        await loadPlannerData();
        flashNotice(
          `Created "${res.plan.title}" with itemized estimated budget & reminders.`
        );
      }
    } catch (err) {
      setPlannerError(
        err.message || "Could not generate treatment budget estimate."
      );
    } finally {
      setGeneratingBudget(false);
    }
  };

  const handleCreateManualPlan = async (e) => {
    e.preventDefault();
    setPlannerError("");
    if (!newPlan.title.trim()) return;
    try {
      const created = await api.createHealthPlan({
        title: newPlan.title.trim(),
        condition_or_goal: newPlan.condition_or_goal.trim(),
        estimated_budget: Number(newPlan.estimated_budget || 0),
        target_date: newPlan.target_date || null,
        notes: newPlan.notes.trim(),
      });
      setPlans((prev) => [{ ...created, items: [] }, ...prev]);
      setNewPlan({
        title: "",
        condition_or_goal: "",
        estimated_budget: "15000",
        target_date: "",
        notes: "",
      });
      setShowManualForm(false);
      flashNotice(`Healthcare plan "${created.title}" created.`);
    } catch (err) {
      setPlannerError(err.message || "Could not create plan.");
    }
  };

  const handleSavePlanEdit = async (planId) => {
    setPlannerError("");
    try {
      const updated = await api.updateHealthPlan(planId, {
        title: editPlanDraft.title?.trim() || "Care Plan",
        condition_or_goal: editPlanDraft.condition_or_goal || "",
        estimated_budget: Number(editPlanDraft.estimated_budget || 0),
        target_date: editPlanDraft.target_date || null,
        notes: editPlanDraft.notes || "",
        status: editPlanDraft.status || "active",
      });
      setPlans((prev) => prev.map((p) => (p.id === planId ? updated : p)));
      setEditingPlanId(null);
      flashNotice("Care plan updated.");
    } catch (err) {
      setPlannerError(err.message || "Failed to update care plan.");
    }
  };

  const handleTogglePlanStatus = async (plan) => {
    const nextStatus = plan.status === "completed" ? "active" : "completed";
    try {
      const updated = await api.updateHealthPlan(plan.id, {
        status: nextStatus,
      });
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? updated : p)));
    } catch {
      // Ignore
    }
  };

  const handleSyncBudgetToPlanned = async (plan) => {
    const plannedSum = (plan.items || []).reduce(
      (sum, it) => sum + Number(it.estimated_cost || 0),
      0
    );
    try {
      const updated = await api.updateHealthPlan(plan.id, {
        estimated_budget: plannedSum,
      });
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? updated : p)));
      flashNotice(`Synced plan budget to ${formatINR(plannedSum)}.`);
    } catch {
      // Ignore
    }
  };

  const handleDeletePlan = async (planId) => {
    try {
      await api.deleteHealthPlan(planId);
      setPlans((prev) => prev.filter((p) => p.id !== planId));
      const remData = await api.getUnifiedReminders().catch(() => null);
      if (remData) setRemindersPayload(remData);
    } catch {
      // Ignore
    }
  };

  const handleAddItem = async (planId) => {
    const draft = newItemByPlan[planId] || {};
    if (!draft.title?.trim()) return;
    setPlannerError("");
    try {
      const item = await api.addPlanItem(planId, {
        item_type: draft.item_type || "consultation",
        title: draft.title.trim(),
        scheduled_date: draft.scheduled_date || null,
        estimated_cost: Number(draft.estimated_cost || 0),
        actual_cost:
          draft.actual_cost !== "" && draft.actual_cost !== undefined
            ? Number(draft.actual_cost)
            : null,
        notes: (draft.notes || "").trim(),
      });
      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId ? { ...p, items: [...(p.items || []), item] } : p
        )
      );
      setNewItemByPlan((prev) => ({ ...prev, [planId]: {} }));
      const remData = await api.getUnifiedReminders().catch(() => null);
      if (remData) setRemindersPayload(remData);
    } catch (err) {
      setPlannerError(err.message || "Could not add item.");
    }
  };

  const handleToggleItem = async (planId, item) => {
    try {
      const updated = await api.updatePlanItem(item.id, {
        is_completed: !item.is_completed,
      });
      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId
            ? {
                ...p,
                items: p.items.map((it) => (it.id === item.id ? updated : it)),
              }
            : p
        )
      );
      const remData = await api.getUnifiedReminders().catch(() => null);
      if (remData) setRemindersPayload(remData);
    } catch {
      // Ignore
    }
  };

  const handleSaveItemEdit = async (planId, itemId) => {
    try {
      const updated = await api.updatePlanItem(itemId, {
        item_type: editItemDraft.item_type,
        title: editItemDraft.title?.trim() || "Care Item",
        scheduled_date: editItemDraft.scheduled_date || null,
        estimated_cost: Number(editItemDraft.estimated_cost || 0),
        actual_cost:
          editItemDraft.actual_cost !== "" &&
          editItemDraft.actual_cost !== null &&
          editItemDraft.actual_cost !== undefined
            ? Number(editItemDraft.actual_cost)
            : null,
        notes: editItemDraft.notes || "",
      });
      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId
            ? {
                ...p,
                items: p.items.map((it) => (it.id === itemId ? updated : it)),
              }
            : p
        )
      );
      setEditingItemId(null);
      const remData = await api.getUnifiedReminders().catch(() => null);
      if (remData) setRemindersPayload(remData);
    } catch (err) {
      setPlannerError(err.message || "Could not update item.");
    }
  };

  const handleDeleteItem = async (planId, itemId) => {
    try {
      await api.deletePlanItem(itemId);
      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId
            ? { ...p, items: (p.items || []).filter((it) => it.id !== itemId) }
            : p
        )
      );
      const remData = await api.getUnifiedReminders().catch(() => null);
      if (remData) setRemindersPayload(remData);
    } catch {
      // Ignore
    }
  };

  const handleCompleteReminderItem = async (rem) => {
    if (!rem.item_id) return;
    try {
      await api.updatePlanItem(rem.item_id, { is_completed: true });
      await loadPlannerData();
      flashNotice(`Completed reminder: ${rem.title}`);
    } catch {
      // Ignore
    }
  };

  const handleAddQuickReminder = async (e) => {
    e.preventDefault();
    if (!quickReminder.plan_id || !quickReminder.title.trim()) return;
    try {
      await api.addPlanItem(quickReminder.plan_id, {
        item_type: "follow_up",
        title: quickReminder.title.trim(),
        scheduled_date: quickReminder.scheduled_date || null,
        estimated_cost: Number(quickReminder.estimated_cost || 0),
      });
      setQuickReminder((prev) => ({
        ...prev,
        title: "",
        estimated_cost: "",
      }));
      await loadPlannerData();
      flashNotice("Follow-up reminder added.");
    } catch (err) {
      setPlannerError(err.message || "Could not add reminder.");
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setPlannerError("");
    try {
      const updatedUser = await api.updateMe({
        full_name: profileForm.full_name.trim(),
        city: profileForm.city.trim() || "Bhopal",
        preferred_language: profileForm.preferred_language || "auto",
        age: profileForm.age ? Number(profileForm.age) : null,
        blood_group: profileForm.blood_group,
        allergies: profileForm.allergies.trim(),
        chronic_conditions: profileForm.chronic_conditions.trim(),
        emergency_contact: profileForm.emergency_contact.trim(),
        insurance_plan_type: profileForm.insurance_plan_type,
        preferred_network: profileForm.preferred_network,
        deductible_remaining:
          profileForm.deductible_remaining !== ""
            ? Number(profileForm.deductible_remaining)
            : null,
        coinsurance_rate:
          profileForm.coinsurance_rate !== ""
            ? Number(profileForm.coinsurance_rate)
            : null,
        oop_max_remaining:
          profileForm.oop_max_remaining !== ""
            ? Number(profileForm.oop_max_remaining)
            : null,
        health_data_consent: Boolean(profileForm.health_data_consent),
      });
      if (onUserUpdated) onUserUpdated(updatedUser);
      setProfileSavedMsg(
        profileForm.health_data_consent
          ? "Health profile saved with explicit data coordination consent enabled."
          : "Health profile saved (data sharing consent is currently off)."
      );
      setTimeout(() => setProfileSavedMsg(""), 4000);
    } catch (err) {
      setPlannerError(err.message || "Failed to update health profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F8FAFC] p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Editorial Header + Sub-Navigation */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 lg:flex-row lg:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              Personalized Healthcare Planning & Consent Profile
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Generate estimated treatment budgets, track planned consultations,
              tests & medical expenses, manage appointment/follow-up reminders,
              and control your consent-based health profile.
            </p>
          </div>

          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
            {[
              { id: "plans", label: "Care Plans & Expenses", icon: Wallet },
              {
                id: "reminders",
                label: `Reminders (${remindersPayload.counts?.total ?? 0})`,
                icon: Bell,
              },
              {
                id: "profile",
                label: "Health Profile & Consent",
                icon: ShieldCheck,
              },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    subTab === t.id
                      ? "bg-[#0C546E] text-white"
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

        {/* Notices / Errors */}
        {plannerNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{plannerNotice}</span>
          </div>
        )}
        {plannerError && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{plannerError}</span>
          </div>
        )}

        {/* Top 4 KPI Summary Cards */}
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span>Healthcare Plans</span>
              <ClipboardList className="h-4 w-4 text-[#0C546E]" />
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-950">
              {stats.activeCount} Active
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {stats.completedCount} completed plan(s)
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span>Estimated Budgets</span>
              <Wallet className="h-4 w-4 text-[#0C546E]" />
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-950">
              {formatINR(stats.totalBudget)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Planned items: {formatINR(stats.totalPlanned)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span>Actual Medical Expenses</span>
              <Stethoscope className="h-4 w-4 text-[#0C546E]" />
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-950">
              {formatINR(stats.totalActual)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Remaining:{" "}
              {formatINR(Math.max(stats.totalBudget - stats.totalActual, 0))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSubTab("reminders")}
            className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#0C546E]/40"
          >
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span>Appointments & Follow-Ups</span>
              <Bell className="h-4 w-4 text-[#0C546E]" />
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-950">
              {remindersPayload.counts?.total ?? 0} Due
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-[#0C546E]">
              {remindersPayload.counts?.overdue || 0} overdue •{" "}
              {remindersPayload.counts?.today || 0} today
            </div>
          </button>
        </div>

        {/* SUBTAB 1: CARE PLANS, TREATMENT BUDGET GENERATOR & EXPENSE TRACKING */}
        {subTab === "plans" && (
          <div className="space-y-6">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowBudgetGenerator((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                    showBudgetGenerator
                      ? "bg-[#0C546E] text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {showBudgetGenerator
                    ? "Hide Treatment Budget Generator"
                    : "Generate Estimated Treatment Budget"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5 text-[#0C546E]" />
                  {showManualForm ? "Close Custom Form" : "Create Blank Plan"}
                </button>
              </div>

              <div className="text-xs text-slate-500">
                Consultations: <strong>{formatINR(stats.byCategory.consultation.planned)}</strong>{" "}
                • Tests: <strong>{formatINR(stats.byCategory.diagnostic.planned)}</strong>{" "}
                • Treatments: <strong>{formatINR(stats.byCategory.treatment.planned)}</strong>{" "}
                • Rx: <strong>{formatINR(stats.byCategory.medicine.planned)}</strong>
              </div>
            </div>

            {/* Smart Treatment Budget Generator */}
            {showBudgetGenerator && (
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-950">
                      Generate Estimated Treatment Budget & Milestone Plan
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Uses your profile parameters and hospital pricing data to
                      estimate a full treatment budget with scheduled
                      consultations, lab workup, hospitalization, medicines &
                      follow-up reminders.
                    </p>
                  </div>
                  <span className="rounded-md bg-[#F0F7FA] px-2.5 py-1 text-[11px] font-semibold text-[#0C546E]">
                    ML Budget Builder
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Treatment / Condition
                    </label>
                    <select
                      value={budgetForm.treatment_name}
                      onChange={(e) =>
                        setBudgetForm({
                          ...budgetForm,
                          treatment_name: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs text-slate-900 focus:border-[#0C546E] focus:outline-none"
                    >
                      {(mlCatalog.treatments.length > 0
                        ? mlCatalog.treatments
                        : [{ treatment_name: "Total Knee Replacement", specialty: "Orthopedics" }]
                      ).map((t) => (
                        <option key={t.treatment_name} value={t.treatment_name}>
                          [{t.specialty}] {t.treatment_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      City
                    </label>
                    <select
                      value={budgetForm.hospital_city}
                      onChange={(e) =>
                        setBudgetForm({
                          ...budgetForm,
                          hospital_city: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-2 text-xs text-slate-900"
                    >
                      {mlCatalog.cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Hospital Category
                    </label>
                    <select
                      value={budgetForm.hospital_type}
                      onChange={(e) =>
                        setBudgetForm({
                          ...budgetForm,
                          hospital_type: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-2 text-xs text-slate-900"
                    >
                      {mlCatalog.hospital_types.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Room Category
                    </label>
                    <select
                      value={budgetForm.room_category}
                      onChange={(e) =>
                        setBudgetForm({
                          ...budgetForm,
                          room_category: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-2 text-xs text-slate-900"
                    >
                      {mlCatalog.room_categories.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Plan Start Date
                    </label>
                    <input
                      type="date"
                      value={budgetForm.start_date}
                      onChange={(e) =>
                        setBudgetForm({
                          ...budgetForm,
                          start_date: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-2 text-xs text-slate-900"
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                    <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                      <input
                        type="checkbox"
                        checked={budgetForm.has_insurance}
                        onChange={(e) =>
                          setBudgetForm({
                            ...budgetForm,
                            has_insurance: e.target.checked,
                          })
                        }
                        className="rounded border-slate-300 text-[#0C546E]"
                      />
                      Apply Insurance Estimate ({budgetForm.insurance_coverage_pct}%)
                    </label>
                    {budgetForm.has_insurance && (
                      <input
                        type="range"
                        min="20"
                        max="90"
                        step="5"
                        value={budgetForm.insurance_coverage_pct}
                        onChange={(e) =>
                          setBudgetForm({
                            ...budgetForm,
                            insurance_coverage_pct: Number(e.target.value),
                          })
                        }
                        className="w-28 accent-[#0C546E]"
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={generatingBudget}
                      onClick={() => handleGenerateBudgetPreview(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {generatingBudget ? "Estimating..." : "Preview Budget Breakdown"}
                    </button>
                    <button
                      type="button"
                      disabled={generatingBudget}
                      onClick={() => handleGenerateBudgetPreview(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C546E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094358] disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Generate Budget & Create Plan
                    </button>
                  </div>
                </div>

                {/* Budget Preview Breakdown */}
                {budgetPreview && (
                  <div className="mt-5 rounded-xl border border-[#CBE3EC] bg-[#F0F7FA]/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0C546E]">
                          {budgetPreview.confidence_level} Confidence •{" "}
                          {budgetPreview.data_source}
                        </span>
                        <h4 className="text-sm font-bold text-slate-950">
                          {budgetPreview.title} — Estimated Budget:{" "}
                          {formatINR(budgetPreview.estimated_budget)}
                        </h4>
                        <p className="text-xs text-slate-600">
                          Range: {formatINR(budgetPreview.min_budget)} –{" "}
                          {formatINR(budgetPreview.max_budget)} • Govt Hospital
                          Ref: {formatINR(budgetPreview.government_hospital_reference)}
                          {budgetPreview.estimated_insurance_covered > 0 && (
                            <>
                              {" "}
                              • Est. Out-of-Pocket:{" "}
                              <strong className="text-[#0C546E]">
                                {formatINR(budgetPreview.estimated_out_of_pocket)}
                              </strong>
                            </>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleGenerateBudgetPreview(true)}
                        className="rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0C546E]"
                      >
                        Add as Active Plan
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                      {budgetPreview.suggested_items.map((item) => (
                        <div
                          key={item.title}
                          className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold text-[#0C546E]">
                              {ITEM_TYPE_LABELS[item.item_type]}
                            </span>
                            <span className="font-bold text-slate-900">
                              {formatINR(item.estimated_cost)}
                            </span>
                          </div>
                          <div className="mt-1 truncate font-medium text-slate-800">
                            {item.title}
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-500">
                            Scheduled: {item.scheduled_date}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Manual Blank Plan Form */}
            {showManualForm && (
              <form
                onSubmit={handleCreateManualPlan}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <h3 className="text-sm font-bold text-slate-950">
                  Create Custom Healthcare Plan
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <input
                    type="text"
                    required
                    value={newPlan.title}
                    onChange={(e) =>
                      setNewPlan({ ...newPlan, title: e.target.value })
                    }
                    placeholder="Plan title (e.g., Diabetes Care Q1)"
                    className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={newPlan.condition_or_goal}
                    onChange={(e) =>
                      setNewPlan({
                        ...newPlan,
                        condition_or_goal: e.target.value,
                      })
                    }
                    placeholder="Condition / Treatment Goal"
                    className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    value={newPlan.estimated_budget}
                    onChange={(e) =>
                      setNewPlan({
                        ...newPlan,
                        estimated_budget: e.target.value,
                      })
                    }
                    placeholder="Budget (₹)"
                    className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                  <input
                    type="date"
                    value={newPlan.target_date}
                    onChange={(e) =>
                      setNewPlan({ ...newPlan, target_date: e.target.value })
                    }
                    className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0C546E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094358]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Save Plan
                  </button>
                </div>
                <input
                  type="text"
                  value={newPlan.notes}
                  onChange={(e) =>
                    setNewPlan({ ...newPlan, notes: e.target.value })
                  }
                  placeholder="Optional doctor notes, insurance coverage details, or instructions..."
                  className="mt-2.5 w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                />
              </form>
            )}

            {/* Healthcare Plans List */}
            {loadingPlans ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                Loading healthcare plans...
              </div>
            ) : plans.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No healthcare plans yet. Use the{" "}
                <strong>Treatment Budget Generator</strong> above or{" "}
                <strong>Create Blank Plan</strong> to start tracking
                consultations, tests, expenses & follow-up reminders.
              </div>
            ) : (
              <div className="space-y-5">
                {plans.map((plan) => {
                  const items = plan.items || [];
                  const plannedSum = items.reduce(
                    (acc, i) => acc + Number(i.estimated_cost || 0),
                    0
                  );
                  const actualSum = items.reduce(
                    (acc, i) => acc + Number(i.actual_cost || 0),
                    0
                  );
                  const budget = Number(plan.estimated_budget || 0);
                  const plannedPct =
                    budget > 0
                      ? Math.min(Math.round((plannedSum / budget) * 100), 100)
                      : 0;
                  const actualPct =
                    budget > 0
                      ? Math.min(Math.round((actualSum / budget) * 100), 100)
                      : 0;
                  const overBudget = budget > 0 && actualSum > budget;
                  const draft = newItemByPlan[plan.id] || {};
                  const isEditingThisPlan = editingPlanId === plan.id;

                  return (
                    <div
                      key={plan.id}
                      className="rounded-xl border border-slate-200 bg-white p-5"
                    >
                      {/* Plan Header / Edit Mode */}
                      {isEditingThisPlan ? (
                        <div className="space-y-3 rounded-xl border border-slate-200 bg-[#FAFBFD] p-4">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                            <input
                              type="text"
                              value={editPlanDraft.title || ""}
                              onChange={(e) =>
                                setEditPlanDraft({
                                  ...editPlanDraft,
                                  title: e.target.value,
                                })
                              }
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold"
                              placeholder="Plan title"
                            />
                            <input
                              type="text"
                              value={editPlanDraft.condition_or_goal || ""}
                              onChange={(e) =>
                                setEditPlanDraft({
                                  ...editPlanDraft,
                                  condition_or_goal: e.target.value,
                                })
                              }
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                              placeholder="Goal / Condition"
                            />
                            <input
                              type="number"
                              min="0"
                              value={editPlanDraft.estimated_budget ?? ""}
                              onChange={(e) =>
                                setEditPlanDraft({
                                  ...editPlanDraft,
                                  estimated_budget: e.target.value,
                                })
                              }
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                              placeholder="Budget (₹)"
                            />
                            <input
                              type="date"
                              value={editPlanDraft.target_date || ""}
                              onChange={(e) =>
                                setEditPlanDraft({
                                  ...editPlanDraft,
                                  target_date: e.target.value,
                                })
                              }
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <input
                              type="text"
                              value={editPlanDraft.notes || ""}
                              onChange={(e) =>
                                setEditPlanDraft({
                                  ...editPlanDraft,
                                  notes: e.target.value,
                                })
                              }
                              placeholder="Plan notes..."
                              className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingPlanId(null)}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSavePlanEdit(plan.id)}
                                className="rounded-lg bg-[#0C546E] px-3.5 py-1.5 text-xs font-semibold text-white"
                              >
                                Save Changes
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-base font-bold text-slate-950">
                                {plan.title}
                              </h4>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  plan.status === "completed"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-[#F0F7FA] text-[#0C546E]"
                                }`}
                              >
                                {plan.status}
                              </span>
                              {plan.target_date && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                  <CalendarClock className="h-3 w-3 text-[#0C546E]" />
                                  Target: {plan.target_date}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {plan.condition_or_goal || "Personal Care Plan"}
                              {plan.notes ? ` • ${plan.notes}` : ""}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSyncBudgetToPlanned(plan)}
                              title="Sync budget to sum of planned items"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Sync Budget
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePlanStatus(plan)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {plan.status === "completed"
                                ? "Reopen"
                                : "Mark Completed"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPlanId(plan.id);
                                setEditPlanDraft({
                                  title: plan.title,
                                  condition_or_goal: plan.condition_or_goal,
                                  estimated_budget: plan.estimated_budget,
                                  target_date: plan.target_date || "",
                                  notes: plan.notes || "",
                                  status: plan.status,
                                });
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title="Edit Plan"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePlan(plan.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Delete Plan"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Budget vs Planned vs Actual Expense Meters */}
                      <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-[#FAFBFD] p-3.5 sm:grid-cols-3">
                        <div>
                          <div className="text-[11px] text-slate-500">
                            Estimated Plan Budget
                          </div>
                          <div className="text-sm font-bold text-slate-950">
                            {formatINR(budget)}
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>Planned Consults & Tests</span>
                            <span>{plannedPct}%</span>
                          </div>
                          <div className="text-sm font-bold text-[#0C546E]">
                            {formatINR(plannedSum)}
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-[#0C546E]"
                              style={{ width: `${plannedPct}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>Actual Medical Expenses</span>
                            <span
                              className={
                                overBudget ? "font-bold text-rose-600" : ""
                              }
                            >
                              {actualPct}%
                            </span>
                          </div>
                          <div
                            className={`text-sm font-bold ${
                              overBudget ? "text-rose-600" : "text-emerald-700"
                            }`}
                          >
                            {formatINR(actualSum)}
                            {overBudget && " (Over Budget)"}
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full ${
                                overBudget ? "bg-rose-500" : "bg-emerald-600"
                              }`}
                              style={{ width: `${actualPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Tracked Consultations, Tests & Expenses */}
                      <div className="mt-4 divide-y divide-slate-100">
                        {items.map((item) => {
                          const urgency = !item.is_completed
                            ? getDateUrgency(item.scheduled_date)
                            : null;
                          const isEditingItem = editingItemId === item.id;

                          if (isEditingItem) {
                            return (
                              <div
                                key={item.id}
                                className="grid grid-cols-1 gap-2 bg-[#FAFBFD] p-2.5 sm:grid-cols-12"
                              >
                                <select
                                  value={editItemDraft.item_type}
                                  onChange={(e) =>
                                    setEditItemDraft({
                                      ...editItemDraft,
                                      item_type: e.target.value,
                                    })
                                  }
                                  className="rounded border border-slate-200 bg-white px-2 py-1 text-xs sm:col-span-2"
                                >
                                  {Object.entries(ITEM_TYPE_LABELS).map(
                                    ([k, v]) => (
                                      <option key={k} value={k}>
                                        {v}
                                      </option>
                                    )
                                  )}
                                </select>
                                <input
                                  type="text"
                                  value={editItemDraft.title || ""}
                                  onChange={(e) =>
                                    setEditItemDraft({
                                      ...editItemDraft,
                                      title: e.target.value,
                                    })
                                  }
                                  className="rounded border border-slate-200 bg-white px-2 py-1 text-xs sm:col-span-4"
                                />
                                <input
                                  type="date"
                                  value={editItemDraft.scheduled_date || ""}
                                  onChange={(e) =>
                                    setEditItemDraft({
                                      ...editItemDraft,
                                      scheduled_date: e.target.value,
                                    })
                                  }
                                  className="rounded border border-slate-200 bg-white px-2 py-1 text-xs sm:col-span-2"
                                />
                                <input
                                  type="number"
                                  min="0"
                                  value={editItemDraft.estimated_cost ?? ""}
                                  onChange={(e) =>
                                    setEditItemDraft({
                                      ...editItemDraft,
                                      estimated_cost: e.target.value,
                                    })
                                  }
                                  placeholder="Est ₹"
                                  className="rounded border border-slate-200 bg-white px-2 py-1 text-xs sm:col-span-1"
                                />
                                <input
                                  type="number"
                                  min="0"
                                  value={editItemDraft.actual_cost ?? ""}
                                  onChange={(e) =>
                                    setEditItemDraft({
                                      ...editItemDraft,
                                      actual_cost: e.target.value,
                                    })
                                  }
                                  placeholder="Paid ₹"
                                  className="rounded border border-slate-200 bg-white px-2 py-1 text-xs sm:col-span-1"
                                />
                                <div className="flex justify-end gap-1 sm:col-span-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSaveItemEdit(plan.id, item.id)
                                    }
                                    className="rounded bg-[#0C546E] px-2.5 py-1 text-xs font-semibold text-white"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingItemId(null)}
                                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={item.is_completed}
                                  onChange={() =>
                                    handleToggleItem(plan.id, item)
                                  }
                                  className="mt-0.5 rounded border-slate-300 text-[#0C546E]"
                                />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="rounded bg-[#F0F7FA] px-1.5 py-0.5 text-[10px] font-semibold text-[#0C546E]">
                                      {ITEM_TYPE_LABELS[item.item_type] ||
                                        item.item_type}
                                    </span>
                                    <span
                                      className={
                                        item.is_completed
                                          ? "text-slate-400 line-through"
                                          : "font-semibold text-slate-800"
                                      }
                                    >
                                      {item.title}
                                    </span>
                                  </div>
                                  {item.notes && (
                                    <div className="mt-0.5 text-[11px] text-slate-400">
                                      {item.notes}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                                {item.scheduled_date && (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                                      urgency === "overdue"
                                        ? "bg-rose-50 text-rose-700"
                                        : urgency === "today"
                                        ? "bg-amber-50 text-amber-800"
                                        : "bg-slate-100 text-slate-600"
                                    }`}
                                  >
                                    <Bell className="h-3 w-3" />
                                    {urgency === "overdue"
                                      ? `Overdue (${item.scheduled_date})`
                                      : urgency === "today"
                                      ? "Due Today"
                                      : item.scheduled_date}
                                  </span>
                                )}
                                <span className="text-slate-500">
                                  Est:{" "}
                                  <strong className="text-slate-800">
                                    {formatINR(item.estimated_cost)}
                                  </strong>
                                </span>
                                <span className="text-slate-500">
                                  Paid:{" "}
                                  <strong className="text-emerald-700">
                                    {item.actual_cost !== null &&
                                    item.actual_cost !== undefined
                                      ? formatINR(item.actual_cost)
                                      : "—"}
                                  </strong>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingItemId(item.id);
                                    setEditItemDraft({
                                      item_type: item.item_type,
                                      title: item.title,
                                      scheduled_date: item.scheduled_date || "",
                                      estimated_cost: item.estimated_cost,
                                      actual_cost: item.actual_cost ?? "",
                                      notes: item.notes || "",
                                    });
                                  }}
                                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                  title="Log actual expense or edit item"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteItem(plan.id, item.id)
                                  }
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                  title="Remove item"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Add Planned Consultation / Test / Expense / Reminder */}
                      <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-12">
                        <select
                          value={draft.item_type || "consultation"}
                          onChange={(e) =>
                            setNewItemByPlan({
                              ...newItemByPlan,
                              [plan.id]: { ...draft, item_type: e.target.value },
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-2 py-1.5 text-xs sm:col-span-2"
                        >
                          <option value="consultation">Consultation</option>
                          <option value="diagnostic">Lab / Scan</option>
                          <option value="treatment">Treatment</option>
                          <option value="medicine">Medicines</option>
                          <option value="follow_up">Follow-Up</option>
                        </select>
                        <input
                          type="text"
                          value={draft.title || ""}
                          onChange={(e) =>
                            setNewItemByPlan({
                              ...newItemByPlan,
                              [plan.id]: { ...draft, title: e.target.value },
                            })
                          }
                          placeholder="Add consultation, test, expense or follow-up..."
                          className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-1.5 text-xs sm:col-span-4"
                        />
                        <input
                          type="date"
                          value={draft.scheduled_date || ""}
                          onChange={(e) =>
                            setNewItemByPlan({
                              ...newItemByPlan,
                              [plan.id]: {
                                ...draft,
                                scheduled_date: e.target.value,
                              },
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-2 py-1.5 text-xs sm:col-span-2"
                        />
                        <input
                          type="number"
                          min="0"
                          value={draft.estimated_cost || ""}
                          onChange={(e) =>
                            setNewItemByPlan({
                              ...newItemByPlan,
                              [plan.id]: {
                                ...draft,
                                estimated_cost: e.target.value,
                              },
                            })
                          }
                          placeholder="Est ₹"
                          className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-2 py-1.5 text-xs sm:col-span-1"
                        />
                        <input
                          type="number"
                          min="0"
                          value={draft.actual_cost || ""}
                          onChange={(e) =>
                            setNewItemByPlan({
                              ...newItemByPlan,
                              [plan.id]: {
                                ...draft,
                                actual_cost: e.target.value,
                              },
                            })
                          }
                          placeholder="Paid ₹"
                          className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-2 py-1.5 text-xs sm:col-span-2"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddItem(plan.id)}
                          className="rounded-lg bg-[#0C546E] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#094358] sm:col-span-1"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SUBTAB 2: SCHEDULED APPOINTMENTS & FOLLOW-UP REMINDERS */}
        {subTab === "reminders" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "all", label: `All (${remindersPayload.counts?.total ?? 0})` },
                    {
                      id: "due",
                      label: `Overdue / Today (${
                        (remindersPayload.counts?.overdue || 0) +
                        (remindersPayload.counts?.today || 0)
                      })`,
                    },
                    { id: "follow_up", label: "Plan Follow-Ups & Tasks" },
                    {
                      id: "appointments",
                      label: "Doctor & Lab Bookings",
                    },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setReminderFilter(f.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        reminderFilter === f.id
                          ? "bg-[#0C546E] text-white"
                          : "bg-slate-100 text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredReminders.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  No scheduled reminders match this filter. Book a doctor visit,
                  schedule a lab test, or add a follow-up reminder on the right.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {filteredReminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            rem.urgency === "overdue"
                              ? "bg-rose-50 text-rose-600"
                              : rem.urgency === "today"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-[#F0F7FA] text-[#0C546E]"
                          }`}
                        >
                          <Bell className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-950">
                              {rem.title}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                rem.urgency === "overdue"
                                  ? "bg-rose-100 text-rose-800"
                                  : rem.urgency === "today"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-[#F0F7FA] text-[#0C546E]"
                              }`}
                            >
                              {rem.urgency === "overdue"
                                ? "Overdue"
                                : rem.urgency === "today"
                                ? "Due Today"
                                : rem.urgency === "soon"
                                ? `In ${rem.days_left} day(s)`
                                : rem.scheduled_date}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {rem.subtitle} • {rem.time_label} •{" "}
                            {rem.scheduled_date}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-slate-800">
                          {formatINR(rem.estimated_cost)}
                        </span>
                        {rem.can_complete && (
                          <button
                            type="button"
                            onClick={() => handleCompleteReminderItem(rem)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-[#0C546E] hover:bg-[#F0F7FA]"
                          >
                            Mark Done
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Schedule Quick Follow-Up Reminder */}
            <div className="lg:col-span-4">
              <form
                onSubmit={handleAddQuickReminder}
                className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4.5 w-4.5 text-[#0C546E]" />
                  <h3 className="text-sm font-bold text-slate-950">
                    Schedule Follow-Up Reminder
                  </h3>
                </div>
                <p className="text-xs text-slate-500">
                  Add an appointment or post-visit follow-up reminder to any of
                  your healthcare plans.
                </p>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Select Healthcare Plan
                  </label>
                  <select
                    required
                    value={quickReminder.plan_id}
                    onChange={(e) =>
                      setQuickReminder({
                        ...quickReminder,
                        plan_id: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  >
                    {plans.length === 0 && (
                      <option value="">Create a care plan first</option>
                    )}
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Reminder Title
                  </label>
                  <input
                    type="text"
                    required
                    value={quickReminder.title}
                    onChange={(e) =>
                      setQuickReminder({
                        ...quickReminder,
                        title: e.target.value,
                      })
                    }
                    placeholder="e.g., Orthopedic 14-day review"
                    className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Reminder Date
                    </label>
                    <input
                      type="date"
                      required
                      value={quickReminder.scheduled_date}
                      onChange={(e) =>
                        setQuickReminder({
                          ...quickReminder,
                          scheduled_date: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Est. Fee (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={quickReminder.estimated_cost}
                      onChange={(e) =>
                        setQuickReminder({
                          ...quickReminder,
                          estimated_cost: e.target.value,
                        })
                      }
                      placeholder="500"
                      className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={plans.length === 0}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0C546E] py-2.5 text-xs font-semibold text-white hover:bg-[#094358] disabled:bg-slate-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save Reminder
                </button>
              </form>
            </div>
          </div>
        )}

        {/* SUBTAB 3: BASIC HEALTH PROFILE WITH CONSENT */}
        {subTab === "profile" && (
          <form
            onSubmit={handleSaveProfile}
            className="grid grid-cols-1 gap-6 lg:grid-cols-12"
          >
            {/* Left 7 Cols: Clinical & Personal Profile */}
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-[#0C546E]" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-950">
                      Basic Health & Insurance Profile
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Used to personalize cost estimates, AI guidance & doctor
                      visits when consent is granted.
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    profileForm.health_data_consent
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {profileForm.health_data_consent
                    ? "Consent Active"
                    : "Consent Off"}
                </span>
              </div>

              {profileSavedMsg && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {profileSavedMsg}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={profileForm.full_name}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        full_name: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    City
                  </label>
                  <input
                    type="text"
                    value={profileForm.city}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, city: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Age
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={profileForm.age}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, age: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Blood Group
                  </label>
                  <select
                    value={profileForm.blood_group}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        blood_group: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg || "none"} value={bg}>
                        {bg || "Select blood group"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Known Allergies
                </label>
                <input
                  type="text"
                  placeholder="e.g., Penicillin, Sulfa drugs, Pollen"
                  value={profileForm.allergies}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      allergies: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Existing / Chronic Conditions
                </label>
                <input
                  type="text"
                  placeholder="e.g., Type 2 Diabetes, Mild Hypertension (comma separated)"
                  value={profileForm.chronic_conditions}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      chronic_conditions: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Emergency Contact (Name & Phone)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Priya Sharma • +91 98..."
                    value={profileForm.emergency_contact}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        emergency_contact: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Preferred Language
                  </label>
                  <select
                    value={profileForm.preferred_language}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        preferred_language: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs"
                  >
                    <option value="auto">Auto (English & हिन्दी)</option>
                    <option value="en">English</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <div className="mb-2.5 text-xs font-bold text-slate-900">
                  Insurance & Deductible Settings
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Plan Type
                    </label>
                    <select
                      value={profileForm.insurance_plan_type}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          insurance_plan_type: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-2 text-xs"
                    >
                      {INSURANCE_PLANS.map((p) => (
                        <option key={p || "none"} value={p}>
                          {p || "Not specified"}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Deductible Remaining (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={profileForm.deductible_remaining}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          deductible_remaining: e.target.value,
                        })
                      }
                      placeholder="e.g., 5000"
                      className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Co-insurance (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={profileForm.coinsurance_rate}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          coinsurance_rate: e.target.value,
                        })
                      }
                      placeholder="20"
                      className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Consent Controls & Save */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#0C546E]" />
                  <h3 className="text-sm font-bold text-slate-950">
                    Health Data Consent & Privacy Controls
                  </h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  You control whether your age, allergies, blood group, and
                  existing conditions are factored into CarePilot treatment
                  budgets, AI consultations, and booked appointments.
                </p>

                <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-[#CBE3EC] bg-[#F0F7FA] p-4 text-xs text-slate-800">
                  <input
                    type="checkbox"
                    checked={profileForm.health_data_consent}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        health_data_consent: e.target.checked,
                      })
                    }
                    className="mt-0.5 rounded border-slate-300 text-[#0C546E]"
                  />
                  <span>
                    <strong>Informed Consent:</strong> I consent to CarePilot AI
                    storing my basic health profile and sharing relevant safety
                    details (allergies, blood group, chronic conditions) with my
                    selected doctors, home labs, and treatment budget estimator.
                  </span>
                </label>

                {user?.profile?.updated_at && (
                  <div className="mt-3 text-[11px] text-slate-500">
                    Last updated:{" "}
                    {new Date(user.profile.updated_at).toLocaleString("en-IN")}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0C546E] py-2.5 text-xs font-semibold text-white transition hover:bg-[#094358] disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {savingProfile
                    ? "Saving Profile..."
                    : "Save Health Profile & Consent"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
