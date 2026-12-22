"use server";

import connectDB from "@/lib/db";
import { requireAdmin, logAdminAction } from "@/lib/adminGuard";
import { getCountryConfig, getCountryCategoryState, subKey } from "@/lib/countryConfig";
import PostCategorySetting from "@/models/postCategorySetting";
import { reportError } from "@/lib/errorReport";

type ActionResult = { ok: true } | { ok: false; error: string };

/** Saves which categories and subcategories la-web shows in one country.
 *  Super Admins and Admins only. Ids are checked against la-web's config. */
export async function savePostCategories(
  countryCode: string,
  categories: string[],
  offSubcategories: string[],
): Promise<ActionResult> {
  const guard = await requireAdmin("postforms.manage");
  if (!guard.ok) return guard;

  try {
    const config = await getCountryConfig();
    const country = config.countries.find((c) => c.code === countryCode);
    if (!country) return { ok: false, error: "Unknown country." };

    const catIds = new Set(config.categories.map((c) => c.id));
    const subIds = new Set(config.categories.flatMap((c) => c.subcategories.map((s) => subKey(c.id, s.id))));
    if (!Array.isArray(categories) || !Array.isArray(offSubcategories)) return { ok: false, error: "Invalid selection." };
    const cats = [...new Set(categories)].filter((id) => catIds.has(id));
    const offs = [...new Set(offSubcategories)].filter((k) => subIds.has(k));
    if (cats.length !== new Set(categories).size || offs.length !== new Set(offSubcategories).size) {
      return { ok: false, error: "Some categories aren't in la-web any more. Reload the page and try again." };
    }

    const before = await getCountryCategoryState(country);
    await connectDB();
    await PostCategorySetting.updateOne(
      { country: country.code },
      { $set: { categories: cats, offSubcategories: offs, updatedBy: guard.admin.email }, $setOnInsert: { hidden: false } },
      { upsert: true },
    );

    // Record what changed in plain words.
    const label = (id: string) => config.categories.find((c) => c.id === id)?.label ?? id;
    const subLabel = (k: string) => {
      const [c, s] = k.split("/");
      const cat = config.categories.find((x) => x.id === c);
      return `${cat?.label ?? c} › ${cat?.subcategories.find((x) => x.id === s)?.label ?? s}`;
    };
    const diff = (a: string[], b: string[]) => a.filter((x) => !b.includes(x));
    await logAdminAction(guard.admin, {
      action: "postcategories.update",
      targetType: "country",
      targetId: country.code,
      targetLabel: `${country.name}: categories shown on la-web`,
      meta: {
        categoriesShown: diff(cats, before.categories).map(label),
        categoriesHidden: diff(before.categories, cats).map(label),
        subcategoriesOff: diff(offs, before.offSubcategories).map(subLabel),
        subcategoriesOn: diff(before.offSubcategories, offs).map(subLabel),
      },
    });
    return { ok: true };
  } catch (err) {
    await reportError(err, { where: "action:savePostCategories", extra: { countryCode } });
    return { ok: false, error: "Couldn't save. Try again." };
  }
}

/** Sets how many unfinished-ad drafts one account may keep in a country
 *  (0 turns drafts off; null goes back to la-web's default). Super Admins and
 *  Admins only. la-web reads it fresh, so it applies at once. */
export async function saveDraftLimit(countryCode: string, limit: number | null): Promise<ActionResult> {
  const guard = await requireAdmin("postforms.manage");
  if (!guard.ok) return guard;

  try {
    const config = await getCountryConfig();
    const country = config.countries.find((c) => c.code === countryCode);
    if (!country) return { ok: false, error: "Unknown country." };
    const ceiling = config.maxDraftsCeiling ?? 20;
    if (limit !== null && (!Number.isInteger(limit) || limit < 0 || limit > ceiling)) {
      return { ok: false, error: `Enter a whole number from 0 to ${ceiling}.` };
    }

    const before = await getCountryCategoryState(country);
    await connectDB();
    await PostCategorySetting.updateOne(
      { country: country.code },
      {
        $set: { updatedBy: guard.admin.email, ...(limit !== null ? { maxDrafts: limit } : {}) },
        ...(limit === null ? { $unset: { maxDrafts: 1 } } : {}),
        $setOnInsert: { hidden: false, categories: country.defaultCategories, offSubcategories: [] },
      },
      { upsert: true },
    );

    const label = (n?: number) => (n === undefined ? `default (${country.defaultMaxDrafts ?? "?"})` : n === 0 ? "off" : String(n));
    await logAdminAction(guard.admin, {
      action: "drafts.limit",
      targetType: "country",
      targetLabel: `${country.name}: drafts ${label(before.maxDrafts)} → ${label(limit ?? undefined)}`,
      meta: { country: country.code, from: before.maxDrafts ?? null, to: limit },
    });
    return { ok: true };
  } catch (err) {
    await reportError(err, { where: "action:saveDraftLimit", extra: { countryCode } });
    return { ok: false, error: "Couldn't save. Try again." };
  }
}

/** Opens or closes la-web in each country. Super Admins and Admins only; at
 *  least one country must stay open. */
export async function saveCountriesShown(shown: string[]): Promise<ActionResult> {
  const guard = await requireAdmin("postforms.manage");
  if (!guard.ok) return guard;

  try {
    const config = await getCountryConfig();
    if (!Array.isArray(shown)) return { ok: false, error: "Invalid selection." };
    const open = new Set(shown.filter((c) => config.countries.some((x) => x.code === c)));
    if (open.size === 0) return { ok: false, error: "Keep at least one country open, or la-web has nowhere to send visitors." };

    const changes: { name: string; open: boolean }[] = [];
    await connectDB();
    for (const country of config.countries) {
      const before = await getCountryCategoryState(country);
      const hidden = !open.has(country.code);
      if (before.hidden === hidden) continue;
      // A country saved for the first time keeps la-web's default categories.
      await PostCategorySetting.updateOne(
        { country: country.code },
        {
          $set: { hidden, updatedBy: guard.admin.email },
          $setOnInsert: { categories: country.defaultCategories, offSubcategories: [] },
        },
        { upsert: true },
      );
      changes.push({ name: country.name, open: !hidden });
    }
    if (changes.length) {
      await logAdminAction(guard.admin, {
        action: "countries.update",
        targetType: "none",
        targetLabel: changes.map((c) => `${c.name} ${c.open ? "opened" : "closed"}`).join(", "),
        meta: { opened: changes.filter((c) => c.open).map((c) => c.name), closed: changes.filter((c) => !c.open).map((c) => c.name) },
      });
    }
    return { ok: true };
  } catch (err) {
    await reportError(err, { where: "action:saveCountriesShown" });
    return { ok: false, error: "Couldn't save. Try again." };
  }
}
