import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  type BloodComponent,
  type BloodGroup,
  type BloodInventoryItem,
  type Organization,
  type Profile,
  type RaktSetuSnapshot,
  type SosRequest,
} from '@/types/raktsetu';

function minutesAgo(mins: number): string {
  return new Date(Date.now() - mins * 60 * 1000).toISOString();
}

function daysFromToday(days: number): string {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export const DEMO_PROFILES: Record<'super_admin' | 'blood_bank' | 'doctor', Profile> = {
  super_admin: {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@raktsetu.gov.in',
    full_name: 'Dr. Arvind Mehta (State Blood Transfusion Council)',
    role: 'super_admin',
    organization_id: null,
    phone: '+91 20 2600 1001',
    created_at: minutesAgo(1440),
  },
  blood_bank: {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'dispatch@kembloodbank.org',
    full_name: 'Priya Nair (Senior Blood Bank Officer)',
    role: 'blood_bank',
    organization_id: '11111111-1111-4111-8111-111111111101',
    phone: '+91 20 2612 5600',
    created_at: minutesAgo(1440),
  },
  doctor: {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'ananya.deshmukh@citygeneral.in',
    full_name: 'Dr. Ananya Deshmukh (ER Trauma Lead)',
    role: 'doctor',
    organization_id: '22222222-2222-4222-8222-222222222201',
    phone: '+91 20 2610 9045',
    created_at: minutesAgo(1440),
  },
};

export function createSeedSnapshot(): RaktSetuSnapshot {
  const organizations: Organization[] = [
    {
      id: '11111111-1111-4111-8111-111111111101',
      name: 'KEM Regional Blood Bank',
      type: 'blood_bank',
      license_number: 'MH-BB-2024-1042',
      verification_status: 'approved',
      rejection_reason: null,
      reviewed_by: DEMO_PROFILES.super_admin.id,
      reviewed_at: minutesAgo(7200),
      contact_phone: '+91 20 2612 5600',
      contact_email: 'dispatch@kembloodbank.org',
      address: '489 Sardar Moodliar Road, Rasta Peth, Pune 411011',
      city: 'Pune',
      latitude: 18.5204,
      longitude: 73.8685,
      operating_hours: '24x7 Emergency',
      last_verified_at: minutesAgo(18),
      created_at: minutesAgo(10080),
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      name: 'Indian Red Cross Central Blood Centre',
      type: 'blood_bank',
      license_number: 'MH-BB-2024-0881',
      verification_status: 'approved',
      rejection_reason: null,
      reviewed_by: DEMO_PROFILES.super_admin.id,
      reviewed_at: minutesAgo(7200),
      contact_phone: '+91 20 2636 1122',
      contact_email: 'sos@redcrosspune.org',
      address: '593 Mahatma Gandhi Road, Camp, Pune 411001',
      city: 'Pune',
      latitude: 18.5158,
      longitude: 73.8791,
      operating_hours: '24x7 Emergency',
      last_verified_at: minutesAgo(42),
      created_at: minutesAgo(10080),
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      name: 'Sahyadri Trauma & Blood Services',
      type: 'blood_bank',
      license_number: 'MH-BB-2023-2190',
      verification_status: 'approved',
      rejection_reason: null,
      reviewed_by: DEMO_PROFILES.super_admin.id,
      reviewed_at: minutesAgo(7200),
      contact_phone: '+91 20 6721 5000',
      contact_email: 'bloodbank@sahyadrihealth.in',
      address: 'Plot 30-C, Karve Road, Deccan Gymkhana, Pune 411004',
      city: 'Pune',
      latitude: 18.5109,
      longitude: 73.8358,
      operating_hours: '24x7 Emergency',
      last_verified_at: minutesAgo(135),
      created_at: minutesAgo(10080),
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      name: 'Lifeline Metro Blood Bank',
      type: 'blood_bank',
      license_number: 'MH-BB-2025-3314',
      verification_status: 'approved',
      rejection_reason: null,
      reviewed_by: DEMO_PROFILES.super_admin.id,
      reviewed_at: minutesAgo(7200),
      contact_phone: '+91 20 2553 7788',
      contact_email: 'alerts@lifelinemetro.org',
      address: '1425 Shivajinagar, Fergusson College Road, Pune 411005',
      city: 'Pune',
      latitude: 18.5275,
      longitude: 73.8419,
      operating_hours: '24x7 Emergency',
      last_verified_at: minutesAgo(12),
      created_at: minutesAgo(10080),
    },
    {
      id: '11111111-1111-4111-8111-111111111105',
      name: 'Deenanath Emergency Transfusion Hub',
      type: 'blood_bank',
      license_number: 'MH-BB-2024-4410',
      verification_status: 'approved',
      rejection_reason: null,
      reviewed_by: DEMO_PROFILES.super_admin.id,
      reviewed_at: minutesAgo(7200),
      contact_phone: '+91 20 4015 1000',
      contact_email: 'transfusion@dmhospital.org',
      address: 'Near Mhatre Bridge, Erandwane, Pune 411004',
      city: 'Pune',
      latitude: 18.5018,
      longitude: 73.8325,
      operating_hours: '24x7 Emergency',
      last_verified_at: minutesAgo(190),
      created_at: minutesAgo(10080),
    },
    {
      id: '22222222-2222-4222-8222-222222222201',
      name: 'City General Emergency Hospital',
      type: 'hospital',
      license_number: 'MH-HSP-2024-7701',
      verification_status: 'approved',
      rejection_reason: null,
      reviewed_by: DEMO_PROFILES.super_admin.id,
      reviewed_at: minutesAgo(7200),
      contact_phone: '+91 20 2610 9000',
      contact_email: 'er-desk@citygeneral.in',
      address: '212 Station Road, Near Sassoon Chowk, Pune 411001',
      city: 'Pune',
      latitude: 18.5256,
      longitude: 73.8732,
      operating_hours: '24x7 Trauma & ICU',
      last_verified_at: null,
      created_at: minutesAgo(10080),
    },
    {
      id: '22222222-2222-4222-8222-222222222202',
      name: 'St. Jude Cardiac & Trauma Institute',
      type: 'hospital',
      license_number: 'MH-HSP-2025-9104',
      verification_status: 'approved',
      rejection_reason: null,
      reviewed_by: DEMO_PROFILES.super_admin.id,
      reviewed_at: minutesAgo(7200),
      contact_phone: '+91 20 2565 4400',
      contact_email: 'icu@stjudetrauma.org',
      address: '88 Senapati Bapat Road, Shivajinagar, Pune 411016',
      city: 'Pune',
      latitude: 18.5322,
      longitude: 73.8295,
      operating_hours: '24x7 Cardiac ICU',
      last_verified_at: null,
      created_at: minutesAgo(10080),
    },
    {
      id: '33333333-3333-4333-8333-333333333301',
      name: 'Navjeevan Community Blood Bank',
      type: 'blood_bank',
      license_number: 'MH-BB-2026-5598',
      verification_status: 'pending',
      rejection_reason: null,
      reviewed_by: null,
      reviewed_at: null,
      contact_phone: '+91 20 2448 3311',
      contact_email: 'admin@navjeevanblood.org',
      address: '74 Tilak Road, Sadashiv Peth, Pune 411030',
      city: 'Pune',
      latitude: 18.5082,
      longitude: 73.8489,
      operating_hours: '24x7 Emergency',
      last_verified_at: null,
      created_at: minutesAgo(55),
    },
    {
      id: '33333333-3333-4333-8333-333333333302',
      name: 'Noble Multi-Specialty Trauma Center',
      type: 'hospital',
      license_number: 'MH-HSP-2026-4120',
      verification_status: 'pending',
      rejection_reason: null,
      reviewed_by: null,
      reviewed_at: null,
      contact_phone: '+91 20 6628 5000',
      contact_email: 'director@noblehospitals.in',
      address: '153 Magarpatta Road, Hadapsar, Pune 411013',
      city: 'Pune',
      latitude: 18.5048,
      longitude: 73.9271,
      operating_hours: '24x7 Trauma & Surgery',
      last_verified_at: null,
      created_at: minutesAgo(35),
    },
  ];

  const approvedBanks = organizations.filter(
    (org) => org.type === 'blood_bank' && org.verification_status === 'approved'
  );

  const inventory: BloodInventoryItem[] = [];

  approvedBanks.forEach((bank, bIdx) => {
    BLOOD_GROUPS.forEach((bg: BloodGroup, gIdx) => {
      BLOOD_COMPONENTS.forEach((comp: BloodComponent, cIdx) => {
        let units = ((bIdx * 5 + gIdx * 2 + cIdx) % 18) + 6;
        if ((bg === 'AB-' || bg === 'O-') && comp === 'Platelets') {
          units = ((bIdx + cIdx) % 4) + 1;
        } else if (bg.endsWith('-')) {
          units = ((bIdx * 3 + gIdx + cIdx) % 7) + 3;
        } else if (comp === 'Platelets') {
          units = ((bIdx * 2 + gIdx) % 9) + 3;
        }

        // Ensure KEM Regional Blood Bank has plenty of O- PRBC and B+ Platelets for immediate demo testing
        if (bIdx === 0 && bg === 'O-' && comp === 'PRBC') units = 8;
        if (bIdx === 0 && bg === 'B+' && comp === 'Platelets') units = 7;

        let expiryDays = 20;
        if (comp === 'Platelets') expiryDays = ((bIdx + gIdx) % 4) + 2;
        else if (comp === 'Whole Blood') expiryDays = ((bIdx * 3 + gIdx) % 20) + 10;
        else if (comp === 'PRBC') expiryDays = ((bIdx * 4 + gIdx) % 28) + 12;
        else expiryDays = ((bIdx * 15 + gIdx * 7) % 180) + 60;

        inventory.push({
          id: `inv-${bIdx + 1}-${gIdx + 1}-${cIdx + 1}`,
          blood_bank_id: bank.id,
          blood_group: bg,
          component: comp,
          units_available: units,
          units_reserved: 0,
          nearest_expiry_date: daysFromToday(expiryDays),
          updated_at: bank.last_verified_at ?? minutesAgo(30),
        });
      });
    });
  });

  const sosRequests: SosRequest[] = [
    {
      id: '44444444-4444-4444-8444-444444444401',
      hospital_id: '22222222-2222-4222-8222-222222222201',
      requested_by: DEMO_PROFILES.doctor.id,
      doctor_name: 'Dr. Ananya Deshmukh',
      blood_group: 'O-',
      component: 'PRBC',
      units_needed: 3,
      urgency: 'Critical',
      hospital_name: 'City General Emergency Hospital',
      hospital_address: '212 Station Road, Near Sassoon Chowk, Pune 411001',
      hospital_latitude: 18.5256,
      hospital_longitude: 73.8732,
      patient_note: 'Trauma Bay 2 — RTA active hemorrhage, urgent crossmatch',
      status: 'Pending',
      accepted_by_bank_id: null,
      accepted_at: null,
      reservation_expires_at: null,
      created_at: minutesAgo(6),
    },
    {
      id: '44444444-4444-4444-8444-444444444402',
      hospital_id: '22222222-2222-4222-8222-222222222202',
      requested_by: null,
      doctor_name: 'Dr. Rohan Kulkarni',
      blood_group: 'B+',
      component: 'Platelets',
      units_needed: 4,
      urgency: 'Urgent',
      hospital_name: 'St. Jude Cardiac & Trauma Institute',
      hospital_address: '88 Senapati Bapat Road, Shivajinagar, Pune 411016',
      hospital_latitude: 18.5322,
      hospital_longitude: 73.8295,
      patient_note: 'Post-CABG thrombocytopenia in Cardiac ICU Bed 7',
      status: 'Pending',
      accepted_by_bank_id: null,
      accepted_at: null,
      reservation_expires_at: null,
      created_at: minutesAgo(19),
    },
  ];

  return {
    organizations,
    inventory,
    sosRequests,
    reservations: [],
  };
}
