import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Crosshair,
  FileCheck2,
  FileText,
  FlaskConical,
  Home,
  Lock,
  Printer,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Truck,
  UploadCloud,
  X,
} from "lucide-react";
import { api } from "../services/api";

const COLLECTION_SLOTS = [
  "06:30 AM - 07:30 AM",
  "07:30 AM - 08:30 AM",
  "09:00 AM - 10:00 AM",
  "05:00 PM - 06:00 PM",
];

function formatINR(val) {
  return "₹" + Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

export default function HomeLabTestsView({ user, onAskAI }) {
  const [subTab, setSubTab] = useState("catalog"); // "catalog" | "bookings"
  const [labs, setLabs] = useState([]);
  const [tests, setTests] = useState([]);
  const [testSearch, setTestSearch] = useState("");
  const [bookings, setBookings] = useState([]);

  // Multi-test selection
  const [selectedTestIds, setSelectedTestIds] = useState([]);

  // Booking Modal state
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedLabId, setSelectedLabId] = useState("");
  const [collectionType, setCollectionType] = useState("home"); // "home" | "walk_in"
  const [patientName, setPatientName] = useState(user?.profile?.full_name || "");
  const [patientPhone, setPatientPhone] = useState("");
  const [address, setAddress] = useState("");
  const [userCoords, setUserCoords] = useState(null);
  const [geoStatus, setGeoStatus] = useState("");
  const [scheduledDate, setScheduledDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [timeSlot, setTimeSlot] = useState(COLLECTION_SLOTS[0]);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [bookingError, setBookingError] = useState("");

  // Razorpay Demo Checkout state
  const [demoOrder, setDemoOrder] = useState(null);
  const [demoChannel, setDemoChannel] = useState("UPI");
  const [demoUpiId, setDemoUpiId] = useState("patient@okicici");
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  // Official Lab Receipt & Digital Report Viewers
  const [receiptBooking, setReceiptBooking] = useState(null);
  const [copiedBookingNo, setCopiedBookingNo] = useState(false);
  const [activeReport, setActiveReport] = useState(null);

  const loadBhopalLabs = useCallback(async (coords = null) => {
    try {
      const list = await api.discoverFacilities({
        city: "Bhopal",
        home_collection: "true",
        lat: coords?.lat,
        lng: coords?.lng,
      });
      setLabs(list || []);
      if (list?.length > 0) {
        setSelectedLabId((prev) => prev || String(list[0].id));
      }
    } catch {
      setLabs([]);
    }
  }, []);

  const loadBookings = useCallback(async () => {
    try {
      const list = await api.listLabBookings();
      setBookings(list || []);
    } catch {
      setBookings([]);
    }
  }, []);

  useEffect(() => {
    loadBhopalLabs(userCoords);
  }, [loadBhopalLabs, userCoords]);

  useEffect(() => {
    api
      .getLabTests(testSearch, "All")
      .then((list) => setTests(list || []))
      .catch(() => {});
  }, [testSearch]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const toggleTestSelection = (testId) => {
    setSelectedTestIds((prev) =>
      prev.includes(testId) ? prev.filter((id) => id !== testId) : [...prev, testId]
    );
  };

  const openBookingForTest = (test) => {
    setBookingError("");
    setSelectedTestIds((prev) => (prev.includes(test.id) ? prev : [...prev, test.id]));
    setPatientName((prev) => prev || user?.profile?.full_name || "");
    setShowBookingModal(true);
  };

  const openBookingForSelected = () => {
    setBookingError("");
    setPatientName((prev) => prev || user?.profile?.full_name || "");
    setShowBookingModal(true);
  };

  const handleUseExactLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus("Geolocation is not supported by your browser.");
      return;
    }
    setGeoStatus("Detecting your exact GPS location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        setUserCoords(coords);
        setGeoStatus(
          `Exact GPS attached (${coords.lat}, ${coords.lng}) — Bhopal labs sorted by distance.`
        );
        setAddress((prev) =>
          prev.trim()
            ? prev
            : `GPS Location (${coords.lat}, ${coords.lng}), Bhopal`
        );
      },
      () => {
        setGeoStatus(
          "Location permission denied. Please enter your Bhopal pickup address manually."
        );
      }
    );
  };

  const selectedTestsList = tests.filter((t) => selectedTestIds.includes(t.id));
  const selectedLab =
    labs.find((l) => String(l.id) === String(selectedLabId)) || labs[0] || null;
  const testsSubtotal = selectedTestsList.reduce(
    (sum, t) => sum + Number(t.base_price || 0),
    0
  );
  const pickupFee =
    collectionType === "home" ? Number(selectedLab?.home_collection_fee || 0) : 0;
  const totalPayable = testsSubtotal + pickupFee;

  const handleProceedToRazorpay = async (e) => {
    e.preventDefault();
    setBookingError("");
    if (selectedTestsList.length === 0) {
      setBookingError("Please select at least one lab test to conduct.");
      return;
    }
    if (!selectedLab) {
      setBookingError("No Bhopal lab available right now.");
      return;
    }
    if (collectionType === "home" && !address.trim()) {
      setBookingError("Please enter your home address or click Use My Exact Location.");
      return;
    }

    setCreatingOrder(true);
    try {
      const orderRes = await api.createLabOrder({
        lab: selectedLab.id,
        test: selectedTestsList[0].id,
        test_ids: selectedTestsList.map((t) => t.id),
        collection_type: collectionType,
        patient_name: patientName.trim(),
        patient_phone: patientPhone.trim(),
        address:
          collectionType === "walk_in"
            ? `${selectedLab.name}, ${selectedLab.address}`
            : address.trim(),
        latitude: userCoords?.lat ?? null,
        longitude: userCoords?.lng ?? null,
        scheduled_date: scheduledDate,
        time_slot: timeSlot,
      });

      setShowBookingModal(false);

      if (orderRes.mode === "live_razorpay" && typeof window.Razorpay === "function") {
        const rzp = new window.Razorpay({
          key: orderRes.razorpay_key_id,
          amount: orderRes.amount_paise,
          currency: orderRes.currency || "INR",
          name: "CarePilot AI Labs • Bhopal",
          description: `Lab Tests (${selectedTestsList.length})`,
          order_id: orderRes.order_id,
          prefill: {
            name: orderRes.booking.patient_name,
            email: user?.email || "",
            contact: orderRes.booking.patient_phone || "",
          },
          theme: { color: "#0C546E" },
          handler: async (response) => {
            try {
              const verified = await api.verifyLabPayment(orderRes.booking.id, {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                payment_channel: "Razorpay Checkout",
              });
              setSelectedTestIds([]);
              await loadBookings();
              setReceiptBooking(verified.booking);
              setSubTab("bookings");
            } catch (err) {
              setBookingError(err.message || "Payment verification failed.");
            }
          },
        });
        rzp.open();
      } else {
        setDemoOrder(orderRes);
      }
    } catch (err) {
      setBookingError(err.message || "Could not create Razorpay lab order.");
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleConfirmDemoRazorpayPayment = async (e) => {
    e.preventDefault();
    if (!demoOrder) return;
    setVerifyingPayment(true);
    try {
      const verified = await api.verifyLabPayment(demoOrder.booking.id, {
        razorpay_order_id: demoOrder.order_id,
        payment_channel: demoChannel,
      });
      setDemoOrder(null);
      setSelectedTestIds([]);
      await loadBookings();
      setReceiptBooking(verified.booking);
      setSubTab("bookings");
    } catch (err) {
      setBookingError(err.message || "Demo payment verification failed.");
    } finally {
      setVerifyingPayment(false);
    }
  };

  const handleCopyBookingNo = async (no) => {
    try {
      await navigator.clipboard.writeText(no);
      setCopiedBookingNo(true);
      setTimeout(() => setCopiedBookingNo(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleAdvanceLabStep = async (bookingId, targetStatus = null) => {
    try {
      const updated = await api.advanceLabBooking(bookingId, targetStatus);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      if (updated.status === "report_ready") {
        setActiveReport(updated);
      }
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
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              Diagnostic Lab Tests, Home Pickup & Online Reports
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Select tests with transparent pricing, book home pickup or lab
              visits via Razorpay, and access digital reports online.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setSubTab("catalog")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                subTab === "catalog"
                  ? "bg-white text-[#0C546E] shadow-xs"
                  : "text-slate-600"
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Select & Book Tests
            </button>
            <button
              type="button"
              onClick={() => setSubTab("bookings")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                subTab === "bookings"
                  ? "bg-white text-[#0C546E] shadow-xs"
                  : "text-slate-600"
              }`}
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              Bookings, Receipts & Reports ({bookings.length})
            </button>
          </div>
        </div>

        {/* Subtab 1: Lab Test Catalog (Removed Nearby Labs Showcase Grid) */}
        {subTab === "catalog" && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={testSearch}
                  onChange={(e) => setTestSearch(e.target.value)}
                  placeholder="Search diagnostic tests (e.g., CBC, Thyroid, HbA1c, Full Body, Dengue)..."
                  className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-xs text-slate-900 shadow-2xs"
                />
              </div>

              {selectedTestIds.length > 0 && (
                <button
                  type="button"
                  onClick={openBookingForSelected}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0C546E] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#094358]"
                >
                  <FlaskConical className="h-4 w-4" />
                  Book {selectedTestIds.length} Selected Test(s) •{" "}
                  {formatINR(testsSubtotal)}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {tests.map((test) => {
                const isSelected = selectedTestIds.includes(test.id);
                return (
                  <div
                    key={test.id}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs transition ${
                      isSelected
                        ? "border-teal-600 ring-1 ring-teal-500/30"
                        : "border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                          {test.category}
                        </span>
                        <span className="text-base font-extrabold text-[#0C546E]">
                          {formatINR(test.base_price)}
                        </span>
                      </div>

                      <h4 className="mt-2 text-sm font-bold text-slate-900">
                        {test.name}
                      </h4>
                      <p className="mt-1 text-xs text-slate-500">
                        {test.description}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {(test.parameters_included || []).slice(0, 4).map((p) => (
                          <span
                            key={p}
                            className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                          >
                            {p}
                          </span>
                        ))}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Online Report in {test.report_turnaround_hours} hrs
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-teal-700">
                          <Home className="h-3.5 w-3.5" />
                          {test.fasting_required
                            ? "Fasting Required"
                            : "No Fasting"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => toggleTestSelection(test.id)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          isSelected
                            ? "border-teal-600 bg-teal-50 text-teal-900"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {isSelected ? "✓ Selected" : "+ Select"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openBookingForTest(test)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0C546E] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#094358]"
                      >
                        Book & Pay ({formatINR(test.base_price)})
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Subtab 2: Bookings, Receipts & Online Reports */}
        {subTab === "bookings" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-2xl border border-teal-200 bg-white px-4 py-3 text-xs text-teal-900 shadow-2xs">
              <FileCheck2 className="h-4 w-4 shrink-0 text-teal-700" />
              <span>
                <strong>Online Report Delivery:</strong> Once the lab completes
                testing, your digital lab report is uploaded directly here—no
                need to visit the lab to collect reports.
              </span>
            </div>

            {bookings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                No lab tests booked yet. Select the test(s) you need from the
                catalog to schedule home pickup or lab visit.
              </div>
            ) : (
              bookings.map((b) => (
                <div
                  key={b.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {b.booking_number && (
                          <span className="rounded-lg bg-[#0C546E] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                            {b.booking_number}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            b.payment_status === "paid"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {b.payment_status === "paid" ? "Paid" : "Pending"}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            b.status === "report_ready"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-sky-50 text-sky-800"
                          }`}
                        >
                          {b.status === "report_ready"
                            ? "Report Uploaded on Platform"
                            : b.status.replace("_", " ").toUpperCase()}
                        </span>
                        <span className="text-xs font-semibold text-slate-600">
                          {b.collection_type === "home"
                            ? "Home Sample Pickup"
                            : "Lab Center Visit"}{" "}
                          • Total: <strong>{formatINR(b.total_price)}</strong>
                        </span>
                      </div>

                      <h4 className="mt-2 text-base font-bold text-slate-900">
                        {b.selected_tests?.length > 1
                          ? b.selected_tests.map((t) => t.name).join(" + ")
                          : b.test_name}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {b.lab_name} ({b.lab_area}) • {b.scheduled_date} •{" "}
                        {b.time_slot}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        Location: {b.address} • Assigned: {b.phlebotomist_name}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setReceiptBooking(b)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        View Receipt
                      </button>

                      {b.status !== "report_ready" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAdvanceLabStep(b.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                          >
                            <Truck className="h-3.5 w-3.5" />
                            Next Step
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleAdvanceLabStep(b.id, "report_ready")
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C546E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094358]"
                          >
                            <UploadCloud className="h-3.5 w-3.5" />
                            Simulate Lab Report Upload
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setActiveReport(b)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C546E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094358]"
                          >
                            <FileCheck2 className="h-3.5 w-3.5" />
                            View Online Report
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const metricsSummary = (b.report_metrics || [])
                                .map(
                                  (m) =>
                                    `${m.parameter}: ${m.value} ${m.unit} (${m.status})`
                                )
                                .join("; ");
                              onAskAI(
                                `Please explain my lab report for "${b.test_name}" uploaded by ${b.lab_name}. Summary: ${b.report_summary}. Values: ${metricsSummary}.`
                              );
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Explain with AI
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Modal 1: Configure Tests, Collection Mode, Exact Location & Price */}
        {showBookingModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
            <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Book Diagnostic Lab Test (Bhopal)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Select tests to conduct, sample collection mode & exact
                    location
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBookingModal(false)}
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

              <form onSubmit={handleProceedToRazorpay} className="mt-4 space-y-3.5">
                {/* 1. What Test(s) They Want to Conduct */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Which Test(s) Do You Want to Conduct?
                  </label>
                  <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    {tests.map((t) => {
                      const checked = selectedTestIds.includes(t.id);
                      return (
                        <label
                          key={t.id}
                          className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                            checked
                              ? "bg-teal-50 font-semibold text-teal-900 ring-1 ring-teal-200"
                              : "bg-white text-slate-700"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTestSelection(t.id)}
                              className="rounded border-slate-300 text-teal-700"
                            />
                            {t.name}
                          </span>
                          <span className="font-bold text-[#0C546E]">
                            {formatINR(t.base_price)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Lab Partner Selection */}
                {labs.length > 0 && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Diagnostic Lab Partner (Bhopal NABL)
                    </label>
                    <select
                      value={selectedLab ? String(selectedLab.id) : ""}
                      onChange={(e) => setSelectedLabId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900"
                    >
                      {labs.map((lab) => (
                        <option key={lab.id} value={String(lab.id)}>
                          {lab.name} ({lab.area}) —{" "}
                          {Number(lab.home_collection_fee) === 0
                            ? "Free Home Pickup"
                            : `₹${Number(lab.home_collection_fee)} Home Pickup`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* 3. Collection Mode: Home Sample Pickup vs Visit Lab Center */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Sample Collection Method
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCollectionType("home")}
                      className={`rounded-xl border p-2.5 text-xs font-semibold ${
                        collectionType === "home"
                          ? "border-teal-600 bg-teal-50 text-teal-900"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      Home Sample Pickup
                    </button>
                    <button
                      type="button"
                      onClick={() => setCollectionType("walk_in")}
                      className={`rounded-xl border p-2.5 text-xs font-semibold ${
                        collectionType === "walk_in"
                          ? "border-teal-600 bg-teal-50 text-teal-900"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      Visit Lab Center (₹0 Pickup)
                    </button>
                  </div>
                </div>

                {/* 3. Patient Name & Phone */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Patient Name
                    </label>
                    <input
                      type="text"
                      required
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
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
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* 5. Home Location with Use My Exact Location */}
                {collectionType === "home" && (
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-600">
                        Home Sample Pickup Address (Bhopal)
                      </label>
                      <button
                        type="button"
                        onClick={handleUseExactLocation}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:underline"
                      >
                        <Crosshair className="h-3.5 w-3.5" />
                        Use My Exact Location
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House/Flat No., Colony, Bhopal Landmark"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                    {geoStatus && (
                      <p className="mt-1 text-[11px] font-medium text-teal-700">
                        {geoStatus}
                      </p>
                    )}
                  </div>
                )}

                {/* 6. Date & Time Slot */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Time Window
                    </label>
                    <select
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    >
                      {COLLECTION_SLOTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Exact Itemized Price Summary */}
                <div className="space-y-1 rounded-xl bg-[#F0F7FA] p-3 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Tests Subtotal ({selectedTestsList.length} test)</span>
                    <span className="font-semibold">{formatINR(testsSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>
                      {collectionType === "home"
                        ? "Home Sample Collection Fee"
                        : "Visit Lab Center Fee"}
                    </span>
                    <span className="font-semibold">
                      {pickupFee === 0 ? "Free (₹0)" : formatINR(pickupFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-teal-200/70 pt-1.5 font-extrabold text-[#0C546E]">
                    <span>Total Payable via Razorpay</span>
                    <span>{formatINR(totalPayable)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creatingOrder || selectedTestsList.length === 0}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0C546E] py-3 text-xs font-bold text-white hover:bg-[#094358] disabled:bg-slate-300"
                >
                  <Lock className="h-3.5 w-3.5" />
                  {creatingOrder
                    ? "Creating Razorpay Order..."
                    : `Proceed to Razorpay Payment (${formatINR(totalPayable)})`}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Modal 2: Razorpay Demo Checkout (Active until live Razorpay keys are added) */}
        {demoOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
              <div className="bg-[#072654] px-6 py-4 text-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2B84EA] font-extrabold text-white">
                      R
                    </div>
                    <div>
                      <div className="text-sm font-bold">
                        CarePilot AI Labs • Bhopal
                      </div>
                      <div className="text-[11px] text-blue-200">
                        Razorpay Demo Checkout • Order {demoOrder.order_id}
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
                    Booking {demoOrder.booking.booking_number}
                  </span>
                  <span className="text-xl font-extrabold">
                    {formatINR(demoOrder.booking.total_price)}
                  </span>
                </div>
              </div>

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
                  <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    <div>Demo Card: 4111 •••• •••• 1111</div>
                    <div>Expiry: 12/28 • CVV: •••</div>
                  </div>
                )}

                {demoChannel === "Netbanking" && (
                  <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    Selected Bank: SBI / HDFC / ICICI Demo Netbanking Gateway
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Demo payment active. Add RAZORPAY_KEY_ID & SECRET in
                  backend/.env to switch to live Razorpay.
                </div>

                <button
                  type="submit"
                  disabled={verifyingPayment}
                  className="w-full rounded-xl bg-[#2B84EA] py-3 text-xs font-bold text-white shadow-sm hover:bg-blue-600 disabled:opacity-60"
                >
                  {verifyingPayment
                    ? "Verifying Payment & Generating Receipt..."
                    : `Pay ${formatINR(demoOrder.booking.total_price)} Now`}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Modal 3: Official Lab Booking Receipt */}
        {receiptBooking && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
            <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Lab Booking Confirmed & Paid
                  </span>
                  <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">
                    Official Lab Test Receipt
                  </h3>
                  <p className="text-xs text-slate-500">
                    CarePilot AI Diagnostics • Bhopal, Madhya Pradesh
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptBooking(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0C546E] p-4 text-white">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-emerald-200">
                    Lab Booking Number
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-extrabold">
                    {receiptBooking.booking_number}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyBookingNo(receiptBooking.booking_number)}
                  className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#0C546E]"
                >
                  {copiedBookingNo ? (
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

              <div className="mt-3 rounded-xl border border-teal-200 bg-[#F0F7FA] px-3.5 py-2.5 text-xs text-teal-950">
                <strong>Online Report Delivery:</strong> Your lab report will be
                uploaded directly on CarePilot—you do not need to visit the lab
                for your report.
              </div>

              <div className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 text-xs">
                <ReceiptRow
                  label="Patient Name"
                  value={receiptBooking.patient_name || "Patient"}
                />
                <ReceiptRow
                  label="Contact Phone"
                  value={receiptBooking.patient_phone || "—"}
                />
                <ReceiptRow
                  label="NABL Lab"
                  value={`${receiptBooking.lab_name} (${receiptBooking.lab_area})`}
                />
                <ReceiptRow
                  label="Collection Mode"
                  value={
                    receiptBooking.collection_type === "home"
                      ? "Home Sample Collection"
                      : "Visit Lab Center"
                  }
                />
                <ReceiptRow label="Address / Center" value={receiptBooking.address} />
                <ReceiptRow
                  label="Scheduled Slot"
                  value={`${receiptBooking.scheduled_date} • ${receiptBooking.time_slot}`}
                />
                <ReceiptRow
                  label="Tests Conducted"
                  value={
                    receiptBooking.selected_tests?.length
                      ? receiptBooking.selected_tests
                          .map((t) => `${t.name} (${formatINR(t.price)})`)
                          .join(", ")
                      : receiptBooking.test_name
                  }
                />
                <ReceiptRow
                  label="Tests Subtotal"
                  value={formatINR(receiptBooking.tests_subtotal || receiptBooking.total_price)}
                />
                <ReceiptRow
                  label="Pickup Fee"
                  value={
                    Number(receiptBooking.pickup_fee || 0) === 0
                      ? "Free (₹0)"
                      : formatINR(receiptBooking.pickup_fee)
                  }
                />
                <ReceiptRow
                  label="Razorpay Payment ID"
                  value={receiptBooking.razorpay_payment_id || "—"}
                  mono
                />
                <ReceiptRow
                  label="Payment Method"
                  value={receiptBooking.payment_method || "Razorpay"}
                />
                <div className="flex items-center justify-between bg-[#F0F7FA] px-4 py-3 text-sm font-extrabold text-[#0C546E]">
                  <span>Total Amount Paid</span>
                  <span>{formatINR(receiptBooking.total_price)}</span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  Print / Save PDF Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptBooking(null)}
                  className="inline-flex flex-1 items-center justify-center rounded-full bg-[#0C546E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#094358]"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal 4: Digital Lab Report Viewer */}
        {activeReport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Digital Lab Report Ready on Platform
                  </span>
                  <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">
                    {activeReport.selected_tests?.length > 1
                      ? activeReport.selected_tests.map((t) => t.name).join(" + ")
                      : activeReport.test_name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {activeReport.lab_name} • Booking {activeReport.booking_number} •
                    Collected {activeReport.scheduled_date}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveReport(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 rounded-xl bg-[#F0F7FA] p-3.5 text-xs text-teal-950">
                <strong>Pathologist Summary:</strong> {activeReport.report_summary}
              </div>

              <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="px-3.5 py-2.5">Parameter</th>
                      <th className="px-3.5 py-2.5">Observed Value</th>
                      <th className="px-3.5 py-2.5">Reference Range</th>
                      <th className="px-3.5 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(activeReport.report_metrics || []).map((row) => (
                      <tr key={row.parameter}>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                          {row.parameter}
                        </td>
                        <td className="px-3.5 py-2.5 font-bold text-[#0C546E]">
                          {row.value} {row.unit}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-500">
                          {row.normal_range}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              row.status === "Normal" || row.status === "Optimal"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const metricsSummary = (activeReport.report_metrics || [])
                      .map((m) => `${m.parameter}: ${m.value} ${m.unit} (${m.status})`)
                      .join("; ");
                    setActiveReport(null);
                    onAskAI(
                      `Please explain my lab report for "${activeReport.test_name}". Values: ${metricsSummary}.`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0C546E] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#094358]"
                >
                  <Sparkles className="h-4 w-4" />
                  Analyze Report with AI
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
