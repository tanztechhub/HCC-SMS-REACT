import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { LogOut, Save, ExternalLink, Lock } from "lucide-react"
import { toast } from "react-hot-toast"
import RegistryLayout from "./RegistryLayout"
import CredentialCard from "./CredentialCard"
import { registryApi, setAlumniToken, getAlumniToken, toDateInput } from "./registryApi"

const formFrom = (profile) => ({
  email: profile.email || "",
  phoneNumber: profile.phoneNumber || "",
  about: profile.about || "",
  location: { town: profile.location?.town || "", county: profile.location?.county || "", country: profile.location?.country || "Kenya" },
  employment: { employer: profile.employment?.employer || "", jobTitle: profile.employment?.jobTitle || "", startedOn: toDateInput(profile.employment?.startedOn) },
  visibility: { listed: profile.visibility?.listed !== false, showEmployment: profile.visibility?.showEmployment !== false, showLocation: profile.visibility?.showLocation !== false, showContact: profile.visibility?.showContact === true },
})

export default function AlumniPortal() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [mode, setMode] = useState(null)
  const [counties, setCounties] = useState([])
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" })

  useEffect(() => {
    if (!getAlumniToken()) { navigate("/alumni/portal/login", { replace: true }); return }
    registryApi.get("/account/me", "alumni")
      .then(response => { setProfile(response.data); setForm(formFrom(response.data)); setMode(response.mode) })
      .catch(err => {
        if (err.status === 401 || err.status === 403 || err.status === 404) {
          setAlumniToken(null)
          toast.error("Your session has ended. Please sign in again.")
          navigate("/alumni/portal/login", { replace: true })
        } else toast.error(err.message)
      })
    registryApi.get("/config").then(response => setCounties(response.data.allCounties)).catch(() => {})
  }, [navigate])

  const set = (group, key) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value
    setForm(current => group ? { ...current, [group]: { ...current[group], [key]: value } } : { ...current, [key]: value })
  }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const response = await registryApi.put("/account/me", form, "alumni")
      setProfile(response.data)
      setForm(formFrom(response.data))
      toast.success("Profile saved")
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    try {
      await registryApi.put("/account/password", passwords, "alumni")
      setPasswords({ currentPassword: "", newPassword: "" })
      toast.success("Password changed")
    } catch (err) {
      toast.error(err.message)
    }
  }

  const signOut = () => { setAlumniToken(null); navigate("/alumni/portal/login", { replace: true }) }

  if (!profile || !form) {
    return <RegistryLayout title="My profile" mode={mode}><div className="hcc-reg-loading"><span className="hcc-reg-spinner" aria-label="Loading" /></div></RegistryLayout>
  }

  const verifiedCount = profile.qualifications.filter(item => item.status === "verified").length
  const isPublic = form.visibility.listed && verifiedCount > 0

  return (
    <RegistryLayout title="My profile" mode={mode}>
      <div className="hcc-reg-portal-head">
        <div>
          <p className="hcc-reg-eyebrow">My alumni profile</p>
          <h1 className="hcc-reg-title" style={{ marginBottom: 4 }}>{profile.firstName} {profile.lastName}</h1>
          <p className="hcc-reg-lead">Registry number {profile.profileNumber} · {isPublic ? "Visible in the public directory" : "Not shown in the public directory"}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {isPublic && <Link className="hcc-reg-btn is-ghost" to={`/alumni/${profile.profileNumber}`}><ExternalLink size={15} aria-hidden="true" />View public profile</Link>}
          <button type="button" className="hcc-reg-btn is-ghost" onClick={signOut}><LogOut size={15} aria-hidden="true" />Sign out</button>
        </div>
      </div>

      <div className="hcc-reg-portal">
        <form className="hcc-reg-stack" onSubmit={save}>
          <section className="hcc-reg-card hcc-reg-card-pad">
            <h2 className="hcc-reg-section-title">Employment</h2>
            <div className="hcc-reg-form-grid">
              <label className="hcc-reg-field"><span>Current employer</span><input value={form.employment.employer} onChange={set("employment", "employer")} maxLength={120} placeholder="e.g. Savanna Crest Hotel" /></label>
              <label className="hcc-reg-field"><span>Job title</span><input value={form.employment.jobTitle} onChange={set("employment", "jobTitle")} maxLength={120} placeholder="e.g. Sommelier" /></label>
              <label className="hcc-reg-field"><span>In this role since</span><input type="date" value={form.employment.startedOn} onChange={set("employment", "startedOn")} /></label>
              <label className="hcc-reg-field is-wide"><span>About you (optional)</span><textarea value={form.about} onChange={set(null, "about")} maxLength={400} placeholder="A short professional summary employers will see." /><p className="hcc-reg-hint">{form.about.length}/400</p></label>
            </div>
          </section>

          <section className="hcc-reg-card hcc-reg-card-pad">
            <h2 className="hcc-reg-section-title">Location</h2>
            <div className="hcc-reg-form-grid">
              <label className="hcc-reg-field"><span>Town or area</span><input value={form.location.town} onChange={set("location", "town")} maxLength={80} placeholder="e.g. Westlands" /></label>
              <label className="hcc-reg-field"><span>County</span>
                <select value={form.location.county} onChange={set("location", "county")}>
                  <option value="">Select county</option>
                  {counties.map(name => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <label className="hcc-reg-field"><span>Country</span><input value={form.location.country} onChange={set("location", "country")} maxLength={60} /></label>
            </div>
          </section>

          <section className="hcc-reg-card hcc-reg-card-pad">
            <h2 className="hcc-reg-section-title">Contact details <span style={{ fontWeight: 400, color: "#6b7482", fontSize: 12 }}>· {form.visibility.showContact ? "shown on your public profile" : "private, shared with HCC only"}</span></h2>
            <div className="hcc-reg-form-grid">
              <label className="hcc-reg-field"><span>Email</span><input type="email" value={form.email} onChange={set(null, "email")} maxLength={120} /><p className="hcc-reg-hint">Also used to sign in.</p></label>
              <label className="hcc-reg-field"><span>Phone number</span><input type="tel" value={form.phoneNumber} onChange={set(null, "phoneNumber")} maxLength={30} /></label>
            </div>
          </section>

          <section className="hcc-reg-card hcc-reg-card-pad">
            <h2 className="hcc-reg-section-title">Privacy</h2>
            <label className="hcc-reg-toggle"><input type="checkbox" checked={form.visibility.listed} onChange={set("visibility", "listed")} /><span><strong>List me in the public directory</strong><span>When off, employers can still verify your certificate by its ID, but you won’t appear in searches.</span></span></label>
            <label className="hcc-reg-toggle"><input type="checkbox" checked={form.visibility.showEmployment} onChange={set("visibility", "showEmployment")} /><span><strong>Show my employer and job title</strong><span>Lets employers find you by role.</span></span></label>
            <label className="hcc-reg-toggle"><input type="checkbox" checked={form.visibility.showLocation} onChange={set("visibility", "showLocation")} /><span><strong>Show my town and county</strong><span>Needed to appear in location searches.</span></span></label>
            <label className="hcc-reg-toggle"><input type="checkbox" checked={form.visibility.showContact} onChange={set("visibility", "showContact")} /><span><strong>Show my email and phone on my profile</strong><span>Lets employers contact you directly. They are never shown in search results.</span></span></label>
          </section>

          <div><button className="hcc-reg-btn" disabled={saving}><Save size={15} aria-hidden="true" />{saving ? "Saving…" : "Save changes"}</button></div>
        </form>

        <aside className="hcc-reg-stack">
          <section className="hcc-reg-card">
            <h2 className="hcc-reg-section-title" style={{ padding: "18px 20px 12px", margin: 0 }}>My qualifications</h2>
            {profile.qualifications.length === 0 && <p className="hcc-reg-hint" style={{ padding: 20 }}>HCC has not added any qualifications to your profile yet.</p>}
            {profile.qualifications.map(credential => <CredentialCard key={credential.credentialId} credential={credential} allowDownload />)}
            <p className="hcc-reg-hint" style={{ padding: "0 20px 18px" }}><Lock size={11} aria-hidden="true" style={{ display: "inline", marginRight: 4 }} />Qualifications are managed by HCC. Contact the HCC office if something is wrong.</p>
          </section>
          <form className="hcc-reg-card hcc-reg-card-pad hcc-reg-form" onSubmit={changePassword}>
            <h2 className="hcc-reg-section-title" style={{ marginBottom: 0 }}>Change password</h2>
            <label className="hcc-reg-field"><span>Current password</span><input type="password" value={passwords.currentPassword} onChange={event => setPasswords(current => ({ ...current, currentPassword: event.target.value }))} autoComplete="current-password" required /></label>
            <label className="hcc-reg-field"><span>New password</span><input type="password" value={passwords.newPassword} onChange={event => setPasswords(current => ({ ...current, newPassword: event.target.value }))} minLength={8} autoComplete="new-password" required /></label>
            <button className="hcc-reg-btn is-ghost">Update password</button>
          </form>
        </aside>
      </div>
    </RegistryLayout>
  )
}
