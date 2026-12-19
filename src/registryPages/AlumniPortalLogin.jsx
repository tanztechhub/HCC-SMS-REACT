import { useEffect, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { ArrowRight } from "lucide-react"
import { toast } from "react-hot-toast"
import RegistryLayout from "./RegistryLayout"
import { registryApi, setAlumniToken, getAlumniToken } from "./registryApi"

export default function AlumniPortalLogin() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [tab, setTab] = useState(params.get("activate") ? "activate" : "signin")
  const [mode, setMode] = useState(null)
  const [identifier, setIdentifier] = useState("")
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  const [codeSent, setCodeSent] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (getAlumniToken()) navigate("/alumni/portal", { replace: true })
    registryApi.get("/config").then(response => setMode(response.data.mode)).catch(() => {})
  }, [navigate])

  const switchTab = (next) => { setTab(next); setError(""); setPassword(""); setCode(""); setCodeSent(null) }

  const finish = (response) => {
    setAlumniToken(response.token)
    toast.success(`Welcome, ${response.data.firstName}`)
    navigate("/alumni/portal", { replace: true })
  }

  const run = async (action) => {
    setBusy(true)
    setError("")
    try { await action() } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const signIn = (event) => {
    event.preventDefault()
    run(async () => finish(await registryApi.post("/account/login", { identifier, password })))
  }

  const requestCode = (event) => {
    event.preventDefault()
    run(async () => setCodeSent(await registryApi.post("/account/claim/start", { identifier })))
  }

  const activate = (event) => {
    event.preventDefault()
    run(async () => finish(await registryApi.post("/account/claim/complete", { identifier, code, password })))
  }

  return (
    <RegistryLayout title="Alumni login" mode={mode}>
      <div className="hcc-reg-auth">
        <p className="hcc-reg-eyebrow">For HCC alumni</p>
        <h1 className="hcc-reg-title" style={{ fontSize: 26 }}>Manage your registry profile</h1>
        <p className="hcc-reg-lead" style={{ marginBottom: 18 }}>Keep your contact and employment details current so employers can find you. Your qualifications are maintained by HCC.</p>
        <div className="hcc-reg-card">
          <div className="hcc-reg-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "signin"} className={tab === "signin" ? "is-active" : ""} onClick={() => switchTab("signin")}>Sign in</button>
            <button type="button" role="tab" aria-selected={tab === "activate"} className={tab === "activate" ? "is-active" : ""} onClick={() => switchTab("activate")}>First time / forgot password</button>
          </div>
          <div className="hcc-reg-card-pad">
            {tab === "signin" && (
              <form className="hcc-reg-form" onSubmit={signIn}>
                <label className="hcc-reg-field"><span>Admission number or email</span>
                  <input value={identifier} onChange={event => setIdentifier(event.target.value)} autoComplete="username" required />
                </label>
                <label className="hcc-reg-field"><span>Password</span>
                  <input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required />
                </label>
                {error && <p className="hcc-reg-error" role="alert">{error}</p>}
                <button className="hcc-reg-btn" disabled={busy}>{busy ? "Signing in…" : "Sign in"}<ArrowRight size={15} aria-hidden="true" /></button>
                {mode === "demo" && <p className="hcc-reg-hint">Demo: some sample alumni are already activated with the password <strong>Demo@2026</strong>. For any other alumnus, use “First time”.</p>}
              </form>
            )}

            {tab === "activate" && !codeSent && (
              <form className="hcc-reg-form" onSubmit={requestCode}>
                <p className="hcc-reg-hint" style={{ fontSize: 13 }}>We’ll send a one-time code to the email address HCC has on file for you.</p>
                <label className="hcc-reg-field"><span>Admission number or email</span>
                  <input value={identifier} onChange={event => setIdentifier(event.target.value)} autoComplete="username" required />
                </label>
                {error && <p className="hcc-reg-error" role="alert">{error}</p>}
                <button className="hcc-reg-btn" disabled={busy}>{busy ? "Sending…" : "Send my code"}<ArrowRight size={15} aria-hidden="true" /></button>
                <p className="hcc-reg-hint">Received a code from the HCC office? <button type="button" className="hcc-reg-link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={() => setCodeSent({ message: "Enter the code HCC gave you." })}>Enter it here</button>.</p>
              </form>
            )}

            {tab === "activate" && codeSent && (
              <form className="hcc-reg-form" onSubmit={activate}>
                <div className={`hcc-reg-notice ${codeSent.demoCode ? "is-demo" : ""}`}>
                  {codeSent.message}
                  {codeSent.demoCode && <><br /><strong>Demo mode:</strong> no email is sent. Your code is <span className="hcc-reg-code">{codeSent.demoCode}</span></>}
                </div>
                {!identifier && (
                  <label className="hcc-reg-field"><span>Admission number or email</span>
                    <input value={identifier} onChange={event => setIdentifier(event.target.value)} autoComplete="username" required />
                  </label>
                )}
                <label className="hcc-reg-field"><span>6-digit code</span>
                  <input value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" required />
                </label>
                <label className="hcc-reg-field"><span>Choose a password</span>
                  <input type="password" value={password} onChange={event => setPassword(event.target.value)} minLength={8} autoComplete="new-password" required />
                  <p className="hcc-reg-hint">At least 8 characters.</p>
                </label>
                {error && <p className="hcc-reg-error" role="alert">{error}</p>}
                <button className="hcc-reg-btn" disabled={busy}>{busy ? "Activating…" : "Activate and sign in"}<ArrowRight size={15} aria-hidden="true" /></button>
                <button type="button" className="hcc-reg-btn is-ghost" onClick={() => { setCodeSent(null); setError("") }}>Start again</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </RegistryLayout>
  )
}
