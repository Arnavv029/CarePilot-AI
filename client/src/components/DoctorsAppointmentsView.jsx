import { useCallback, useEffect, useRef, useState } from "react";
import {
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Crosshair,
  FileText,
  Languages,
  Lock,
  MapPin,
  MessageCircle,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Star,
  Stethoscope,
  Video,
  X,
} from "lucide-react";
import { api } from "../services/api";

const SPECIALTIES = [
  "All",
  "General Medicine",
  "Cardiology",
  "Orthopedics",
  "Dermatology",
  "Endocrinology",
  "Gynecology",
];
const TIME_SLOTS = [
  "10:00 AM",
  "11:30 AM",
  "02:00 PM",
  "04:30 PM",
  "06:15 PM",
  "07:30 PM",
];

function formatINR(val) {
  return "₹" + Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

export default function DoctorsAppointmentsView({ user }) {
  const [subTab, setSubTab] = useState("browse"); // "browse" | "appointments" | "chat"
  const [specialty, setSpecialty] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [availableTodayOnly, setAvailableTodayOnly] = useState(false);
  const [userCoords, setUserCoords] = useState(null);
  const [geoStatus, setGeoStatus] = useState("");

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);

  // Booking + Razorpay Checkout + Official Receipt state
  const [bookingDoctor, setBookingDoctor] = useState(null);
  const [bookingForm, setBookingForm] = useState({
    visit_type: "in_clinic",
    appointment_date: new Date().toISOString().split("T")[0],
    time_slot: "04:30 PM",
    patient_name: user?.profile?.full_name || "",
    patient_phone: "",
    reason: "",
  });
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [bookingError, setBookingError] = useState("");

  // Razorpay Demo Modal state (shown when live Razorpay keys aren't configured yet)
  const [demoOrder, setDemoOrder] = useState(null);
  const [demoChannel, setDemoChannel] = useState("UPI");
  const [demoUpiId, setDemoUpiId] = useState("patient@okicici");
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  // Official Appointment Receipt state
  const [receiptAppt, setReceiptAppt] = useState(null);
  const [copiedApptNo, setCopiedApptNo] = useState(false);

  // Real-time Doctor Chat state
  const [chatDoctor, setChatDoctor] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const chatBottomRef = useRef(null);

  const loadDoctors = useCallback(async () => {
    try {
      const list = await api.discoverDoctors({
        city: "Bhopal",
        specialty,
        q: searchQuery,
        available_today: availableTodayOnly ? "true" : "",
        lat: userCoords?.lat,
        lng: userCoords?.lng,
      });
      setDoctors(list || []);
      if (list?.length > 0 && !chatDoctor) {
        setChatDoctor(list[0]);
      }
    } catch {
      setDoctors([]);
    }
  }, [specialty, searchQuery, availableTodayOnly, userCoords, chatDoctor]);

  const handleUseGPS = () => {
    if (!navigator.geolocation) {
      setGeoStatus("Geolocation is not supported by your browser.");
      return;
    }
    setGeoStatus("Detecting your location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        setUserCoords(coords);
        setGeoStatus("Sorted Bhopal doctors by nearest distance to your location.");
      },
      () => {
        setGeoStatus("Location permission denied; showing Bhopal doctors sorted from city center.");
      }
    );
  };

  const loadAppointments = useCallback(async () => {
    try {
      const list = await api.listAppointments();
      setAppointments(list || []);
    } catch {
      setAppointments([]);
    }
  }, []);

  useEffect(() => {
    loadDoctors();
    loadAppointments();
  }, [loadDoctors, loadAppointments]);

  const loadDoctorThread = useCallback(async (doctorId) => {
    if (!doctorId) return;
    try {
      const msgs = await api.getDoctorChat(doctorId);
      setChatMessages(msgs || []);
    } catch {
      setChatMessages([]);
    }
  }, []);

  useEffect(() => {
    if (subTab === "chat" && chatDoctor?.id) {
      loadDoctorThread(chatDoctor.id);
      const timer = setInterval(() => loadDoctorThread(chatDoctor.id), 6000);
      return () => clearInterval(timer);
    }
  }, [subTab, chatDoctor, loadDoctorThread]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const openBookingModal = (doc) => {
    setBookingError("");
    setBookingDoctor(doc);
    setBookingForm((prev) => ({
      ...prev,
      patient_name: prev.patient_name || user?.profile?.full_name || "",
    }));
  };

  const handleProceedToRazorpay = async (e) => {
    e.preventDefault();
    if (!bookingDoctor) return;
    setBookingError("");
    setCreatingOrder(true);

    try {
      const orderRes = await api.createAppointmentOrder({
        doctor: bookingDoctor.id,
        ...bookingForm,
      });

      setBookingDoctor(null);

      // If live Razorpay keys are configured in backend/.env and checkout.js loaded:
      if (orderRes.mode === "live_razorpay" && typeof window.Razorpay === "function") {
        const rzp = new window.Razorpay({
          key: orderRes.razorpay_key_id,
          amount: orderRes.amount_paise,
          currency: orderRes.currency || "INR",
          name: "CarePilot AI • Bhopal",
          description: `Consultation with ${orderRes.appointment.doctor_name}`,
          order_id: orderRes.order_id,
          prefill: {
            name: orderRes.appointment.patient_name,
            email: user?.email || "",
            contact: orderRes.appointment.patient_phone || "",
          },
          theme: { color: "#0C546E" },
          handler: async (response) => {
            try {
              const verified = await api.verifyAppointmentPayment(
                orderRes.appointment.id,
                {
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  payment_channel: "Razorpay Checkout",
                }
              );
              await loadAppointments();
              setReceiptAppt(verified.appointment);
              setSubTab("appointments");
            } catch (err) {
              setBookingError(err.message || "Payment verification failed.");
            }
          },
        });
        rzp.open();
      } else {
        // Complete interactive Razorpay Demo Checkout until live API keys are added
        setDemoOrder(orderRes);
      }
    } catch (err) {
      setBookingError(err.message || "Could not initiate Razorpay order.");
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleConfirmDemoRazorpayPayment = async (e) => {
    e.preventDefault();
    if (!demoOrder) return;
    setVerifyingPayment(true);
    try {
      const verified = await api.verifyAppointmentPayment(
        demoOrder.appointment.id,
        {
          razorpay_order_id: demoOrder.order_id,
          payment_channel: demoChannel,
        }
      );
      setDemoOrder(null);
      await loadAppointments();
      setReceiptAppt(verified.appointment);
      setSubTab("appointments");
    } catch (err) {
      setBookingError(err.message || "Demo payment verification failed.");
    } finally {
      setVerifyingPayment(false);
    }
  };

  const handleCopyApptNumber = async (apptNo) => {
    try {
      await navigator.clipboard.writeText(apptNo);
      setCopiedApptNo(true);
      setTimeout(() => setCopiedApptNo(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleSendDoctorChat = async (e) => {
    e.preventDefault();
    if (!chatDoctor || !chatInput.trim() || sendingChat) return;
    const text = chatInput.trim();
    setChatInput("");
    setSendingChat(true);
    try {
      const res = await api.sendDoctorChatMessage(chatDoctor.id, text);
      setChatMessages((prev) => [...prev, res.patient_message, res.doctor_message]);
    } finally {
      setSendingChat(false);
    }
  };

  const handleCancelAppointment = async (id) => {
    try {
      const updated = await api.updateAppointmentStatus(id, "cancelled");
      setAppointments((prev) => prev.map((a) => (a.id === id ? updated : a)));
    } catch {
      // Ignore
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F8FAFC] p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Editorial Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 lg:flex-row lg:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0C546E]">
              <MapPin className="h-3 w-3" />
              Bhopal Specialists Network
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
              Doctors, Razorpay Booking & Real-Time Chat
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Book verified Bhopal doctors with official Appointment Numbers &
              receipts, or message clinic care desks directly.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {[
              { id: "browse", label: "Bhopal Doctors", icon: Stethoscope },
              {
                id: "appointments",
                label: `My Bookings & Receipts (${appointments.length})`,
                icon: Calendar,
              },
              { id: "chat", label: "Real-Time Doctor Chat", icon: MessageCircle },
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

        {/* Subtab 1: Browse Bhopal Doctors */}
        {subTab === "browse" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:grid-cols-4">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Bhopal doctor or hospital..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs"
                />
              </div>
              <select
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                {SPECIALTIES.map((s) => (
                  <option key={s} value={s}>
                    Specialty: {s}
                  </option>
                ))}
              </select>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={availableTodayOnly}
                  onChange={(e) => setAvailableTodayOnly(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700"
                />
                Available Today in Bhopal
              </label>
              <button
                type="button"
                onClick={handleUseGPS}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-900 hover:bg-teal-100"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Use My Location
              </button>
            </div>
            {geoStatus && (
              <div className="px-1 text-xs font-medium text-teal-700">
                {geoStatus}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {doctors.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                          {doc.specialty}
                        </span>
                        <h3 className="mt-1.5 text-base font-bold text-slate-900">
                          {doc.name}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {doc.qualification} • {doc.experience_years} yrs exp
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {doc.rating}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                        <span className="truncate">
                          {doc.hospital_name}, {doc.hospital_area} ({doc.distance_km} km)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Languages className="h-3.5 w-3.5 text-slate-400" />
                        <span>{(doc.languages || []).join(", ")}</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-medium text-emerald-700">
                        <Clock className="h-3.5 w-3.5" />
                        Next slot: {doc.next_available_slot}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl bg-slate-50 p-2.5">
                        <div className="text-[11px] text-slate-500">In-Clinic</div>
                        <div className="font-bold text-slate-900">
                          {formatINR(doc.in_clinic_fee)}
                        </div>
                      </div>
                      <div className="rounded-xl bg-teal-50/70 p-2.5">
                        <div className="text-[11px] text-teal-700">Video Consult</div>
                        <div className="font-bold text-[#0C546E]">
                          {formatINR(doc.video_fee)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setChatDoctor(doc);
                        setSubTab("chat");
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-teal-700" />
                      Chat Now
                    </button>
                    <button
                      type="button"
                      onClick={() => openBookingModal(doc)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0C546E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#094358]"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Book & Pay
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Subtab 2: My Appointments & Receipts */}
        {subTab === "appointments" && (
          <div className="space-y-3">
            {appointments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                No appointments booked yet. Browse Bhopal doctors to book an
                appointment and receive your Appointment Number & Receipt.
              </div>
            ) : (
              appointments.map((appt) => (
                <div
                  key={appt.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {appt.appointment_number && (
                        <span className="rounded-lg bg-[#0C546E] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                          {appt.appointment_number}
                        </span>
                      )}
                      {appt.token_number && (
                        <span className="rounded-lg bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-900 ring-1 ring-teal-200">
                          Token {appt.token_number}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                          appt.payment_status === "paid"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {appt.payment_status === "paid" ? "Paid • Confirmed" : "Payment Pending"}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                        {appt.visit_type === "video" ? (
                          <>
                            <Video className="h-3.5 w-3.5" /> Video Consult
                          </>
                        ) : (
                          <>
                            <MapPin className="h-3.5 w-3.5" /> In-Clinic
                          </>
                        )}
                      </span>
                    </div>

                    <h4 className="mt-2 text-sm font-bold text-slate-900">
                      {appt.doctor_name} ({appt.doctor_specialty})
                    </h4>
                    <p className="text-xs text-slate-500">
                      {appt.hospital_name}, {appt.hospital_area} •{" "}
                      {appt.appointment_date} at {appt.time_slot} • Paid:{" "}
                      <strong>{formatINR(appt.consultation_fee)}</strong>
                    </p>
                    {appt.razorpay_payment_id && (
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                        Txn: {appt.razorpay_payment_id} ({appt.payment_method})
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setReceiptAppt(appt)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-900 ring-1 ring-teal-200 hover:bg-teal-100"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      View Receipt
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const doc = doctors.find((d) => d.id === appt.doctor);
                        if (doc) setChatDoctor(doc);
                        setSubTab("chat");
                      }}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Chat
                    </button>
                    {appt.status === "scheduled" && (
                      <button
                        type="button"
                        onClick={() => handleCancelAppointment(appt.id)}
                        className="rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Subtab 3: Real-Time Doctor Chat */}
        {subTab === "chat" && (
          <div className="grid h-[620px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs lg:grid-cols-12">
            <div className="overflow-y-auto border-b border-slate-200 bg-slate-50/70 p-3 lg:col-span-4 lg:border-b-0 lg:border-r">
              <div className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-slate-400">
                Bhopal Doctor Care Desks
              </div>
              <div className="space-y-1.5">
                {doctors.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setChatDoctor(d)}
                    className={`w-full rounded-xl p-3 text-left transition ${
                      chatDoctor?.id === d.id
                        ? "bg-[#0C546E] text-white"
                        : "bg-white text-slate-700 hover:bg-teal-50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{d.name}</span>
                      <span
                        className={`h-2 w-2 rounded-full ${
                          chatDoctor?.id === d.id
                            ? "bg-emerald-300"
                            : "bg-emerald-500"
                        }`}
                      />
                    </div>
                    <div
                      className={`text-[11px] ${
                        chatDoctor?.id === d.id
                          ? "text-teal-100"
                          : "text-slate-500"
                      }`}
                    >
                      {d.specialty} • {d.hospital_name}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex min-h-0 flex-col lg:col-span-8">
              {chatDoctor ? (
                <>
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {chatDoctor.name}
                      </div>
                      <div className="text-[11px] text-emerald-700">
                        ● Online Care Desk • {chatDoctor.specialty} •{" "}
                        {chatDoctor.hospital_name}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openBookingModal(chatDoctor)}
                      className="rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      Book ({formatINR(chatDoctor.video_fee)})
                    </button>
                  </div>

                  <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8FCFA] p-4">
                    {chatMessages.length === 0 ? (
                      <div className="py-12 text-center text-xs text-slate-400">
                        Start a real-time chat with {chatDoctor.name} in English
                        or Hindi to ask about symptoms, fees, or reports.
                      </div>
                    ) : (
                      chatMessages.map((m) => (
                        <div
                          key={m.id}
                          className={`flex ${
                            m.sender === "patient"
                              ? "justify-end"
                              : "justify-start"
                          }`}
                        >
                          <div
                            className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                              m.sender === "patient"
                                ? "bg-[#0C546E] text-white"
                                : "border border-slate-200 bg-white text-slate-800"
                            }`}
                          >
                            {m.message}
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={chatBottomRef} />
                  </div>

                  <form
                    onSubmit={handleSendDoctorChat}
                    className="flex gap-2 border-t border-slate-100 p-3"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder={`Message ${chatDoctor.name} in English or हिन्दी...`}
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!chatInput.trim() || sendingChat}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C546E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094358] disabled:bg-slate-300"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  Select a doctor to start chatting.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modal 1: Book Appointment Details */}
        {bookingDoctor && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Book Bhopal Consultation
                  </h3>
                  <p className="text-xs text-slate-500">
                    {bookingDoctor.name} • {bookingDoctor.hospital_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBookingDoctor(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {bookingError && (
                <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  {bookingError}
                </div>
              )}

              <form onSubmit={handleProceedToRazorpay} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setBookingForm({ ...bookingForm, visit_type: "in_clinic" })
                    }
                    className={`rounded-xl border p-2.5 text-xs font-semibold ${
                      bookingForm.visit_type === "in_clinic"
                        ? "border-teal-600 bg-teal-50 text-teal-900"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    In-Clinic ({formatINR(bookingDoctor.in_clinic_fee)})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBookingForm({ ...bookingForm, visit_type: "video" })
                    }
                    className={`rounded-xl border p-2.5 text-xs font-semibold ${
                      bookingForm.visit_type === "video"
                        ? "border-teal-600 bg-teal-50 text-teal-900"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    Video ({formatINR(bookingDoctor.video_fee)})
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Patient Name
                    </label>
                    <input
                      type="text"
                      required
                      value={bookingForm.patient_name}
                      onChange={(e) =>
                        setBookingForm({
                          ...bookingForm,
                          patient_name: e.target.value,
                        })
                      }
                      placeholder="Full Name"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={bookingForm.patient_phone}
                      onChange={(e) =>
                        setBookingForm({
                          ...bookingForm,
                          patient_phone: e.target.value,
                        })
                      }
                      placeholder="10-digit mobile"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      value={bookingForm.appointment_date}
                      onChange={(e) =>
                        setBookingForm({
                          ...bookingForm,
                          appointment_date: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Time Slot
                    </label>
                    <select
                      value={bookingForm.time_slot}
                      onChange={(e) =>
                        setBookingForm({
                          ...bookingForm,
                          time_slot: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Reason / Symptoms
                  </label>
                  <input
                    type="text"
                    value={bookingForm.reason}
                    onChange={(e) =>
                      setBookingForm({ ...bookingForm, reason: e.target.value })
                    }
                    placeholder="e.g., Chest checkup, knee pain, fever"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <div className="rounded-xl bg-[#F0F7FA] p-3 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Consultation Fee</span>
                    <span>
                      {formatINR(
                        bookingForm.visit_type === "video"
                          ? bookingDoctor.video_fee
                          : bookingDoctor.in_clinic_fee
                      )}
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between font-bold text-[#0C546E]">
                    <span>Total Payable via Razorpay</span>
                    <span>
                      {formatINR(
                        bookingForm.visit_type === "video"
                          ? bookingDoctor.video_fee
                          : bookingDoctor.in_clinic_fee
                      )}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creatingOrder}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0C546E] py-2.5 text-xs font-bold text-white hover:bg-[#094358] disabled:opacity-60"
                >
                  <Lock className="h-3.5 w-3.5" />
                  {creatingOrder
                    ? "Creating Razorpay Order..."
                    : `Proceed to Razorpay Payment (${formatINR(
                        bookingForm.visit_type === "video"
                          ? bookingDoctor.video_fee
                          : bookingDoctor.in_clinic_fee
                      )})`}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Modal 2: Realistic Razorpay Demo Checkout (Active until live keys are added) */}
        {demoOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
              {/* Razorpay Header */}
              <div className="bg-[#072654] px-6 py-4 text-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2B84EA] font-extrabold text-white">
                      R
                    </div>
                    <div>
                      <div className="text-sm font-bold">
                        CarePilot AI • Bhopal
                      </div>
                      <div className="text-[11px] text-blue-200">
                        Razorpay Trusted Demo Checkout • Order {demoOrder.order_id}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDemoOrder(null)}
                    className="rounded-lg p-1 text-blue-200 hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 flex items-baseline justify-between border-t border-white/15 pt-3">
                  <span className="text-xs text-blue-200">
                    Appointment {demoOrder.appointment.appointment_number}
                  </span>
                  <span className="text-xl font-extrabold">
                    {formatINR(demoOrder.appointment.consultation_fee)}
                  </span>
                </div>
              </div>

              {/* Payment Method Tabs */}
              <form
                onSubmit={handleConfirmDemoRazorpayPayment}
                className="space-y-4 p-6"
              >
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "UPI", label: "UPI / QR", icon: Smartphone },
                    { id: "Card", label: "Debit / Credit", icon: CreditCard },
                    { id: "Netbanking", label: "Netbanking", icon: Building2 },
                  ].map((ch) => {
                    const Icon = ch.icon;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setDemoChannel(ch.id)}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-[11px] font-semibold transition ${
                          demoChannel === ch.id
                            ? "border-[#2B84EA] bg-blue-50 text-[#072654]"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {ch.label}
                      </button>
                    );
                  })}
                </div>

                {demoChannel === "UPI" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      UPI ID (Demo)
                    </label>
                    <input
                      type="text"
                      required
                      value={demoUpiId}
                      onChange={(e) => setDemoUpiId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                )}

                {demoChannel === "Card" && (
                  <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    <div>Demo Card: 4111 •••• •••• 1111</div>
                    <div className="flex gap-4">
                      <span>Expiry: 12/28</span>
                      <span>CVV: •••</span>
                    </div>
                  </div>
                )}

                {demoChannel === "Netbanking" && (
                  <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    Selected Bank: SBI / HDFC / ICICI Demo Netbanking Gateway
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Demo payment mode active. Add RAZORPAY_KEY_ID & SECRET in
                  backend/.env anytime to switch to live Razorpay.
                </div>

                <button
                  type="submit"
                  disabled={verifyingPayment}
                  className="w-full rounded-xl bg-[#2B84EA] py-3 text-xs font-bold text-white shadow-sm transition hover:bg-blue-600 disabled:opacity-60"
                >
                  {verifyingPayment
                    ? "Verifying Payment & Issuing Receipt..."
                    : `Pay ${formatINR(
                        demoOrder.appointment.consultation_fee
                      )} Now`}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Modal 3: Complete Official Appointment Receipt */}
        {receiptAppt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
            <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Appointment Confirmed & Paid
                  </span>
                  <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">
                    Official Appointment Receipt
                  </h3>
                  <p className="text-xs text-slate-500">
                    CarePilot AI Healthcare • Bhopal, Madhya Pradesh
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptAppt(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Prominent Appointment Number & Queue Token */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0C546E] p-4 text-white">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-emerald-200">
                    Appointment Number
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-extrabold">
                    {receiptAppt.appointment_number}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="rounded-xl bg-white/15 px-3 py-1.5 text-center">
                    <div className="text-[10px] text-emerald-200">Token</div>
                    <div className="text-sm font-extrabold">
                      {receiptAppt.token_number}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyApptNumber(receiptAppt.appointment_number)
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#0C546E]"
                  >
                    {copiedApptNo ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy No.
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Receipt Details */}
              <div className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 text-xs">
                <ReceiptRow label="Patient Name" value={receiptAppt.patient_name || "Patient"} />
                <ReceiptRow label="Contact Phone" value={receiptAppt.patient_phone || "—"} />
                <ReceiptRow
                  label="Doctor"
                  value={`${receiptAppt.doctor_name} (${receiptAppt.doctor_specialty})`}
                />
                <ReceiptRow
                  label="Hospital"
                  value={`${receiptAppt.hospital_name}, ${receiptAppt.hospital_area}`}
                />
                <ReceiptRow
                  label="Visit Type"
                  value={
                    receiptAppt.visit_type === "video"
                      ? "Video Consultation"
                      : "In-Clinic Visit"
                  }
                />
                <ReceiptRow
                  label="Date & Time"
                  value={`${receiptAppt.appointment_date} • ${receiptAppt.time_slot}`}
                />
                {receiptAppt.reason && (
                  <ReceiptRow label="Reason" value={receiptAppt.reason} />
                )}
                <ReceiptRow
                  label="Razorpay Payment ID"
                  value={receiptAppt.razorpay_payment_id || "—"}
                  mono
                />
                <ReceiptRow
                  label="Razorpay Order ID"
                  value={receiptAppt.razorpay_order_id || "—"}
                  mono
                />
                <ReceiptRow
                  label="Payment Method"
                  value={receiptAppt.payment_method || "Razorpay"}
                />
                <div className="flex items-center justify-between bg-[#F0F7FA] px-4 py-3 text-sm font-extrabold text-[#0C546E]">
                  <span>Total Amount Paid</span>
                  <span>{formatINR(receiptAppt.consultation_fee)}</span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const doc = doctors.find((d) => d.id === receiptAppt.doctor);
                    if (doc) setChatDoctor(doc);
                    setReceiptAppt(null);
                    setSubTab("chat");
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0C546E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#094358]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat with Doctor
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ReceiptRow({ label, value, mono = false }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-2.5">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span
        className={`text-right font-semibold text-slate-900 ${
          mono ? "font-mono text-[11px]" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}
