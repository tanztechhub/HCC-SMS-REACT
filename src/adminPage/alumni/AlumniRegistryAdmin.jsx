import { useCallback, useEffect, useState } from "react"
import { toast } from "react-hot-toast"
import { Search, RefreshCw, Plus, X, ShieldCheck, Ban, Trash2, KeyRound, Copy, ExternalLink, Pencil, Award, Eye, Download, GitMerge } from "lucide-react"
import { StatusBadge } from "../../registryPages/RegistryLayout"
import { registryApi, formatDate, toDateInput, locationLabel } from "../../registryPages/registryApi"
import PdfViewer, { PdfPreview } from "../../components/PdfViewer"
import CertificateTemplates from "./CertificateTemplates"
import ImportedStudentDetails from "../../components/ImportedStudentDetails"
import "../../registryPages/Registry.css"

const emptyCredential = { qualification: "", admissionNumber: "", completedOn: "", awardedOn: "", exams: [{ name: "", date: "", result: "" }] }
const emptyProfile = { firstName: "", lastName: "", email: "", phoneNumber: "", nationalId: "", admissionNumber: "", gender: "" }

const copy = async (text, label) => {
  try { await navigator.clipboard.writeText(text); toast.success(`${label} copied`) } catch { toast.error("Copy failed") }
}

