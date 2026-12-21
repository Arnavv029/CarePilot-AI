import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  FileText,
  KeyRound,
  Languages,
  Mic,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Square,
  Stethoscope,
  User,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import FormattedMessage from "./FormattedMessage";

const STARTER_PROMPTS = [
  {
    title: "Disease Overview (English)",
    prompt:
      "Give me a clear overview of Type 2 Diabetes symptoms, essential lab tests (HbA1c), and how to keep consultation & medicine costs low.",
    badge: "English • Care + Cost",
  },
  {
    title: "हिन्दी में स्वास्थ्य व खर्च सलाह (Hindi)",
    prompt:
      "मुझे घुटने के दर्द के लिए MRI टेस्ट और ऑर्थोपेडिक डॉक्टर के खर्च के बारे में बताएं। अस्पताल और डायग्नोस्टिक सेंटर में पैसे कैसे बचाए जा सकते हैं?",
    badge: "हिन्दी • Hindi Support",
  },
  {
    title: "Medicine Uses & Precautions",
    prompt:
      "What are the general uses and precautions of Paracetamol, and when should I see a doctor instead?",
    badge: "Medicine Info",
  },
  {
    title: "बुखार और लैब टेस्ट मार्गदर्शन",
    prompt:
      "पिछले 3 दिनों से हल्का बुखार और कमजोरी है। मुझे किस विशेषज्ञ डॉक्टर से मिलना चाहिए?",
    badge: "हिन्दी • Care Triage",
  },
];

