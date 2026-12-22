// src/models/post.ts
//
// Mirrors la-web's real `posts` collection schema exactly (same MongoDB
// database) — this used to be a bo-only guess with an invented
// reported/reports[]/reportedAt/reportedBy moderation shape that never
// existed in the real documents (real ad reports live in the separate
// AdReport collection, @/models/adReport). Keep this in sync with la-web's
// src/models/post.ts if that schema changes.
import mongoose, {
  Schema,
  models,
  model,
  type HydratedDocument,
  type Model,
} from "mongoose";

export interface IPost {
  name: string;
  description: string;
  images: string[];
  category: string;
  subcategory: string;

  /** Market this post belongs to (lowercase ISO code, e.g. "in" | "gb" | "sg"). */
  country?: string;

  ownerId?: mongoose.Types.ObjectId;
  adsId?: string;

  status?: "pending" | "active" | "rejected" | "off" | "expired" | "closed" | "deleted";
  rejectionReason?: string;
  /** Set by la-web once the seller is emailed about the current rejection. */
  rejectionEmailSentAt?: Date;
  /** Set by la-web once the seller is emailed that the approved ad is live. */
  liveEmailSentAt?: Date;
  expiresAt?: Date | null;
  lastBumpedAt?: Date;
  deletedAt?: Date;

  location?: {
    address?: string;
    lat?: number;
    lng?: number;
  };

  seller_info: {
    name: string;
    /** Either phone or email may be empty (la-web needs at least one). */
    phone: string;
    email: string;
    /** Seller chose to show the number to buyers (la-web: GET /api/ads/[id]/phone). */
    showPhone?: boolean;
    /** Up to 2 more people buyers can reach; shown only when their showPhone is on. */
    extraContacts?: { name: string; phone: string; showPhone?: boolean }[];
  };

  /** ===== Property / Rental / Commercial ===== */
  propertyType?: string;
  beds?: number;
  baths?: number;
  rentPrice?: number;
  salePrice?: number;
  deposit?: number;
  facilities?: string[];
  amenities?: string[];
  occupancy?: string;
  gender_pref?: string;

  builtup_area?: number;
  carpet_area?: number;
  floor?: number;
  totalFloors?: number;
  furnishing?: string;
  washrooms?: number;
  pantry?: string;
  parkingSpaces?: number;
  maintenance?: number;
  available_from?: string;
  leaseTerm?: number;
  powerBackup?: string;

  holidayType?: string;
  guests?: number;
  house_rules?: string[];
  rateNightly?: number;
  rateWeekly?: number;
  rateMonthly?: number;

  type?: string;
  rent?: number;
  preferred_tenants?: string;
  rules?: string[];

  plot_area?: number;
  negotiable?: string;
  ownership?: string;
  age?: string;

  /** Search constraints (Wanted posts) */
  minBudget?: number;
  maxBudget?: number;
  minArea?: number;
  preferred_locations?: string[];

  /** ===== Jobs ===== */
  company?: string;
  clientName?: string;
  jobType?: string;
  workMode?: string;
  salary?: number;
  hourlyRate?: number;
  stipendType?: string;
  stipendAmount?: number;
  startDate?: string;
  endDate?: string;
  duration?: string;
  contractDuration?: string;
  workingHours?: string;
  deadline?: string;
  applyLink?: string;
  projectType?: string;
  budgetType?: string;
  budgetAmount?: number;
  experience?: string;
  skills?: string[];
  benefits?: string[];
  shifts?: string[];
  candidateName?: string;

  /** ===== Vehicles ===== */
  make?: string;
  model?: string;
  year?: number;
  kms?: number;
  fuelType?: string;
  transmission?: string;
  bodyType?: string;
  color?: string;
  condition?: string;
  ownerType?: string;
  registrationNumber?: string;
  insuranceValidTill?: string;
  serviceHistory?: string;
  features?: string[];
  engineCapacity?: number;
  seatingCapacity?: number;

  /** ===== Pets ===== */
  petName?: string;
  petType?: string;
  breed?: string;
  ageText?: string;
  gender?: string;
  vaccination?: string;
  size?: string;
  wantedPetType?: string;
  breedPreference?: string;
  agePreference?: string;
  genderPreference?: string;
  sizePreference?: string;
  budget?: number;
  accessoryName?: string;
  partsCategory?: string;
  reportType?: string;
  lastSeenLocation?: string;
  lfDate?: string;
  serviceType?: string;
  serviceProviderName?: string;
  availability?: string;

  /** ===== Services ===== */
  educationType?: string;
  subject?: string;
  mode?: string;
  qualification?: string;
  price?: number;

  cuisineType?: string;
  dietaryOptions?: string[];
  deliveryAvailable?: string;

  providerName?: string;
  consultationMode?: string;

  rateType?: string;

  destination?: string;
  packageDetails?: string;
  agencyName?: string;
  durationText?: string;

  level?: string;

  urgency?: string;

  /** Category-specific form values (make, brand, …) — mirrors la-web's Post. */
  attributes?: Record<string, unknown>;

  /** ===== Moderation ===== */
  isSuspended?: boolean;
  suspendedAt?: Date;
  suspendedBy?: mongoose.Types.ObjectId;
  /** Status the ad had when an admin suspended it; unsuspending restores it. */
  statusBeforeSuspend?: string;
  /** Set when the ad was taken offline because its owner's account was
   *  suspended; unsuspending the account puts these ads back live. */
  pausedForOwnerSuspension?: boolean;
  /** Staff froze the ad (status "off"): la-web shows the seller "Frozen" and
   *  won't let them resume it. Approving or rejecting it clears this. */
  frozenByStaff?: boolean;
  /** Set by la-web once the seller has been emailed "listing removed" for the current suspension. */
  suspensionEmailSentAt?: Date;

