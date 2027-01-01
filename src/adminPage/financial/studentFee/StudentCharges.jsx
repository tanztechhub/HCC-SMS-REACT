import { useState } from "react"
import { toast } from "react-hot-toast"
import { Loader2 } from "lucide-react"
import ReceiptViewModal from "../receipts/ReceiptViewModal"

const API_URL = import.meta.env.VITE_API_URL

const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(amount || 0)

const formatDate = (date) => (date ? new Date(date).toLocaleDateString() : "")

const STATUS_STYLE = {
    outstanding: "bg-yellow-100 text-yellow-800",
    paid: "bg-green-100 text-green-800",
    waived: "bg-gray-200 text-gray-700",
}

export const outstandingChargesTotal = (student) =>
    (student.extraCharges || []).filter((charge) => charge.status === "outstanding").reduce((sum, charge) => sum + charge.amount, 0)

// Extra charges on top of the course fee (e.g. a breakage). Each must be paid (which issues a
// receipt) or waived before the student can graduate or receive their certificate.
export default function StudentCharges({ student, onStudentChange }) {
    const [form, setForm] = useState({ name: "", amount: "", note: "" })
    const [clearing, setClearing] = useState(null) // { charge, mode: "pay" | "waive" }
    const [clearForm, setClearForm] = useState({ paymentMethod: "M-PESA", transactionCode: "", reason: "" })
    const [busy, setBusy] = useState(false)
    const [receipt, setReceipt] = useState(null)

    const userData = JSON.parse(localStorage.getItem("user") || "{}")
    const processedBy = userData.username || userData.email || userData.role || "admin"
    const charges = [...(student.extraCharges || [])].sort((a, b) => new Date(b.chargedAt || 0) - new Date(a.chargedAt || 0))
    const owed = outstandingChargesTotal(student)

    const call = async (path, body) => {
        setBusy(true)
        try {
            const response = await fetch(`${API_URL}/students/${student._id}/charges${path}`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${userData.token}` },
                body: JSON.stringify({ ...body, processedBy }),
            })
            const data = await response.json().catch(() => null)
            if (!response.ok || !data?.success) throw new Error(data?.message || "Something went wrong")
            toast.success(data.message)
            onStudentChange(data.data)
            return data
        } catch (err) {
            toast.error(err.message)
            return null
        } finally {
            setBusy(false)
        }
    }

    const addCharge = async (event) => {
        event.preventDefault()
        if (!form.name.trim()) return toast.error("Give the charge a name")
        if (!(Number(form.amount) > 0)) return toast.error("Enter an amount above zero")
        if (await call("", { name: form.name, amount: Number(form.amount), note: form.note })) setForm({ name: "", amount: "", note: "" })
    }

    const clearCharge = async (event) => {
        event.preventDefault()
        const { charge, mode } = clearing
        const result = mode === "pay"
            ? await call(`/${charge._id}/pay`, { paymentMethod: clearForm.paymentMethod, transactionCode: clearForm.transactionCode })
            : await call(`/${charge._id}/waive`, { reason: clearForm.reason })
        if (result) {
            setClearing(null)
            setClearForm({ paymentMethod: "M-PESA", transactionCode: "", reason: "" })
            if (result.receipt) setReceipt(result.receipt)
        }
    }

    const needsCode = ["M-PESA", "BANK", "CHEQUE"].includes(clearForm.paymentMethod)

    return (
        <div className="border-t border-gray-200 pt-3">
            <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold text-gray-700">Extra Charges</h4>
                {owed > 0 && <span className="text-xs font-semibold text-yellow-800">Owed: {formatCurrency(owed)}</span>}
            </div>
            <p className="text-xs text-gray-500 mb-2">
                Charges on top of the course fee, e.g. a breakage. Each must be paid or waived before the student can graduate or get their certificate.
            </p>

            {charges.length > 0 ? (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1 mb-3">
                    {charges.map((charge) => (
                        <div key={charge._id} className="rounded-md border border-gray-200 bg-white p-2.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold text-gray-800">{charge.name}</span>
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold">{formatCurrency(charge.amount)}</span>
                                    <span className={`px-2 py-0.5 rounded-full font-medium capitalize ${STATUS_STYLE[charge.status] || ""}`}>{charge.status}</span>
                                </div>
                            </div>
                            <p className="mt-1 text-gray-500">
                                Charged {formatDate(charge.chargedAt)}{charge.chargedBy ? ` by ${charge.chargedBy}` : ""}{charge.note ? ` · ${charge.note}` : ""}
                            </p>
                            {charge.status === "paid" && (
                                <p className="text-gray-500">Paid {formatDate(charge.clearedAt)} · {charge.paymentMethod}{charge.transactionCode ? ` ${charge.transactionCode}` : ""}{charge.clearedBy ? ` · by ${charge.clearedBy}` : ""}</p>
                            )}
                            {charge.status === "waived" && (
                                <p className="text-gray-500">Waived {formatDate(charge.clearedAt)}{charge.clearedBy ? ` by ${charge.clearedBy}` : ""}: {charge.waiverReason}</p>
                            )}
                            {charge.status === "outstanding" && clearing?.charge._id !== charge._id && (
                                <div className="mt-2 flex gap-2">
                                    <button type="button" disabled={busy} onClick={() => setClearing({ charge, mode: "pay" })}
                                        className="px-2.5 py-1 rounded-md bg-orange-600 text-white font-medium hover:bg-orange-700 disabled:opacity-50 cursor-pointer">Record payment</button>
                                    <button type="button" disabled={busy} onClick={() => setClearing({ charge, mode: "waive" })}
                                        className="px-2.5 py-1 rounded-md border border-gray-300 bg-white font-medium hover:bg-gray-50 disabled:opacity-50 cursor-pointer">Waive</button>
                                </div>
                            )}
                            {clearing?.charge._id === charge._id && (
                                <form onSubmit={clearCharge} className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {clearing.mode === "pay" ? (
                                        <>
                                            <select value={clearForm.paymentMethod} onChange={(e) => setClearForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                                                className="border-2 border-gray-300 rounded-md p-1.5 focus:outline-none focus:border-orange-400">
                                                {["M-PESA", "BANK", "CHEQUE", "CASH", "OTHER"].map((method) => <option key={method}>{method}</option>)}
                                            </select>
                                            <input value={clearForm.transactionCode} onChange={(e) => setClearForm((f) => ({ ...f, transactionCode: e.target.value }))}
                                                placeholder={needsCode ? "Transaction code" : "Transaction code (optional)"} required={needsCode}
                                                className="border-2 border-gray-300 rounded-md p-1.5 focus:outline-none focus:border-orange-400" />
                                        </>
                                    ) : (
                                        <input value={clearForm.reason} onChange={(e) => setClearForm((f) => ({ ...f, reason: e.target.value }))} required
                                            placeholder="Reason for waiving, e.g. charged by mistake"
                                            className="sm:col-span-2 border-2 border-gray-300 rounded-md p-1.5 focus:outline-none focus:border-orange-400" />
                                    )}
                                    <div className="flex gap-2">
                                        <button disabled={busy} className="flex-1 flex items-center justify-center gap-1 rounded-md bg-orange-600 text-white font-medium py-1.5 hover:bg-orange-700 disabled:opacity-50 cursor-pointer">
                                            {busy && <Loader2 className="h-3 w-3 animate-spin" />}{clearing.mode === "pay" ? `Paid ${formatCurrency(charge.amount)}` : "Waive"}
                                        </button>
                                        <button type="button" onClick={() => setClearing(null)} className="px-2 rounded-md border border-gray-300 bg-white cursor-pointer">Cancel</button>
                                    </div>
                                </form>
                            )}
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-xs text-gray-500 mb-3">No extra charges.</p>
            )}

            <form onSubmit={addCharge} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Charge name, e.g. Broken glass"
                    className="col-span-2 sm:col-span-1 border-2 border-gray-300 rounded-md p-2 text-sm focus:outline-none focus:border-orange-400" />
                <input type="number" min="1" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} placeholder="Amount"
                    className="border-2 border-gray-300 rounded-md p-2 text-sm focus:outline-none focus:border-orange-400" />
                <input value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="Note (optional)"
                    className="border-2 border-gray-300 rounded-md p-2 text-sm focus:outline-none focus:border-orange-400" />
                <button disabled={busy} className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 bg-orange-600 text-white rounded-md py-2 text-sm font-medium hover:bg-orange-700 disabled:opacity-50 cursor-pointer">
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}Add charge
                </button>
            </form>

            {receipt && <ReceiptViewModal receipt={receipt} onClose={() => setReceipt(null)} />}
        </div>
    )
}
