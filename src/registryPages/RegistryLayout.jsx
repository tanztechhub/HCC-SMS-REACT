import { useEffect } from "react"
import { Link, NavLink } from "react-router-dom"
import { Search, ShieldCheck, UserRound, Info } from "lucide-react"
import { isEmbedded } from "./registryApi"
import "./Registry.css"

// Public shell for the alumni registry. With ?embed=1 (inside HCC's website) the
// header and footer are dropped and the page reports its height to the parent frame.
export default function RegistryLayout({ title, mode, children }) {
  const embedded = isEmbedded()

  useEffect(() => {
    document.title = title ? `${title} | HCC Alumni Registry` : "HCC Alumni Registry"
  }, [title])

  useEffect(() => {
    if (!embedded || window.parent === window) return
    const report = () => window.parent.postMessage({ type: "hcc-registry-height", height: document.documentElement.scrollHeight }, "*")
    const observer = new ResizeObserver(report)
    observer.observe(document.body)
    report()
    return () => observer.disconnect()
  }, [embedded])

  const navClass = ({ isActive }) => `hcc-reg-nav-link ${isActive ? "is-active" : ""}`

  return (
    <div className={`hcc-reg ${embedded ? "is-embedded" : ""}`}>
      {!embedded && (
        <header className="hcc-reg-header">
          <div className="hcc-reg-header-inner">
            <Link to="/alumni" className="hcc-reg-brand">
              <img src="/favicon.png" alt="" width="36" height="36" />
              <span><strong>HCC Alumni Registry</strong><small>Hospitality Competence Center Africa</small></span>
            </Link>
            <nav className="hcc-reg-nav" aria-label="Registry">
              <NavLink to="/alumni" end className={navClass}><Search size={15} aria-hidden="true" /><span>Find alumni</span></NavLink>
              <NavLink to="/verify" className={navClass}><ShieldCheck size={15} aria-hidden="true" /><span>Verify</span></NavLink>
              <NavLink to="/alumni/portal" className={navClass}><UserRound size={15} aria-hidden="true" /><span>Alumni login</span></NavLink>
            </nav>
          </div>
        </header>
      )}
      {mode === "demo" && (
        <div className="hcc-reg-demo" role="note">
          <Info size={15} aria-hidden="true" />
          <span><strong>Demonstration.</strong> The alumni, employers and credentials shown here are fictional sample data.</span>
        </div>
      )}
      <main className="hcc-reg-main">{children}</main>
      {!embedded ? (
        <footer className="hcc-reg-footer">
          <p>© {new Date().getFullYear()} Hospitality Competence Center Africa. Qualification records are maintained and verified by HCC.</p>
          <p>Alumni contact details are shown only when the alumnus chooses to share them.</p>
        </footer>
      ) : (
        <p className="hcc-reg-embed-credit">
          <a href={`${window.location.origin}/alumni`} target="_blank" rel="noreferrer">Open the full HCC Alumni Registry ↗</a>
        </p>
      )}
    </div>
  )
}

export function StatusBadge({ status }) {
  const labels = { verified: "Verified", pending: "Awaiting verification", revoked: "Revoked" }
  return <span className={`hcc-reg-badge is-${status}`}>{status === "verified" && <ShieldCheck size={13} aria-hidden="true" />}{labels[status] || status}</span>
}

export function Initials({ firstName, lastName, size = "md" }) {
  return <span className={`hcc-reg-avatar is-${size}`} aria-hidden="true">{`${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase()}</span>
}
