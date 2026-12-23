import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { toast } from "react-hot-toast"
import { Upload, Sparkles, Pencil, Trash2, Plus, FileText, Save, X, QrCode, ImageUp, UserRound } from "lucide-react"
import { registryApi } from "../../registryPages/registryApi"
import PdfViewer from "../../components/PdfViewer"

// Approximate on-screen faces for the PDF fonts; the PDF preview is the exact result.
const CSS_FONTS = {
  times: { fontFamily: "'Times New Roman', Times, serif" },
  "times-bold": { fontFamily: "'Times New Roman', Times, serif", fontWeight: 700 },
  "times-italic": { fontFamily: "'Times New Roman', Times, serif", fontStyle: "italic" },
  helvetica: { fontFamily: "Helvetica, Arial, sans-serif" },
  "helvetica-bold": { fontFamily: "Helvetica, Arial, sans-serif", fontWeight: 700 },
  courier: { fontFamily: "'Courier New', Courier, monospace" },
  script: { fontFamily: "'Great Vibes', cursive" },
  "montserrat-bold": { fontFamily: "Montserrat, 'Helvetica Neue', Arial, sans-serif", fontWeight: 700 },
}
const SCRIPT_FONT_URL = "https://fonts.googleapis.com/css2?family=Great+Vibes&family=Montserrat:wght@700&display=swap"
const newField = { text: "{fullName}", x: 0.5, y: 0.5, size: 2.5, maxWidth: 70, font: "times", color: "#222222", align: "center" }
const clamp01 = (value) => Math.min(1, Math.max(0, value))
const round = (value) => Math.round(value * 10000) / 10000

// "{fullName|upper}" shows (and prints) the value in capitals.
const fillSample = (text, placeholders) => text.replace(/\{(\w+)(\|upper)?\}/g, (match, key, upper) => {
  const sample = placeholders.find(item => item.key === key)?.sample
  if (sample === undefined) return match
  return upper ? sample.toUpperCase() : sample
})

const qualificationSummary = (template) => {
  const parts = []
  if (template.qualifications?.length) parts.push(`${template.qualifications.length} qualification${template.qualifications.length === 1 ? "" : "s"}`)
  if (template.isDefault) parts.push(parts.length ? "and every other qualification" : "Every qualification without its own design")
  return parts.join(" ") || "Not assigned to any qualification yet"
}

