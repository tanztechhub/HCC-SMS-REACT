import { useEffect } from "react"
import { Link, NavLink } from "react-router-dom"
import { Search, ShieldCheck, UserRound, Info } from "lucide-react"
import { BRAND } from "./registryApi"
import "./Registry.css"

// Public shell for the alumni registry.
export default function RegistryLayout({ title, mode, children }) {
  useEffect(() => {
    document.title = title ? `${title} | HCC Alumni Registry` : "HCC Alumni Registry"
  }, [title])

  const navClass = ({ isActive }) => `hcc-reg-nav-link ${isActive ? "is-active" : ""}`

  return (
    <div className="hcc-reg">
      <header className="hcc-reg-header">
          <div className="hcc-reg-header-inner">
            <Link to="/alumni" className={`hcc-reg-brand ${BRAND.wideLogo ? "is-wide-logo" : ""}`}>
              <img src={BRAND.logo} alt={BRAND.name} />
              {BRAND.wideLogo
                ? <span><strong>Alumni Registry</strong></span>
                : <span><strong>{BRAND.registryName}</strong><small>{BRAND.name}</small></span>}
            </Link>
            <nav className="hcc-reg-nav" aria-label="Registry">
              <NavLink to="/alumni" end className={navClass}><Search size={15} aria-hidden="true" /><span>Find alumni</span></NavLink>
              <NavLink to="/verify" className={navClass}><ShieldCheck size={15} aria-hidden="true" /><span>Verify</span></NavLink>
              <NavLink to="/alumni/portal" className={navClass}><UserRound size={15} aria-hidden="true" /><span>Alumni login</span></NavLink>
            </nav>
          </div>
        </header>
      {mode === "demo" && (
        <div className="hcc-reg-demo" role="note">
          <Info size={15} aria-hidden="true" />
          <span><strong>Demonstration.</strong> The alumni, employers and credentials shown here are fictional sample data.</span>
        </div>
      )}
      <main className="hcc-reg-main">{children}</main>
      <footer className="hcc-reg-footer">
        <p>© {new Date().getFullYear()} Hospitality Competence Center Africa. Qualification records are maintained and verified by HCC.</p>
      </footer>
    </div>
  )
}

export function StatusBadge({ status }) {
  const labels = { verified: "Verified", pending: "Awaiting verification", revoked: "Revoked" }
  return <span className={`hcc-reg-badge is-${status}`}>{status === "verified" && <ShieldCheck size={13} aria-hidden="true" />}{labels[status] || status}</span>
}

// Generic profile-picture silhouette (head and shoulders) used for every alumnus.
export function Avatar({ size = "md" }) {
  return (
    <span className={`hcc-reg-avatar is-${size}`} aria-hidden="true">
      <svg viewBox="0 0 64 64" width="100%" height="100%">
        <circle cx="32" cy="24" r="12" fill="currentColor" />
        <path d="M8 64c0-14 10.7-24 24-24s24 10 24 24z" fill="currentColor" />
      </svg>
    </span>
  )
}