export default function AlumniRegistryAdmin() {
  const [overview, setOverview] = useState(null)
  const [profiles, setProfiles] = useState([])
  const [pagination, setPagination] = useState(null)
  const [query, setQuery] = useState({ q: "", filter: "", page: 1 })
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState(null)
  const [showCreate, setShowCreate] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [busy, setBusy] = useState(false)

  const loadOverview = useCallback(() => registryApi.get("/admin/overview", "admin").then(response => setOverview(response.data)).catch(err => toast.error(err.message)), [])
  const loadProfiles = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams({ page: query.page, limit: 25 })
    if (query.q) params.set("q", query.q)
    if (query.filter) params.set("filter", query.filter)
    return registryApi.get(`/admin/profiles?${params}`, "admin")
      .then(response => { setProfiles(response.data); setPagination(response.pagination) })
      .catch(err => toast.error(err.message))
      .finally(() => setLoading(false))
  }, [query])

  useEffect(() => { loadOverview() }, [loadOverview])
  useEffect(() => { loadProfiles() }, [loadProfiles])

  const refresh = () => { loadOverview(); loadProfiles() }

  const runBulk = async (path, confirmText, body = {}) => {
    if (!window.confirm(confirmText)) return
    setBusy(true)
    try {
      const response = await registryApi.post(path, body, "admin")
      toast.success(response.message)
      refresh()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="hcc-reg" style={{ minHeight: "auto" }}>
      <div style={{ padding: "28px 28px 48px", width: "100%" }}>
        <div className="hcc-reg-portal-head">
          <div>
            <p className="hcc-reg-eyebrow">Alumni</p>
            <h1 className="hcc-reg-title" style={{ fontSize: 28 }}>Alumni</h1>
            <p className="hcc-reg-lead">Graduates join this list and the public alumni registry automatically when they graduate. Manage their profiles, qualifications and certificates here.</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a className="hcc-reg-btn is-ghost" href="/alumni" target="_blank" rel="noreferrer"><ExternalLink size={15} />Open public registry</a>
            <button className={`hcc-reg-btn ${showTemplates ? "" : "is-ghost"}`} onClick={() => setShowTemplates(value => !value)}><Award size={15} />Certificate designs</button>
            {overview?.mode === "demo" && <button className="hcc-reg-btn is-ghost" disabled={busy} onClick={() => runBulk("/admin/demo/reset", "Replace all demo alumni with a fresh set of sample data? Changes made during demos will be lost.")}><RefreshCw size={15} />Reset demo data</button>}
            {overview?.credentials.pending > 0 && <button className="hcc-reg-btn is-ghost" disabled={busy} onClick={() => runBulk("/admin/credentials/bulk-verify", `Verify all ${overview.credentials.pending} qualifications awaiting verification? They will become public on the registry immediately.`, { allPending: true })}><ShieldCheck size={15} />Verify all pending ({overview.credentials.pending})</button>}
            <button className="hcc-reg-btn" onClick={() => setShowCreate(true)}><Plus size={15} />Add alumnus</button>
          </div>
        </div>

        {overview?.mode === "demo" && (
          <div className="hcc-reg-notice is-demo" style={{ marginBottom: 16 }}>
            <strong>Demo mode.</strong> The registry is using fictional sample alumni in a separate database; real school records are untouched.
            Activated demo alumni sign in with the password <strong>{overview.demoPassword}</strong>. To go live, set <code>HCC_SMS_REGISTRY_MODE=live</code> on the server; graduates then appear automatically.
          </div>
        )}
        {overview && overview.mode === "live" && !overview.emailConfigured && (
          <div className="hcc-reg-notice" style={{ marginBottom: 16 }}>
            Email is not configured on the server, so alumni cannot receive activation codes by email. Use <strong>Generate access code</strong> on a profile and share the code with the alumnus.
          </div>
        )}

        {overview && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 16 }}>
            {[["Alumni profiles", overview.profiles], ["Listed publicly", overview.listed], ["Accounts activated", overview.claimed],
              ["Verified qualifications", overview.credentials.verified], ["Awaiting verification", overview.credentials.pending], ["Certificates available", overview.certificates]]
              .map(([label, value]) => (
                <div key={label} className="hcc-reg-card" style={{ padding: "14px 16px" }}>
                  <p className="hcc-reg-hint" style={{ fontWeight: 600 }}>{label}</p>
                  <p style={{ fontSize: 24, fontWeight: 700, margin: "4px 0 0", color: label === "Awaiting verification" && value > 0 ? "#b45309" : undefined }}>{value}</p>
                </div>
              ))}
          </div>
        )}

        {showTemplates && <CertificateTemplates mode={overview?.mode} />}

        <div className="hcc-reg-card" style={{ padding: 14, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", marginBottom: 12 }}>
          <form style={{ display: "flex", gap: 8, flex: "1 1 320px" }} onSubmit={event => { event.preventDefault(); setQuery(current => ({ ...current, q: search.trim(), page: 1 })) }}>
            <label className="hcc-reg-field" style={{ flex: 1 }}><span>Search</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, email, admission no., credential ID, employer" /></label>
            <button className="hcc-reg-btn" style={{ alignSelf: "end" }}><Search size={15} />Search</button>
          </form>
          <label className="hcc-reg-field" style={{ minWidth: 220 }}><span>Show</span>
            <select value={query.filter} onChange={event => setQuery(current => ({ ...current, filter: event.target.value, page: 1 }))}>
              <option value="">All alumni</option>
              <option value="pending">With qualifications awaiting verification</option>
              <option value="unclaimed">Account not yet activated</option>
              <option value="hidden">Hidden from public directory</option>
              <option value="students">Current students with a certificate (not yet graduated)</option>
            </select>
          </label>
        </div>

        <div className="hcc-reg-card" style={{ overflowX: "auto" }}>
          <table className="hcc-reg-exams" style={{ minWidth: 820 }}>
            <thead><tr><th>Alumnus</th><th>Registry no.</th><th>Qualifications</th><th>Employment</th><th>Location</th><th>Account</th><th>Directory</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={7}><div className="hcc-reg-loading" style={{ padding: 30 }}><span className="hcc-reg-spinner" /></div></td></tr>}
              {!loading && profiles.length === 0 && <tr><td colSpan={7} className="hcc-reg-empty">No alumni match.</td></tr>}
              {!loading && profiles.map(profile => (
                <tr key={profile._id} onClick={() => setSelectedId(profile._id)} style={{ cursor: "pointer" }} tabIndex={0} onKeyDown={event => event.key === "Enter" && setSelectedId(profile._id)}>
                  <td><strong>{profile.firstName} {profile.lastName}</strong><div className="hcc-reg-hint">{profile.email || "No email"}</div></td>
                  <td style={{ fontFamily: "ui-monospace, monospace" }}>{profile.profileNumber}</td>
                  <td>
                    <span style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {profile.credentialCounts.verified > 0 && <span className="hcc-reg-badge is-verified">{profile.credentialCounts.verified} verified</span>}
                      {profile.credentialCounts.pending > 0 && <span className="hcc-reg-badge is-pending">{profile.credentialCounts.pending} pending</span>}
                      {profile.credentialCounts.revoked > 0 && <span className="hcc-reg-badge is-revoked">{profile.credentialCounts.revoked} revoked</span>}
                      {!Object.keys(profile.credentialCounts).length && <span className="hcc-reg-hint">None</span>}
                    </span>
                  </td>
                  <td>{profile.employment?.jobTitle || "—"}<div className="hcc-reg-hint">{profile.employment?.employer}</div></td>
                  <td>{locationLabel(profile.location) || "—"}</td>
                  <td>{profile.account?.claimedAt ? "Activated" : profile.hasClaimCode ? "Code issued" : "Not activated"}</td>
                  <td>{profile.visibility?.listed === false ? "Hidden" : "Listed"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pagination?.pages > 1 && (
          <div className="hcc-reg-pager">
            <button className="hcc-reg-btn is-ghost" disabled={query.page <= 1} onClick={() => setQuery(current => ({ ...current, page: current.page - 1 }))}>Previous</button>
            <span>Page {pagination.page} of {pagination.pages} · {pagination.total} alumni</span>
            <button className="hcc-reg-btn is-ghost" disabled={query.page >= pagination.pages} onClick={() => setQuery(current => ({ ...current, page: current.page + 1 }))}>Next</button>
          </div>
        )}
      </div>

      {selectedId && <ProfileDrawer id={selectedId} onClose={() => setSelectedId(null)} onChanged={refresh} />}
      {showCreate && <CreateProfileModal onClose={() => setShowCreate(false)} onCreated={(profile) => { setShowCreate(false); refresh(); setSelectedId(profile._id) }} />}
    </div>
  )
}

function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])
  return (
    <div className="hcc-reg-overlay" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <div className="hcc-reg hcc-reg-modal" role="dialog" aria-modal="true" aria-label={title} style={{ maxWidth: wide ? 980 : 560 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 20px", borderBottom: "1px solid #e5e8ed", position: "sticky", top: 0, background: "#fff", zIndex: 1 }}>
          <h2 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background: "none", border: 0, cursor: "pointer", color: "#6b7482" }}><X size={20} /></button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
      </div>
    </div>
  )
}

