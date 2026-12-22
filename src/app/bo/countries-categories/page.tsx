import Link from "next/link"
import { requireAdminPage } from "@/lib/adminGuard"
import { hasPerm } from "@/lib/adminPermissions"
import { listPostForms } from "@/lib/postForms"
import { liveSubName, loadLiveForm, renderLiveFormHtml } from "@/lib/postFormLive"
import {
  getCountryConfig,
  getCountryCategoryState,
  openCategories,
  type ConfigCategory,
  type CountryConfig,
} from "@/lib/countryConfig"
import { reportError } from "@/lib/errorReport"
import CategoryTicks from "./CategoryTicks"
import CountryTicks from "./CountryTicks"
import DraftLimits from "./DraftLimits"

type Params = { country?: string | string[]; category?: string | string[]; sub?: string | string[] }
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null

// Styles for the live form table, which renderLiveFormHtml returns as HTML.
const LIVE_CSS = `
.pf-live .muted { color: #64748b; font-size: 14px; margin: 0 0 12px; }
.pf-live .wrap { overflow-x: auto; }
.pf-live table { width: 100%; border-collapse: collapse; font-size: 13px; }
.pf-live th, .pf-live td { border: 1px solid #e2e8f0; padding: 6px 10px; text-align: left; vertical-align: top; }
.pf-live th { background: #f8fafc; font-weight: 600; }
.pf-live td.n { color: #64748b; width: 32px; }
.pf-live tr.sec td { background: #f1f5f9; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: .03em; color: #64748b; }
.pf-live td div + div { margin-top: 4px; }
.pf-live code { font-size: 12px; background: #f1f5f9; padding: 1px 4px; border-radius: 4px; }
`

/** Every category, the country's own order first (its la-web defaults), then the rest. */
function orderedFor(config: CountryConfig, defaults: string[]): ConfigCategory[] {
  const byId = new Map(config.categories.map((c) => [c.id, c]))
  return [...new Set([...defaults, ...config.categories.map((c) => c.id)])].map((id) => byId.get(id)!).filter(Boolean)
}

