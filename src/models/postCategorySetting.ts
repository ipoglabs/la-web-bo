/**
 * Mirrors la-web's models/PostCategorySetting.ts (collection `postcategorysettings`).
 *
 * Per country: whether la-web is open there, and which categories and
 * subcategories it shows (everywhere: landing page, search, listings, alerts,
 * posting). Set here (Countries & Categories), read by la-web's lib/visibleCategories.ts.
 * One document per country (ISO code, upper case):
 *   hidden            true = la-web closed in this country (visitors get the
 *                     country picker; ads and accounts are kept)
 *   categories        category ids shown (la-web config/categories)
 *   offSubcategories  "<categoryId>/<subcategoryId>" switched off in a shown category
 *   maxDrafts         unfinished-ad drafts one account may keep in this country
 *                     (la-web Review page → "Save as draft"); 0 turns drafts off.
 *                     Unset = la-web's default (lib/drafts.ts: SG 1, IN 2, GB 3).
 * No document = the country's enabledCategories in la-web's config, all
 * subcategories open, country open. Existing ads are kept either way.
 */

import mongoose, { Schema, type Model } from "mongoose";

export interface IPostCategorySetting {
  country: string;
  hidden: boolean;
  categories: string[];
  offSubcategories: string[];
  /** Post drafts one account may keep here (0 = off). Unset = la-web default. */
  maxDrafts?: number;
  updatedBy?: string;
  updatedAt?: Date;
}

const PostCategorySettingSchema = new Schema<IPostCategorySetting>(
  {
    country: { type: String, required: true, unique: true },
    hidden: { type: Boolean, default: false },
    categories: { type: [String], default: [] },
    offSubcategories: { type: [String], default: [] },
    maxDrafts: { type: Number, min: 0 },
    updatedBy: String,
  },
  { timestamps: true, collection: "postcategorysettings" },
);

const PostCategorySetting: Model<IPostCategorySetting> =
  (mongoose.models.PostCategorySetting as Model<IPostCategorySetting>) ||
  mongoose.model<IPostCategorySetting>("PostCategorySetting", PostCategorySettingSchema);

export default PostCategorySetting;
