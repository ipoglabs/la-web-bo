"use client"

// How many unfinished-ad drafts one account may keep, per country (la-web
// Review page → "Save as draft"). Blank = la-web's own default; 0 = drafts off.
// A draft is deleted 30 days after its last save.
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { saveDraftLimit } from "@/app/bo/actions/postCategories"

type Row = { code: string; name: string; saved?: number; fallback?: number }

function LimitRow({ row, ceiling, canEdit }: { row: Row; ceiling: number; canEdit: boolean }) {
  const router = useRouter()
  const initial = row.saved === undefined ? "" : String(row.saved)
  const [value, setValue] = useState(initial)
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const dirty = value.trim() !== initial

  const save = () =>
    start(async () => {
      const trimmed = value.trim()
      const res = await saveDraftLimit(row.code, trimmed === "" ? null : Number(trimmed))
      setMsg(res.ok ? { ok: true, text: "Saved." } : { ok: false, text: res.error })
      if (res.ok) router.refresh()
    })

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="w-32 text-sm">{row.name}</span>
      <input
        type="number"
        min={0}
        max={ceiling}
        step={1}
        inputMode="numeric"
        value={value}
        placeholder={row.fallback === undefined ? "default" : `default (${row.fallback})`}
        disabled={!canEdit || pending}
        onChange={(e) => {
          setValue(e.target.value)
          setMsg(null)
        }}
        className="w-36 rounded-md border px-2 py-1 text-sm"
        aria-label={`Drafts per account in ${row.name}`}
      />
      {canEdit && (
        <button
          type="button"
          onClick={save}
          disabled={!dirty || pending}
          className="rounded-md bg-slate-900 px-3 py-1 text-sm text-white disabled:opacity-40"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      )}
      {msg && <span className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</span>}
    </div>
  )
}

export default function DraftLimits({ rows, ceiling, canEdit }: { rows: Row[]; ceiling: number; canEdit: boolean }) {
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm space-y-3">
      <div>
        <h2 className="text-sm font-semibold">Drafts per account</h2>
        <p className="text-sm text-muted-foreground">
          How many unfinished ads one account can keep in each country (0 turns drafts off, up to {ceiling}). Leave blank
          to use la-web&apos;s default. Each draft is deleted 30 days after it was last saved. Applies at once.
        </p>
      </div>
      {rows.map((r) => (
        <LimitRow key={r.code} row={r} ceiling={ceiling} canEdit={canEdit} />
      ))}
    </div>
  )
}
