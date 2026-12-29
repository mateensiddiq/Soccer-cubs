import type { Audience } from "@/lib/audience";

export type PricingMode = "monthly" | "sessions";

export type Location = {
  id: string;
  name: string;
  address: string | null;
  contact_name: string | null;
  class_day: string | null;
  active: boolean;
  display_order: number;
  pricing_mode: PricingMode;
  monthly_price_cents: number | null;
  stripe_price_id: string | null;
  full_year_price_cents: number | null;
  full_year_stripe_price_id: string | null;
  first_billing_date: string | null;
  created_at: string;
};

export type Session = {
  id: string;
  location_id: string;
  name: string;
  start_date: string;
  end_date: string;
  class_count: number;
  price_cents: number;
  stripe_price_id: string | null;
  display_order: number;
  active: boolean;
  created_at: string;
};

export type ClassGroup = {
  id: string;
  location_id: string;
  label: string;
  age_range: string | null;
  time_range: string | null;
  display_order: number;
  active: boolean;
  created_at: string;
};

export type Enrollment = {
  id: string;
  location_id: string;
  session_id: string | null;
  is_full_year: boolean;
  class_group_id: string | null;
  child_name: string;
  child_dob: string;
  child_address: string | null;
  child_city: string | null;
  child_state: string | null;
  child_zip: string | null;
  notes: string | null;
  parent_name: string;
  parent_email: string;
  parent_phone: string | null;
  parent2_name: string | null;
  parent2_phone: string | null;
  emergency1_name: string;
  emergency1_phone: string;
  emergency2_name: string | null;
  emergency2_phone: string | null;
  allergies: string | null;
  emergency_care_ok_at: string | null;
  activity_ok_at: string | null;
  photos_families: boolean | null;
  photos_public: boolean | null;
  referred_by: string | null;
  source: string | null;
  terms_agreed_at: string | null;
  terms_version: string | null;
  terms_wording: string | null;
  answers_requested_at: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  status: "pending" | "active" | "canceled" | "past_due";
  paused_until: string | null;
  cancel_at: string | null;
  canceled_at: string | null;
  created_at: string;
};

export type InquiryType = "contact" | "birthday";

export type Inquiry = {
  id: string;
  type: InquiryType;
  name: string;
  email: string;
  phone: string | null;
  event_date: string | null;
  message: string | null;
  created_at: string;
};

export type Alert = {
  id: string;
  enrollment_id: string;
  kind: "canceled" | "paused" | "payment_failed";
  effective_at: string | null;
  stripe_event_id: string | null;
  handled_at: string | null;
  created_at: string;
};

export type EmailTemplate = {
  id: string;
  name: string;
  greeting: string;
  sign_off: string;
  subject: string;
  guidance: string;
  example: string;
  show_skill_block: boolean;
  created_at: string;
};

export type ParentEmail = {
  id: string;
  status: "draft" | "sending" | "sent";
  template_id: string | null;
  audience: Audience;
  note: string;
  subject: string;
  body: string;
  photos: string[];
  html: string | null;
  send_error: string | null;
  created_at: string;
  updated_at: string;
  sent_at: string | null;
};

export type EmailRecipient = {
  id: string;
  email_id: string;
  address: string;
  parent_name: string;
  school: string;
  status: "queued" | "failed" | "sent" | "delivered" | "bounced" | "complained";
  batch_key: string | null;
  updated_at: string;
};
