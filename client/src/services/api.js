const rawApiBase = (import.meta.env.VITE_API_BASE_URL || "/api")
  .trim()
  .replace(/\/+$/, "");
const API_BASE =
  /^https?:\/\//i.test(rawApiBase) && !rawApiBase.endsWith("/api")
    ? `${rawApiBase}/api`
    : rawApiBase;
const TOKEN_STORAGE_KEY = "carepilot_auth_token";

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

function formatApiError(data, status) {
  if (!data) return `Request failed (${status})`;
  if (typeof data.error === "string") return data.error;
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.non_field_errors) && data.non_field_errors.length) {
    return data.non_field_errors[0];
  }
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const val = data[firstKey];
    if (Array.isArray(val) && val.length) {
      return `${firstKey.replace("_", " ")}: ${val[0]}`;
    }
    if (typeof val === "string") return val;
  }
  return `Request failed (${status})`;
}

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const token = getAuthToken();
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Token ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      "Unable to reach the server. If the backend is waking up from sleep, please wait a few seconds and try again."
    );
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(formatApiError(data, response.status));
    error.status = response.status;
    error.code = data?.code || "API_ERROR";
    error.data = data;
    throw error;
  }

  return data;
}

function buildQuery(paramsObj) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(paramsObj)) {
    if (v !== undefined && v !== null && v !== "" && v !== "All") {
      params.set(k, String(v));
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export const api = {
  checkHealth: () => request("/health/"),

  // Authentication & User Profile
  register: async (payload) => {
    const data = await request("/auth/register/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (data?.token) setAuthToken(data.token);
    return data;
  },
  login: async (payload) => {
    const data = await request("/auth/login/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (data?.token) setAuthToken(data.token);
    return data;
  },
  logout: async () => {
    try {
      await request("/auth/logout/", { method: "POST" });
    } finally {
      setAuthToken("");
    }
  },
  getMe: () => request("/auth/me/"),
  updateMe: (payload) =>
    request("/auth/me/", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Bilingual Gemini Chat
  listSessions: () => request("/chat/sessions/"),
  createSession: (payload = {}) =>
    request("/chat/sessions/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getSession: (sessionId) => request(`/chat/sessions/${sessionId}/`),
  updateSession: (sessionId, payload) =>
    request(`/chat/sessions/${sessionId}/`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteSession: (sessionId) =>
    request(`/chat/sessions/${sessionId}/`, {
      method: "DELETE",
    }),
  sendMessage: (sessionId, message, context = null, language = "auto") =>
    request(`/chat/sessions/${sessionId}/messages/`, {
      method: "POST",
      body: JSON.stringify({ message, context, language }),
    }),
  sendVoiceMessage: (
    sessionId,
    audioBlob,
    context = null,
    language = "auto",
    transcriptHint = ""
  ) => {
    const formData = new FormData();
    const ext = audioBlob?.type?.includes("mp4")
      ? "mp4"
      : audioBlob?.type?.includes("ogg")
      ? "ogg"
      : "webm";
    formData.append("audio", audioBlob, `voice-query.${ext}`);
    formData.append("language", language);
    if (transcriptHint) formData.append("transcript_hint", transcriptHint);
    if (context) formData.append("context", JSON.stringify(context));
    return request(`/chat/sessions/${sessionId}/voice/`, {
      method: "POST",
      body: formData,
    });
  },

  // Cost Estimator, Discovery & Comparison
  getProcedures: (query = "", category = "All") =>
    request(`/navigator/procedures/${buildQuery({ q: query, category })}`),
  getMedications: (query = "") =>
    request(`/navigator/medications/${buildQuery({ q: query })}`),
  estimateCost: (payload) =>
    request("/navigator/estimate-cost/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getTreatments: (query = "", category = "All") =>
    request(`/navigator/treatments/${buildQuery({ q: query, category })}`),
  generateQuotation: (payload) =>
    request("/navigator/quotation/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getMLCostCatalog: () => request("/navigator/ml-cost-estimator/"),
  predictMLCost: (payload) =>
    request("/navigator/ml-cost-estimator/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  discoverFacilities: (filters = {}) =>
    request(`/navigator/facilities/${buildQuery(filters)}`),
  discoverDoctors: (filters = {}) =>
    request(`/navigator/doctors/${buildQuery(filters)}`),
  getComparisonOptions: () => request("/navigator/compare-hospitals/"),
  compareHospitals: (payload) =>
    request("/navigator/compare-hospitals/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getLabTests: (query = "", category = "All") =>
    request(`/navigator/lab-tests/${buildQuery({ q: query, category })}`),

  // User CareHub Workflows
  getDashboardSummary: () => request("/carehub/dashboard-summary/"),
  listAppointments: () => request("/carehub/appointments/"),
  bookAppointment: (payload) =>
    request("/carehub/appointments/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createAppointmentOrder: (payload) =>
    request("/carehub/appointments/create-order/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  verifyAppointmentPayment: (appointmentId, payload) =>
    request(`/carehub/appointments/${appointmentId}/verify-payment/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateAppointmentStatus: (id, status) =>
    request(`/carehub/appointments/${id}/`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  getDoctorChat: (doctorId) => request(`/carehub/doctor-chat/${doctorId}/`),
  sendDoctorChatMessage: (doctorId, message) =>
    request(`/carehub/doctor-chat/${doctorId}/`, {
      method: "POST",
      body: JSON.stringify({ message }),
    }),
  listLabBookings: () => request("/carehub/lab-bookings/"),
  bookLabTest: (payload) =>
    request("/carehub/lab-bookings/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createLabOrder: (payload) =>
    request("/carehub/lab-bookings/create-order/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  verifyLabPayment: (bookingId, payload) =>
    request(`/carehub/lab-bookings/${bookingId}/verify-payment/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  advanceLabBooking: (bookingId, status = null) =>
    request(`/carehub/lab-bookings/${bookingId}/advance-status/`, {
      method: "POST",
      body: JSON.stringify(status ? { status } : {}),
    }),
  listHealthPlans: () => request("/carehub/health-plans/"),
  createHealthPlan: (payload) =>
    request("/carehub/health-plans/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateHealthPlan: (planId, payload) =>
    request(`/carehub/health-plans/${planId}/`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteHealthPlan: (planId) =>
    request(`/carehub/health-plans/${planId}/`, { method: "DELETE" }),
  generatePlanBudget: (payload) =>
    request("/carehub/health-plans/generate-budget/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getUnifiedReminders: () => request("/carehub/reminders/"),
  addPlanItem: (planId, payload) =>
    request(`/carehub/health-plans/${planId}/items/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updatePlanItem: (itemId, payload) =>
    request(`/carehub/plan-items/${itemId}/`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deletePlanItem: (itemId) =>
    request(`/carehub/plan-items/${itemId}/`, { method: "DELETE" }),
  listQuotations: () => request("/carehub/quotations/"),
  saveQuotation: (payload) =>
    request("/carehub/quotations/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteQuotation: (id) =>
    request(`/carehub/quotations/?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  listEmergencyDispatches: () => request("/carehub/emergency-dispatch/"),
  dispatchAmbulance: (payload) =>
    request("/carehub/emergency-dispatch/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateEmergencyDispatch: (id, status) =>
    request(`/carehub/emergency-dispatch/${id}/`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  // Government Healthcare Schemes
  listSchemes: (filters = {}) =>
    request(`/schemes/${buildQuery(filters)}`),
  searchSchemes: (filters = {}) =>
    request(`/schemes/search/${buildQuery(filters)}`),
  getSchemeCategories: () => request("/schemes/categories/"),
  getSchemeStates: () => request("/schemes/states/"),
  getSchemeDetail: (identifier) => request(`/schemes/${encodeURIComponent(identifier)}/`),
  checkSchemeEligibility: (payload) =>
    request("/schemes/check-eligibility/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getSchemeEligibilityHistory: () => request("/schemes/eligibility-history/"),
  listSavedSchemes: () => request("/schemes/saved/"),
  saveScheme: (schemeId) =>
    request("/schemes/saved/", {
      method: "POST",
      body: JSON.stringify({ scheme_id: schemeId }),
    }),
  removeSavedScheme: (idOrSchemeId) =>
    request(`/schemes/saved/${encodeURIComponent(idOrSchemeId)}/`, {
      method: "DELETE",
    }),

  // Health Insurance Section
  listInsuranceCompanies: () => request("/insurance/companies/"),
  listInsurancePlans: (filters = {}) =>
    request(`/insurance/plans/${buildQuery(filters)}`),
  getInsurancePlanDetail: (identifier, city = "") =>
    request(`/insurance/plans/${encodeURIComponent(identifier)}/${buildQuery({ city })}`),
  findInsurancePlans: (payload) =>
    request("/insurance/find/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  compareInsurancePlans: (planIds) =>
    request("/insurance/compare/", {
      method: "POST",
      body: JSON.stringify({ plan_ids: planIds }),
    }),
  getInsuranceNetworkHospitals: (identifier, city = "") =>
    request(`/insurance/plans/${encodeURIComponent(identifier)}/hospitals/${buildQuery({ city })}`),
};
