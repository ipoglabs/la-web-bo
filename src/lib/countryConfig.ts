// The countries la-web runs in and its categories, read from la-web itself
// (GET /api/country-config, built from its COUNTRY_CONFIGS and CATEGORIES),
// so the back office never keeps its own copy. Which countries are open and
// which categories each shows is saved in `postcategorysettings`
// (models/postCategorySetting.ts) and drives la-web.
//
// LA_WEB_URL picks the site to ask; without it, the live site. The list is
// public, so no secret is needed. Kept for 5 minutes per server instance.
import connectDB from "@/lib/db"
import PostCategorySetting from "@/models/postCategorySetting"

export type ConfigCategory = { id: string; label: string; subcategories: { id: string; label: string }[] }
export type ConfigCountry = {
  code: string
  name: string
  defaultCategories: string[]
  /** Drafts one account may keep here until the back office sets maxDrafts (la-web lib/drafts.ts). */
  defaultMaxDrafts?: number
}
export type CountryConfig = {
  countries: ConfigCountry[]
  categories: ConfigCategory[]
  /** Highest maxDrafts la-web accepts. */
  maxDraftsCeiling?: number
}

const TTL_MS = 5 * 60 * 1000
let cached: { at: number; config: CountryConfig } | null = null

const strings = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === "string")

function isConfig(v: unknown): v is CountryConfig {
  const c = v as CountryConfig
  return (
    Array.isArray(c?.countries) &&
    c.countries.every((x) => typeof x?.code === "string" && typeof x?.name === "string" && strings(x?.defaultCategories)) &&
    Array.isArray(c?.categories) &&
    c.categories.every(
      (k) =>
        typeof k?.id === "string" &&
        typeof k?.label === "string" &&
        Array.isArray(k?.subcategories) &&
        k.subcategories.every((s) => typeof s?.id === "string" && typeof s?.label === "string"),
    )
  )
}

/** Throws if la-web can't be reached or answers with something unexpected. */
export async function getCountryConfig(): Promise<CountryConfig> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.config
  const base = process.env.LA_WEB_URL || "https://www.lokalads.com"
  const res = await fetch(new URL("/api/country-config", base), {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  })
  if (!res.ok) throw new Error(`la-web /api/country-config returned ${res.status}`)
  const config = await res.json()
  if (!isConfig(config)) throw new Error("la-web /api/country-config sent an unexpected shape")
  cached = { at: Date.now(), config }
  return config
}

export const subKey = (categoryId: string, subId: string) => `${categoryId}/${subId}`

/** What's open for new ads in one country: the saved ticks, or la-web's defaults. */
export type CountryCategoryState = {
  /** la-web closed in this country. */
  hidden: boolean
  /** Category ids shown. */
  categories: string[]
  /** subKey()s switched off. */
  offSubcategories: string[]
  /** Draft limit saved for this country; undefined = la-web's default applies. */
  maxDrafts?: number
  /** False until someone saves this country; then la-web's config defaults apply. */
  saved: boolean
  updatedBy?: string
  updatedAt?: string
}

export async function getCountryCategoryState(country: ConfigCountry): Promise<CountryCategoryState> {
  await connectDB()
  const doc = await PostCategorySetting.findOne({ country: country.code }).lean()
  if (!doc) return { hidden: false, categories: country.defaultCategories, offSubcategories: [], saved: false }
  return {
    hidden: doc.hidden === true,
    categories: doc.categories ?? [],
    offSubcategories: doc.offSubcategories ?? [],
    maxDrafts: typeof doc.maxDrafts === "number" ? doc.maxDrafts : undefined,
    saved: true,
    updatedBy: doc.updatedBy,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
  }
}

/** Categories open for new ads in a country, each with its open subcategories,
 *  in the country's config order and then la-web's. Empty categories dropped. */
export function openCategories(config: CountryConfig, country: ConfigCountry, state: CountryCategoryState): ConfigCategory[] {
  const shown = new Set(state.categories)
  const off = new Set(state.offSubcategories)
  const order = [...new Set([...country.defaultCategories, ...config.categories.map((c) => c.id)])]
  const byId = new Map(config.categories.map((c) => [c.id, c]))
  return order
    .map((id) => byId.get(id))
    .filter((c): c is ConfigCategory => Boolean(c && shown.has(c.id)))
    .map((c) => ({ ...c, subcategories: c.subcategories.filter((s) => !off.has(subKey(c.id, s.id))) }))
    .filter((c) => c.subcategories.length > 0)
}
