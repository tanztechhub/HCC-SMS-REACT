import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import QRCode from "qrcode"
import { ShieldCheck, ShieldAlert, Clock, Printer, Copy, UserRound } from "lucide-react"
import { toast } from "react-hot-toast"
import RegistryLayout, { Avatar, StatusBadge } from "./RegistryLayout"
import { registryApi, formatDate } from "./registryApi"
import CertificatePreview from "./CertificatePreview"

const STATUS = {
  verified: { icon: ShieldCheck, title: "Verified HCC credential", text: "This qualification was awarded by Hospitality Competence Center Africa and is valid." },
  pending: { icon: Clock, title: "Awaiting verification", text: "HCC has recorded this qualification but has not verified it yet. Do not rely on it until it shows as verified." },
  revoked: { icon: ShieldAlert, title: "Credential revoked", text: "HCC has revoked this credential. It is no longer valid." },
}

export default function VerifyCredential() {
  const { credentialId } = useParams()
  const navigate = useNavigate()
  const [input, setInput] = useState(credentialId || "")
  const [lookup, setLookup] = useState({ id: null })
  const [mode, setMode] = useState(null)
  const [qr, setQr] = useState({ url: null, image: "" })

  // Each answer is kept with the ID it belongs to, and answers for an ID the page has
  // since moved away from are dropped, so an earlier "no match" can't linger.
  const current = credentialId && lookup.id === credentialId ? lookup : null
  const result = current?.data || null
  const error = current?.error || ""
  const loading = Boolean(credentialId) && !current

  useEffect(() => {
    setInput(credentialId || "")
    if (!credentialId) {
      registryApi.get("/config").then(response => setMode(response.data.mode)).catch(() => {})
      return undefined
    }
    let cancelled = false
    registryApi.get(`/verify/${encodeURIComponent(credentialId)}`)
      .then(response => { if (!cancelled) { setLookup({ id: credentialId, data: response.data }); setMode(response.mode) } })
      .catch(err => { if (!cancelled) setLookup({ id: credentialId, error: err.message }) })
    return () => { cancelled = true }
  }, [credentialId])

  const verifyUrl = result?.credential.verifyUrl
  useEffect(() => {
    if (!verifyUrl) return
    QRCode.toDataURL(verifyUrl, { margin: 1, width: 340, color: { dark: "#1f2530" } })
      .then(image => setQr({ url: verifyUrl, image }))
      .catch(() => setQr({ url: verifyUrl, image: "" }))
  }, [verifyUrl])
  const qrImage = qr.url === verifyUrl ? qr.image : ""

  const submit = (event) => {
    event.preventDefault()
    const id = input.trim().toUpperCase()
    if (id) navigate(`/verify/${id}`)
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
          <p className="hcc-reg-lead">Enter the credential ID printed on the certificate, or scan its QR code.</p>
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
            <div className={`hcc-reg-idcard is-${credential.status}`}>
              {credential.status === "verified" && <span className="hcc-reg-ribbon is-lg" aria-hidden="true">Certified</span>}
              <div className="hcc-reg-idcard-band">
                <img src="/favicon.png" alt="" width="40" height="40" />
                <div>
                  <strong>Hospitality Competence Center Africa</strong>
                  <small>Alumni credential</small>
                </div>
                <span className="hcc-reg-idcard-id">{credential.credentialId}</span>
              </div>
              <div className="hcc-reg-idcard-body">
                <Avatar size="lg" />
                <div className="hcc-reg-idcard-main">
                  <p className="hcc-reg-idcard-label">Awarded to</p>
                  <h3>{holderName}</h3>
                  <p className="hcc-reg-idcard-qual">{credential.qualification}</p>
                  <dl className="hcc-reg-idcard-facts">
                    {credential.awardedOn && <div><dt>Date awarded</dt><dd>{formatDate(credential.awardedOn)}</dd></div>}
                    <div><dt>Status</dt><dd><StatusBadge status={credential.status} /></dd></div>
                    <div><dt>Credential ID</dt><dd className="is-mono">{credential.credentialId}</dd></div>
                    {credential.status === "verified" && credential.verifiedAt && <div><dt>Verified on</dt><dd>{formatDate(credential.verifiedAt)}</dd></div>}
                    {result.revokedReason && <div className="is-wide"><dt>Reason for revocation</dt><dd>{result.revokedReason}</dd></div>}
                  </dl>
                  {credential.exams?.length > 0 && (
                    <ul className="hcc-reg-idcard-exams" aria-label="Examinations">
                      {credential.exams.map((exam, index) => (
                        <li key={index}><strong>{exam.name}</strong>{exam.date && <span>{formatDate(exam.date)}</span>}{exam.result && <em>{exam.result}</em>}</li>
                      ))}
                    </ul>
                  )}
                </div>
                {credential.status === "verified" && qrImage && (
                  <div className="hcc-reg-idcard-qr">
                    <img src={qrImage} alt={`QR code linking to the verification page for ${credential.credentialId}`} />
                    <p>Scan to verify</p>
                  </div>
                )}
              </div>
              <div className="hcc-reg-idcard-foot">
                <status.icon size={15} aria-hidden="true" />
                {credential.status === "verified" ? `Verified by Hospitality Competence Center Africa${credential.verifiedAt ? ` on ${formatDate(credential.verifiedAt)}` : ""}` : status.title}
              </div>
            </div>
            {credential.status === "verified" && credential.hasCertificate && (
              <div className="hcc-reg-verify-certificate">
                <CertificatePreview credentialId={credential.credentialId} title={`${credential.qualification} · ${holderName}`} width={420} />
              </div>
            )}
            <div className="hcc-reg-actions">
              {result.holder.profileNumber && credential.status === "verified" && (
                <Link className="hcc-reg-btn is-ghost" to={`/alumni/${result.holder.profileNumber}`}><UserRound size={15} aria-hidden="true" />Alumni profile</Link>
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