function stripMarkdownForSpeech(text) {
  return text
    .replace(/[*_`#>-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function ChatWorkspace({
  session,
  messages,
  isSending,
  error,
  health,
  insuranceContext,
  onUpdateInsuranceContext,
  onSendMessage,
  onSendVoiceMessage,
  onClearError,
  draftPrompt,
  onConsumeDraftPrompt,
}) {
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState("auto"); // "auto" | "en" | "hi"
  const [showContextPanel, setShowContextPanel] = useState(false);
  const [attachContext, setAttachContext] = useState(true);
  const [copiedId, setCopiedId] = useState(null);

  // Voice Assistant state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);

  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const shouldSendOnStopRef = useRef(false);
  const liveTranscriptRef = useRef("");

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  useEffect(() => {
    if (draftPrompt) {
      setInput(draftPrompt);
      onConsumeDraftPrompt();
      textareaRef.current?.focus();
    }
  }, [draftPrompt, onConsumeDraftPrompt]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }, []);

  const speakText = useCallback(
    (msgId, text) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      stopSpeech();
      const cleaned = stripMarkdownForSpeech(text);
      if (!cleaned) return;

      const utterance = new SpeechSynthesisUtterance(cleaned);
      const hasDevanagari = /[\u0900-\u097F]/.test(cleaned);
      const targetLang = hasDevanagari || language === "hi" ? "hi-IN" : "en-IN";
      utterance.lang = targetLang;

      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.toLowerCase())) ||
        voices.find((v) =>
          v.lang.toLowerCase().startsWith(hasDevanagari ? "hi" : "en")
        );
      if (preferredVoice) utterance.voice = preferredVoice;

      utterance.rate = 1.0;
      utterance.onend = () => setSpeakingMessageId(null);
      utterance.onerror = () => setSpeakingMessageId(null);

      setSpeakingMessageId(msgId);
      window.speechSynthesis.speak(utterance);
    },
    [language, stopSpeech]
  );

  // Clean up audio & speech resources on unmount
  useEffect(() => {
    return () => {
      stopSpeech();
      clearInterval(timerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
    };
  }, [stopSpeech]);

  const buildContextPayload = () => {
    if (!attachContext || !hasContextValues(insuranceContext)) return null;
    return {
      city: insuranceContext.city || undefined,
      plan_type: insuranceContext.planType || undefined,
      deductible_remaining: insuranceContext.deductibleRemaining
        ? `₹${insuranceContext.deductibleRemaining}`
        : undefined,
      coinsurance: insuranceContext.coinsuranceRate
        ? `${insuranceContext.coinsuranceRate}%`
        : undefined,
      network_preference: insuranceContext.networkStatus || undefined,
    };
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput("");
    const assistantMsg = await onSendMessage(
      trimmed,
      buildContextPayload(),
      language
    );
    if (autoSpeak && assistantMsg?.content) {
      speakText(assistantMsg.id, assistantMsg.content);
    }
  };

  const handleStarterPrompt = async (promptText) => {
    if (isSending) return;
    const assistantMsg = await onSendMessage(
      promptText,
      buildContextPayload(),
      language
    );
    if (autoSpeak && assistantMsg?.content) {
      speakText(assistantMsg.id, assistantMsg.content);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const startVoiceRecording = async () => {
    setVoiceError("");
    stopSpeech();

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceError(
        "Voice recording is not supported in this browser. Please use a modern browser like Chrome or Edge."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      liveTranscriptRef.current = "";
      setLiveTranscript("");
      setRecordingSeconds(0);
      shouldSendOnStopRef.current = true;

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        clearInterval(timerRef.current);
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        try {
          recognitionRef.current?.stop();
        } catch {
          // Ignore
        }

        const shouldSend = shouldSendOnStopRef.current;
        const mime = recorder.mimeType || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: mime });
        const hint = liveTranscriptRef.current.trim();

        setIsRecording(false);
        setRecordingSeconds(0);
        setLiveTranscript("");

        if (shouldSend && blob.size > 0 && onSendVoiceMessage) {
          const assistantMsg = await onSendVoiceMessage(
            blob,
            buildContextPayload(),
            language,
            hint
          );
          if (autoSpeak && assistantMsg?.content) {
            speakText(assistantMsg.id, assistantMsg.content);
          }
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);

      // Optional live browser SpeechRecognition preview alongside raw audio capture
      const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = language === "hi" ? "hi-IN" : "en-IN";
          recognition.onresult = (event) => {
            let text = "";
            for (let i = 0; i < event.results.length; i++) {
              text += event.results[i][0].transcript + " ";
            }
            const trimmed = text.trim();
            liveTranscriptRef.current = trimmed;
            setLiveTranscript(trimmed);
          };
          recognition.onerror = () => {};
          recognition.start();
          recognitionRef.current = recognition;
        } catch {
          // Audio recording still works cleanly even if live preview fails
        }
      }
    } catch {
      setVoiceError(
        "Microphone access was denied or unavailable. Please allow microphone permission in your browser."
      );
    }
  };

  const stopAndSendVoice = () => {
    shouldSendOnStopRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelVoiceRecording = () => {
    shouldSendOnStopRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      setIsRecording(false);
    }
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const geminiConfigured = health?.gemini_configured !== false;

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC]">
      {/* Top Session Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">
            {session?.title || "AI Healthcare Navigator"}
          </h2>
          <p className="text-xs text-slate-500">
            Type or speak your health question in English or Hindi (हिन्दी).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Auto-Speak Replies Toggle */}
          <button
            type="button"
            onClick={() => {
              if (autoSpeak) stopSpeech();
              setAutoSpeak((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              autoSpeak
                ? "border-teal-300 bg-teal-50 text-teal-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
            title="Automatically speak AI responses aloud"
          >
            {autoSpeak ? (
              <Volume2 className="h-3.5 w-3.5 text-teal-700" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-400" />
            )}
            Voice Output {autoSpeak ? "On" : "Off"}
          </button>

          {/* Language Switcher */}
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs">
            <Languages className="ml-1.5 h-3.5 w-3.5 text-teal-700" />
            {[
              { id: "auto", label: "Auto" },
              { id: "en", label: "English" },
              { id: "hi", label: "हिन्दी" },
            ].map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => setLanguage(lang.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  language === lang.id
                    ? "bg-[#0C546E] text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Safety Disclaimer */}
      <div className="space-y-2 px-4 pt-3 sm:px-6">
        <div className="mx-auto flex max-w-4xl items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 shadow-2xs">
          <ShieldAlert className="h-4 w-4 shrink-0 text-teal-700" />
          <span>
            CarePilot AI shares general healthcare information only—not a
            diagnosis or prescription. For emergencies, call{" "}
            <strong className="text-slate-900">112 / 108 / 911</strong>.
          </span>
        </div>

        {!geminiConfigured && (
          <div className="mx-auto flex max-w-4xl items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">Assistant key required:</span>{" "}
              Configure your key in{" "}
              <code className="rounded bg-amber-100 px-1">backend/.env</code>.
            </div>
          </div>
        )}
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-5">
          {messages.length === 0 ? (
            <div className="py-6">
              <div className="mb-6 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#0C546E] text-white">
                  <Stethoscope className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold tracking-tight text-slate-950">
                  Speak or Type to CarePilot AI (English & हिन्दी)
                </h3>
                <p className="mx-auto mt-1 max-w-xl text-xs text-slate-500 sm:text-sm">
                  Tap Speak to ask symptoms, medicine questions, or cost tips—or
                  pick a starter topic below.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => handleStarterPrompt(item.prompt)}
                    disabled={isSending}
                    className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-[#0C546E]/40 hover:shadow-xs disabled:opacity-60"
                  >
                    <div>
                      <span className="inline-block rounded-md bg-[#F0F7FA] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#0C546E]">
                        {item.badge}
                      </span>
                      <div className="mt-2 text-sm font-bold text-slate-900 group-hover:text-[#0C546E]">
                        {item.title}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        {item.prompt}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              const isSpeakingThis = speakingMessageId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${
                    isUser ? "justify-end" : "justify-start"
                  }`}
                >
                  {!isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0C546E] text-white shadow-xs">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[78%] ${
                      isUser
                        ? "bg-[#0C546E] text-white shadow-xs"
                        : "border border-slate-200 bg-white text-slate-800 shadow-2xs"
                    }`}
                  >
                    {isUser ? (
                      <div className="space-y-1.5">
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">
                          {msg.content}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.metadata?.input_mode === "voice" && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[11px] text-emerald-200">
                              <Mic className="h-3 w-3" />
                              Voice input
                            </span>
                          )}
                          {msg.metadata?.context && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[11px] text-teal-50">
                              <FileText className="h-3 w-3" />
                              Context attached
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <FormattedMessage content={msg.content} />
                        <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400">
                          <span>CarePilot AI</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                isSpeakingThis
                                  ? stopSpeech()
                                  : speakText(msg.id, msg.content)
                              }
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition ${
                                isSpeakingThis
                                  ? "bg-teal-50 font-semibold text-teal-800"
                                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                              }`}
                            >
                              {isSpeakingThis ? (
                                <>
                                  <Square className="h-3 w-3 fill-current" />
                                  Stop
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3 w-3" />
                                  Listen
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-600" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0C546E] text-white shadow-xs">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="flex gap-1">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-teal-600 [animation-delay:-0.3s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-teal-600 [animation-delay:-0.15s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-teal-600" />
                  </span>
                  CarePilot AI is listening & preparing your guidance...
                </div>
              </div>
            </div>
          )}

          {(error || voiceError) && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div>
                  <p className="font-semibold">Notice</p>
                  <p className="mt-0.5">{voiceError || error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setVoiceError("");
                  onClearError();
                }}
                className="shrink-0 font-semibold text-rose-700 hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Composer + Voice Assistant Bar */}
      <div className="border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto max-w-4xl">
          {isRecording ? (
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-teal-300 bg-teal-50/80 p-3.5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 text-white shadow-sm">
                  <Mic className="h-5 w-5 animate-pulse" />
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Listening... {formatTimer(recordingSeconds)} (Speak in
                    English or हिन्दी)
                  </div>
                  <div className="mt-0.5 text-xs text-teal-800">
                    {liveTranscript || "Capturing your voice for CarePilot AI..."}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={cancelVoiceRecording}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={stopAndSendVoice}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C546E] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#094358]"
                >
                  <Send className="h-3.5 w-3.5" />
                  Stop & Send Voice
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="flex items-end gap-2 rounded-2xl border border-slate-300 bg-slate-50 p-2 focus-within:border-teal-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-500/20">
                <button
                  type="button"
                  disabled={isSending}
                  onClick={startVoiceRecording}
                  title="Speak your healthcare question (Voice Assistant)"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 disabled:opacity-50"
                >
                  <Mic className="h-4 w-4 text-teal-700" />
                  <span className="hidden sm:inline">Speak</span>
                </button>

                <textarea
                  ref={textareaRef}
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type or click 'Speak' to ask in English or Hindi (हिन्दी)..."
                  className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={!input.trim() || isSending}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0C546E] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#094358] disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </div>
              <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-slate-400">
                <span>
                  Click Speak for voice input • Enter to send • Shift+Enter for new line
                </span>
                <span>{input.length} / 8000</span>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function hasContextValues(ctx) {
  return Boolean(
    ctx?.city || ctx?.planType || ctx?.deductibleRemaining || ctx?.coinsuranceRate
  );
}

function formatTimer(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
