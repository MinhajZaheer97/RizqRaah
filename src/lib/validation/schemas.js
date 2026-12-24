import { z } from "zod";

export const foodCategorySchema = z.enum(["Cooked", "Bakery", "Dry", "Ration"], {
  error: "Choose a valid food category.",
});

export const storageTypeSchema = z.enum(["Hot", "Packed", "Dry"], {
  error: "Choose a valid storage type.",
});

export const donationFormSchema = z.object({
  title: z
    .string({ error: "Enter a short batch title." })
    .trim()
    .min(3, { error: "Title must be at least 3 characters." })
    .max(120, { error: "Title must be 120 characters or fewer." }),
  description: z
    .string()
    .trim()
    .max(500, { error: "Description must be 500 characters or fewer." })
    .optional()
    .default(""),
  category: foodCategorySchema,
  storage_type: storageTypeSchema,
  packaging_count: z.coerce
    .number({ error: "Enter a valid container count." })
    .int({ error: "Container count must be a whole number." })
    .min(1, { error: "At least 1 container or box is required." })
    .max(500, { error: "Container count looks too high." }),
  servings_total: z.coerce
    .number({ error: "Enter a valid servings count." })
    .int({ error: "Servings must be a whole number." })
    .min(10, { error: "Minimum donation is 10 servings." })
    .max(5000, { error: "Maximum single batch is 5,000 servings." }),
  area: z
    .string({ error: "Select a Karachi zone." })
    .trim()
    .min(2, { error: "Select a Karachi zone." }),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  expires_at: z
    .string({ error: "Choose a best-before date and time." })
    .refine((val) => !Number.isNaN(new Date(val).getTime()), {
      error: "Choose a valid best-before date and time.",
    })
    .refine((val) => new Date(val).getTime() > Date.now() + 5 * 60 * 1000, {
      error: "Expiry must be at least 5 minutes in the future.",
    }),
  hygiene_notes: z
    .string()
    .trim()
    .max(400, { error: "Notes must be 400 characters or fewer." })
    .optional()
    .default(""),
  ai_assisted: z.boolean().optional().default(false),
});

export const aiAnalyzeRequestSchema = z
  .object({
    text: z.string().trim().max(500).optional(),
    imageBase64: z.string().max(6_500_000).optional(),
    mimeType: z
      .enum(["image/jpeg", "image/png", "image/webp"])
      .optional()
      .default("image/jpeg"),
  })
  .refine((data) => Boolean(data.text?.length) || Boolean(data.imageBase64?.length), {
    error: "Provide a short description or attach a food photo to analyze.",
  });

export const aiAnalyzeResultSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional().default(""),
  category: foodCategorySchema,
  storage_type: storageTypeSchema,
  estimated_servings: z.coerce.number().int().min(10).max(5000),
  packaging_count: z.coerce.number().int().min(1).max(500).default(1),
  expiry_hours_from_now: z.coerce.number().min(0.5).max(48).default(3),
  expiry_risk: z.enum(["low", "medium", "high"]).default("medium"),
  hygiene_notes: z.string().trim().max(400).default("Keep containers sealed and covered."),
  // Optional weather-aware food-safety guard fields (never break main safeParse)
  safety_risk: z
    .preprocess((val) => {
      if (typeof val !== "string") return val;
      const lower = val.trim().toLowerCase();
      return lower === "medium" ? "moderate" : lower;
    }, z.enum(["low", "moderate", "high"]).optional())
    .catch(undefined),
  recommended_max_minutes: z
    .preprocess((val) => {
      if (val === null || val === undefined || val === "") return undefined;
      return val;
    }, z.coerce.number().int().min(0).max(2880).optional())
    .catch(undefined),
  safety_advice: z
    .preprocess((val) => (val === null || val === "" ? undefined : val), z.string().trim().max(280).optional())
    .catch(undefined),
  suitable_for: z
    .preprocess((val) => (val === null || val === "" ? undefined : val), z.enum(["human_consumption", "animal_feed_or_compost"]).optional())
    .catch(undefined),
});

export const ngoCapacitySchema = z.object({
  total_capacity: z.coerce
    .number({ error: "Enter total capacity." })
    .int()
    .min(0)
    .max(5000),
  remaining_capacity: z.coerce
    .number({ error: "Enter remaining capacity." })
    .int()
    .min(0)
    .max(5000),
  accepted_categories: z
    .array(foodCategorySchema)
    .min(1, { error: "Select at least one accepted food category." }),
  open_until_hour: z.coerce.number().int().min(0).max(23),
  night_pickup_ok: z.boolean(),
});

export const safetyCheckSchema = z.object({
  containers_covered: z.literal(true, {
    error: "Confirm containers are sealed and covered.",
  }),
  fresh_smell: z.literal(true, {
    error: "Confirm food smells fresh.",
  }),
  safe_temperature: z.literal(true, {
    error: "Confirm safe holding temperature.",
  }),
});

export const otpVerifySchema = z.object({
  code: z
    .string({ error: "Enter a 4-digit OTP or QR token." })
    .trim()
    .min(4, { error: "Enter at least a 4-digit OTP code." }),
});
