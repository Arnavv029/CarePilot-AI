import { useState } from "react";
import {
  Activity,
  ArrowRight,
  BadgeDollarSign,
  Bot,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  FileCheck2,
  FlaskConical,
  Lock,
  MapPin,
  Menu,
  Receipt,
  ShieldCheck,
  Stethoscope,
  Truck,
  X,
} from "lucide-react";

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Ask or Estimate",
    desc: "Chat in English or Hindi, check care setting urgency, or estimate procedure costs upfront.",
  },
  {
    num: "02",
    title: "Compare & Select",
    desc: "Compare Bhopal hospitals by condition & budget, browse verified doctors, or pick lab tests.",
  },
  {
    num: "03",
    title: "Book & Track Care",
    desc: "Confirm appointments or home lab pickups, view digital reports, and manage health plans.",
  },
];

const FAQS = [
  {
    q: "How does CarePilot AI help lower out-of-pocket medical expenses?",
    a: "CarePilot estimates itemized treatment costs across Government, Trust, and Private hospitals before admission, compares standalone clinic vs. hospital outpatient rates, surfaces generic medication options, and helps you plan care clearly.",
  },
  {
    q: "Does CarePilot AI replace a physician or diagnose conditions?",
    a: "No. CarePilot AI provides educational healthcare information, care-setting navigation, and cost transparency. Always consult a licensed doctor for diagnoses or call emergency services for acute warning signs.",
  },
  {
    q: "Can I book doctors and home lab tests and get reports online?",
    a: "Yes. Signed-in members can book Bhopal specialists, receive official appointment numbers and payment receipts, book home sample collection or lab center visits, and view completed lab reports directly on the platform.",
  },
  {
    q: "Are English and Hindi both supported in AI chat and voice?",
    a: "Yes. You can switch between English and हिन्दी or type naturally in either language using text or voice input.",
  },
];

