import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bot,
  Building2,
  Calculator,
  CalendarClock,
  ClipboardList,
  FlaskConical,
  Landmark,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { api } from "../services/api";

function formatINR(val) {
  return (
    "₹" +
    Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })
  );
}

export default function DashboardOverview({ user, onNavigateTab, onAskAI }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getDashboardSummary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const displayName =
    user?.profile?.full_name ||
    `${user?.first_name || ""} ${user?.last_name || ""}`.trim() ||
    "Friend";
  const stats = summary?.stats || {};

  const SERVICES = [
    {
      tab: "chat",
      icon: Bot,
      title: "1. AI Health Chat",
      desc: "Ask any question about symptoms, medicines, or costs in English or हिन्दी.",
      cta: "Ask AI Now",
    },
    {
      tab: "schemes",
      icon: Landmark,
      title: "2. Government Health Schemes",
      desc: "Find free government health cover and check if you qualify in 5 simple steps.",
      cta: "See Govt Schemes",
    },
    {
      tab: "optimizer",
      icon: Calculator,
      title: "3. Check Treatment Cost",
      desc: "See estimated hospital, room, test, and doctor charges before visiting.",
      cta: "Estimate Cost",
    },
    {
      tab: "discovery",
      icon: Building2,
      title: "4. Hospitals & Ambulance",
      desc: "Search hospitals nearby, compare options by disease, or call an ambulance.",
      cta: "Find Hospitals",
    },
    {
      tab: "doctors",
      icon: Stethoscope,
      title: "5. Book a Doctor",
      desc: "Book clinic or video appointments, pay safely, and chat with clinic desks.",
      cta: "Book Doctor",
    },
    {
      tab: "labs",
      icon: FlaskConical,
      title: "6. Lab Tests at Home",
      desc: "Book blood tests from home and view your test reports online.",
      cta: "Book Lab Test",
    },
    {
      tab: "planner",
      icon: ClipboardList,
      title: "7. My Health Plan & Profile",
      desc: "Manage treatment budgets, follow-up reminders, and your health details.",
      cta: "Open Health Plan",
    },
    {
      tab: "insurance",
      icon: ShieldCheck,
      title: "8. Health Insurance Guide",
      desc: "Browse & compare health insurance plans, check waiting periods, and find network hospitals.",
      cta: "Explore Insurance",
    },
  ];

  return (
    <div className="h-full overflow-y-auto bg-[#F8FAFC] p-5 sm:p-8">
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Clean, Warm Welcome Section */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-950">
              Hello, {displayName}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Welcome to CarePilot AI. Pick any option below—everything is easy
              to use step by step.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onAskAI(
                "Hello! Help me understand which doctor, test, or government scheme could help me."
              )
            }
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0C546E] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#094358]"
          >
            <Bot className="h-4 w-4" />
            Ask AI Health Chat
          </button>
        </div>

        {/* Plain Language Status Row */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigateTab("doctors")}
            className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-[#0C546E]"
          >
            <div className="text-xs text-slate-500">Doctor Visits</div>
            <div className="mt-1 text-2xl font-bold text-slate-950">
              {loading ? "—" : stats.upcoming_appointments ?? 0}
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#0C546E]">
              Upcoming
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("labs")}
            className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-[#0C546E]"
          >
            <div className="text-xs text-slate-500">Lab Tests</div>
            <div className="mt-1 text-2xl font-bold text-slate-950">
              {loading ? "—" : stats.lab_bookings_total ?? 0}
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#0C546E]">
              {stats.lab_reports_ready ?? 0} report(s) ready
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("planner")}
            className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-[#0C546E]"
          >
            <div className="text-xs text-slate-500">Health Plans</div>
            <div className="mt-1 text-2xl font-bold text-slate-950">
              {loading ? "—" : stats.active_health_plans ?? 0}
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#0C546E]">
              {formatINR(stats.total_plan_budget)} budget
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab("schemes")}
            className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-[#0C546E]"
          >
            <div className="text-xs text-slate-500">Govt Schemes</div>
            <div className="mt-1 text-2xl font-bold text-slate-950">12</div>
            <div className="mt-0.5 text-xs font-medium text-[#0C546E]">
              Check eligibility
            </div>
          </button>
        </div>

        {/* Simple, Clear Service Grid */}
        <div>
          <h2 className="text-lg font-bold text-slate-950">
            What would you like to do?
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Click any box below to open that service.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((svc) => {
              const Icon = svc.icon;
              return (
                <button
                  key={svc.tab}
                  type="button"
                  onClick={() => onNavigateTab(svc.tab)}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-[#0C546E] hover:shadow-xs"
                >
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F0F7FA] text-[#0C546E]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-slate-950">
                      {svc.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {svc.desc}
                    </p>
                  </div>

                  <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0C546E]">
                    <span>{svc.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Simple Upcoming Reminders Box */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#0C546E]" />
              <h3 className="text-sm font-bold text-slate-950">
                Your Upcoming Checkups & Bookings
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("planner")}
              className="text-xs font-semibold text-[#0C546E] hover:underline"
            >
              See all
            </button>
          </div>

          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {summary?.recent_appointments?.slice(0, 2).map((appt) => (
              <div
                key={appt.id}
                className="flex items-center justify-between py-2.5"
              >
                <span className="font-medium text-slate-900">
                  Doctor Visit: {appt.doctor_name} on {appt.appointment_date} (
                  {appt.time_slot})
                </span>
                {appt.appointment_number && (
                  <span className="rounded bg-[#F0F7FA] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0C546E]">
                    {appt.appointment_number}
                  </span>
                )}
              </div>
            ))}

            {summary?.upcoming_reminders?.slice(0, 3).map((rem) => (
              <div
                key={rem.id}
                className="flex items-center justify-between py-2.5"
              >
                <span className="font-medium text-slate-800">{rem.title}</span>
                <span className="text-slate-500">
                  {rem.scheduled_date || "Planned"}
                </span>
              </div>
            ))}

            {!summary?.recent_appointments?.length &&
              !summary?.upcoming_reminders?.length && (
                <p className="py-4 text-center text-slate-500">
                  Nothing scheduled yet. Use{" "}
                  <strong>Book a Doctor</strong> or{" "}
                  <strong>My Health Plan</strong> anytime.
                </p>
              )}
          </div>
        </div>
      </div>
    </div>
  );
}
