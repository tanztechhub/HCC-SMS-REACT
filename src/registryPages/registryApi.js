const API_URL = import.meta.env.VITE_API_URL
const ALUMNI_TOKEN_KEY = "hccAlumniToken"

export const REGISTRY_URL = `${API_URL}/registry`

export const getAlumniToken = () => {
  try { return localStorage.getItem(ALUMNI_TOKEN_KEY) } catch { return null }
}
export const setAlumniToken = (token) => {
  try { token ? localStorage.setItem(ALUMNI_TOKEN_KEY, token) : localStorage.removeItem(ALUMNI_TOKEN_KEY) } catch { /* storage blocked */ }
}
const getAdminToken = () => {
  try { return JSON.parse(localStorage.getItem("user"))?.token } catch { return null }
}

const request = async (path, { method = "GET", body, auth, isForm } = {}) => {
  const headers = {}
  const token = auth === "alumni" ? getAlumniToken() : auth === "admin" ? getAdminToken() : null
  if (token) headers.Authorization = `Bearer ${token}`
  if (body && !isForm) headers["Content-Type"] = "application/json"
  const response = await fetch(`${REGISTRY_URL}${path}`, { method, headers, body: isForm ? body : body ? JSON.stringify(body) : undefined })
  let data = {}
  try { data = await response.json() } catch { /* non-JSON error page */ }
  if (!response.ok || data.success === false) {
    const error = new Error(data.message || "Something went wrong. Please try again.")
    error.status = response.status
    throw error
  }
  return data
}

export const registryApi = {
  get: (path, auth) => request(path, { auth }),
  post: (path, body, auth) => request(path, { method: "POST", body, auth }),
  put: (path, body, auth) => request(path, { method: "PUT", body, auth }),
  del: (path, auth) => request(path, { method: "DELETE", auth }),
  upload: (path, formData) => request(path, { method: "POST", body: formData, auth: "admin", isForm: true }),
  // Admin preview of a certificate file (needs the auth header, so fetched as a blob).
  adminFile: async (path) => {
    const response = await fetch(`${REGISTRY_URL}${path}`, { headers: { Authorization: `Bearer ${getAdminToken()}` } })
    if (!response.ok) throw new Error("Could not open the certificate file.")
    return URL.createObjectURL(await response.blob())
  },
}

export const formatDate = (value) => value
  ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
  : "—"

export const toDateInput = (value) => value ? new Date(value).toISOString().slice(0, 10) : ""

export const isEmbedded = () => new URLSearchParams(window.location.search).get("embed") === "1"

// Keeps the ?embed=1 flag on links so navigation inside the website's iframe stays chrome-free.
export const registryLink = (path) => isEmbedded() ? `${path}${path.includes("?") ? "&" : "?"}embed=1` : path

export const locationLabel = (location) => location ? [location.town, location.county].filter(Boolean).join(", ") : ""