function CreateProfileModal({ onClose, onCreated }) {
  const [form, setForm] = useState(emptyProfile)
  const [saving, setSaving] = useState(false)
  const set = (key) => (event) => setForm(current => ({ ...current, [key]: event.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const response = await registryApi.post("/admin/profiles", form, "admin")
      toast.success(response.message)
      onCreated(response.data)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal title="Add alumnus" onClose={onClose}>
      <form className="hcc-reg-form" onSubmit={submit}>
        <div className="hcc-reg-form-grid">
          <label className="hcc-reg-field"><span>First name *</span><input value={form.firstName} onChange={set("firstName")} required /></label>
          <label className="hcc-reg-field"><span>Last name *</span><input value={form.lastName} onChange={set("lastName")} required /></label>
          <label className="hcc-reg-field"><span>Email</span><input type="email" value={form.email} onChange={set("email")} /></label>
          <label className="hcc-reg-field"><span>Phone</span><input value={form.phoneNumber} onChange={set("phoneNumber")} /></label>
          <label className="hcc-reg-field"><span>Admission number</span><input value={form.admissionNumber} onChange={set("admissionNumber")} /></label>
          <label className="hcc-reg-field"><span>National ID</span><input value={form.nationalId} onChange={set("nationalId")} /></label>
        </div>
        <p className="hcc-reg-hint">After creating the profile, add their qualifications and verify them to publish.</p>
        <button className="hcc-reg-btn" disabled={saving}>{saving ? "Creating…" : "Create profile"}</button>
      </form>
    </Modal>
  )
}

function ProfileDrawer({ id, onClose, onChanged }) {
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState(null)
  const [counties, setCounties] = useState([])
  const [qualifications, setQualifications] = useState([])
  const [editing, setEditing] = useState(null)
  const [claim, setClaim] = useState(null)
  const [selected, setSelected] = useState([])

  const load = useCallback(() => registryApi.get(`/admin/profiles/${id}`, "admin").then(response => {
    const data = response.data
    setProfile(data)
    setForm({
      firstName: data.firstName, lastName: data.lastName, email: data.email || "", phoneNumber: data.phoneNumber || "", nationalId: data.nationalId || "",
      admissionNumbers: (data.admissionNumbers || []).join(", "), about: data.about || "",
      location: { town: data.location?.town || "", county: data.location?.county || "", country: data.location?.country || "Kenya" },
      employment: { employer: data.employment?.employer || "", jobTitle: data.employment?.jobTitle || "", startedOn: toDateInput(data.employment?.startedOn) },
      visibility: { listed: data.visibility?.listed !== false, showEmployment: data.visibility?.showEmployment !== false, showLocation: data.visibility?.showLocation !== false, showContact: data.visibility?.showContact === true },
    })
  }).catch(err => { toast.error(err.message); onClose() }), [id, onClose])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    registryApi.get("/config").then(response => setCounties(response.data.allCounties)).catch(() => {})
    registryApi.get("/admin/qualifications", "admin").then(response => setQualifications(response.data)).catch(() => {})
  }, [])

  const act = async (fn, after = true) => {
    try {
      const response = await fn()
      if (response?.message) toast.success(response.message)
      if (after) { await load(); onChanged() }
      return response
    } catch (err) {
      toast.error(err.message)
    }
  }

  const set = (group, key) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value
    setForm(current => group ? { ...current, [group]: { ...current[group], [key]: value } } : { ...current, [key]: value })
  }

  const saveProfile = (event) => {
    event.preventDefault()
    act(() => registryApi.put(`/admin/profiles/${id}`, { ...form, admissionNumbers: form.admissionNumbers.split(",").map(value => value.trim()).filter(Boolean) }, "admin"))
  }

  const revoke = (credential) => {
    const reason = window.prompt(`Why is ${credential.credentialId} being revoked? Employers will see this reason.`)
    if (reason?.trim()) act(() => registryApi.post(`/admin/credentials/${credential._id}/revoke`, { reason }, "admin"))
  }

  const deleteProfile = () => {
    if (window.confirm(`Delete ${profile.firstName} ${profile.lastName}'s registry profile and all their credentials? Certificates already issued will no longer verify.`)) {
      act(() => registryApi.del(`/admin/profiles/${id}`, "admin"), false).then(response => { if (response) { onChanged(); onClose() } })
    }
  }

  if (!profile || !form) return <Modal title="Loading…" onClose={onClose} wide><div className="hcc-reg-loading"><span className="hcc-reg-spinner" /></div></Modal>

  // Held back for unpaid fees or library items: issued automatically, not verified by hand.
  const pending = profile.credentials.filter(item => item.status === "pending" && !item.withheldReason)

  return (
    <Modal title={`${profile.firstName} ${profile.lastName} · ${profile.profileNumber}`} onClose={onClose} wide>
      <div className="hcc-reg-stack">
        <section className="hcc-reg-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "14px 18px", borderBottom: "1px solid #e8ebef", flexWrap: "wrap" }}>
            <h3 style={{ fontSize: 15, fontWeight: 650, margin: 0 }}>Qualifications</h3>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {pending.length > 0 && (
                <button className="hcc-reg-btn is-ghost" onClick={() => act(() => registryApi.post("/admin/credentials/bulk-verify", { ids: selected.length ? selected : pending.map(item => item._id) }, "admin")).then(() => setSelected([]))}>
                  <ShieldCheck size={14} />Verify {selected.length ? `${selected.length} selected` : `all pending (${pending.length})`}
                </button>
              )}
              <button className="hcc-reg-btn" onClick={() => setEditing({ ...emptyCredential, admissionNumber: profile.admissionNumbers?.[0] || "" })}><Plus size={14} />Add qualification</button>
            </div>
          </div>
          {profile.credentials.length === 0 && <p className="hcc-reg-hint" style={{ padding: 18 }}>No qualifications yet.</p>}
          {profile.credentials.map(credential => (
            <div key={credential._id} className="hcc-reg-credential hcc-reg-credential-split">
              <div className="hcc-reg-credential-main">
              <div className="hcc-reg-credential-head">
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  {credential.status === "pending" && !credential.withheldReason && (
                    <input type="checkbox" aria-label={`Select ${credential.qualification}`} style={{ marginTop: 4, accentColor: "#cc4400" }} checked={selected.includes(credential._id)}
                      onChange={event => setSelected(current => event.target.checked ? [...current, credential._id] : current.filter(value => value !== credential._id))} />
                  )}
                  <div>
                    <h3>{credential.qualification}</h3>
                    <p>{credential.credentialId}{credential.admissionNumber ? ` · ${credential.admissionNumber}` : ""}</p>
                  </div>
                </div>
                <StatusBadge status={credential.status} />
              </div>
              {credential.exams?.length > 0 && (
                <table className="hcc-reg-exams">
                  <thead><tr><th>Examination</th><th>Date</th><th>Result</th></tr></thead>
                  <tbody>{credential.exams.map((exam, index) => <tr key={index}><td>{exam.name}</td><td>{formatDate(exam.date)}</td><td>{exam.result || "—"}</td></tr>)}</tbody>
                </table>
              )}
              <div className="hcc-reg-meta">
                <span>Completed {formatDate(credential.completedOn)}</span>
                <span>Awarded {formatDate(credential.awardedOn)}</span>
                {credential.verifiedAt && credential.status === "verified" && <span>Verified {formatDate(credential.verifiedAt)} by {credential.verifiedBy}</span>}
                {credential.status === "revoked" && <span>Revoked: {credential.revokedReason}</span>}
                {credential.withheldReason && <span style={{ color: "#92400e" }}>Held back: {credential.withheldReason} Issued automatically once cleared.</span>}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {credential.status !== "verified" && !credential.withheldReason && <button className="hcc-reg-btn" style={{ minHeight: 32 }} onClick={() => act(() => registryApi.post(`/admin/credentials/${credential._id}/verify`, {}, "admin"))}><ShieldCheck size={14} />{credential.status === "revoked" ? "Reinstate" : "Verify"}</button>}
                {credential.status === "verified" && <button className="hcc-reg-btn is-ghost" style={{ minHeight: 32 }} onClick={() => revoke(credential)}><Ban size={14} />Revoke</button>}
                <button className="hcc-reg-btn is-ghost" style={{ minHeight: 32 }} onClick={() => setEditing({
                  _id: credential._id, qualification: credential.qualification, admissionNumber: credential.admissionNumber || "",
                  completedOn: toDateInput(credential.completedOn), awardedOn: toDateInput(credential.awardedOn),
                  exams: credential.exams?.length ? credential.exams.map(exam => ({ name: exam.name || "", date: toDateInput(exam.date), result: exam.result || "" })) : [{ name: "", date: "", result: "" }],
                })}><Pencil size={14} />Edit</button>
                <a className="hcc-reg-btn is-ghost" style={{ minHeight: 32 }} href={`/verify/${credential.credentialId}`} target="_blank" rel="noreferrer"><ExternalLink size={14} />Verify page</a>
                <button className="hcc-reg-btn is-ghost" style={{ minHeight: 32, color: "#b91c1c" }} onClick={() => window.confirm(`Delete ${credential.credentialId}? It will stop verifying. Revoking is usually better.`) && act(() => registryApi.del(`/admin/credentials/${credential._id}`, "admin"))}><Trash2 size={14} /></button>
              </div>
              </div>
              <CredentialCertificate credential={credential} />
            </div>
          ))}
        </section>

        {editing && (
          <CredentialForm value={editing} qualifications={qualifications} onCancel={() => setEditing(null)}
            onSave={(body) => act(() => editing._id
              ? registryApi.put(`/admin/credentials/${editing._id}`, body, "admin")
              : registryApi.post(`/admin/profiles/${id}/credentials`, body, "admin")).then(response => response && setEditing(null))} />
        )}

        {profile.schoolRecords?.length > 0 && <SchoolRecords records={profile.schoolRecords} />}

        <section className="hcc-reg-card hcc-reg-card-pad">
          <h3 className="hcc-reg-section-title">Alumni account</h3>
          <p className="hcc-reg-hint" style={{ fontSize: 13, marginBottom: 10 }}>
            {profile.account?.claimedAt ? `Activated ${formatDate(profile.account.claimedAt)}${profile.account.lastLoginAt ? ` · last signed in ${formatDate(profile.account.lastLoginAt)}` : ""}.` : "Not activated yet."}
            {" "}An access code lets the alumnus activate their account or reset a forgotten password.
          </p>
          <button className="hcc-reg-btn is-ghost" onClick={() => act(() => registryApi.post(`/admin/profiles/${id}/claim-code`, {}, "admin"), false).then(response => response && setClaim(response.data))}><KeyRound size={14} />Generate access code</button>
          {claim && (
            <div className="hcc-reg-notice" style={{ marginTop: 12 }}>
              Code <span className="hcc-reg-code">{claim.code}</span> for <strong>{claim.identifier}</strong>, valid until {formatDate(claim.expiresAt)}.<br />
              The alumnus opens <strong>{claim.activateUrl}</strong>, chooses “Enter it here”, and sets a password.
              <div style={{ marginTop: 8 }}><button type="button" className="hcc-reg-btn is-ghost" style={{ minHeight: 30 }} onClick={() => copy(`Your HCC Alumni Registry access code is ${claim.code}. Go to ${claim.activateUrl}, choose "Enter it here", use ${claim.identifier} and this code, then set your password. The code expires on ${formatDate(claim.expiresAt)}.`, "Message")}><Copy size={13} />Copy message for alumnus</button></div>
            </div>
          )}
        </section>

        <MergeDuplicates profile={profile} onMerge={(other) => {
          const name = `${other.firstName} ${other.lastName} (${other.profileNumber})`
          if (window.confirm(`Merge ${name} into ${profile.firstName} ${profile.lastName}? Their qualifications, admission numbers and school records move to this profile and ${name} is deleted. Certificate IDs do not change, so issued certificates keep verifying.`)) {
            return act(() => registryApi.post(`/admin/profiles/${id}/merge`, { fromId: other._id }, "admin"))
          }
        }} />

        <form className="hcc-reg-card hcc-reg-card-pad" onSubmit={saveProfile}>
          <h3 className="hcc-reg-section-title">Profile details</h3>
          <div className="hcc-reg-form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
            <label className="hcc-reg-field"><span>First name</span><input value={form.firstName} onChange={set(null, "firstName")} required /></label>
            <label className="hcc-reg-field"><span>Last name</span><input value={form.lastName} onChange={set(null, "lastName")} required /></label>
            <label className="hcc-reg-field"><span>Email (private)</span><input type="email" value={form.email} onChange={set(null, "email")} /></label>
            <label className="hcc-reg-field"><span>Phone (private)</span><input value={form.phoneNumber} onChange={set(null, "phoneNumber")} /></label>
            <label className="hcc-reg-field"><span>National ID (private)</span><input value={form.nationalId} onChange={set(null, "nationalId")} /></label>
            <label className="hcc-reg-field"><span>Admission numbers</span><input value={form.admissionNumbers} onChange={set(null, "admissionNumbers")} placeholder="Comma separated" /></label>
            <label className="hcc-reg-field"><span>Employer</span><input value={form.employment.employer} onChange={set("employment", "employer")} /></label>
            <label className="hcc-reg-field"><span>Job title</span><input value={form.employment.jobTitle} onChange={set("employment", "jobTitle")} /></label>
            <label className="hcc-reg-field"><span>Role since</span><input type="date" value={form.employment.startedOn} onChange={set("employment", "startedOn")} /></label>
            <label className="hcc-reg-field"><span>Town</span><input value={form.location.town} onChange={set("location", "town")} /></label>
            <label className="hcc-reg-field"><span>County</span>
              <select value={form.location.county} onChange={set("location", "county")}><option value="">—</option>{counties.map(name => <option key={name}>{name}</option>)}</select>
            </label>
            <label className="hcc-reg-field"><span>Country</span><input value={form.location.country} onChange={set("location", "country")} /></label>
          </div>
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", margin: "14px 0" }}>
            <label className="hcc-reg-toggle" style={{ border: 0 }}><input type="checkbox" checked={form.visibility.listed} onChange={set("visibility", "listed")} /><span><strong>Listed in directory</strong></span></label>
            <label className="hcc-reg-toggle" style={{ border: 0 }}><input type="checkbox" checked={form.visibility.showEmployment} onChange={set("visibility", "showEmployment")} /><span><strong>Show employment</strong></span></label>
            <label className="hcc-reg-toggle" style={{ border: 0 }}><input type="checkbox" checked={form.visibility.showLocation} onChange={set("visibility", "showLocation")} /><span><strong>Show location</strong></span></label>
            <label className="hcc-reg-toggle" style={{ border: 0 }}><input type="checkbox" checked={form.visibility.showContact} onChange={set("visibility", "showContact")} /><span><strong>Show contact details on profile</strong></span></label>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <button className="hcc-reg-btn">Save profile</button>
            <button type="button" className="hcc-reg-btn is-ghost" style={{ color: "#b91c1c" }} onClick={deleteProfile}><Trash2 size={14} />Delete profile</button>
          </div>
        </form>
      </div>
    </Modal>
  )
}

