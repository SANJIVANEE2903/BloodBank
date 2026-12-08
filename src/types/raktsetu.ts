export const BLOOD_GROUPS = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const BLOOD_COMPONENTS = [
  'Whole Blood',
  'PRBC',
  'Platelets',
  'FFP',
] as const;

export type BloodComponent = (typeof BLOOD_COMPONENTS)[number];

export type UserRole = 'super_admin' | 'blood_bank' | 'doctor';

export type OrganizationType = 'blood_bank' | 'hospital';

export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export type UrgencyLevel = 'Critical' | 'Urgent' | 'Planned';

export type SosStatus = 'Pending' | 'Accepted' | 'Fulfilled' | 'Expired' | 'Cancelled';

export type ReservationStatus = 'Active' | 'Fulfilled' | 'Expired' | 'Released';

export interface Organization {
  id: string;
  name: string;
  type: OrganizationType;
  license_number: string;
  verification_status: VerificationStatus;
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  contact_phone: string;
  contact_email: string | null;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  operating_hours: string;
  last_verified_at: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  organization_id: string | null;
  phone: string | null;
  created_at: string;
}

export interface BloodInventoryItem {
  id: string;
  blood_bank_id: string;
  blood_group: BloodGroup;
  component: BloodComponent;
  units_available: number;
  units_reserved: number;
  nearest_expiry_date: string | null;
  updated_at: string;
}

export interface SosRequest {
  id: string;
  hospital_id: string;
  requested_by: string | null;
  doctor_name: string;
  blood_group: BloodGroup;
  component: BloodComponent;
  units_needed: number;
  urgency: UrgencyLevel;
  hospital_name: string;
  hospital_address: string;
  hospital_latitude: number;
  hospital_longitude: number;
  patient_note: string | null;
  status: SosStatus;
  accepted_by_bank_id: string | null;
  accepted_at: string | null;
  reservation_expires_at: string | null;
  created_at: string;
}

export interface Reservation {
  id: string;
  sos_request_id: string;
  blood_bank_id: string;
  blood_group: BloodGroup;
  component: BloodComponent;
  units_held: number;
  status: ReservationStatus;
  created_at: string;
  expires_at: string;
}

export interface BloodBankWithInventory extends Organization {
  inventory: BloodInventoryItem[];
  distanceKm?: number;
}

export interface SosRequestWithBank extends SosRequest {
  accepted_bank?: Organization | null;
  distanceKm?: number;
}

export interface CreateSosInput {
  hospital_id: string;
  requested_by: string | null;
  doctor_name: string;
  blood_group: BloodGroup;
  component: BloodComponent;
  units_needed: number;
  urgency: UrgencyLevel;
  hospital_name: string;
  hospital_address: string;
  hospital_latitude: number;
  hospital_longitude: number;
  patient_note?: string;
}

export interface RegisterOrganizationInput {
  name: string;
  type: OrganizationType;
  license_number: string;
  contact_phone: string;
  contact_email?: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
}

export interface RaktSetuSnapshot {
  organizations: Organization[];
  inventory: BloodInventoryItem[];
  sosRequests: SosRequest[];
  reservations: Reservation[];
}