export default function LandingPage({
  user,
  onNavigateLogin,
  onNavigateRegister,
  onOpenWorkspace,
  onAskAIFromLanding,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Clean Sticky Header with Official LOGO */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex shrink-0 items-center">
            <img
              src="/logo.png"
              alt="CarePilot AI"
              className="h-8 w-auto object-contain sm:h-9"
            />
          </a>

          <nav className="hidden items-center gap-8 text-[13px] font-medium text-slate-600 md:flex">
            <a href="#how-it-works" className="transition hover:text-slate-950">
              How It Works
            </a>
            <a href="#patient-portal" className="transition hover:text-slate-950">
              Care Modules
            </a>
            <a href="#faq" className="transition hover:text-slate-950">
              FAQ
            </a>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            {user ? (
              <button
                type="button"
                onClick={() => onOpenWorkspace("overview")}
                className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-5 py-2 text-[13px] font-semibold text-white transition hover:bg-[#0C546E]"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onNavigateLogin}
                  className="rounded-full px-4 py-2 text-[13px] font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={onNavigateRegister}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0C546E] px-5 py-2 text-[13px] font-semibold text-white transition hover:bg-[#094358]"
                >
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-100 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-3 text-sm font-medium text-slate-700">
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>
                How It Works
              </a>
              <a href="#patient-portal" onClick={() => setMobileMenuOpen(false)}>
                Care Modules
              </a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)}>
                FAQ
              </a>
              <div className="flex gap-2 pt-2">
                {user ? (
                  <button
                    type="button"
                    onClick={() => onOpenWorkspace("overview")}
                    className="flex-1 rounded-full bg-[#0C546E] px-4 py-2.5 text-center font-semibold text-white"
                  >
                    Open Dashboard
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onNavigateLogin}
                      className="flex-1 rounded-full border border-slate-200 px-4 py-2.5 font-semibold text-slate-700"
                    >
                      Log in
                    </button>
                    <button
                      type="button"
                      onClick={onNavigateRegister}
                      className="flex-1 rounded-full bg-[#0C546E] px-4 py-2.5 font-semibold text-white"
                    >
                      Get Started
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Architectural Split Hero (MediConnect / Helix / FyniteCare pattern) */}
      <section id="top" className="border-b border-slate-100 bg-[#FAFBFD] pb-14 pt-10 sm:pb-20 sm:pt-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Hero Editorial Copy */}
            <div className="lg:col-span-6">
              <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-slate-950 sm:text-5xl lg:text-[3.4rem]">
                Navigate Healthcare. Optimize Every Medical Rupee.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                Get instant bilingual AI health guidance, itemized treatment
                cost quotations, Bhopal hospital & disease comparisons, doctor
                bookings, and home lab reports in one unified portal.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    user ? onOpenWorkspace("overview") : onNavigateRegister()
                  }
                  className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0C546E]"
                >
                  {user ? "Open Patient Workspace" : "Create Free Account"}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#patient-portal"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-400"
                >
                  Explore Care Modules
                </a>
              </div>

              {/* Clean Typographic Metric Bar */}
              <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-slate-200/80 pt-6 text-xs text-slate-500">
                <div>
                  <span className="block text-base font-bold text-slate-950">
                    20+ Treatments
                  </span>
                  ML Cost Quotation Engine
                </div>
                <div>
                  <span className="block text-base font-bold text-slate-950">
                    EN / हिन्दी
                  </span>
                  Text & Voice AI Navigator
                </div>
                <div>
                  <span className="block text-base font-bold text-slate-950">
                    11+ Bhopal Centers
                  </span>
                  Hospitals, Doctors & Labs
                </div>
              </div>
            </div>

            {/* Framed Editorial Visual with Asymmetric Soft Backdrop */}
            <div className="lg:col-span-6">
              <div className="relative mx-auto max-w-xl">
                <div className="overflow-hidden rounded-[2rem] bg-[#E8F2F6] p-3 sm:p-4">
                  {!heroImgFailed ? (
                    <img
                      src="/hero-doctor.jpg"
                      alt="CarePilot Healthcare Specialist"
                      onError={() => setHeroImgFailed(true)}
                      className="h-[360px] w-full rounded-[1.5rem] object-cover object-top sm:h-[430px]"
                    />
                  ) : (
                    <div className="flex h-[360px] flex-col items-center justify-center rounded-[1.5rem] bg-[#0D2E3D] p-8 text-center text-white sm:h-[430px]">
                      <Stethoscope className="h-14 w-14 text-sky-300" />
                      <h3 className="mt-4 text-xl font-bold">CarePilot AI</h3>
                      <p className="mt-2 max-w-xs text-sm text-slate-300">
                        Care navigation, transparent pricing, hospital compare &
                        home diagnostics.
                      </p>
                    </div>
                  )}
                </div>

                {/* Single Quiet Floating Mini-Card */}
                <div className="mt-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-md shadow-slate-900/5 sm:absolute sm:-bottom-5 sm:left-6 sm:right-6 sm:mt-0">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0F7FA] text-[#0C546E]">
                        <Bot className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900">
                          Knee MRI • Cost Optimization Example
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                          <span className="line-through">$2,650 Hospital</span>
                          <span className="font-semibold text-emerald-700">
                            → $625 Standalone Clinic
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onAskAIFromLanding(
                          "How can I save money on a Knee MRI (CPT 73721) by using a standalone imaging center instead of a hospital?"
                        )
                      }
                      className="shrink-0 rounded-full bg-[#0C546E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#094358]"
                    >
                      Ask AI
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Floating Quick Action Dock (Inspired by Reome / MediConnect quick-launch bar) */}
          <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs sm:mt-16">
            <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              {[
                {
                  icon: Bot,
                  label: "Symptom & Medicine AI",
                  sub: "Ask in English or हिन्दी",
                  action: () =>
                    onAskAIFromLanding(
                      "Give me a quick overview of common fever tests, warning signs, and typical outpatient costs."
                    ),
                },
                {
                  icon: Calculator,
                  label: "Itemized Cost Quote",
                  sub: "Room, ICU & OOP breakdown",
                  action: () =>
                    user ? onOpenWorkspace("optimizer") : onNavigateRegister(),
                },
                {
                  icon: Building2,
                  label: "Bhopal Hospitals",
                  sub: "Compare by disease & budget",
                  action: () =>
                    user ? onOpenWorkspace("discovery") : onNavigateRegister(),
                },
                {
                  icon: FlaskConical,
                  label: "Home Lab Collection",
                  sub: "Pickup & online reports",
                  action: () =>
                    user ? onOpenWorkspace("labs") : onNavigateRegister(),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.action}
                    className="group flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition hover:bg-[#F8FAFC]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon className="h-4.5 w-4.5 shrink-0 text-[#0C546E]" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900">
                          {item.label}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          {item.sub}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0C546E]" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Connected 3-Step Flow (MediConnect "How It Works" pattern) */}
      <section id="how-it-works" className="border-b border-slate-100 bg-white py-14 sm:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                How CarePilot Works
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Clear healthcare guidance and cost transparency in three connected steps.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-400">
              Built for patients & family caregivers
            </span>
          </div>

          <div className="relative mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="pointer-events-none absolute left-[16%] right-[16%] top-5 hidden border-t border-dashed border-slate-300 md:block" />
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.num} className="relative flex items-start gap-4 bg-white pr-4">
                <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white font-mono text-xs font-bold text-[#0C546E]">
                  {step.num}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-950">{step.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Portal Feature Trio with Mini UI Previews (MediConnect Patient Portal pattern) */}
      <section id="patient-portal" className="border-t border-slate-100 bg-white py-16 sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Built Around Complete Patient Care Workflows
            </h2>
            <p className="mt-2.5 text-sm text-slate-600">
              From finding the right Bhopal hospital to receiving lab reports
              online—everything stays organized in one account.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Preview Card 1: Bhopal Hospital Compare + Ambulance */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#FAFBFD] p-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0C546E]">
                    Hospital Discovery & Emergency
                  </span>
                  <Truck className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="mt-2 text-lg font-bold text-slate-950">
                  Disease-Based Hospital Ranking
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Filter by city or exact GPS, compare facilities by disease &
                  budget, or dispatch an ambulance without calling.
                </p>

                {/* Mini Preview UI */}
                <div className="mt-5 space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      AIIMS Bhopal / Multi-Specialty
                    </span>
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      Best Match
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> Saket Nagar
                    </span>
                    <span>•</span>
                    <span>24/7 Emergency & ICU</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  user ? onOpenWorkspace("discovery") : onNavigateRegister()
                }
                className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#0C546E] hover:underline"
              >
                Explore Hospital Compare <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Preview Card 2: Doctors & Official Receipt */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#FAFBFD] p-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0C546E]">
                    Doctors & Checkout
                  </span>
                  <Receipt className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="mt-2 text-lg font-bold text-slate-950">
                  Doctor Booking & Live Chat
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Book Bhopal specialists with Razorpay checkout, receive your
                  Appointment Number, and message care desks directly.
                </p>

                {/* Mini Preview UI */}
                <div className="mt-5 space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      Appointment Confirmed
                    </span>
                    <span className="rounded bg-[#F0F7FA] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0C546E]">
                      APT-2026-841
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>In-Clinic / Video Slot</span>
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Receipt Issued
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  user ? onOpenWorkspace("doctors") : onNavigateRegister()
                }
                className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#0C546E] hover:underline"
              >
                Browse Bhopal Doctors <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Preview Card 3: Home Labs & Reports */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#FAFBFD] p-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0C546E]">
                    Home Lab Portal
                  </span>
                  <FileCheck2 className="h-4 w-4 text-slate-400" />
                </div>
                <h3 className="mt-2 text-lg font-bold text-slate-950">
                  Home Pickup & Digital Reports
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Select diagnostic tests with transparent prices, use GPS for
                  home pickup, and access lab reports inside CarePilot.
                </p>

                {/* Mini Preview UI */}
                <div className="mt-5 space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      CBC + HbA1c Panel
                    </span>
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      Report Ready
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Home Sample Collected</span>
                    <span>View Report Online</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  user ? onOpenWorkspace("labs") : onNavigateRegister()
                }
                className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#0C546E] hover:underline"
              >
                Open Home Lab Portal <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Editorial FAQ */}
      <section id="faq" className="border-t border-slate-100 bg-[#FAFBFD] py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <h2 className="text-3xl font-bold tracking-tight text-slate-950">
              Frequently Asked Questions
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Straight answers on how CarePilot AI works, bilingual care
              guidance, doctor bookings, and transparent pricing.
            </p>
            <button
              type="button"
              onClick={() =>
                onAskAIFromLanding(
                  "What features can CarePilot AI help me with across cost estimation, Bhopal doctors, hospitals, and home lab tests?"
                )
              }
              className="mt-6 inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-slate-400"
            >
              <Activity className="h-3.5 w-3.5 text-[#0C546E]" />
              Ask CarePilot AI Directly
            </button>
          </div>

          <div className="space-y-3 lg:col-span-7">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-slate-200 bg-white"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-900"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition ${
                        isOpen ? "rotate-180 text-[#0C546E]" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 px-5 py-3.5 text-xs leading-relaxed text-slate-600">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Clean Slate Footer */}
      <footer className="bg-slate-950 text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-white/10 bg-white/5 p-8 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-2xl font-bold tracking-tight">
                Ready to Take Control of Healthcare Decisions & Costs?
              </h3>
              <p className="mt-1 text-sm text-slate-300">
                Sign in to access bilingual AI triage, treatment quotes,
                Bhopal doctors, and home lab reports.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                user ? onOpenWorkspace("overview") : onNavigateRegister()
              }
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-100"
            >
              {user ? "Open Workspace" : "Get Started Free"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-slate-400 sm:flex-row">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-white px-2.5 py-1.5">
                <img
                  src="/logo.png"
                  alt="CarePilot AI"
                  className="h-6 w-auto object-contain"
                />
              </span>
              <span className="text-slate-300">
                Smart Healthcare Navigator & Cost Optimization Platform
              </span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-sky-400" />
              <span>
                Educational care navigation & billing guidance only. Not clinical advice.
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
