"use client"

// Tick which categories and subcategories la-web shows in one country (home
// page, search, listings, alerts, posting). Saved to `postcategorysettings`.
// Read-only for anyone without "postforms.manage".
import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { savePostCategories } from "@/app/bo/actions/postCategories"
import type { ConfigCategory } from "@/lib/countryConfig"

const key = (c: string, s: string) => `${c}/${s}`

function Box({
  checked,
  mixed = false,
  disabled,
  onChange,
}: {
  checked: boolean
  mixed?: boolean
  disabled: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <input
      type="checkbox"
      className="size-4 accent-slate-900 shrink-0"
      checked={checked}
      disabled={disabled}
      ref={(el) => {
        if (el) el.indeterminate = mixed
      }}
      onChange={(e) => onChange(e.target.checked)}
    />
  )
}

export default function CategoryTicks({
  country,
  categories,
  initial,
  defaults,
  canEdit,
}: {
  country: { code: string; name: string }
  /** Every la-web category, in this country's order. */
  categories: ConfigCategory[]
  initial: { categories: string[]; offSubcategories: string[] }
  /** la-web's enabledCategories for this country. */
  defaults: string[]
  canEdit: boolean
}) {
  const formHref = (category: string, sub: string) =>
    `/bo/countries-categories?${new URLSearchParams({ country: country.code, category, sub })}`
  const router = useRouter()
  const [shown, setShown] = useState(() => new Set(initial.categories))
  const [off, setOff] = useState(() => new Set(initial.offSubcategories))
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const sig = (s: Set<string>, o: Set<string>) => JSON.stringify([[...s].sort(), [...o].sort()])
  const initialSig = useMemo(() => sig(new Set(initial.categories), new Set(initial.offSubcategories)), [initial])
  const dirty = sig(shown, off) !== initialSig

  const openSubs = (c: ConfigCategory) => (shown.has(c.id) ? c.subcategories.filter((s) => !off.has(key(c.id, s.id))).length : 0)
  const openCats = categories.filter((c) => openSubs(c) > 0).length
  const openTotal = categories.reduce((n, c) => n + openSubs(c), 0)

  const setCategory = (c: ConfigCategory, on: boolean) => {
    const s = new Set(shown)
    const o = new Set(off)
    // Ticking a category opens all its subcategories; unticking hides it.
    for (const sub of c.subcategories) o.delete(key(c.id, sub.id))
    if (on) s.add(c.id)
    else s.delete(c.id)
    setShown(s)
    setOff(o)
    setMsg(null)
  }

  const setSub = (c: ConfigCategory, subId: string, on: boolean) => {
    const s = new Set(shown)
    const o = new Set(off)
    if (on) {
      if (!s.has(c.id)) {
        // Showing a hidden category from one subcategory: open just that one.
        s.add(c.id)
        for (const sub of c.subcategories) o.add(key(c.id, sub.id))
      }
      o.delete(key(c.id, subId))
    } else {
      o.add(key(c.id, subId))
      // Nothing left open: hide the category, so ticking it again opens all.
      if (c.subcategories.every((sub) => o.has(key(c.id, sub.id)))) {
        s.delete(c.id)
        for (const sub of c.subcategories) o.delete(key(c.id, sub.id))
      }
    }
    setShown(s)
    setOff(o)
    setMsg(null)
  }

  const save = () =>
    start(async () => {
      const res = await savePostCategories(country.code, [...shown], [...off])
      setMsg(res.ok ? { ok: true, text: `Saved. la-web shows these in ${country.name} within a minute.` } : { ok: false, text: res.error })
      if (res.ok) router.refresh()
    })

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-xl border bg-white/95 p-3 shadow-sm backdrop-blur">
        <p className="text-sm">
          <b>{openCats}</b> of {categories.length} categories and <b>{openTotal}</b> subcategories shown on la-web in{" "}
          {country.name}.
        </p>
        {canEdit && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="text-sm text-blue-600 underline disabled:opacity-50"
              disabled={pending}
              onClick={() => {
                setShown(new Set(defaults))
                setOff(new Set())
                setMsg(null)
              }}
            >
              Use la-web defaults
            </button>
            {dirty && (
              <button
                type="button"
                className="text-sm text-blue-600 underline disabled:opacity-50"
                disabled={pending}
                onClick={() => {
                  setShown(new Set(initial.categories))
                  setOff(new Set(initial.offSubcategories))
                  setMsg(null)
                }}
              >
                Undo changes
              </button>
            )}
            <button
              type="button"
              onClick={save}
              disabled={!dirty || pending}
              className="rounded-md bg-slate-900 px-4 py-1.5 text-sm text-white disabled:opacity-40"
            >
              {pending ? "Saving…" : "Save"}
            </button>
          </div>
        )}
        {msg && <p className={`w-full text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => {
          const open = openSubs(c)
          const isShown = shown.has(c.id)
          return (
            <section key={c.id} className={`rounded-xl border p-4 shadow ${isShown ? "bg-white" : "bg-slate-50"}`}>
              <label className="flex items-center gap-2 font-semibold">
                <Box
                  checked={open > 0}
                  mixed={open > 0 && open < c.subcategories.length}
                  disabled={!canEdit || pending}
                  onChange={(v) => setCategory(c, v)}
                />
                <span className={isShown ? "" : "text-muted-foreground"}>{c.label}</span>
                <span className="ml-auto text-xs font-normal text-muted-foreground">
                  {isShown ? `${open}/${c.subcategories.length}` : "Hidden"}
                </span>
              </label>
              <ul className="mt-2 space-y-1 pl-6 text-sm">
                {c.subcategories.map((s) => {
                  const on = isShown && !off.has(key(c.id, s.id))
                  return (
                    <li key={s.id} className="flex items-center gap-2">
                      <Box checked={on} disabled={!canEdit || pending} onChange={(v) => setSub(c, s.id, v)} />
                      <a href={formHref(c.label, s.label)} className={on ? "hover:underline" : "text-muted-foreground hover:underline"}>
                        {s.label}
                      </a>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