export default async function PostFormsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const admin = await requireAdminPage("postforms.view", "/bo/countries-categories")
  const canEdit = hasPerm(admin.role, "postforms.manage")
  const sp = await searchParams

  let config: CountryConfig
  try {
    config = await getCountryConfig()
  } catch (e) {
    await reportError(e, { where: "page:bo-countries-categories-config", level: "warning" })
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Countries &amp; Categories</h1>
        <p className="text-sm text-muted-foreground">
          Couldn&apos;t read the countries and categories from la-web just now. Reload to try again.
        </p>
      </div>
    )
  }

  const country = config.countries.find((c) => c.code === one(sp.country)) ?? null // null = all countries
  const countryKey = country?.code ?? "all"
  const states = new Map(
    await Promise.all(config.countries.map(async (c) => [c.code, await getCountryCategoryState(c)] as const)),
  )
  // Per country: category label → its open subcategory labels.
  const open = new Map(
    config.countries.map((c) => [
      c.code,
      new Map(openCategories(config, c, states.get(c.code)!).map((k) => [k.label, k.subcategories.map((s) => s.label)])),
    ]),
  )
  const openIn = (category: string, sub: string) =>
    config.countries.filter((c) => !states.get(c.code)!.hidden && open.get(c.code)!.get(category)?.includes(sub))

  // A subcategory picked to see its live form.
  const cat = config.categories.find((c) => c.label === one(sp.category)) ?? null
  const sub = cat?.subcategories.find((s) => s.label === one(sp.sub))?.label ?? null

  const href = (c: string, k?: string, s?: string) => {
    const q = new URLSearchParams({ country: c })
    if (k) q.set("category", k)
    if (k && s) q.set("sub", s)
    return `/bo/countries-categories?${q}`
  }
  const tab = (code: string, label: string, closed = false) => (
    <Link
      key={code}
      href={href(code)}
      className={`px-3 py-1.5 rounded-md text-sm ${countryKey === code ? "bg-slate-900 text-white" : "bg-white border"}`}
    >
      {label}
      {closed && <span className={`ml-1 text-xs ${countryKey === code ? "text-slate-300" : "text-amber-700"}`}>(closed)</span>}
    </Link>
  )

  let body: React.ReactNode
  if (cat && sub) {
    // One subcategory's live form, for the chosen country or every country it's open in.
    const inCountries = country ? [country] : openIn(cat.label, sub)
    const codes = (inCountries.length ? inCountries : config.countries).map((c) => c.code)
    const [live, reviews] = await Promise.all([loadLiveForm(cat.label, sub, codes), listPostForms()])
    const review = reviews.find((d) => d.category === cat.label && d.sub && liveSubName(cat.label, d.sub) === sub)
    const isOpen = country ? openIn(cat.label, sub).some((c) => c.code === country.code) : inCountries.length > 0
    body = (
      <section className="bg-white rounded-xl border shadow p-5 space-y-3">
        <Link href={href(countryKey)} className="text-sm text-blue-600 underline">
          ← Back to {country?.name ?? "all countries"}
        </Link>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">
            {cat.label} › {sub}{" "}
            <span className="font-normal text-muted-foreground">
              · {country ? country.name : inCountries.length ? `open in ${inCountries.map((c) => c.name).join(", ")}` : "all countries"}
            </span>
          </h2>
          {review && (
            // A route handler serves the review as plain HTML: full page load, not <Link>.
            <a href={`/bo/countries-categories/${review.slug}?country=${countryKey}`} className="text-sm text-blue-600 underline">
              Open the full review
            </a>
          )}
        </div>
        {!isOpen && (
          <p className="text-sm text-amber-700">
            Hidden on la-web {country ? `in ${country.name}` : "in every country"}: nobody sees it or can post in it.
          </p>
        )}
        <style>{LIVE_CSS}</style>
        {/* Every value from the database is escaped by renderLiveFormHtml. */}
        <div className="pf-live" dangerouslySetInnerHTML={{ __html: renderLiveFormHtml(live, `${cat.label} › ${sub}`) }} />
      </section>
    )
  } else if (country) {
    const state = states.get(country.code)!
    body = (
      <>
        {state.hidden && (
          <p className="text-sm text-amber-700">
            la-web is closed in {country.name}, so none of this shows until the country is ticked above.
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {state.saved
            ? `Last saved by ${state.updatedBy ?? "unknown"}${state.updatedAt ? ` on ${new Date(state.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}` : ""}.`
            : `Not changed here yet: showing la-web's defaults for ${country.name}.`}{" "}
          Click a subcategory to see its form.
        </p>
        <CategoryTicks
          key={country.code}
          country={{ code: country.code, name: country.name }}
          categories={orderedFor(config, country.defaultCategories)}
          initial={{ categories: state.categories, offSubcategories: state.offSubcategories }}
          defaults={country.defaultCategories}
          canEdit={canEdit}
        />
      </>
    )
  } else {
    // All countries: read only, which countries each subcategory is open in.
    const short = (code: string) => (code === "GB" ? "UK" : code)
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          Where each subcategory shows on la-web. Choose a country above to change it.
        </p>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {config.categories.map((c) => (
            <section key={c.id} className="bg-white rounded-xl border shadow p-5">
              <h2 className="font-semibold mb-2">{c.label}</h2>
              <ul className="space-y-1 text-sm">
                {c.subcategories.map((s) => {
                  const where = openIn(c.label, s.label)
                  return (
                    <li key={s.id} className="flex items-center gap-2">
                      <Link href={href("all", c.label, s.label)} className={where.length ? "hover:underline" : "text-muted-foreground hover:underline"}>
                        {s.label}
                      </Link>
                      <span className="ml-auto flex gap-1">
                        {config.countries.map((x) => (
                          <span
                            key={x.code}
                            title={`${x.name}: ${where.includes(x) ? "open" : "closed"}`}
                            className={`rounded px-1.5 text-xs ${where.includes(x) ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-400 line-through"}`}
                          >
                            {short(x.code)}
                          </span>
                        ))}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      </>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Countries &amp; Categories</h1>
        <p className="text-sm text-muted-foreground">
          What la-web shows: the countries it is open in, and in each country the categories and subcategories on the
          home page, search, listings, alerts and posting. Unticked ones are hidden there; existing ads are kept.
          {!canEdit && " You can look but not change this: Super Admins and Admins only."}
        </p>
      </div>

      <CountryTicks
        countries={config.countries.map((c) => ({ code: c.code, name: c.name }))}
        initialOpen={config.countries.filter((c) => !states.get(c.code)!.hidden).map((c) => c.code)}
        canEdit={canEdit}
      />

      <DraftLimits
        rows={config.countries.map((c) => ({
          code: c.code,
          name: c.name,
          saved: states.get(c.code)!.maxDrafts,
          fallback: c.defaultMaxDrafts,
        }))}
        ceiling={config.maxDraftsCeiling ?? 20}
        canEdit={canEdit}
      />

      <div className="flex flex-wrap gap-2">
        {config.countries.map((c) => tab(c.code, c.name, states.get(c.code)!.hidden))}
        {config.countries.length > 1 && tab("all", "All countries")}
      </div>

      {body}
    </div>
  )
}