export default function CertificateTemplates({ mode }) {
  const [templates, setTemplates] = useState(null)
  const [meta, setMeta] = useState({ placeholders: [], fonts: [] })
  const [qualifications, setQualifications] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => registryApi.get("/admin/certificate-templates", "admin")
    .then(response => { setTemplates(response.data); setMeta({ placeholders: response.placeholders, fonts: response.fonts }) })
    .catch(err => toast.error(err.message)), [])

  useEffect(() => {
    load()
    registryApi.get("/admin/qualifications", "admin").then(response => setQualifications(response.data)).catch(() => {})
    if (!document.querySelector(`link[href="${SCRIPT_FONT_URL}"]`)) {
      const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: SCRIPT_FONT_URL })
      document.head.appendChild(link)
    }
  }, [load])

  const create = async (body) => {
    setBusy(true)
    try {
      const response = body instanceof FormData
        ? await registryApi.upload("/admin/certificate-templates", body)
        : await registryApi.post("/admin/certificate-templates", body, "admin")
      toast.success(response.message)
      await load()
      setEditingId(response.data._id)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  const uploadDesign = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    const data = new FormData()
    data.append("background", file)
    create(data)
  }

  const remove = async (template) => {
    if (!window.confirm(`Delete the design "${template.name}"? Certificates for its qualifications will no longer be available until another design covers them.`)) return
    try {
      const response = await registryApi.del(`/admin/certificate-templates/${template._id}`, "admin")
      toast.success(response.message)
      load()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const editing = templates?.find(template => template._id === editingId)
  if (editing) {
    return <TemplateEditor key={editing._id} template={editing} meta={meta} qualifications={qualifications}
      onClose={() => setEditingId(null)} onSaved={load} />
  }

  return (
    <section className="hcc-reg-card hcc-reg-card-pad" style={{ marginBottom: 16 }}>
      <h2 className="hcc-reg-section-title">Certificate designs</h2>
      <p className="hcc-reg-hint" style={{ fontSize: 13, marginBottom: 14, maxWidth: 760 }}>
        Upload a certificate design once (a PNG or JPG of the blank certificate) and place the name, qualification, dates and QR code on it.
        Every verified qualification it covers then gets a downloadable PDF certificate on its verify page, generated on demand, so no per-person files need uploading.
        {mode === "demo" && " Demo mode keeps its own designs, separate from the live registry."}
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        <label className="hcc-reg-btn" aria-disabled={busy}>
          <Upload size={15} />Upload a design
          <input type="file" accept="image/png,image/jpeg" hidden disabled={busy} onChange={uploadDesign} />
        </label>
        <button className="hcc-reg-btn is-ghost" disabled={busy} onClick={() => create({ sample: true })}><Sparkles size={15} />Start from the HCC sample design</button>
      </div>

      {!templates && <div className="hcc-reg-loading" style={{ padding: 24 }}><span className="hcc-reg-spinner" /></div>}
      {templates?.length === 0 && <p className="hcc-reg-empty" style={{ padding: 24, border: "1px dashed #dfe3e9" }}><strong>No certificate designs yet</strong>Upload HCC’s blank certificate, or start from the sample design to see how it works.</p>}
      {templates?.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 }}>
          {templates.map(template => (
            <article key={template._id} className="hcc-reg-card" style={{ display: "flex", flexDirection: "column" }}>
              <BackgroundImage template={template} style={{ width: "100%", aspectRatio: `${template.background.width} / ${template.background.height}`, objectFit: "cover", borderBottom: "1px solid #dfe3e9", background: "#f5f6f8" }} />
              <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
                <div style={{ display: "flex", gap: 6, alignItems: "start", justifyContent: "space-between" }}>
                  <strong style={{ fontSize: 14 }}>{template.name}</strong>
                  {!template.active && <span className="hcc-reg-badge is-revoked">Off</span>}
                </div>
                <p className="hcc-reg-hint">{qualificationSummary(template)}</p>
                <div style={{ display: "flex", gap: 6, marginTop: "auto" }}>
                  <button className="hcc-reg-btn" style={{ minHeight: 32 }} onClick={() => setEditingId(template._id)}><Pencil size={14} />Edit layout</button>
                  <button className="hcc-reg-btn is-ghost" style={{ minHeight: 32, color: "#b91c1c" }} aria-label={`Delete ${template.name}`} onClick={() => remove(template)}><Trash2 size={14} /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

// The design image is admin-only, so it is fetched with the auth header.
function BackgroundImage({ template, onLoad, ...props }) {
  const [src, setSrc] = useState(null)
  useEffect(() => {
    let url
    let cancelled = false
    registryApi.adminFile(`/admin/certificate-templates/${template._id}/background`)
      .then(objectUrl => { url = objectUrl; if (!cancelled) setSrc(objectUrl) })
      .catch(() => {})
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url) }
  }, [template._id, template.background?.sha256])
  return src ? <img src={src} alt="" onLoad={onLoad} draggable={false} {...props} /> : <div {...props} />
}

function TemplateEditor({ template, meta, qualifications, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    name: template.name,
    qualifications: template.qualifications || [],
    isDefault: Boolean(template.isDefault),
    active: template.active !== false,
    fields: (template.fields || []).map(({ text, x, y, size, maxWidth, font, color, align }) => ({ text, x, y, size, maxWidth, font, color, align })),
    qr: template.qr || { enabled: true, x: 0.88, y: 0.84, size: 7 },
    photo: template.photo?.width ? template.photo : { enabled: false, x: 0.8, y: 0.2, width: 15, height: 18 },
  }))
  const [selected, setSelected] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [credentialId, setCredentialId] = useState("")
  const [stageWidth, setStageWidth] = useState(0)
  const stageRef = useRef(null)

  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return undefined
    const observer = new ResizeObserver(([entry]) => setStageWidth(entry.contentRect.width))
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  const update = (patch) => { setForm(current => ({ ...current, ...patch })); setDirty(true) }
  const updateTarget = (target, patch) => {
    setDirty(true)
    setForm(current => typeof target === "string"
      ? { ...current, [target]: { ...current[target], ...patch } }
      : { ...current, fields: current.fields.map((field, index) => index === target ? { ...field, ...patch } : field) })
  }

  // Drag a line, the QR code or the photo box; snaps to the horizontal centre.
  const startDrag = (event, target) => {
    event.preventDefault()
    event.stopPropagation()
    setSelected(target)
    const rect = stageRef.current.getBoundingClientRect()
    const item = typeof target === "string" ? form[target] : form.fields[target]
    const start = { x: event.clientX, y: event.clientY, itemX: item.x, itemY: item.y }
    const move = (moveEvent) => {
      let x = clamp01(start.itemX + (moveEvent.clientX - start.x) / rect.width)
      const y = clamp01(start.itemY + (moveEvent.clientY - start.y) / rect.height)
      if (Math.abs(x - 0.5) < 0.006) x = 0.5
      updateTarget(target, { x: round(x), y: round(y) })
    }
    const stop = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", stop) }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", stop)
  }

  const nudge = (event) => {
    if (selected === null || !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return
    event.preventDefault()
    const item = typeof selected === "string" ? form[selected] : form.fields[selected]
    if (!item) return
    const step = event.shiftKey ? 0.01 : 0.002
    const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0
    const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0
    updateTarget(selected, { x: round(clamp01(item.x + dx)), y: round(clamp01(item.y + dy)) })
  }

  const addField = () => {
    setForm(current => ({ ...current, fields: [...current.fields, { ...newField, text: "New line", y: 0.3 }] }))
    setSelected(form.fields.length)
    setDirty(true)
  }
  const removeField = (index) => {
    setForm(current => ({ ...current, fields: current.fields.filter((_, i) => i !== index) }))
    setSelected(null)
    setDirty(true)
  }

  const save = async () => {
    setSaving(true)
    try {
      const response = await registryApi.put(`/admin/certificate-templates/${template._id}`, form, "admin")
      toast.success(response.message)
      setDirty(false)
      onSaved()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const replaceDesign = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    const data = new FormData()
    data.append("background", file)
    try {
      const response = await registryApi.upload(`/admin/certificate-templates/${template._id}/background`, data)
      toast.success(response.message)
      onSaved()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const [previewUrl, setPreviewUrl] = useState(null)
  const preview = (withCredential) => registryApi.adminPdf(`/admin/certificate-templates/${template._id}/preview`,
    { fields: form.fields, qr: form.qr, photo: form.photo, credentialId: withCredential ? credentialId.trim() : undefined })
    .then(setPreviewUrl)
    .catch(err => toast.error(err.message))
  const closePreview = () => { URL.revokeObjectURL(previewUrl); setPreviewUrl(null) }

  const close = () => (!dirty || window.confirm("Discard unsaved changes to this design?")) && onClose()
  const toggleQualification = (name) => update({
    qualifications: form.qualifications.includes(name) ? form.qualifications.filter(item => item !== name) : [...form.qualifications, name],
  })

  const field = typeof selected === "number" ? form.fields[selected] : null
  const px = (percent) => (percent / 100) * stageWidth
  const translate = { left: "0", center: "-50%", right: "-100%" }

  return (
    <section className="hcc-reg-card hcc-reg-card-pad" style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14, paddingBottom: 12, borderBottom: "1px solid #e8ebef" }}>
        <h2 style={{ fontSize: 15, fontWeight: 650, margin: 0 }}>Edit design: {template.name}{dirty && <span className="hcc-reg-hint" style={{ marginLeft: 8 }}>Unsaved changes</span>}</h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="hcc-reg-btn is-ghost" onClick={() => preview(false)}><FileText size={15} />Preview PDF</button>
          <button className="hcc-reg-btn" disabled={saving || !dirty} onClick={save}><Save size={15} />{saving ? "Saving…" : "Save design"}</button>
          <button className="hcc-reg-btn is-ghost" onClick={close}><X size={15} />Close</button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 320px", gap: 18, alignItems: "start" }} className="hcc-reg-cert-editor">
        <div>
          <div ref={stageRef} tabIndex={0} onKeyDown={nudge} onPointerDown={() => setSelected(null)}
            style={{ position: "relative", width: "100%", aspectRatio: `${template.background.width} / ${template.background.height}`, border: "1px solid #dfe3e9", background: "#f5f6f8", userSelect: "none", touchAction: "none", outline: "none", overflow: "hidden" }}>
            <BackgroundImage template={template} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
            {stageWidth > 0 && form.fields.map((item, index) => (
              <div key={index} onPointerDown={event => startDrag(event, index)}
                style={{
                  position: "absolute", left: `${item.x * 100}%`, top: `${item.y * 100}%`,
                  transform: `translate(${translate[item.align] || "-50%"}, -50%)`,
                  ...CSS_FONTS[item.font], fontSize: px(item.size), lineHeight: 1.15, color: item.color, whiteSpace: "nowrap",
                  cursor: "move", padding: "0 2px",
                  outline: selected === index ? "1.5px dashed #cc4400" : "1px dashed transparent",
                  background: selected === index ? "#cc44000d" : "transparent",
                }}
                onMouseEnter={event => { if (selected !== index) event.currentTarget.style.outlineColor = "#cc440066" }}
                onMouseLeave={event => { if (selected !== index) event.currentTarget.style.outlineColor = "transparent" }}>
                {fillSample(item.text, meta.placeholders)}
              </div>
            ))}
            {stageWidth > 0 && field && (
              <div aria-hidden="true" style={{
                position: "absolute", pointerEvents: "none", border: "1px dotted #cc440088", top: `${field.y * 100}%`, height: px(field.size) * 1.3,
                width: `${field.maxWidth}%`, transform: `translate(${translate[field.align] || "-50%"}, -50%)`, left: `${field.x * 100}%`,
              }} />
            )}
            {stageWidth > 0 && form.photo.enabled && (
              <div onPointerDown={event => startDrag(event, "photo")} title="Student's profile photo"
                style={{
                  position: "absolute", left: `${form.photo.x * 100}%`, top: `${form.photo.y * 100}%`, width: px(form.photo.width), height: px(form.photo.height),
                  transform: "translate(-50%, -50%)", display: "grid", placeItems: "center", background: "#e5e8edcc", color: "#6b7482", cursor: "move",
                  outline: selected === "photo" ? "1.5px dashed #cc4400" : "1px solid #9aa3ae",
                }}>
                <UserRound size={Math.max(14, px(Math.min(form.photo.width, form.photo.height)) * 0.5)} strokeWidth={1.5} />
              </div>
            )}
            {stageWidth > 0 && form.qr.enabled && (
              <div onPointerDown={event => startDrag(event, "qr")} title="QR code linking to the verify page"
                style={{
                  position: "absolute", left: `${form.qr.x * 100}%`, top: `${form.qr.y * 100}%`, width: px(form.qr.size), height: px(form.qr.size),
                  transform: "translate(-50%, -50%)", display: "grid", placeItems: "center", background: "#fff", color: "#1f2530", cursor: "move",
                  outline: selected === "qr" ? "1.5px dashed #cc4400" : "1px solid #1f2530",
                }}>
                <QrCode size={Math.max(12, px(form.qr.size) * 0.8)} strokeWidth={1.5} />
              </div>
            )}
          </div>
          <p className="hcc-reg-hint" style={{ marginTop: 8 }}>
            Drag text, the photo box and the QR code into place; arrow keys nudge the selected item (Shift for bigger steps). The editor shows sample details in approximate fonts. Use <strong>Preview PDF</strong> to see the exact result.
            Names longer than the dotted box are shrunk to fit it.
          </p>
          <div style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap", marginTop: 12 }}>
            <label className="hcc-reg-field" style={{ flex: "1 1 220px" }}><span>Preview with a real credential</span>
              <input value={credentialId} onChange={event => setCredentialId(event.target.value)} placeholder="Credential ID, e.g. HCC-2024-7KQ2MX" />
            </label>
            <button className="hcc-reg-btn is-ghost" disabled={!credentialId.trim()} onClick={() => preview(true)}><FileText size={15} />Preview</button>
            <label className="hcc-reg-btn is-ghost"><ImageUp size={15} />Replace design image
              <input type="file" accept="image/png,image/jpeg" hidden onChange={replaceDesign} />
            </label>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="hcc-reg-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            <label className="hcc-reg-field"><span>Design name</span><input value={form.name} onChange={event => update({ name: event.target.value })} /></label>
            <div className="hcc-reg-field"><span>Used for</span>
              <label style={{ display: "flex", gap: 8, fontSize: 13 }}><input type="checkbox" checked={form.isDefault} onChange={event => update({ isDefault: event.target.checked })} />Every qualification without its own design</label>
              <div style={{ maxHeight: 170, overflowY: "auto", border: "1px solid #e5e8ed", padding: "6px 8px", display: "flex", flexDirection: "column", gap: 4 }}>
                {qualifications.length === 0 && <span className="hcc-reg-hint">No qualifications yet.</span>}
                {qualifications.map(name => (
                  <label key={name} style={{ display: "flex", gap: 8, fontSize: 12.5, alignItems: "start" }}>
                    <input type="checkbox" checked={form.qualifications.includes(name)} onChange={() => toggleQualification(name)} style={{ marginTop: 2 }} />{name}
                  </label>
                ))}
              </div>
              <p className="hcc-reg-hint">A qualification can only use one design; ticking it here moves it off any other design.</p>
            </div>
            <label style={{ display: "flex", gap: 8, fontSize: 13 }}><input type="checkbox" checked={form.active} onChange={event => update({ active: event.target.checked })} />Design in use (untick to pause downloads)</label>
          </div>

          <div className="hcc-reg-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 13 }}>Text lines</strong>
              <button className="hcc-reg-btn is-ghost" style={{ minHeight: 30 }} onClick={addField}><Plus size={14} />Add line</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {form.fields.map((item, index) => (
                <button key={index} type="button" onClick={() => setSelected(index)}
                  style={{ textAlign: "left", padding: "6px 8px", fontSize: 12.5, border: `1px solid ${selected === index ? "#cc4400" : "#e5e8ed"}`, background: selected === index ? "#fff7ed" : "#fff", cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {item.text || "(empty)"}
                </button>
              ))}
            </div>
            {field && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, borderTop: "1px dashed #e3e6eb", paddingTop: 10 }}>
                <label className="hcc-reg-field"><span>Text</span>
                  <input value={field.text} onChange={event => updateTarget(selected, { text: event.target.value })} />
                </label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {meta.placeholders.map(item => (
                    <button key={item.key} type="button" title={`Insert ${item.label}`} onClick={() => updateTarget(selected, { text: `${field.text}${field.text && !field.text.endsWith(" ") ? " " : ""}{${item.key}}` })}
                      style={{ fontSize: 11, padding: "2px 6px", border: "1px solid #e5e8ed", background: "#f8f9fb", cursor: "pointer" }}>{item.label}</button>
                  ))}
                </div>
                <p className="hcc-reg-hint">Placeholders in braces are filled per certificate; add <code>|upper</code> for capitals, e.g. <code>{"{fullName|upper}"}</code>. A line is left off if one of its placeholders has no value.</p>
                <div className="hcc-reg-form-grid" style={{ gap: 10 }}>
                  <label className="hcc-reg-field"><span>Font</span>
                    <select value={field.font} onChange={event => updateTarget(selected, { font: event.target.value })}>
                      {meta.fonts.map(font => <option key={font.key} value={font.key}>{font.label}</option>)}
                    </select>
                  </label>
                  <label className="hcc-reg-field"><span>Align</span>
                    <select value={field.align} onChange={event => updateTarget(selected, { align: event.target.value })}>
                      <option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option>
                    </select>
                  </label>
                  <label className="hcc-reg-field"><span>Size ({field.size})</span>
                    <input type="range" min="0.6" max="10" step="0.1" value={field.size} onChange={event => updateTarget(selected, { size: Number(event.target.value) })} style={{ padding: 0 }} />
                  </label>
                  <label className="hcc-reg-field"><span>Max width ({field.maxWidth}%)</span>
                    <input type="range" min="5" max="100" step="1" value={field.maxWidth} onChange={event => updateTarget(selected, { maxWidth: Number(event.target.value) })} style={{ padding: 0 }} />
                  </label>
                  <label className="hcc-reg-field"><span>Colour</span>
                    <input type="color" value={field.color} onChange={event => updateTarget(selected, { color: event.target.value })} style={{ padding: 2 }} />
                  </label>
                  <div className="hcc-reg-field"><span>&nbsp;</span>
                    <button type="button" className="hcc-reg-btn is-ghost" style={{ color: "#b91c1c" }} onClick={() => removeField(selected)}><Trash2 size={14} />Remove line</button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="hcc-reg-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            <label style={{ display: "flex", gap: 8, fontSize: 13, fontWeight: 600 }}>
              <input type="checkbox" checked={form.photo.enabled} onChange={event => updateTarget("photo", { enabled: event.target.checked })} />Student photo
            </label>
            {form.photo.enabled && (
              <div className="hcc-reg-form-grid" style={{ gap: 10 }}>
                <label className="hcc-reg-field"><span>Width ({form.photo.width})</span>
                  <input type="range" min="3" max="40" step="0.5" value={form.photo.width} onChange={event => updateTarget("photo", { width: Number(event.target.value) })} style={{ padding: 0 }} />
                </label>
                <label className="hcc-reg-field"><span>Height ({form.photo.height})</span>
                  <input type="range" min="3" max="40" step="0.5" value={form.photo.height} onChange={event => updateTarget("photo", { height: Number(event.target.value) })} style={{ padding: 0 }} />
                </label>
              </div>
            )}
            <p className="hcc-reg-hint">The student’s profile photo, cropped to fill the box. Left empty when they have none.</p>
          </div>

          <div className="hcc-reg-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            <label style={{ display: "flex", gap: 8, fontSize: 13, fontWeight: 600 }}>
              <input type="checkbox" checked={form.qr.enabled} onChange={event => updateTarget("qr", { enabled: event.target.checked })} />QR code to the verify page
            </label>
            {form.qr.enabled && (
              <label className="hcc-reg-field"><span>QR size ({form.qr.size})</span>
                <input type="range" min="3" max="20" step="0.5" value={form.qr.size} onChange={event => updateTarget("qr", { size: Number(event.target.value) })} style={{ padding: 0 }} />
              </label>
            )}
            <p className="hcc-reg-hint">Anyone scanning it lands on this certificate’s live verification page, so a forged or revoked copy is easy to spot.</p>
          </div>
        </div>
      </div>
      {previewUrl && <PdfViewer source={previewUrl} title="Certificate preview" fileName="certificate-preview.pdf" onClose={closePreview} />}
    </section>
  )
}
