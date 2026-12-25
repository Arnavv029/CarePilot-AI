import { useCallback, useEffect, useState } from "react";
import { MapPin, Menu, MessageSquare } from "lucide-react";
import AuthPages from "./components/AuthPages";
import ChatWorkspace from "./components/ChatWorkspace";
import CostOptimizerView from "./components/CostOptimizerView";
import DashboardOverview from "./components/DashboardOverview";
import DiscoveryAndCompareView from "./components/DiscoveryAndCompareView";
import DoctorsAppointmentsView from "./components/DoctorsAppointmentsView";
import GovernmentSchemesView from "./components/GovernmentSchemesView";
import HealthPlannerView from "./components/HealthPlannerView";
import HomeLabTestsView from "./components/HomeLabTestsView";
import InsuranceView from "./components/InsuranceView";
import LandingPage from "./components/LandingPage";
import Sidebar from "./components/Sidebar";
import { api, getAuthToken, setAuthToken } from "./services/api";

export default function App() {
  const [page, setPage] = useState("landing"); // "landing" | "login" | "register" | "app"
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [activeTab, setActiveTab] = useState("overview");
  const [doctorDefaultCity, setDoctorDefaultCity] = useState("");
  const [health, setHealth] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [activeSessionDetail, setActiveSessionDetail] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState(null);
  const [draftPrompt, setDraftPrompt] = useState("");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [insuranceContext, setInsuranceContext] = useState({
    city: "",
    planType: "",
    deductibleRemaining: "",
    coinsuranceRate: "",
    networkStatus: "",
  });

  const hydrateInsuranceFromUser = useCallback((userObj) => {
    const profile = userObj?.profile;
    if (!profile) return;
    setInsuranceContext({
      city: "",
      planType: profile.insurance_plan_type || "",
      deductibleRemaining:
        profile.deductible_remaining !== null &&
        profile.deductible_remaining !== undefined
          ? String(profile.deductible_remaining)
          : "",
      coinsuranceRate:
        profile.coinsurance_rate !== null &&
        profile.coinsurance_rate !== undefined
          ? String(profile.coinsurance_rate)
          : "",
      networkStatus: profile.preferred_network || "",
    });
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    try {
      const [healthRes, sessionList] = await Promise.all([
        api.checkHealth(),
        api.listSessions(),
      ]);
      setHealth(healthRes);
      setSessions(sessionList || []);
      setActiveSessionId((prev) =>
        prev && sessionList?.some((s) => s.id === prev)
          ? prev
          : sessionList?.[0]?.id || null
      );
    } catch {
      setHealth({ status: "offline", gemini_configured: false });
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      api
        .checkHealth()
        .then((h) => {
          if (active) setHealth(h);
        })
        .catch(() => {
          if (active) setHealth({ status: "offline", gemini_configured: false });
        });

      const token = getAuthToken();
      if (!token) {
        if (active) setAuthChecking(false);
        return;
      }

      try {
        let me;
        try {
          me = await api.getMe();
        } catch (firstErr) {
          if (firstErr?.status === 401 || firstErr?.status === 403) {
            throw firstErr;
          }
          await new Promise((resolve) => setTimeout(resolve, 2000));
          me = await api.getMe();
        }
        if (!active) return;
        setUser(me);
        hydrateInsuranceFromUser(me);
        await loadWorkspaceData();
      } catch (err) {
        if (err?.status === 401 || err?.status === 403) {
          setAuthToken("");
        }
        if (active) setUser(null);
      } finally {
        if (active) setAuthChecking(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [hydrateInsuranceFromUser, loadWorkspaceData]);

  useEffect(() => {
    if (!user || !activeSessionId) {
      setActiveSessionDetail(null);
      setMessages([]);
      return;
    }

    let cancelled = false;
    api
      .getSession(activeSessionId)
      .then((detail) => {
        if (!cancelled) {
          setActiveSessionDetail(detail);
          setMessages(detail.messages || []);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user, activeSessionId]);

  const handleAuthSuccess = async (authenticatedUser) => {
    setUser(authenticatedUser);
    hydrateInsuranceFromUser(authenticatedUser);
    await loadWorkspaceData();
    setPage("app");
    setActiveTab(draftPrompt ? "chat" : "overview");
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setSessions([]);
    setActiveSessionId(null);
    setActiveSessionDetail(null);
    setMessages([]);
    setPage("landing");
  };

  const handleCreateSession = async () => {
    setChatError(null);
    try {
      const created = await api.createSession({ title: "New Consultation" });
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.id);
      setActiveSessionDetail(created);
      setMessages([]);
      return created.id;
    } catch (err) {
      setChatError(err.message || "Could not create a new consultation.");
      return null;
    }
  };

  const handleDeleteSession = async (sessionId) => {
    try {
      await api.deleteSession(sessionId);
      setSessions((prev) => {
        const remaining = prev.filter((s) => s.id !== sessionId);
        if (activeSessionId === sessionId) {
          setActiveSessionId(remaining[0]?.id || null);
        }
        return remaining;
      });
    } catch (err) {
      setChatError(err.message || "Failed to delete conversation.");
    }
  };

  const handleSendMessage = async (text, contextPayload, language = "auto") => {
    setChatError(null);
    setIsSending(true);

    try {
      let targetSessionId = activeSessionId;
      if (!targetSessionId) {
        const created = await api.createSession({ title: "New Consultation" });
        setSessions((prev) => [created, ...prev]);
        targetSessionId = created.id;
        setActiveSessionId(created.id);
        setActiveSessionDetail(created);
      }

      const optimisticUserMessage = {
        id: `temp-${Date.now()}`,
        role: "user",
        content: text,
        metadata: contextPayload ? { context: contextPayload } : {},
      };
      setMessages((prev) => [...prev, optimisticUserMessage]);

      const result = await api.sendMessage(
        targetSessionId,
        text,
        contextPayload,
        language
      );

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUserMessage.id),
        result.user_message,
        result.assistant_message,
      ]);
      setActiveSessionDetail(result.session);
      setSessions((prev) => {
        const withoutCurrent = prev.filter((s) => s.id !== result.session.id);
        return [result.session, ...withoutCurrent];
      });
      return result.assistant_message;
    } catch (err) {
      setMessages((prev) =>
        prev.filter((m) => !String(m.id).startsWith("temp-"))
      );
      setChatError(err.message || "Failed to send message.");
      return null;
    } finally {
      setIsSending(false);
    }
  };

  const handleSendVoiceMessage = async (
    audioBlob,
    contextPayload,
    language = "auto",
    transcriptHint = ""
  ) => {
    setChatError(null);
    setIsSending(true);

    try {
      let targetSessionId = activeSessionId;
      if (!targetSessionId) {
        const created = await api.createSession({ title: "New Consultation" });
        setSessions((prev) => [created, ...prev]);
        targetSessionId = created.id;
        setActiveSessionId(created.id);
        setActiveSessionDetail(created);
      }

      const optimisticUserMessage = {
        id: `temp-voice-${Date.now()}`,
        role: "user",
        content: transcriptHint || "Voice message (processing audio...)",
        metadata: { input_mode: "voice" },
      };
      setMessages((prev) => [...prev, optimisticUserMessage]);

      const result = await api.sendVoiceMessage(
        targetSessionId,
        audioBlob,
        contextPayload,
        language,
        transcriptHint
      );

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUserMessage.id),
        result.user_message,
        result.assistant_message,
      ]);
      setActiveSessionDetail(result.session);
      setSessions((prev) => {
        const withoutCurrent = prev.filter((s) => s.id !== result.session.id);
        return [result.session, ...withoutCurrent];
      });
      return result.assistant_message;
    } catch (err) {
      setMessages((prev) =>
        prev.filter((m) => !String(m.id).startsWith("temp-"))
      );
      setChatError(err.message || "Failed to process voice message.");
      return null;
    } finally {
      setIsSending(false);
    }
  };

  const handleAskAIFromTool = (promptText) => {
    setDraftPrompt(promptText);
    if (user) {
      setActiveTab("chat");
      setPage("app");
    } else {
      setPage("register");
    }
  };

  const handleConsumeDraftPrompt = useCallback(() => {
    setDraftPrompt("");
  }, []);

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm font-medium text-[#0C546E]">
        Loading CarePilot AI...
      </div>
    );
  }

  if (page === "landing") {
    return (
      <LandingPage
        user={user}
        onNavigateLogin={() => setPage("login")}
        onNavigateRegister={() => setPage("register")}
        onOpenWorkspace={(tab = "overview") => {
          setActiveTab(tab);
          setPage("app");
        }}
        onAskAIFromLanding={handleAskAIFromTool}
      />
    );
  }

  if (page === "login" || page === "register") {
    return (
      <AuthPages
        mode={page}
        onSwitchMode={(nextMode) => setPage(nextMode)}
        onBackToLanding={() => setPage("landing")}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar
        user={user}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onGoToLanding={() => setPage("landing")}
        onLogout={handleLogout}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={(id) => {
          setChatError(null);
          setActiveSessionId(id);
        }}
        onCreateSession={handleCreateSession}
        onDeleteSession={handleDeleteSession}
        health={health}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Unified Desktop + Mobile Top Utility Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200/90 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 lg:hidden"
            >
              <Menu className="h-4 w-4" />
              Menu
            </button>
            <img
              src="/logo.png"
              alt="CarePilot AI"
              className="h-6 w-auto object-contain lg:hidden"
            />
            <div className="hidden items-center gap-2 text-xs text-slate-500 lg:flex">
              <span className="font-semibold text-slate-900">
                {
                  {
                    overview: "Home Dashboard",
                    chat: "AI Health Chat",
                    schemes: "Government Healthcare Schemes",
                    insurance: "Health Insurance Guide",
                    optimizer: "Medical Cost Estimator",
                    discovery: "Hospitals & Ambulance",
                    doctors: "Book a Doctor",
                    labs: "Lab Tests at Home",
                    planner: "My Health Plan & Profile",
                  }[activeTab]
                }
              </span>
              <span className="text-slate-300">/</span>
              <span className="inline-flex items-center gap-1 text-slate-500">
                <MapPin className="h-3 w-3 text-[#0C546E]" />
                {user?.profile?.city &&
                user.profile.city.toLowerCase() !== "bengaluru"
                  ? user.profile.city
                  : "Bhopal"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {activeTab !== "chat" && (
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#FAFBFD] px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#0C546E]/40 hover:text-[#0C546E]"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#0C546E]" />
                <span className="hidden sm:inline">Ask AI (EN / हिं)</span>
              </button>
            )}
            <span className="hidden rounded-full bg-[#F0F7FA] px-3 py-1 text-xs font-semibold text-[#0C546E] sm:inline-block">
              {user?.profile?.insurance_plan_type || "CarePilot Member"}
            </span>
          </div>
        </header>

        <main className="min-h-0 flex-1">
          {activeTab === "overview" && (
            <DashboardOverview
              user={user}
              onNavigateTab={setActiveTab}
              onAskAI={handleAskAIFromTool}
            />
          )}

          {activeTab === "chat" && (
            <ChatWorkspace
              session={activeSessionDetail}
              messages={messages}
              isSending={isSending}
              error={chatError}
              health={health}
              insuranceContext={insuranceContext}
              onUpdateInsuranceContext={setInsuranceContext}
              onSendMessage={handleSendMessage}
              onSendVoiceMessage={handleSendVoiceMessage}
              onClearError={() => setChatError(null)}
              draftPrompt={draftPrompt}
              onConsumeDraftPrompt={handleConsumeDraftPrompt}
            />
          )}

          {activeTab === "optimizer" && (
            <CostOptimizerView user={user} onAskAI={handleAskAIFromTool} />
          )}

          {activeTab === "schemes" && (
            <GovernmentSchemesView user={user} onRequireLogin={() => setPage("login")} />
          )}

          {activeTab === "insurance" && (
            <InsuranceView user={user} />
          )}

          {activeTab === "discovery" && (
            <DiscoveryAndCompareView user={user} onAskAI={handleAskAIFromTool} />
          )}

          {activeTab === "doctors" && (
            <DoctorsAppointmentsView
              user={user}
              defaultCity={doctorDefaultCity}
            />
          )}

          {activeTab === "labs" && (
            <HomeLabTestsView user={user} onAskAI={handleAskAIFromTool} />
          )}

          {activeTab === "planner" && (
            <HealthPlannerView
              user={user}
              onUserUpdated={(updatedUser) => {
                setUser(updatedUser);
                hydrateInsuranceFromUser(updatedUser);
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
