"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"

const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(amount || 0)

const formatDate = (date) => (date ? new Date(date).toLocaleDateString() : "—")

const STATUS_STYLE = {
    outstanding: "bg-yellow-100 text-yellow-800",
    paid: "bg-green-100 text-green-800",
    waived: "bg-gray-200 text-gray-700",
}

const Stat = ({ label, tally, tone, hint }) => (
    <div className={`rounded-md border px-4 py-3 ${tone || "border-gray-200"}`}>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-lg font-bold text-gray-900">{formatCurrency(tally.total)}</p>
        <p className="text-xs text-gray-400 mt-0.5">{tally.count} charge{tally.count === 1 ? "" : "s"}{hint ? ` · ${hint}` : ""}</p>
    </div>
)

// Extra charges (breakages and the like) on top of course fees: what is still owed now, and
// what was raised, paid and waived in the period.
export default function ExtraChargesSection({ charges }) {
    const [expanded, setExpanded] = useState(true)
    if (!charges) return null
    const { outstanding, raisedInPeriod, paidInPeriod, waivedInPeriod, details } = charges

    return (
        <div className="bg-white rounded-lg shadow-md p-4">
            <div className="flex items-baseline justify-between mb-1">
                <h2 className="text-lg font-semibold">Extra Charges</h2>
                <p className="text-xs text-gray-400">Breakages and other charges on top of course fees</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 mb-4">
                <Stat label="Outstanding Now" tally={outstanding} tone="border-2 border-yellow-200 bg-yellow-50"
                    hint={`${outstanding.students} student${outstanding.students === 1 ? "" : "s"}`} />
                <Stat label="Raised This Period" tally={raisedInPeriod} />
                <Stat label="Paid This Period" tally={paidInPeriod} hint="in revenue" />
                <Stat label="Waived This Period" tally={waivedInPeriod} />
            </div>

            <button type="button" onClick={() => setExpanded((v) => !v)}
                className="w-full flex items-center justify-between text-sm font-semibold text-gray-700 py-1 cursor-pointer">
                <span>Charges outstanding, or raised or cleared this period ({details.length})</span>
                <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${expanded ? "rotate-180" : ""}`} />
            </button>
            {expanded && (details.length === 0 ? (
                <p className="text-xs text-gray-500 text-center py-3">No extra charges outstanding or in this period.</p>
            ) : (
                <div className="mt-2 overflow-x-auto max-h-[28rem] overflow-y-auto border border-gray-200 rounded-md">
                    <table className="min-w-full divide-y divide-gray-200 text-sm">
                        <thead className="bg-gray-50 sticky top-0">
                            <tr>
                                {["Charged", "Student", "Charge", "Status", "Cleared", "Amount"].map((heading) => (
                                    <th key={heading} className={`px-3 py-2 text-xs font-medium text-gray-500 uppercase tracking-wider ${heading === "Amount" ? "text-right" : "text-left"}`}>{heading}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-100">
                            {details.map((charge) => (
                                <tr key={charge.id}>
                                    <td className="px-3 py-2 whitespace-nowrap text-gray-500">{formatDate(charge.chargedAt)}</td>
                                    <td className="px-3 py-2 whitespace-nowrap text-gray-700">
                                        {charge.student} <span className="text-gray-400">({charge.admissionNumber}){charge.alumnus ? " · alumnus" : ""}</span>
                                    </td>
                                    <td className="px-3 py-2 text-gray-700">
                                        {charge.name}
                                        {charge.note && <span className="block text-xs text-gray-400">{charge.note}</span>}
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap">
                                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_STYLE[charge.status] || ""}`}>{charge.status}</span>
                                    </td>
                                    <td className="px-3 py-2 text-xs text-gray-500">
                                        {charge.status === "paid" && `${formatDate(charge.clearedAt)} · ${charge.paymentMethod || ""}${charge.transactionCode ? ` ${charge.transactionCode}` : ""}`}
                                        {charge.status === "waived" && `${formatDate(charge.clearedAt)} · ${charge.waiverReason || ""}`}
                                        {charge.status === "outstanding" && "—"}
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap text-right font-semibold text-gray-900">{formatCurrency(charge.amount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ))}
        </div>
    )
}
