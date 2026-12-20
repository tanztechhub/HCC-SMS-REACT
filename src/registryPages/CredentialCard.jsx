import { Link } from "react-router-dom"
import { ExternalLink } from "lucide-react"
import { StatusBadge } from "./RegistryLayout"
import { formatDate } from "./registryApi"
import CertificatePreview from "./CertificatePreview"

// One qualification with its exams and certificate. Used on public profiles and in the
// alumni portal (allowDownload: the alumnus may download their own certificate).
export default function CredentialCard({ credential, allowDownload = false }) {
  const showCertificate = credential.status === "verified" && credential.hasCertificate
  return (
    <article className={`hcc-reg-credential ${showCertificate ? "hcc-reg-credential-split" : ""}`}>
      <div className="hcc-reg-credential-main">
      <div className="hcc-reg-credential-head">
        <div>
          <h3>{credential.qualification}</h3>
          <p>Credential ID {credential.credentialId}</p>
        </div>
        <StatusBadge status={credential.status} />
      </div>
      {credential.exams?.length > 0 && (
        <table className="hcc-reg-exams">
          <thead><tr><th>Examination</th><th>Date</th><th>Result</th></tr></thead>
          <tbody>
            {credential.exams.map((exam, index) => (
              <tr key={index}><td>{exam.name}</td><td>{formatDate(exam.date)}</td><td>{exam.result || "—"}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="hcc-reg-meta">
        {credential.awardedOn && <span>Awarded {formatDate(credential.awardedOn)}</span>}
        {credential.status === "verified" && (
          <Link className="hcc-reg-link" to={`/verify/${credential.credentialId}`}>
            <ExternalLink size={13} aria-hidden="true" />Verification page
          </Link>
        )}
      </div>
      </div>
      {showCertificate && <CertificatePreview credentialId={credential.credentialId} title={credential.qualification} allowDownload={allowDownload} />}
    </article>
  )
}
