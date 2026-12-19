import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import QRCode from "qrcode"
import { ShieldCheck, ShieldAlert, Clock, Printer, Copy, FileText, UserRound } from "lucide-react"
import { toast } from "react-hot-toast"
import RegistryLayout from "./RegistryLayout"
import { REGISTRY_URL, registryApi, formatDate, registryLink } from "./registryApi"

const STATUS = {
  verified: { icon: ShieldCheck, title: "Verified HCC credential", text: "This qualification was awarded by Hospitality Competence Center Africa and is valid." },
  pending: { icon: Clock, title: "Awaiting verification", text: "HCC has recorded this qualification but has not verified it yet. Do not rely on it until it shows as verified." },
  revoked: { icon: ShieldAlert, title: "Credential revoked", text: "HCC has revoked this credential. It is no longer valid." },
}

export default function VerifyCredential() {
  const { credentialId } = useParams()
  const navigate = useNavigate()
  const [input, setInput] = useState(credentialId || "")
  const [result, setResult] = useState(null)
  const [mode, setMode] = useState(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [qr, setQr] = useState("")

  useEffect(() => {
    setInput(credentialId || "")
    setResult(null)
    setError("")
    if (!credentialId) {
      registryApi.get("/config").then(response => setMode(response.data.mode)).catch(() => {})
      return
    }
    setLoading(true)
    registryApi.get(`/verify/${encodeURIComponent(credentialId)}`)
      .then(response => { setResult(response.data); setMode(response.mode) })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }, [credentialId])

  useEffect(() => {
    if (!result) return
    QRCode.toDataURL(result.credential.verifyUrl, { margin: 1, width: 340, color: { dark: "#1f2530" } }).then(setQr).catch(() => setQr(""))
  }, [result])

  const submit = (event) => {
    event.preventDefault()
    const id = input.trim().toUpperCase()
    if (id) navigate(registryLink(`/verify/${id}`))
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(result.credential.verifyUrl)
      toast.success("Verification link copied")
    } catch {
      toast.error("Copy failed. Select the address bar to copy the link.")
    }
  }

  const credential = result?.credential
  const status = credential ? STATUS[credential.status] : null
  const holderName = result ? `${result.holder.firstName} ${result.holder.lastName}` : ""

  return (
    <RegistryLayout title={credentialId ? `Verify ${credentialId}` : "Verify a credential"} mode={mode}>
      <div className="hcc-reg-verify">
        <header>
          <p className="hcc-reg-eyebrow">Credential verification</p>
          <h1 className="hcc-reg-title">Is this HCC certificate genuine?</h1>
          <p className="hcc-reg-lead">Enter the credential ID printed on the certificate, or scan its QR code. The result comes straight from HCC’s records.</p>
        </header>
        <form className="hcc-reg-verify-form" onSubmit={submit}>
          <input value={input} onChange={event => setInput(event.target.value)} placeholder="HCC-2025-XXXXXX" aria-label="Credential ID" autoFocus={!credentialId} />
          <button className="hcc-reg-btn" type="submit" style={{ minHeight: 46 }}><ShieldCheck size={16} aria-hidden="true" />Verify</button>
        </form>

        {loading && <div className="hcc-reg-loading"><span className="hcc-reg-spinner" aria-label="Checking" /></div>}
        {error && (
          <div className="hcc-reg-card hcc-reg-result is-revoked">
            <div className="hcc-reg-result-status">
              <span className="hcc-reg-result-icon"><ShieldAlert size={22} aria-hidden="true" /></span>
              <div><h2>No match found</h2><p>{error}</p></div>
            </div>
          </div>
        )}

        {credential && status && (
          <div className={`hcc-reg-card hcc-reg-result is-${credential.status}`} aria-live="polite">
            <div className="hcc-reg-result-status">
              <span className="hcc-reg-result-icon"><status.icon size={22} aria-hidden="true" /></span>
              <div><h2>{status.title}</h2><p>{status.text}</p></div>
            </div>
            <div className="hcc-reg-result-body">
              <dl className="hcc-reg-facts">
                <div><dt>Awarded to</dt><dd style={{ fontSize: 17, fontWeight: 650 }}>{holderName}</dd></div>
                <div><dt>Qualification</dt><dd>{credential.qualification}</dd></div>
                {credential.exams?.length > 0 && (
                  <div>
                    <dt>Examinations</dt>
                    <dd>
                      <table className="hcc-reg-exams" style={{ marginTop: 4 }}>
                        <tbody>{credential.exams.map((exam, index) => <tr key={index}><td>{exam.name}</td><td>{formatDate(exam.date)}</td><td>{exam.result || "—"}</td></tr>)}</tbody>
                      </table>
                    </dd>
                  </div>
                )}
                {credential.awardedOn && <div><dt>Date awarded</dt><dd>{formatDate(credential.awardedOn)}</dd></div>}
                {credential.status === "verified" && credential.verifiedAt && <div><dt>Verified by HCC on</dt><dd>{formatDate(credential.verifiedAt)}</dd></div>}
                {result.revokedReason && <div><dt>Reason for revocation</dt><dd>{result.revokedReason}</dd></div>}
                <div><dt>Credential ID</dt><dd style={{ fontFamily: "ui-monospace, monospace" }}>{credential.credentialId}</dd></div>
              </dl>
              {credential.status === "verified" && qr && (
                <div className="hcc-reg-qr">
                  <img src={qr} alt={`QR code linking to the verification page for ${credential.credentialId}`} />
                  <p>Scan to open this verification page</p>
                </div>
              )}
            </div>
            <div className="hcc-reg-actions">
              {credential.status === "verified" && credential.hasCertificate && (
                <a className="hcc-reg-btn" href={`${REGISTRY_URL}/verify/${credential.credentialId}/certificate`} target="_blank" rel="noreferrer"><FileText size={15} aria-hidden="true" />View certificate</a>
              )}
              {result.holder.profileNumber && credential.status === "verified" && (
                <Link className="hcc-reg-btn is-ghost" to={registryLink(`/alumni/${result.holder.profileNumber}`)}><UserRound size={15} aria-hidden="true" />Alumni profile</Link>
              )}
              <button className="hcc-reg-btn is-ghost" type="button" onClick={copyLink}><Copy size={15} aria-hidden="true" />Copy link</button>
              <button className="hcc-reg-btn is-ghost" type="button" onClick={() => window.print()}><Printer size={15} aria-hidden="true" />Print</button>
            </div>
          </div>
        )}

        <section className="hcc-reg-howto" aria-label="How verification works">
          <div><strong>1. Find the ID</strong><p>Every HCC certificate carries a unique credential ID such as HCC-2025-7K3F9Q, and a QR code.</p></div>
          <div><strong>2. Check it here</strong><p>Enter the ID or scan the QR code. Results come directly from HCC’s registry.</p></div>
          <div><strong>3. Compare details</strong><p>Confirm the name and qualification match the certificate you were given.</p></div>
        </section>
      </div>
    </RegistryLayout>
  )
}