// The certificate generated for one qualification: thumbnail, full-screen view and
// download. Pending and revoked ones come back watermarked from the server.
// One person with two or more profiles (e.g. their name or email was written differently on
// a second course's form): merging puts all their qualifications on one profile.
function MergeDuplicates({ profile, onMerge }) {
  const [suggested, setSuggested] = useState(null)
  const [search, setSearch] = useState("")
  const [results, setResults] = useState(null)
  const [merging, setMerging] = useState(null)

  const loadSuggested = useCallback(() => registryApi.get(`/admin/profiles/${profile._id}/duplicates`, "admin")
    .then(response => setSuggested(response.data)).catch(() => setSuggested([])), [profile._id])
  // Reload when the profile changes (after a merge its qualifications and numbers change).
  useEffect(() => { loadSuggested() }, [loadSuggested, profile.updatedAt])

  const runSearch = (event) => {
    event.preventDefault()
    if (!search.trim()) return setResults(null)
    registryApi.get(`/admin/profiles?${new URLSearchParams({ q: search.trim(), limit: 8 })}`, "admin")
      .then(response => setResults(response.data.filter(item => item._id !== profile._id)))
      .catch(err => toast.error(err.message))
  }

  const merge = async (other) => {
    setMerging(other._id)
    try {
      const response = await onMerge(other)
      if (response) { setResults(null); setSearch("") }
    } finally {
      setMerging(null)
    }
  }

  const row = (other) => (
    <div key={other._id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 0", borderTop: "1px solid #eef0f3", flexWrap: "wrap" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 650 }}>{other.firstName} {other.lastName} <span className="hcc-reg-hint" style={{ fontWeight: 400 }}>· {other.profileNumber}{other.enrolled ? " · current student" : ""}</span></div>
        <div className="hcc-reg-hint" style={{ fontSize: 12.5 }}>
          {[other.phoneNumber, other.email, other.nationalId && `ID ${other.nationalId}`, other.admissionNumbers?.join(", ")].filter(Boolean).join(" · ") || "No contact details"}
        </div>
        {other.credentials && (
          <div className="hcc-reg-hint" style={{ fontSize: 12.5 }}>
            {other.credentials.length ? other.credentials.map(item => `${item.qualification} (${item.credentialId})`).join(" · ") : "No qualifications"}
          </div>
        )}
        {other.reasons?.length > 0 && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
            {other.reasons.map(reason => <span key={reason} className="hcc-reg-badge" style={{ background: "#eef0f3", color: "#374151" }}>{reason}</span>)}
          </div>
        )}
      </div>
      <button type="button" className="hcc-reg-btn is-ghost" style={{ minHeight: 32 }} disabled={Boolean(merging)} onClick={() => merge(other)}>
        <GitMerge size={14} />{merging === other._id ? "Merging…" : "Merge into this profile"}
      </button>
    </div>
  )

  return (
    <section className="hcc-reg-card hcc-reg-card-pad">
      <h3 className="hcc-reg-section-title">Merge a duplicate</h3>
      <p className="hcc-reg-hint" style={{ fontSize: 13, marginBottom: 10 }}>
        If this person has another profile (for example from a second course with a different email), merge it here so all their qualifications show on one profile.
      </p>
      {suggested === null && <p className="hcc-reg-hint">Looking for possible duplicates…</p>}
      {suggested?.length === 0 && <p className="hcc-reg-hint">No likely duplicates found.</p>}
      {suggested?.length > 0 && <div><strong style={{ fontSize: 13 }}>Possible duplicates</strong>{suggested.map(row)}</div>}
      <form onSubmit={runSearch} style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
        <input style={{ flex: "1 1 220px", minHeight: 36, padding: "8px 10px", border: "1px solid #d6dae1", borderRadius: 8, font: "inherit" }}
          value={search} onChange={event => setSearch(event.target.value)} placeholder="Find another profile by name, phone, email or admission no." aria-label="Find another profile" />
        <button className="hcc-reg-btn is-ghost"><Search size={14} />Find</button>
      </form>
      {results && (results.length ? <div style={{ marginTop: 6 }}>{results.map(row)}</div> : <p className="hcc-reg-hint" style={{ marginTop: 8 }}>No other profile matches.</p>)}
    </section>
  )
}

