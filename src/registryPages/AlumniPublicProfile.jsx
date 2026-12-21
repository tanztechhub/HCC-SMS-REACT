import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, Mail, Phone } from "lucide-react"
import RegistryLayout, { Avatar } from "./RegistryLayout"
import CredentialCard from "./CredentialCard"
import { registryApi, formatDate, locationLabel } from "./registryApi"

export default function AlumniPublicProfile() {
  const { profileNumber } = useParams()
  const [profile, setProfile] = useState(null)
  const [mode, setMode] = useState(null)
  const [error, setError] = useState("")

  useEffect(() => {
    registryApi.get(`/profiles/${encodeURIComponent(profileNumber)}`)
      .then(response => { setProfile(response.data); setMode(response.mode) })
      .catch(err => setError(err.message))
  }, [profileNumber])

  const name = profile ? `${profile.firstName} ${profile.lastName}` : ""

  return (
    <RegistryLayout title={name || "Alumni profile"} mode={mode}>
      <Link to={"/alumni"} className="hcc-reg-back"><ArrowLeft size={14} aria-hidden="true" />Back to search</Link>
      {error && <div className="hcc-reg-card hcc-reg-empty"><strong>Profile not available</strong>{error}</div>}
      {!profile && !error && <div className="hcc-reg-loading"><span className="hcc-reg-spinner" aria-label="Loading" /></div>}
      {profile && (
        <div className="hcc-reg-profile">
          <aside className="hcc-reg-card hcc-reg-profile-side">
            {/* Profiles are public only while they hold a verified qualification. */}
            <span className="hcc-reg-ribbon is-lg" aria-hidden="true">Certified</span>
            <Avatar size="lg" />
            <div>
              <p className="hcc-reg-eyebrow" style={{ marginBottom: 4 }}>HCC alumnus</p>
              <h1>{name}</h1>
            </div>
            {profile.about && <p className="hcc-reg-lead" style={{ fontSize: 13 }}>{profile.about}</p>}
            <dl className="hcc-reg-facts">
              {profile.employment?.employer && <div><dt>Current employer</dt><dd>{profile.employment.employer}</dd></div>}
              {profile.employment?.jobTitle && <div><dt>Job title</dt><dd>{profile.employment.jobTitle}</dd></div>}
              {profile.employment?.startedOn && <div><dt>In this role since</dt><dd>{formatDate(profile.employment.startedOn)}</dd></div>}
              {locationLabel(profile.location) && <div><dt>Location</dt><dd>{locationLabel(profile.location)}{profile.location.country && profile.location.country !== "Kenya" ? `, ${profile.location.country}` : ""}</dd></div>}
              {profile.contact?.email && <div><dt>Email</dt><dd><a className="hcc-reg-link" style={{ fontSize: 13.5 }} href={`mailto:${profile.contact.email}`}><Mail size={13} aria-hidden="true" />{profile.contact.email}</a></dd></div>}
              {profile.contact?.phoneNumber && <div><dt>Phone</dt><dd><a className="hcc-reg-link" style={{ fontSize: 13.5 }} href={`tel:${profile.contact.phoneNumber.replace(/\s/g, "")}`}><Phone size={13} aria-hidden="true" />{profile.contact.phoneNumber}</a></dd></div>}
              <div><dt>Registry number</dt><dd>{profile.profileNumber}</dd></div>
            </dl>
            <p className="hcc-reg-hint">Employment, location and contact details are provided by the alumnus. Qualifications are issued and verified by HCC.</p>
          </aside>
          <section className="hcc-reg-card">
            <h2 className="hcc-reg-section-title" style={{ padding: "18px 20px 12px", margin: 0 }}>Verified qualifications ({profile.qualifications.length})</h2>
            {profile.qualifications.map(credential => <CredentialCard key={credential.credentialId} credential={credential} />)}
          </section>
        </div>
      )}
    </RegistryLayout>
  )
}
