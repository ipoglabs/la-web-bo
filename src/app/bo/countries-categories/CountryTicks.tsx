"use client"

// Tick the countries la-web is open in. An unticked country is closed on
// la-web: its visitors get the country picker (offering only open countries)
// and no new ads can be posted there. Its ads and accounts are kept.
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { saveCountriesShown } from "@/app/bo/actions/postCategories"

export default function CountryTicks({
  countries,
  initialOpen,
  canEdit,
}: {
  countries: { code: string; name: string }[]
  initialOpen: string[]
  canEdit: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(() => new Set(initialOpen))
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const dirty = countries.some((c) => open.has(c.code) !== initialOpen.includes(c.code))
  const closing = countries.filter((c) => !open.has(c.code) && initialOpen.includes(c.code))

  const save = () =>
    start(async () => {
      const res = await saveCountriesShown([...open])
      setMsg(res.ok ? { ok: true, text: "Saved. la-web follows within a minute." } : { ok: false, text: res.error })
      if (res.ok) router.refresh()
    })

  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm space-y-2">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="text-sm font-semibold">la-web is open in</span>
        {countries.map((c) => (
          <label key={c.code} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-slate-900"
              checked={open.has(c.code)}
              disabled={!canEdit || pending}
              onChange={(e) => {
                const next = new Set(open)
                if (e.target.checked) next.add(c.code)
                else next.delete(c.code)
                setOpen(next)
                setMsg(null)
              }}
            />
            <span className={open.has(c.code) ? "" : "text-muted-foreground line-through"}>{c.name}</span>
          </label>
        ))}
        {canEdit && (
          <button
            type="button"
            onClick={save}
            disabled={!dirty || pending || open.size === 0}
            className="ml-auto rounded-md bg-slate-900 px-4 py-1.5 text-sm text-white disabled:opacity-40"
          >
            {pending ? "Saving…" : "Save countries"}
          </button>
        )}
      </div>
      {open.size === 0 && <p className="text-sm text-red-600">Keep at least one country open.</p>}
      {dirty && closing.length > 0 && (
        <p className="text-sm text-amber-700">
          Saving closes la-web in {closing.map((c) => c.name).join(", ")}: visitors there get the country picker and
          can&apos;t post. Their ads and accounts are kept and come back when you tick it again.
        </p>
      )}
      {msg && <p className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>}
    </div>
  )
}