function CredentialCertificate({ credential }) {
  const [url, setUrl] = useState(null)
  const [unavailable, setUnavailable] = useState(null)
  const [viewing, setViewing] = useState(false)

  useEffect(() => {
    let objectUrl
    let cancelled = false
    setUrl(null)
    setUnavailable(null)
    registryApi.adminFile(`/admin/credentials/${credential._id}/certificate/generated`)
      .then(loaded => { objectUrl = loaded; if (cancelled) URL.revokeObjectURL(loaded); else setUrl(loaded) })
      .catch(err => !cancelled && setUnavailable(err.message))
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [credential._id, credential.status, credential.updatedAt])

  const fileName = `${credential.credentialId}.pdf`
  if (unavailable) return <p className="hcc-reg-hint hcc-reg-credential-cert">{unavailable}</p>
  return (
    <div className="hcc-reg-credential-cert">
      <PdfPreview source={url} onClick={url ? () => setViewing(true) : undefined} label={`View certificate ${credential.credentialId}`} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 8 }}>
        <button type="button" className="hcc-reg-btn is-ghost" style={{ minHeight: 32 }} disabled={!url} onClick={() => setViewing(true)}><Eye size={14} />View</button>
        <a className="hcc-reg-btn" style={{ minHeight: 32, ...(url ? {} : { pointerEvents: "none", opacity: 0.6 }) }} href={url || undefined} download={fileName}><Download size={14} />Download</a>
      </div>
      {viewing && url && <PdfViewer source={url} title={`${credential.qualification} · ${credential.credentialId}`} fileName={fileName} onClose={() => setViewing(false)} />}
    </div>
  )
}

