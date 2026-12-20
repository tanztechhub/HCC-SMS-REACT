import { useEffect, useRef, useState } from "react"
import { Download, X, ZoomIn, ZoomOut, Loader2 } from "lucide-react"
import * as pdfjsLib from "pdfjs-dist"
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?worker&url"

// PDFs are drawn onto canvases with pdf.js rather than shown in an <iframe>, because
// most phone browsers will not display a PDF inside a page. The worker is bundled by
// Vite as a .js file: the server sends .mjs files with a type browsers won't execute.
// Each document gets its own worker (no shared workerPort), so closing one never
// affects the next.
pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

// source: a URL (including blob: URLs) or an ArrayBuffer holding the PDF.
const loadBytes = async (source) => {
  if (typeof source === "string") {
    const response = await fetch(source)
    if (!response.ok) throw new Error("Could not load the PDF.")
    return response.arrayBuffer()
  }
  return source
}

// pdf.js takes ownership of the buffer it is given, so it always gets a copy.
const openDocument = async (source) => pdfjsLib.getDocument({ data: new Uint8Array((await loadBytes(source)).slice(0)) }).promise

// pdf.js refuses two renders on one canvas at once, and a resize or zoom can start a new
// one before the last finishes; the newer render cancels the older.
const activeRenders = new WeakMap()

const drawPage = async (doc, pageNumber, canvas, cssWidth) => {
  const page = await doc.getPage(pageNumber)
  activeRenders.get(canvas)?.cancel()
  const base = page.getViewport({ scale: 1 })
  const ratio = window.devicePixelRatio || 1
  const viewport = page.getViewport({ scale: (cssWidth / base.width) * ratio })
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  canvas.style.width = `${cssWidth}px`
  canvas.style.height = `${(viewport.height / ratio)}px`
  const task = page.render({ canvasContext: canvas.getContext("2d"), viewport })
  activeRenders.set(canvas, task)
  try {
    await task.promise
  } catch (error) {
    if (error?.name !== "RenderingCancelledException") throw error
  } finally {
    if (activeRenders.get(canvas) === task) activeRenders.delete(canvas)
  }
}

const useWidth = (ref) => {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!ref.current) return undefined
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref])
  return width
}

const saveFile = async (source, fileName) => {
  const bytes = await loadBytes(source)
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }))
  const link = Object.assign(document.createElement("a"), { href: url, download: fileName })
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// First page of a PDF, sized to its container (e.g. a certificate thumbnail).
export function PdfPreview({ source, onClick, label = "Open PDF" }) {
  const boxRef = useRef(null)
  const canvasRef = useRef(null)
  const width = useWidth(boxRef)
  const [state, setState] = useState("loading")

  useEffect(() => {
    if (!source || !width) return undefined
    let cancelled = false
    let doc
    setState("loading")
    openDocument(source)
      .then(async (loaded) => {
        doc = loaded
        if (cancelled) return
        await drawPage(doc, 1, canvasRef.current, width)
        if (!cancelled) setState("ready")
      })
      .catch(() => !cancelled && setState("error"))
    return () => { cancelled = true; doc?.destroy() }
  }, [source, width])

  return (
    <div ref={boxRef} style={{ position: "relative", width: "100%" }}>
      {state === "loading" && <div style={{ display: "grid", placeItems: "center", aspectRatio: "1.414", background: "#f5f6f8" }}><Loader2 className="animate-spin" size={26} color="#cc4400" /></div>}
      {state === "error" && <div style={{ display: "grid", placeItems: "center", aspectRatio: "1.414", background: "#f5f6f8", color: "#6b7482", fontSize: 13 }}>Preview unavailable</div>}
      <button type="button" onClick={onClick} aria-label={label} disabled={!onClick}
        style={{ display: state === "ready" ? "block" : "none", padding: 0, border: "1px solid #e5e8ed", background: "none", cursor: onClick ? "zoom-in" : "default", lineHeight: 0 }}>
        <canvas ref={canvasRef} />
      </button>
    </div>
  )
}

// Full-screen viewer with zoom and download.
// allowDownload={false} hides the Download button (public registry pages).
export default function PdfViewer({ source, title = "Document", fileName = "document.pdf", allowDownload = true, onClose }) {
  const areaRef = useRef(null)
  const pagesRef = useRef(null)
  const areaWidth = useWidth(areaRef)
  const [doc, setDoc] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    let loaded
    openDocument(source)
      .then(result => { loaded = result; if (cancelled) result.destroy(); else setDoc(result) })
      .catch(err => !cancelled && setError(err.message || "Could not open the PDF."))
    return () => { cancelled = true; loaded?.destroy() }
  }, [source])

  useEffect(() => {
    if (!doc || !areaWidth || !pagesRef.current) return
    const width = Math.max(200, Math.min(areaWidth - 32, 1100) * zoom)
    const canvases = [...pagesRef.current.querySelectorAll("canvas")]
    canvases.forEach((canvas, index) => drawPage(doc, index + 1, canvas, width).catch(() => {}))
  }, [doc, areaWidth, zoom])

  useEffect(() => {
    // Capture phase, so Escape closes only the viewer and not a dialog underneath it.
    const onKey = (event) => {
      if (event.key !== "Escape") return
      event.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener("keydown", onKey, true)
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { window.removeEventListener("keydown", onKey, true); document.body.style.overflow = overflow }
  }, [onClose])

  const toolButton = { display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 10px", border: "1px solid #ffffff33", background: "transparent", color: "#fff", cursor: "pointer", fontSize: 13 }

  return (
    <div role="dialog" aria-modal="true" aria-label={title} style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", flexDirection: "column", background: "#1f2530" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", background: "#111722", color: "#fff", flexWrap: "wrap" }}>
        <strong style={{ flex: "1 1 160px", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 14 }}>{title}</strong>
        <button type="button" style={toolButton} aria-label="Zoom out" onClick={() => setZoom(value => Math.max(0.5, +(value - 0.25).toFixed(2)))}><ZoomOut size={16} /></button>
        <span style={{ fontSize: 12, minWidth: 42, textAlign: "center" }}>{Math.round(zoom * 100)}%</span>
        <button type="button" style={toolButton} aria-label="Zoom in" onClick={() => setZoom(value => Math.min(3, +(value + 0.25).toFixed(2)))}><ZoomIn size={16} /></button>
        {allowDownload && <button type="button" style={{ ...toolButton, background: "#cc4400", borderColor: "#cc4400" }} onClick={() => saveFile(source, fileName)}><Download size={16} />Download</button>}
        <button type="button" style={toolButton} aria-label="Close" onClick={onClose}><X size={18} /></button>
      </div>
      <div ref={areaRef} style={{ flex: 1, overflow: "auto", padding: 16 }}>
        {error && <p style={{ color: "#fff", textAlign: "center", marginTop: 40 }}>{error}</p>}
        {!doc && !error && <div style={{ display: "grid", placeItems: "center", height: "100%" }}><Loader2 className="animate-spin" size={32} color="#fff" /></div>}
        <div ref={pagesRef} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          {doc && Array.from({ length: doc.numPages }, (_, index) => <canvas key={index} style={{ background: "#fff", boxShadow: "0 8px 30px #0006", maxWidth: "none" }} />)}
        </div>
      </div>
    </div>
  )
}
