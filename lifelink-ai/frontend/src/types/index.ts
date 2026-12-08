export type UserRole =
  | 'donor'
  | 'patient'
  | 'hospital'
  | 'blood_bank'
  | 'organizer'
  | 'admin'
  | 'volunteer'
  | 'transport';
export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type ComponentCode = 'WHOLE_BLOOD' | 'PRBC' | 'PLATELETS' | 'FFP';
export type UrgencyLevel = 'Critical' | 'High' | 'Moderate' | 'Planned';

export interface DemoAccount {
  profile_id: string;
  email: string;
  full_name: string;
  role: UserRole;
  dev_jwt: string;
}

export interface AuthSession {
  profile_id: string;
  email: string;
  full_name: string;
  role: UserRole;
  token?: string;
  isDemo?: boolean;
}

export interface DonorMatchSummary {
  match_id: string;
  donor_id: string;
  donor_label: string;
  contact_phone: string | null;
  blood_group: BloodGroup;
  match_score: number;
  distance_km: number;
  consent_status: 'pending' | 'accepted' | 'declined' | 'expired';
  explanation: {
    reasons?: string[];
    disclaimer?: string;
  };
}

export interface BloodRequestItem {
  id: string;
  patient_name: string;
  blood_group: BloodGroup;
  component_code: ComponentCode;
  units_needed: number;
  urgency: UrgencyLevel;
  status: string;
  hospital_name: string;
  district: string;
  latitude: number;
  longitude: number;
  is_sos: boolean;
  required_by: string;
  created_at: string;
  matches: DonorMatchSummary[];
}

export interface NearbyBloodBank {
  id: string;
  name: string;
  license_number: string;
  district: string;
  address: string;
  latitude: number;
  longitude: number;
  phone: string;
  distance_km: number;
  last_verified_at: string | null;
  total_available_units: number;
  inventory: {
    id: string;
    blood_group: BloodGroup;
    component_code: ComponentCode;
    units_available: number;
    units_quarantined: number;
    units_reserved: number;
    expiry_date: string;
  }[];
}

export interface DonationCampItem {
  id: string;
  title: string;
  description: string | null;
  district: string;
  venue_address: string;
  latitude: number;
  longitude: number;
  start_time: string;
  end_time: string;
  capacity: number;
  booked_count: number;
  slots: string[];
  status: string;
}

export interface NotificationItem {
  id: string;
  channel: string;
  category: string;
  title: string;
  body: string;
  is_read: boolean;
  sent_at: string;
}

export interface FraudAlertItem {
  id: string;
  request_id: string;
  patient_name: string;
  blood_group: string;
  hospital_name: string;
  risk_score: number;
  reason_codes: string[];
  review_status: 'pending_review' | 'cleared_genuine' | 'confirmed_fraud';
  review_notes: string | null;
  created_at: string;
}

export interface DemandForecastResponse {
  district: string;
  blood_group: string;
  horizon: string;
  is_synthetic_baseline: boolean;
  dataset_notice: string;
  total_predicted_units: number;
  current_available_units: number;
  shortage_risk: 'High' | 'Moderate' | 'Low';
  camp_recommendation: string;
  daily_series: { date: string; predicted_units: number }[];
  model_benchmarks: {
    model: string;
    mae: number;
    rmse: number;
    mape_pct: number;
    r2: number;
  }[];
}