// The school's graduation records behind this profile (one per course taken).
function SchoolRecords({ records }) {
  const money = (value) => value == null ? "—" : `Ksh ${Number(value).toLocaleString()}`
  return (
    <section className="hcc-reg-card hcc-reg-card-pad">
      <h3 className="hcc-reg-section-title">School records</h3>
      <div className="hcc-reg-stack">
        {records.map(record => (
          <div key={record._id}>
            <p style={{ fontWeight: 650, margin: "0 0 8px" }}>{record.courseName} <span className="hcc-reg-hint" style={{ fontWeight: 400 }}>· {record.admissionNumber}</span></p>
            <div className="hcc-reg-meta" style={{ marginBottom: 10 }}>
              <span>Academic year {record.academicYear || "—"}</span>
              <span>Admitted {formatDate(record.admissionDate)}</span>
              <span>Graduated {formatDate(record.graduationDate)}</span>
              {record.tutorName && <span>Tutor {record.tutorName}</span>}
              <span>Course fee {money(record.courseFee)}</span>
              <span>Fee paid {money(record.upfrontFee)}</span>
            </div>
            {record.recordOrigin === "masterlist" && <ImportedStudentDetails source={record.importSource} />}
            {record.exams?.length > 0 && (
              <table className="hcc-reg-exams">
                <thead><tr><th>Exam</th><th>Weight</th><th>Score</th></tr></thead>
                <tbody>{record.exams.map((exam, index) => <tr key={index}><td>{exam.name}</td><td>{exam.weight ?? "—"}</td><td>{exam.score ?? "—"}</td></tr>)}</tbody>
              </table>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function CredentialForm({ value, qualifications, onSave, onCancel }) {
  const [form, setForm] = useState(value)
  const [saving, setSaving] = useState(false)
  useEffect(() => setForm(value), [value])
  const setExam = (index, key) => (event) => setForm(current => ({ ...current, exams: current.exams.map((exam, i) => i === index ? { ...exam, [key]: event.target.value } : exam) }))
  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    await onSave({ ...form, exams: form.exams.filter(exam => exam.name.trim()) })
    setSaving(false)
  }
  return (
    <form className="hcc-reg-card hcc-reg-card-pad" onSubmit={submit} style={{ borderTop: "3px solid #cc4400" }}>
      <h3 className="hcc-reg-section-title">{value._id ? "Edit qualification" : "Add qualification"}</h3>
      <div className="hcc-reg-form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
        <label className="hcc-reg-field" style={{ gridColumn: "1 / -1" }}><span>Qualification *</span>
          <input list="hcc-reg-qualifications" value={form.qualification} onChange={event => setForm(current => ({ ...current, qualification: event.target.value }))} required />
          <datalist id="hcc-reg-qualifications">{qualifications.map(name => <option key={name} value={name} />)}</datalist>
        </label>
        <label className="hcc-reg-field"><span>Admission number</span><input value={form.admissionNumber} onChange={event => setForm(current => ({ ...current, admissionNumber: event.target.value }))} /></label>
        <label className="hcc-reg-field"><span>Completed on</span><input type="date" value={form.completedOn} onChange={event => setForm(current => ({ ...current, completedOn: event.target.value }))} /></label>
        <label className="hcc-reg-field"><span>Awarded on</span><input type="date" value={form.awardedOn} onChange={event => setForm(current => ({ ...current, awardedOn: event.target.value }))} /></label>
      </div>
      <p className="hcc-reg-field" style={{ margin: "16px 0 6px" }}><span>Examinations</span></p>
      {form.exams.map((exam, index) => (
        <div key={index} style={{ display: "grid", gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr) minmax(0,1fr) auto", gap: 8, marginBottom: 8 }}>
          <input style={{ minHeight: 38, border: "1px solid #cfd5dd", padding: "6px 10px" }} placeholder="Exam name" value={exam.name} onChange={setExam(index, "name")} aria-label="Exam name" />
          <input type="date" style={{ minHeight: 38, border: "1px solid #cfd5dd", padding: "6px 10px" }} value={exam.date} onChange={setExam(index, "date")} aria-label="Exam date" />
          <input style={{ minHeight: 38, border: "1px solid #cfd5dd", padding: "6px 10px" }} placeholder="Result e.g. Pass with Merit" value={exam.result} onChange={setExam(index, "result")} aria-label="Result" />
          <button type="button" className="hcc-reg-btn is-ghost" aria-label="Remove exam" onClick={() => setForm(current => ({ ...current, exams: current.exams.filter((_, i) => i !== index) }))}><X size={14} /></button>
        </div>
      ))}
      <button type="button" className="hcc-reg-btn is-ghost" style={{ minHeight: 32 }} onClick={() => setForm(current => ({ ...current, exams: [...current.exams, { name: "", date: "", result: "" }] }))}><Plus size={14} />Add exam</button>
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button className="hcc-reg-btn" disabled={saving}>{saving ? "Saving…" : "Save qualification"}</button>
        <button type="button" className="hcc-reg-btn is-ghost" onClick={onCancel}>Cancel</button>
      </div>
      {!value._id && <p className="hcc-reg-hint" style={{ marginTop: 10 }}>New qualifications start as “awaiting verification” and are not public until verified.</p>}
    </form>
  )
}
