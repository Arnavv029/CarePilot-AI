import {
  Activity,
  Building2,
  Calculator,
  ClipboardList,
  FlaskConical,
  Home,
  Landmark,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  ShieldCheck,
  Stethoscope,
  Trash2,
  UserCircle2,
  X,
} from "lucide-react";

const NAV_GROUPS = [
  {
    heading: "Main Menu",
    items: [
      { id: "overview", label: "Home Dashboard", icon: LayoutDashboard },
      { id: "chat", label: "AI Health Chat", icon: MessageSquare },
      { id: "schemes", label: "Government Schemes", icon: Landmark },
      { id: "insurance", label: "Health Insurance", icon: ShieldCheck },
      { id: "planner", label: "My Health Plan", icon: ClipboardList },
    ],
  },
  {
    heading: "Doctors, Hospitals & Cost",
    items: [
      { id: "optimizer", label: "Cost Estimator", icon: Calculator },
      { id: "discovery", label: "Hospitals & Ambulance", icon: Building2 },
      { id: "doctors", label: "Book a Doctor", icon: Stethoscope },
      { id: "labs", label: "Lab Tests at Home", icon: FlaskConical },
    ],
  },
];

export default function Sidebar({
  user,
  activeTab,
  onSelectTab,
  onGoToLanding,
  onLogout,
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  health,
  isOpenMobile,
  onCloseMobile,
}) {
  const geminiReady = health?.gemini_configured;
  const backendOnline = health?.status === "ok";
  const displayName =
    user?.profile?.full_name ||
    `${user?.first_name || ""} ${user?.last_name || ""}`.trim() ||
    user?.email ||
    "Member";
  const planBadge = user?.profile?.insurance_plan_type || "Standard Profile";

  return (
    <>
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200/90 bg-[#FAFBFD] transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpenMobile ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-14 items-center justify-between border-b border-slate-200/80 bg-white px-4">
          <button
            type="button"
            onClick={onGoToLanding}
            className="flex items-center text-left"
            title="View Landing Page"
          >
            <img
              src="/logo.png"
              alt="CarePilot AI"
              className="h-7 w-auto object-contain"
            />
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onGoToLanding}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              title="Back to Home"
              aria-label="Go to Landing Page"
            >
              <Home className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Grouped Navigation + Recent AI Chats */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3.5">
          <nav className="space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.heading}>
                <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.heading}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectTab(item.id);
                          onCloseMobile();
                        }}
                        className={`relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                          isActive
                            ? "bg-white text-slate-950 shadow-2xs ring-1 ring-slate-200/90"
                            : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
                        }`}
                      >
                        {isActive && (
                          <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-[#0C546E]" />
                        )}
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? "text-[#0C546E]" : "text-slate-400"
                          }`}
                        />
                        <span
                          className={`truncate text-xs ${
                            isActive ? "font-semibold" : "font-medium"
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* AI Consultation History */}
          <div className="mt-5 border-t border-slate-200/80 pt-3.5">
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Recent AI Chats
              </span>
              <button
                type="button"
                onClick={() => {
                  onCreateSession();
                  onSelectTab("chat");
                  onCloseMobile();
                }}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-[#0C546E] transition hover:bg-white hover:ring-1 hover:ring-slate-200"
              >
                <Plus className="h-3 w-3" />
                New
              </button>
            </div>

            <div className="space-y-0.5">
              {sessions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 px-3 py-2.5 text-center text-[11px] text-slate-400">
                  No AI chats yet.
                </div>
              ) : (
                sessions.slice(0, 6).map((session) => {
                  const isSelected =
                    activeTab === "chat" && session.id === activeSessionId;
                  return (
                    <div
                      key={session.id}
                      className={`group flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition ${
                        isSelected
                          ? "bg-[#F0F7FA] text-[#0C546E]"
                          : "text-slate-600 hover:bg-white/70"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSession(session.id);
                          onSelectTab("chat");
                          onCloseMobile();
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-xs font-medium">
                          {session.title || "New Consultation"}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(session.id);
                        }}
                        className="rounded p-1 text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                        title="Delete conversation"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* User Profile & System Footer */}
        <div className="space-y-2 border-t border-slate-200/80 bg-white p-3">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-[#FAFBFD] p-2">
            <div className="flex min-w-0 items-center gap-2">
              <UserCircle2 className="h-7 w-7 shrink-0 text-[#0C546E]" />
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-900">
                  {displayName}
                </div>
                <div className="truncate text-[11px] text-slate-500">
                  {planBadge}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center justify-between px-1 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  backendOnline ? "bg-emerald-500" : "bg-rose-500"
                }`}
              />
              {backendOnline ? "Connected" : "Offline"}
            </span>
            <span className="flex items-center gap-1">
              <Activity className="h-3 w-3 text-[#0C546E]" />
              <span
                className={
                  geminiReady
                    ? "font-medium text-[#0C546E]"
                    : "text-amber-600"
                }
              >
                {geminiReady ? "AI Ready" : "Key Needed"}
              </span>
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
