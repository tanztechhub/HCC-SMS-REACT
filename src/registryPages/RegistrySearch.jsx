import { useEffect, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { Search, MapPin, Briefcase, ChevronLeft, ChevronRight, ShieldCheck, X, ArrowRight } from "lucide-react"
import RegistryLayout, { Avatar } from "./RegistryLayout"
import { registryApi, formatDate, locationLabel } from "./registryApi"

const FILTER_KEYS = ["q", "qualification", "county", "town"]

export default function RegistrySearch() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [config, setConfig] = useState(null)
  const [results, setResults] = useState(null)
  const [error, setError] = useState("")
  const [form, setForm] = useState(() => Object.fromEntries(FILTER_KEYS.map(key => [key, params.get(key) || ""])))
  const [credentialId, setCredentialId] = useState("")
  const page = Number(params.get("page")) || 1

  useEffect(() => {
    registryApi.get("/config").then(response => setConfig(response.data)).catch(() => setConfig({ qualifications: [], counties: [] }))
  }, [])

  useEffect(() => {
    const query = new URLSearchParams()
    FILTER_KEYS.forEach(key => params.get(key) && query.set(key, params.get(key)))
    query.set("page", page)
    query.set("limit", 12)
    setResults(null)
    setError("")
    registryApi.get(`/search?${query}`).then(setResults).catch(err => setError(err.message))
  }, [params, page])

  const applyFilters = (next, nextPage = 1) => {
    const query = new URLSearchParams()
    FILTER_KEYS.forEach(key => next[key]?.trim() && query.set(key, next[key].trim()))
    if (nextPage > 1) query.set("page", nextPage)
    setParams(query)
  }

  const submit = (event) => {
    event.preventDefault()
    // A credential ID typed into the name box goes straight to verification.
    if (/^HCC-\d{4}-[A-Z0-9]{6}$/i.test(form.q.trim())) return navigate(`/verify/${form.q.trim().toUpperCase()}`)
    applyFilters(form)
  }

  const clear = () => {
    const empty = Object.fromEntries(FILTER_KEYS.map(key => [key, ""]))
    setForm(empty)
    applyFilters(empty)
  }

  const set = (key) => (event) => setForm(current => ({ ...current, [key]: event.target.value }))
  const hasFilters = FILTER_KEYS.some(key => params.get(key))
  const pagination = results?.pagination

  return (
    <RegistryLayout title="Find alumni" mode={config?.mode}>
      <section className="hcc-reg-hero">
        <div>
          <p className="hcc-reg-eyebrow">Alumni Registry</p>
          <h1 className="hcc-reg-title">Find and verify HCC alumni</h1>
        </div>
        <div className="hcc-reg-verify-mini">
          <p className="hcc-reg-eyebrow" style={{ marginBottom: 4 }}>Have a certificate?</p>
          <p>Enter the credential ID printed on it to confirm it is genuine.</p>
          <form onSubmit={(event) => { event.preventDefault(); credentialId.trim() && navigate(`/verify/${credentialId.trim().toUpperCase()}`) }}>
            <input value={credentialId} onChange={event => setCredentialId(event.target.value)} placeholder="HCC-2025-XXXXXX" aria-label="Credential ID" />
            <button className="hcc-reg-btn" type="submit"><ShieldCheck size={15} aria-hidden="true" />Verify</button>
          </form>
        </div>
      </section>

      <form className="hcc-reg-card hcc-reg-filters" onSubmit={submit} role="search">
        <label className="hcc-reg-field">
          <span>Name or job title</span>
          <input value={form.q} onChange={set("q")} placeholder="e.g. Wanjiru, Sommelier" />
        </label>
        <label className="hcc-reg-field">
          <span>Qualification</span>
          <select value={form.qualification} onChange={set("qualification")}>
            <option value="">All qualifications</option>
            {config?.qualifications.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="hcc-reg-field">
          <span>County</span>
          <select value={form.county} onChange={set("county")}>
            <option value="">All counties</option>
            {config?.counties.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="hcc-reg-field">
          <span>Town</span>
          <input value={form.town} onChange={set("town")} placeholder="e.g. Westlands" />
        </label>
        <div className="hcc-reg-filters-actions">
          <button type="submit" className="hcc-reg-btn"><Search size={15} aria-hidden="true" />Search</button>
          {hasFilters && <button type="button" className="hcc-reg-btn is-ghost" onClick={clear} aria-label="Clear filters"><X size={15} aria-hidden="true" /></button>}
        </div>
      </form>

      <div className="hcc-reg-results-bar" aria-live="polite">
        <span>{pagination ? <><strong>{pagination.total}</strong> {pagination.total === 1 ? "alumnus" : "alumni"} found</> : error ? "" : "Searching…"}</span>
        {pagination?.pages > 1 && <span>Page {pagination.page} of {pagination.pages}</span>}
      </div>

      {error && <div className="hcc-reg-card hcc-reg-empty"><strong>Search is unavailable</strong>{error}</div>}
      {!results && !error && <div className="hcc-reg-loading"><span className="hcc-reg-spinner" aria-label="Loading" /></div>}
      {results?.data.length === 0 && (
        <div className="hcc-reg-card hcc-reg-empty">
          <strong>No alumni match these filters</strong>
          Try fewer filters, or check the spelling. Alumni who hide their location do not appear in location searches.
        </div>
      )}

      {results?.data.length > 0 && (
        <div className="hcc-reg-grid">
          {results.data.map(person => (
            <Link key={person.profileNumber} to={`/alumni/${person.profileNumber}`} className="hcc-reg-card hcc-reg-person">
              {/* Everyone listed holds at least one verified qualification. */}
              <span className="hcc-reg-ribbon" aria-hidden="true">Certified</span>
              <div className="hcc-reg-person-head">
                <Avatar />
                <div style={{ minWidth: 0 }}>
                  <h3>{person.firstName} {person.lastName}</h3>
                  <p>{person.employment?.jobTitle || "HCC alumnus"}</p>
                </div>
              </div>
              <div className="hcc-reg-meta">
                {person.employment?.employer && <span><Briefcase size={13} aria-hidden="true" />{person.employment.employer}</span>}
                {locationLabel(person.location) && <span><MapPin size={13} aria-hidden="true" />{locationLabel(person.location)}</span>}
              </div>
              <ul className="hcc-reg-quals">
                {person.qualifications.slice(0, 3).map(item => (
                  <li key={item.credentialId}><span>{item.qualification}</span><span>{formatDate(item.exams?.[0]?.date || item.completedOn)}</span></li>
                ))}
                {person.qualifications.length > 3 && <li><span style={{ fontWeight: 400, color: "#6b7482" }}>+{person.qualifications.length - 3} more</span><span /></li>}
              </ul>
              <span className="hcc-reg-btn hcc-reg-person-action">View profile<ArrowRight size={15} aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      )}

      {pagination?.pages > 1 && (
        <nav className="hcc-reg-pager" aria-label="Pages">
          <button className="hcc-reg-btn is-ghost" disabled={page <= 1} onClick={() => applyFilters(form, page - 1)}><ChevronLeft size={15} />Previous</button>
          {/* First, last and the pages around the current one, with gaps marked. */}
          {Array.from({ length: pagination.pages }, (_, index) => index + 1)
            .filter(number => number === 1 || number === pagination.pages || Math.abs(number - page) <= 1)
            .map((number, index, list) => (
              <span key={number} className="hcc-reg-pager-group">
                {index > 0 && number - list[index - 1] > 1 && <span aria-hidden="true">…</span>}
                <button className={`hcc-reg-btn hcc-reg-page ${number === page ? "" : "is-ghost"}`} aria-current={number === page ? "page" : undefined} onClick={() => applyFilters(form, number)}>{number}</button>
              </span>
            ))}
          <button className="hcc-reg-btn is-ghost" disabled={page >= pagination.pages} onClick={() => applyFilters(form, page + 1)}>Next<ChevronRight size={15} /></button>
        </nav>
      )}
    </RegistryLayout>
  )
}
