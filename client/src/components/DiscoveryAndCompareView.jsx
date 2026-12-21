import { useCallback, useEffect, useState } from "react";
import {
  Award,
  Building2,
  CheckCircle2,
  Clock,
  Crosshair,
  MapPin,
  Navigation,
  Scale,
  Search,
  ShieldCheck,
  Siren,
  Sparkles,
  Star,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { api } from "../services/api";

const FALLBACK_DISEASES = [
  {
    id: "heart_blockage",
    label: "Heart Blockage / Chest Pain (Angiography & Cardiac Care)",
  },
  {
    id: "hypertension_echo",
    label: "High BP / Heart Checkup (ECG, 2D Echo & Cardiology)",
  },
  {
    id: "knee_arthritis",
    label: "Knee Pain / Ligament Tear & Arthroscopy",
  },
  {
    id: "fracture_spine",
    label: "Bone Fracture / Joint & Spine Treatment",
  },
  {
    id: "cataract",
    label: "Cataract / Blurry Vision (Phaco Eye Surgery)",
  },
  {
    id: "gallstones",
    label: "Gallbladder Stones (Laparoscopic Surgery)",
  },
  {
    id: "hernia_appendix",
    label: "Appendicitis / Hernia Surgery",
  },
  {
    id: "migraine_stroke",
    label: "Stroke / Severe Migraine & Nerve Care",
  },
  {
    id: "asthma_lungs",
    label: "Asthma / Pneumonia & Lung Infection",
  },
  {
    id: "ulcer_liver",
    label: "Stomach Ulcer / Liver & Endoscopy Care",
  },
  {
    id: "kidney_stone",
    label: "Kidney Stone / Urinary Infection Treatment",
  },
  {
    id: "skin_allergy",
    label: "Eczema / Severe Skin Allergy Treatment",
  },
  {
    id: "cancer_care",
    label: "Cancer Care & Oncology Treatment",
  },
];

const FALLBACK_LOCATIONS = [
  "All Bhopal",
  "Saket Nagar / AIIMS",
  "Arera Colony / Shahpura",
  "MP Nagar",
  "Royal Market / Kohefiza",
  "Tulsi Nagar / 1250 Quarters",
  "Bairagarh",
  "Bhanpur / Karond",
  "Bawadiya Kalan",
];

function formatINR(val) {
  return "₹" + Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

export default function DiscoveryAndCompareView({ user, onAskAI }) {
  const defaultBhopalCity =
    user?.profile?.city && user.profile.city.toLowerCase() !== "bengaluru"
      ? user.profile.city
      : "Bhopal";

  const [sectionMode, setSectionMode] = useState("nearby"); // "nearby" | "compare"

  // Nearby Hospitals (City Search + Exact GPS)
  const [cityInput, setCityInput] = useState(defaultBhopalCity);
  const [activeCity, setActiveCity] = useState(defaultBhopalCity);
  const [discoveryMode, setDiscoveryMode] = useState("city"); // "city" | "gps"
  const [userCoords, setUserCoords] = useState(null);
  const [geoStatus, setGeoStatus] = useState("");
  const [facilities, setFacilities] = useState([]);
  const [loadingNearby, setLoadingNearby] = useState(false);

  // Disease-Driven Hospital Comparison
  const [availableHospitals, setAvailableHospitals] = useState([]);
  const [selectedHospitalIds, setSelectedHospitalIds] = useState([]);
  const [diseaseOptions, setDiseaseOptions] = useState(FALLBACK_DISEASES);
  const [bhopalLocations, setBhopalLocations] = useState(FALLBACK_LOCATIONS);
  const [compareForm, setCompareForm] = useState({
    disease_id: "heart_blockage",
    preferred_location: "All Bhopal",
    patient_budget_inr: 65000,
    preferred_hospital_type: "Any",
    emergency_required: false,
    nabh_only: false,
  });
  const [comparison, setComparison] = useState(null);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [compareError, setCompareError] = useState("");

  // Instant Digital Ambulance Dispatch (No Phone Call Needed)
  const [emergencyHospital, setEmergencyHospital] = useState(null);
  const [dispatches, setDispatches] = useState([]);
  const [dispatching, setDispatching] = useState(false);
  const [dispatchError, setDispatchError] = useState("");
  const [ambulanceForm, setAmbulanceForm] = useState({
    patient_name: user?.profile?.full_name || "",
    contact_number: "",
    pickup_address: "",
    emergency_type: "Cardiac / Chest Pain",
    notes: "",
  });

  const loadFacilities = useCallback(async () => {
    setLoadingNearby(true);
    try {
      const filters =
        discoveryMode === "gps" && userCoords
          ? { city: "All", lat: userCoords.lat, lng: userCoords.lng }
          : { city: activeCity.trim() || "Bhopal" };
      const list = await api.discoverFacilities(filters);
      setFacilities(list || []);
    } catch {
      setFacilities([]);
    } finally {
      setLoadingNearby(false);
    }
  }, [discoveryMode, activeCity, userCoords]);

  const loadDispatches = useCallback(async () => {
    try {
      const list = await api.listEmergencyDispatches();
      setDispatches(list || []);
    } catch {
      setDispatches([]);
    }
  }, []);

  const runHospitalComparison = useCallback(
    async (overrides = null, overrideIds = null) => {
      const params = overrides || compareForm;
      const chosenIds = overrideIds ?? selectedHospitalIds;
      if (chosenIds.length > 0 && chosenIds.length < 2) {
        setCompareError("Please select at least 2 hospitals to compare.");
        return;
      }
      setCompareError("");
      setLoadingCompare(true);
      try {
        const res = await api.compareHospitals({
          facility_ids: chosenIds,
          disease_id: params.disease_id,
          patient_budget_inr: Number(params.patient_budget_inr) || 50000,
          preferred_location: params.preferred_location,
          preferred_hospital_type: params.preferred_hospital_type,
          emergency_required: Boolean(params.emergency_required),
          nabh_only: Boolean(params.nabh_only),
          city: "Bhopal",
          lat:
            params.preferred_location === "Use My Exact GPS" && userCoords
              ? userCoords.lat
              : null,
          lng:
            params.preferred_location === "Use My Exact GPS" && userCoords
              ? userCoords.lng
              : null,
        });
        setComparison(res);
      } catch (err) {
        setCompareError(err.message || "Could not compare hospitals right now.");
      } finally {
        setLoadingCompare(false);
      }
    },
    [compareForm, selectedHospitalIds, userCoords]
  );

  useEffect(() => {
    loadFacilities();
  }, [loadFacilities]);

  useEffect(() => {
    loadDispatches();
  }, [loadDispatches]);

  useEffect(() => {
    api
      .discoverFacilities({ city: "Bhopal", type: "hospital" })
      .then((list) => {
        const hosps = list || [];
        setAvailableHospitals(hosps);
        setSelectedHospitalIds((prev) =>
          prev.length >= 2 ? prev : hosps.slice(0, 4).map((h) => h.id)
        );
      })
      .catch(() => {});

    api
      .getComparisonOptions()
      .then((opts) => {
        if (opts?.disease_options?.length) setDiseaseOptions(opts.disease_options);
        if (opts?.bhopal_locations?.length) setBhopalLocations(opts.bhopal_locations);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (sectionMode === "compare" && !comparison && selectedHospitalIds.length >= 2) {
      runHospitalComparison();
    }
  }, [sectionMode, comparison, selectedHospitalIds.length, runHospitalComparison]);

  const toggleHospitalSelection = (id) => {
    setCompareError("");
    setSelectedHospitalIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCitySearchSubmit = (e) => {
    e.preventDefault();
    setDiscoveryMode("city");
    setGeoStatus("");
    setActiveCity(cityInput.trim() || "Bhopal");
  };

  const handleUseExactLocation = (applyToCompare = false) => {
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
        setDiscoveryMode("gps");
        setGeoStatus(
          `Using your exact GPS location (${coords.lat}, ${coords.lng}) — sorted by nearest distance.`
        );
        if (applyToCompare) {
          const updated = { ...compareForm, preferred_location: "Use My Exact GPS" };
          setCompareForm(updated);
          runHospitalComparison(updated);
        }
      },
      () => {
        setGeoStatus(
          "Location access denied. Please allow location permission or choose a Bhopal area."
        );
      }
    );
  };

  const handleDetectPickupGPS = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = pos.coords.latitude.toFixed(5);
      const lng = pos.coords.longitude.toFixed(5);
      setUserCoords({ lat: Number(lat), lng: Number(lng) });
      setAmbulanceForm((prev) => ({
        ...prev,
        pickup_address: prev.pickup_address || `GPS Location (${lat}, ${lng}), Bhopal`,
      }));
    });
  };

  const handleOpenEmergencyModal = (hospital) => {
    setDispatchError("");
    setEmergencyHospital(hospital);
    setAmbulanceForm((prev) => ({
      ...prev,
      patient_name: prev.patient_name || user?.profile?.full_name || "",
      pickup_address:
        prev.pickup_address ||
        (userCoords
          ? `GPS (${userCoords.lat}, ${userCoords.lng}), Bhopal`
          : "Enter Bhopal street / landmark"),
    }));
  };

  const handleDispatchAmbulance = async (e) => {
    e.preventDefault();
    if (!emergencyHospital) return;
    setDispatchError("");
    setDispatching(true);
    try {
      const created = await api.dispatchAmbulance({
        hospital: emergencyHospital.id,
        patient_name: ambulanceForm.patient_name.trim(),
        contact_number: ambulanceForm.contact_number.trim(),
        pickup_address: ambulanceForm.pickup_address.trim(),
        latitude: userCoords?.lat ?? null,
        longitude: userCoords?.lng ?? null,
        emergency_type: ambulanceForm.emergency_type,
        notes: ambulanceForm.notes.trim(),
      });
      setDispatches((prev) => [created, ...prev]);
      setEmergencyHospital(null);
    } catch (err) {
      setDispatchError(err.message || "Could not dispatch ambulance.");
    } finally {
      setDispatching(false);
    }
  };

  const handleUpdateDispatchStatus = async (id, status) => {
    try {
      const updated = await api.updateEmergencyDispatch(id, status);
      setDispatches((prev) => prev.map((d) => (d.id === id ? updated : d)));
    } catch {
      // Ignore
    }
  };

  const activeDispatches = dispatches.filter(
    (d) => d.status !== "completed" && d.status !== "cancelled"
  );

  return (
    <div className="h-full overflow-y-auto bg-[#F8FAFC] p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Editorial Header & Mode Switcher */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 lg:flex-row lg:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">
              Bhopal Hospitals, Comparison & Emergency Ambulance
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Search Bhopal hospitals, compare ranked facilities by disease &
              budget, or request ambulance dispatch without calling.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setSectionMode("nearby")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
                sectionMode === "nearby"
                  ? "bg-[#0C546E] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Nearby Hospitals
            </button>
            <button
              type="button"
              onClick={() => setSectionMode("compare")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
                sectionMode === "compare"
                  ? "bg-[#0C546E] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              Compare by Disease
            </button>
          </div>
        </div>

        {/* Active Ambulance Dispatches (Visible Across Both Modes) */}
        {activeDispatches.length > 0 && (
          <div className="space-y-3">
            {activeDispatches.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl border border-rose-200 bg-rose-50/90 p-4 shadow-2xs"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
                      <Truck className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
                          Ambulance {d.status.replace("_", " ")}
                        </span>
                        <span className="text-xs font-bold text-rose-950">
                          Unit {d.ambulance_unit} • ETA ~{d.eta_minutes} mins
                        </span>
                      </div>
                      <h4 className="mt-1 text-sm font-bold text-slate-900">
                        {d.hospital_name} ({d.emergency_type})
                      </h4>
                      <p className="text-xs text-slate-700">
                        Patient: <strong>{d.patient_name}</strong> ({d.contact_number}) •
                        Pickup: {d.pickup_address} • EMT: {d.driver_name}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {d.status === "dispatched" && (
                      <button
                        type="button"
                        onClick={() => handleUpdateDispatchStatus(d.id, "en_route")}
                        className="rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 ring-1 ring-rose-200 hover:bg-rose-100"
                      >
                        Mark En Route
                      </button>
                    )}
                    {d.status === "en_route" && (
                      <button
                        type="button"
                        onClick={() => handleUpdateDispatchStatus(d.id, "arrived")}
                        className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Mark Arrived
                      </button>
                    )}
                    {d.status === "arrived" && (
                      <button
                        type="button"
                        onClick={() => handleUpdateDispatchStatus(d.id, "completed")}
                        className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Complete
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUpdateDispatchStatus(d.id, "cancelled")}
                      className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* MODE 1: Nearby Hospitals (City Search + Use My Exact Location) */}
        {sectionMode === "nearby" && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="text-xs font-semibold text-slate-600">
                  Find hospitals in Bhopal using city search or your exact GPS
                  location:
                </div>
                <button
                  type="button"
                  onClick={() => handleUseExactLocation(false)}
                  className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2 text-xs font-bold transition ${
                    discoveryMode === "gps"
                      ? "bg-[#0C546E] text-white shadow-sm"
                      : "border border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100"
                  }`}
                >
                  <Crosshair className="h-4 w-4" />
                  Use My Exact Location
                </button>
              </div>

              <form
                onSubmit={handleCitySearchSubmit}
                className="mt-3 flex flex-col gap-2.5 sm:flex-row"
              >
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    placeholder="Enter city name (e.g., Bhopal)..."
                    aria-label="Search hospitals by city"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/15"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0C546E] px-6 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#094358]"
                >
                  <Search className="h-4 w-4" />
                  Search City
                </button>
              </form>

              {geoStatus && (
                <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-teal-700">
                  <Navigation className="h-3.5 w-3.5" />
                  {geoStatus}
                </div>
              )}
            </div>

            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  {loadingNearby
                    ? "Searching nearby hospitals..."
                    : `Showing ${facilities.length} facilities${
                        discoveryMode === "city"
                          ? ` in "${activeCity}"`
                          : " near your exact location"
                      }`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSectionMode("compare");
                    if (selectedHospitalIds.length >= 2) {
                      runHospitalComparison(compareForm, selectedHospitalIds);
                    }
                  }}
                  className="font-semibold text-teal-800 hover:underline"
                >
                  Compare selected hospitals ({selectedHospitalIds.length}) →
                </button>
              </div>

              {facilities.length === 0 && !loadingNearby ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                  No hospitals found for "{activeCity}". Try searching{" "}
                  <strong>Bhopal</strong> or click{" "}
                  <strong>Use My Exact Location</strong>.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {facilities.map((fac) => (
                    <div
                      key={fac.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-teal-300"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                                {fac.category}
                              </span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                {fac.accreditation}
                              </span>
                            </div>
                            <h3 className="mt-1.5 text-base font-bold text-slate-900">
                              {fac.name}
                            </h3>
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                              {fac.area}, {fac.city} •{" "}
                              <strong className="text-slate-800">
                                {fac.distance_km} km away
                              </strong>
                            </p>
                          </div>

                          <div className="shrink-0 text-right">
                            <div className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {fac.rating}
                            </div>
                            <div className="mt-1 text-[11px] text-slate-400">
                              {fac.review_count} reviews
                            </div>
                          </div>
                        </div>

                        <p className="mt-2 text-xs text-slate-500">{fac.address}</p>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {(fac.services || []).map((srv) => (
                            <span
                              key={srv}
                              className="rounded-full bg-slate-50 px-2.5 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200/70"
                            >
                              {srv}
                            </span>
                          ))}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            Avg wait: {fac.avg_wait_mins} mins
                          </span>
                          {fac.accepts_cashless_insurance && (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Cashless Insurance
                            </span>
                          )}
                          {fac.has_24x7_emergency && (
                            <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              24x7 Emergency
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <div className="flex items-center gap-3">
                          {fac.facility_type === "hospital" && (
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={selectedHospitalIds.includes(fac.id)}
                                onChange={() => toggleHospitalSelection(fac.id)}
                                className="rounded border-slate-300 text-teal-700 focus:ring-teal-500"
                              />
                              Compare
                            </label>
                          )}
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${fac.latitude},${fac.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Directions
                          </a>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenEmergencyModal(fac)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700 sm:flex-initial"
                        >
                          <Siren className="h-4 w-4" />
                          Call Emergency Service
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODE 2: Disease-Driven Bhopal Hospital Comparison */}
        {sectionMode === "compare" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Compare Bhopal Hospitals by Disease, Budget & Preferences
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Select your health condition or treatment, preferred Bhopal
                  location, maximum budget, and hospital type to find the best
                  rated and most cost-effective hospitals.
                </p>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    1. Disease / Treatment Needed
                  </label>
                  <select
                    value={compareForm.disease_id}
                    onChange={(e) =>
                      setCompareForm({ ...compareForm, disease_id: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                  >
                    {diseaseOptions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    2. Preferred Bhopal Location
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={compareForm.preferred_location}
                      onChange={(e) =>
                        setCompareForm({
                          ...compareForm,
                          preferred_location: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                    >
                      {bhopalLocations.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                      {userCoords && (
                        <option value="Use My Exact GPS">Use My Exact GPS</option>
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleUseExactLocation(true)}
                      title="Use My Exact GPS"
                      className="shrink-0 rounded-xl border border-teal-200 bg-teal-50 px-2.5 text-teal-800 hover:bg-teal-100"
                    >
                      <Crosshair className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    3. Maximum Budget (₹ INR)
                  </label>
                  <input
                    type="number"
                    min="1000"
                    step="2500"
                    value={compareForm.patient_budget_inr}
                    onChange={(e) =>
                      setCompareForm({
                        ...compareForm,
                        patient_budget_inr: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    4. Preferred Hospital Type
                  </label>
                  <select
                    value={compareForm.preferred_hospital_type}
                    onChange={(e) =>
                      setCompareForm({
                        ...compareForm,
                        preferred_hospital_type: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                  >
                    <option value="Any">Any Hospital Type</option>
                    <option value="Government">Government Hospital</option>
                    <option value="Trust">Trust / Charitable Hospital</option>
                    <option value="Private">Private Hospital</option>
                  </select>
                </div>
              </div>

              {/* Select Specific Bhopal Hospitals to Compare */}
              <div className="mt-4 border-t border-slate-100 pt-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    5. Choose Which Hospitals to Compare ({selectedHospitalIds.length}{" "}
                    selected — pick at least 2)
                  </span>
                  <div className="flex gap-2 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedHospitalIds(availableHospitals.map((h) => h.id))
                      }
                      className="rounded-lg bg-teal-50 px-2.5 py-1 text-teal-800 hover:bg-teal-100"
                    >
                      Select All ({availableHospitals.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedHospitalIds([])}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600 hover:bg-slate-200"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {availableHospitals.map((hosp) => {
                    const isChecked = selectedHospitalIds.includes(hosp.id);
                    return (
                      <label
                        key={hosp.id}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                          isChecked
                            ? "border-[#0C546E] bg-[#0C546E] text-white shadow-2xs"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleHospitalSelection(hosp.id)}
                          className="sr-only"
                        />
                        <span>{isChecked ? "✓" : "+"}</span>
                        <span>
                          {hosp.name
                            .replace(" (All India Institute of Medical Sciences)", "")
                            .replace(" (Gandhi Medical College)", "")
                            .replace(" (District Hospital Bhopal)", "")}
                        </span>
                        <span
                          className={`text-[10px] ${
                            isChecked ? "text-emerald-200" : "text-slate-400"
                          }`}
                        >
                          ({hosp.area})
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-700">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={compareForm.emergency_required}
                      onChange={(e) =>
                        setCompareForm({
                          ...compareForm,
                          emergency_required: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-teal-700"
                    />
                    24x7 Emergency & ICU Needed
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={compareForm.nabh_only}
                      onChange={(e) =>
                        setCompareForm({
                          ...compareForm,
                          nabh_only: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-teal-700"
                    />
                    NABH / Accredited Only
                  </label>
                </div>

                <button
                  type="button"
                  disabled={loadingCompare || selectedHospitalIds.length < 2}
                  onClick={() => runHospitalComparison()}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0C546E] px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#094358] disabled:bg-slate-300"
                >
                  <Scale className="h-4 w-4" />
                  {loadingCompare
                    ? "Comparing Selected Hospitals..."
                    : `Compare Selected Hospitals (${selectedHospitalIds.length})`}
                </button>
              </div>

              {compareError && (
                <div className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800">
                  {compareError}
                </div>
              )}
            </div>

            {/* Comparison Results */}
            {comparison?.results?.length > 0 && (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {comparison.results.map((item) => (
                    <div
                      key={item.id}
                      className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs ${
                        item.is_recommended
                          ? "border-teal-600 ring-2 ring-teal-500/20"
                          : "border-slate-200"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                              item.is_recommended
                                ? "bg-[#0C546E] text-white"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {item.is_recommended && (
                              <Award className="h-3.5 w-3.5" />
                            )}
                            {item.is_recommended
                              ? "#1 Best Match"
                              : `#${item.rank} Option`}
                          </span>

                          <div className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {item.rating} ({item.review_count})
                          </div>
                        </div>

                        <h4 className="mt-3 text-base font-bold text-slate-900">
                          {item.name}
                        </h4>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                          <MapPin className="h-3.5 w-3.5 text-teal-700" />
                          {item.area}, Bhopal • {item.distance_km} km •{" "}
                          {item.hospital_type}
                        </p>

                        {/* Cost & Budget Box */}
                        <div className="mt-3 rounded-xl bg-[#F0F7FA] p-3.5 ring-1 ring-teal-100">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-medium text-slate-600">
                              Est. Cost for {comparison.disease?.disease}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                item.budget_match
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {item.budget_match ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" /> Within Budget
                                </>
                              ) : (
                                <>
                                  <XCircle className="h-3 w-3" /> Above Budget
                                </>
                              )}
                            </span>
                          </div>
                          <div className="mt-1 text-xl font-extrabold text-[#0C546E]">
                            {formatINR(item.estimated_treatment_cost)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Expected range:{" "}
                            {formatINR(item.estimated_cost_range.min)} –{" "}
                            {formatINR(item.estimated_cost_range.max)}
                          </div>
                        </div>

                        {/* Useful Hospital Details */}
                        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
                          <div className="rounded-lg bg-slate-50 p-2">
                            <div className="text-slate-400">Success Rate</div>
                            <div className="font-bold text-emerald-700">
                              {item.treatment_success_rate_pct}%
                            </div>
                          </div>
                          <div className="rounded-lg bg-slate-50 p-2">
                            <div className="text-slate-400">Satisfaction</div>
                            <div className="font-bold text-teal-800">
                              {item.patient_satisfaction_pct}%
                            </div>
                          </div>
                          <div className="rounded-lg bg-slate-50 p-2">
                            <div className="text-slate-400">Avg Wait</div>
                            <div className="font-bold text-slate-800">
                              {item.avg_wait_mins} min
                            </div>
                          </div>
                        </div>

                        <ul className="mt-3 space-y-1 text-[11px] text-slate-600">
                          {item.why_recommended?.slice(0, 4).map((reason) => (
                            <li key={reason} className="flex items-start gap-1.5">
                              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => handleOpenEmergencyModal(item)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700"
                        >
                          <Siren className="h-3.5 w-3.5" />
                          Ambulance
                        </button>
                        {onAskAI && (
                          <button
                            type="button"
                            onClick={() =>
                              onAskAI(
                                `For "${comparison.disease?.disease}" in Bhopal with a maximum budget of ₹${comparison.patient_budget_inr}, "${item.name}" (${item.hospital_type}, rating ${item.rating}/5) has an estimated cost of ₹${item.estimated_treatment_cost}. What should I ask before visiting or getting admitted?`
                              )
                            }
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Ask AI
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Side-by-Side Comparison Matrix Table */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <h4 className="mb-3 text-sm font-bold text-slate-900">
                    Side-by-Side Comparison for {comparison.disease?.disease}
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5">Hospital</th>
                          <th className="px-3 py-2.5">Type</th>
                          <th className="px-3 py-2.5">Rating</th>
                          <th className="px-3 py-2.5">Est. Cost</th>
                          <th className="px-3 py-2.5">Budget Fit</th>
                          <th className="px-3 py-2.5">Distance</th>
                          <th className="px-3 py-2.5">Success</th>
                          <th className="px-3 py-2.5">Accreditation</th>
                          <th className="px-3 py-2.5">24x7 ER</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {comparison.results.map((r) => (
                          <tr
                            key={r.id}
                            className={r.is_recommended ? "bg-[#F0F7FA]" : ""}
                          >
                            <td className="px-3 py-2.5 font-bold text-slate-900">
                              #{r.rank} {r.name}
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">
                              {r.hospital_type}
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-amber-700">
                              {r.rating} ★
                            </td>
                            <td className="px-3 py-2.5 font-bold text-[#0C546E]">
                              {formatINR(r.estimated_treatment_cost)}
                            </td>
                            <td className="px-3 py-2.5">
                              {r.budget_match ? (
                                <span className="font-semibold text-emerald-700">
                                  Within Budget
                                </span>
                              ) : (
                                <span className="font-semibold text-amber-700">
                                  Above Budget
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">{r.distance_km} km</td>
                            <td className="px-3 py-2.5">
                              {r.treatment_success_rate_pct}%
                            </td>
                            <td className="px-3 py-2.5">{r.accreditation}</td>
                            <td className="px-3 py-2.5">
                              {r.has_24x7_emergency ? "Yes" : "No"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Instant Digital Ambulance Request Modal (No Phone Call Required) */}
        {emergencyHospital && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-600 text-white">
                    <Siren className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Instant Ambulance Dispatch
                    </h3>
                    <p className="text-xs text-slate-500">
                      {emergencyHospital.name} • No phone call required
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEmergencyHospital(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {dispatchError && (
                <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  {dispatchError}
                </div>
              )}

              <form onSubmit={handleDispatchAmbulance} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Patient Name
                    </label>
                    <input
                      type="text"
                      required
                      value={ambulanceForm.patient_name}
                      onChange={(e) =>
                        setAmbulanceForm({
                          ...ambulanceForm,
                          patient_name: e.target.value,
                        })
                      }
                      placeholder="Full Name"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Contact Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={ambulanceForm.contact_number}
                      onChange={(e) =>
                        setAmbulanceForm({
                          ...ambulanceForm,
                          contact_number: e.target.value,
                        })
                      }
                      placeholder="10-digit mobile"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Emergency Type
                  </label>
                  <select
                    value={ambulanceForm.emergency_type}
                    onChange={(e) =>
                      setAmbulanceForm({
                        ...ambulanceForm,
                        emergency_type: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  >
                    <option value="Cardiac / Chest Pain">Cardiac / Chest Pain</option>
                    <option value="Accident / Trauma">Accident / Trauma</option>
                    <option value="Breathing Difficulty">Breathing Difficulty</option>
                    <option value="Stroke / Unconscious">Stroke / Unconscious</option>
                    <option value="Maternity Emergency">Maternity Emergency</option>
                    <option value="High Fever / Other">High Fever / Other</option>
                  </select>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-600">
                      Pickup Address / Bhopal Landmark
                    </label>
                    <button
                      type="button"
                      onClick={handleDetectPickupGPS}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline"
                    >
                      <Crosshair className="h-3 w-3" />
                      Attach GPS
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={ambulanceForm.pickup_address}
                    onChange={(e) =>
                      setAmbulanceForm({
                        ...ambulanceForm,
                        pickup_address: e.target.value,
                      })
                    }
                    placeholder="House/Flat, Colony, Landmark in Bhopal"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Brief Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={ambulanceForm.notes}
                    onChange={(e) =>
                      setAmbulanceForm({ ...ambulanceForm, notes: e.target.value })
                    }
                    placeholder="e.g., Patient conscious, wheelchair needed"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={dispatching}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-rose-600 py-3 text-xs font-bold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60"
                >
                  <Truck className="h-4 w-4" />
                  {dispatching
                    ? "Dispatching Ambulance..."
                    : "Dispatch Ambulance Now (No Call Needed)"}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
