import { useEffect, useState } from "react"
import { Eye, Download } from "lucide-react"
import PdfViewer, { PdfPreview } from "../components/PdfViewer"
import { REGISTRY_URL } from "./registryApi"

// A verified credential's certificate on the public registry: thumbnail plus an in-app
// viewer. Downloading is off unless allowDownload (the alumnus's own portal).
export default function CertificatePreview({ credentialId, title, allowDownload = false, width = 240 }) {
  const [url, setUrl] = useState(null)
  const [failed, setFailed] = useState(false)
  const [viewing, setViewing] = useState(false)

  useEffect(() => {
    let objectUrl
    let cancelled = false
    setUrl(null)
    setFailed(false)
    fetch(`${REGISTRY_URL}/verify/${encodeURIComponent(credentialId)}/certificate`)
      .then(response => { if (!response.ok) throw new Error("unavailable"); return response.blob() })
      .then(blob => { objectUrl = URL.createObjectURL(blob); if (!cancelled) setUrl(objectUrl) })
      .catch(() => !cancelled && setFailed(true))
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [credentialId])

  if (failed) return null
  const fileName = `${credentialId}.pdf`
  return (
    <div className="hcc-reg-credential-cert" style={{ width, maxWidth: "100%" }}>
      <PdfPreview source={url} onClick={url ? () => setViewing(true) : undefined} label={`View certificate ${credentialId}`} />
      <div style={{ display: "grid", gridTemplateColumns: allowDownload ? "1fr 1fr" : "1fr", gap: 6, marginTop: 8 }}>
        <button type="button" className="hcc-reg-btn is-ghost" style={{ minHeight: 34 }} disabled={!url} onClick={() => setViewing(true)}>
          <Eye size={14} aria-hidden="true" />View certificate
        </button>
        {allowDownload && (
          <a className="hcc-reg-btn" style={{ minHeight: 34, ...(url ? {} : { pointerEvents: "none", opacity: 0.6 }) }} href={url || undefined} download={fileName}>
            <Download size={14} aria-hidden="true" />Download
          </a>
        )}
      </div>
      {viewing && url && <PdfViewer source={url} title={title} fileName={fileName} allowDownload={allowDownload} onClose={() => setViewing(false)} />}
    </div>
  )
}