  /** Real page-view counter — incremented on each listing-detail page load. */
  viewCount?: number;

  createdAt?: Date;
  updatedAt?: Date;
}

export type IPostDoc = HydratedDocument<IPost>;

const PostSchema = new Schema<IPost>(
  {
    name: { type: String, required: true },
    description: { type: String, required: true },
    images: { type: [String], default: [] },
    category: { type: String, required: true, index: true },
    subcategory: { type: String, required: true, index: true },
    country: { type: String, lowercase: true, trim: true, index: true },

    ownerId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    adsId: { type: String, unique: true, index: true },
    status: {
      type: String,
      enum: ["pending", "active", "rejected", "off", "expired", "closed", "deleted"],
      default: "pending",
      index: true,
    },
    rejectionReason: { type: String },
    rejectionEmailSentAt: { type: Date },
    liveEmailSentAt: { type: Date },
    expiresAt: { type: Date, index: true },
    lastBumpedAt: { type: Date, index: true },
    deletedAt: { type: Date, index: true },
    viewCount: { type: Number, default: 0 },

    location: {
      address: { type: String },
      lat: Number,
      lng: Number,
    },

    seller_info: {
      name: { type: String, required: true },
      // Either may be empty (a seller with only one verified channel); la-web's
      // addPost / updatePost require at least one. Mirrors la-web's models/post.ts.
      phone: { type: String, default: "" },
      email: { type: String, default: "", lowercase: true, trim: true, index: true },
      showPhone: { type: Boolean, default: false },
      extraContacts: {
        type: [
          {
            _id: false,
            name: { type: String, trim: true },
            phone: { type: String, trim: true },
            showPhone: { type: Boolean, default: false },
          },
        ],
        default: undefined,
      },
    },

    propertyType: String,
    beds: Number,
    baths: Number,
    rentPrice: Number,
    salePrice: Number,
    deposit: Number,
    facilities: { type: [String], default: [] },
    amenities: { type: [String], default: [] },
    occupancy: String,
    gender_pref: String,

    builtup_area: Number,
    carpet_area: Number,
    floor: Number,
    totalFloors: Number,
    furnishing: String,
    washrooms: Number,
    pantry: String,
    parkingSpaces: Number,
    maintenance: Number,
    available_from: String,
    leaseTerm: Number,
    powerBackup: String,

    holidayType: String,
    guests: Number,
    house_rules: { type: [String], default: [] },
    rateNightly: Number,
    rateWeekly: Number,
    rateMonthly: Number,

    type: String,
    rent: Number,
    preferred_tenants: String,
    rules: { type: [String], default: [] },

    plot_area: Number,
    negotiable: String,
    ownership: String,
    age: String,

    minBudget: Number,
    maxBudget: Number,
    minArea: Number,
    preferred_locations: { type: [String], default: [] },

    company: String,
    clientName: String,
    jobType: String,
    workMode: String,
    salary: Number,
    hourlyRate: Number,
    stipendType: String,
    stipendAmount: Number,
    startDate: String,
    endDate: String,
    duration: String,
    contractDuration: String,
    workingHours: String,
    deadline: String,
    applyLink: String,
    projectType: String,
    budgetType: String,
    budgetAmount: Number,
    experience: String,
    skills: { type: [String], default: [] },
    benefits: { type: [String], default: [] },
    shifts: { type: [String], default: [] },

    candidateName: String,

    make: String,
    model: String,
    year: Number,
    kms: Number,
    fuelType: String,
    transmission: String,
    bodyType: String,
    color: String,
    condition: String,
    ownerType: String,
    registrationNumber: String,
    insuranceValidTill: String,
    serviceHistory: String,
    features: { type: [String], default: [] },
    engineCapacity: Number,
    seatingCapacity: Number,

    petName: String,
    petType: String,
    breed: String,
    ageText: String,
    gender: String,
    vaccination: String,
    size: String,
    wantedPetType: String,
    breedPreference: String,
    agePreference: String,
    genderPreference: String,
    sizePreference: String,
    budget: Number,
    accessoryName: String,
    partsCategory: String,
    reportType: String,
    lastSeenLocation: String,
    lfDate: String,
    serviceType: String,
    serviceProviderName: String,
    availability: String,

    educationType: String,
    subject: String,
    mode: String,
    qualification: String,
    price: Number,

    cuisineType: String,
    dietaryOptions: { type: [String], default: [] },
    deliveryAvailable: String,

    providerName: String,
    consultationMode: String,

    rateType: String,

    destination: String,
    packageDetails: String,
    agencyName: String,
    durationText: String,

    level: String,

    urgency: String,

    attributes: { type: Schema.Types.Mixed },

    /* Moderation — real ad reports live on the separate AdReport collection
       (@/models/adReport), not embedded here. */

    isSuspended: {
      type: Boolean,
      default: false,
      index: true,
    },

    suspendedAt: Date,

    suspendedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    statusBeforeSuspend: String,
    pausedForOwnerSuspension: Boolean,
    frozenByStaff: Boolean,
    suspensionEmailSentAt: Date,
  },
  { timestamps: true }
);

PostSchema.index({ ownerId: 1, updatedAt: -1 });
PostSchema.index({ status: 1, country: 1, category: 1, createdAt: -1 });
PostSchema.index({ status: 1, lastBumpedAt: -1, createdAt: -1 });

const Post: Model<IPost> =
  (models.Post as Model<IPost>) || model<IPost>("Post", PostSchema);

export type PostModel = typeof Post;
export type { IPost as PostDTO };

export default Post;
