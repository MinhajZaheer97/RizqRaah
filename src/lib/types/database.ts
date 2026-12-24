export type UserRole = "public" | "donor" | "ngo" | "rider" | "admin";

export type FoodCategory = "Cooked" | "Bakery" | "Dry" | "Ration";
export type StorageType = "Hot" | "Packed" | "Dry";
export type PickupMode = "self" | "rider";

export type DonationStatus =
  | "listed"
  | "partially_matched"
  | "matched"
  | "in_progress"
  | "delivered"
  | "expired"
  | "cancelled";

export type DispatchStatus =
  | "matched"
  | "accepted"
  | "picked_up"
  | "delivered"
  | "rejected"
  | "timed_out"
  | "cancelled";

export interface Profile {
  id: string;
  full_name: string;
  org_name: string | null;
  role: Exclude<UserRole, "public">;
  phone: string | null;
  area: string;
  lat: number;
  lng: number;
  verified: boolean;
  created_at: string;
}

export interface NgoProfile {
  profile_id: string;
  total_capacity: number;
  remaining_capacity: number;
  accepted_categories: FoodCategory[];
  open_until_hour: number;
  night_pickup_ok: boolean;
  active: boolean;
}

export interface Donation {
  id: string;
  donor_id: string;
  title: string;
  description: string | null;
  category: FoodCategory;
  storage_type: StorageType;
  packaging_count: number;
  servings_total: number;
  servings_remaining: number;
  area: string;
  lat: number;
  lng: number;
  photo_url: string | null;
  expires_at: string;
  hygiene_notes: string | null;
  ai_assisted: boolean;
  status: DonationStatus;
  created_at: string;
}

export interface SafetyNotes {
  containers_covered: boolean;
  fresh_smell: boolean;
  safe_temperature: boolean;
  checked_at: string;
}

export interface Dispatch {
  id: string;
  donation_id: string;
  ngo_id: string;
  rider_id: string | null;
  assigned_servings: number;
  pickup_mode: PickupMode | null;
  match_score: number;
  match_reason: string;
  safety_checked: boolean;
  safety_notes: SafetyNotes | null;
  pickup_qr_token: string;
  pickup_otp: string;
  dropoff_qr_token: string;
  dropoff_otp: string;
  status: DispatchStatus;
  matched_at: string;
  accepted_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  expires_at: string;
}

export interface PublicDispatchViewRow {
  dispatch_id: string;
  donation_id: string;
  donation_title: string;
  category: FoodCategory;
  servings_total: number;
  assigned_servings: number;
  donor_org_name: string;
  donor_area: string;
  donor_lat: number;
  donor_lng: number;
  ngo_id: string;
  ngo_org_name: string;
  ngo_area: string;
  ngo_lat: number;
  ngo_lng: number;
  ngo_verified: boolean;
  match_score: number;
  match_reason: string;
  pickup_mode: PickupMode | null;
  status: DispatchStatus;
  matched_at: string;
  accepted_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  expires_at: string;
}

export interface ImpactLog {
  id: string;
  dispatch_id: string;
  donor_id: string;
  ngo_id: string;
  meals_delivered: number;
  rescue_minutes: number;
  certificate_code: string;
  created_at: string;
}
