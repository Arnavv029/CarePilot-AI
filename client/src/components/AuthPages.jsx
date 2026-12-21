import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bot,
  Calculator,
  Eye,
  EyeOff,
  FlaskConical,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { api } from "../services/api";

const PLAN_TYPES = [
  "PPO",
  "HDHP / HSA",
  "HMO",
  "EPO",
  "Medicare / Medicaid",
  "Uninsured / Self-Pay",
];

export default function AuthPages({
  mode,
  onSwitchMode,
  onBackToLanding,
  onAuthSuccess,
}) {
  const isRegister = mode === "register";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [insurancePlanType, setInsurancePlanType] = useState("PPO");
  const [preferredNetwork, setPreferredNetwork] = useState("In-Network");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (isRegister) {
      if (!fullName.trim()) {
        setError("Please enter your full name.");
        return;
      }
      if (password.length < 6) {
        setError("Password must be at least 6 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    setLoading(true);
    try {
      const data = isRegister
        ? await api.register({
            full_name: fullName.trim(),
            email: email.trim(),
            password,
            insurance_plan_type: insurancePlanType,
            preferred_network: preferredNetwork,
          })
        : await api.login({
            email: email.trim(),
            password,
          });
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err.message || "Authentication failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-12">
      {/* Left Architectural Editorial Column */}
      <div className="hidden flex-col justify-between border-r border-slate-200 bg-slate-950 p-10 text-white lg:col-span-5 lg:flex">
        <div>
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to CarePilot Home
          </button>

          <div className="mt-10 inline-flex items-center rounded-xl bg-white px-4 py-2.5">
            <img
              src="/logo.png"
              alt="CarePilot AI"
              className="h-7 w-auto object-contain"
            />
          </div>

          <h1 className="mt-10 text-3xl font-bold leading-tight tracking-tight text-white">
            One Private Workspace for Care Navigation & Cost Control
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Access bilingual healthcare guidance, itemized cost quotations,
            Bhopal hospitals & doctors, and online lab test reports.
          </p>
        </div>

        {/* Clean Module Summary List */}
        <div className="divide-y divide-white/10 border-y border-white/10 py-2">
          {[
            {
              icon: Bot,
              title: "English & हिन्दी AI Navigator",
              desc: "Voice and text triage for symptoms, medicines & specialty guidance.",
            },
            {
              icon: Calculator,
              title: "ML Cost Quotation Engine",
              desc: "Hospital type, room category, ICU & insurance OOP breakdown.",
            },
            {
              icon: FlaskConical,
              title: "Doctors, Receipts & Lab Reports",
              desc: "Book Bhopal specialists & home sample collection directly.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3 py-4">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sky-300">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">
                    {item.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {item.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-sky-400" />
          Token-isolated personal portal • Educational care navigation
        </div>
      </div>

      {/* Right Airy Form Column */}
      <div className="flex min-h-screen flex-col justify-center bg-white px-5 py-10 sm:px-10 lg:col-span-7">
        <div className="mx-auto w-full max-w-[410px]">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </button>
            <img
              src="/logo.png"
              alt="CarePilot AI"
              className="h-7 w-auto object-contain"
            />
          </div>

          {/* Clean Underline Tabs */}
          <div className="flex border-b border-slate-200">
            <button
              type="button"
              onClick={() => {
                setError("");
                onSwitchMode("login");
              }}
              className={`border-b-2 px-1 pb-3 text-sm font-semibold transition ${
                !isRegister
                  ? "border-[#0C546E] text-slate-950"
                  : "border-transparent text-slate-400 hover:text-slate-700"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setError("");
                onSwitchMode("register");
              }}
              className={`ml-6 border-b-2 px-1 pb-3 text-sm font-semibold transition ${
                isRegister
                  ? "border-[#0C546E] text-slate-950"
                  : "border-transparent text-slate-400 hover:text-slate-700"
              }`}
            >
              Create Account
            </button>
          </div>

          <div className="mt-7">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              {isRegister ? "Create your account" : "Welcome back"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {isRegister
                ? "Set up your private CarePilot account in seconds."
                : "Sign in to continue to your healthcare dashboard."}
            </p>
          </div>

          {error && (
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {isRegister && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-3.5 text-sm text-slate-900 focus:border-[#0C546E] focus:outline-none focus:ring-2 focus:ring-[#0C546E]/15"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-3.5 text-sm text-slate-900 focus:border-[#0C546E] focus:outline-none focus:ring-2 focus:ring-[#0C546E]/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    isRegister ? "Minimum 6 characters" : "Enter your password"
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-10 text-sm text-slate-900 focus:border-[#0C546E] focus:outline-none focus:ring-2 focus:ring-[#0C546E]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2 rounded-md p-0.5 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {isRegister && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-3.5 text-sm text-slate-900 focus:border-[#0C546E] focus:outline-none focus:ring-2 focus:ring-[#0C546E]/15"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-[#FAFBFD] p-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      Insurance Plan
                    </label>
                    <select
                      value={insurancePlanType}
                      onChange={(e) => setInsurancePlanType(e.target.value)}
                      className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-[#0C546E] focus:outline-none"
                    >
                      {PLAN_TYPES.map((plan) => (
                        <option key={plan} value={plan}>
                          {plan}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                      Network Preference
                    </label>
                    <select
                      value={preferredNetwork}
                      onChange={(e) => setPreferredNetwork(e.target.value)}
                      className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-[#0C546E] focus:outline-none"
                    >
                      <option value="In-Network">In-Network</option>
                      <option value="Out-of-Network">Out-of-Network</option>
                      <option value="Uninsured / Self-Pay">Self-Pay</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0C546E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#094358] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? isRegister
                  ? "Creating Account..."
                  : "Signing In..."
                : isRegister
                ? "Create Account"
                : "Sign In"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            {isRegister ? "Already have an account? " : "New to CarePilot AI? "}
            <button
              type="button"
              onClick={() => {
                setError("");
                onSwitchMode(isRegister ? "login" : "register");
              }}
              className="font-semibold text-[#0C546E] hover:underline"
            >
              {isRegister ? "Sign in" : "Create free account"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
