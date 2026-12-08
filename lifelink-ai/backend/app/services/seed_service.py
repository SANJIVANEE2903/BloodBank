from datetime import date, datetime, timedelta
from sqlalchemy.orm import Session
from app.models.entities import (
    BloodBank,
    BloodComponent,
    BloodInventory,
    BloodRequest,
    DonationCamp,
    DonorProfile,
    Hospital,
    ImpactBadge,
    Profile,
    TransportPartner,
    UserRole,
    VolunteerProfile,
    VolunteerTask,
)


def seed_initial_data(db: Session) -> None:
    if db.query(BloodComponent).count() == 0:
        components = [
            BloodComponent(id='comp-wb', code='WHOLE_BLOOD', name='Whole Blood', shelf_life_days=35, storage_temp='2°C to 6°C'),
            BloodComponent(id='comp-prbc', code='PRBC', name='Packed Red Blood Cells (PRBC)', shelf_life_days=42, storage_temp='2°C to 6°C'),
            BloodComponent(id='comp-plt', code='PLATELETS', name='Platelet Concentrate', shelf_life_days=5, storage_temp='20°C to 24°C'),
            BloodComponent(id='comp-ffp', code='FFP', name='Fresh Frozen Plasma (FFP)', shelf_life_days=365, storage_temp='-18°C or colder'),
        ]
        db.add_all(components)
        db.flush()

    if db.query(Profile).count() == 0:
        demo_accounts = [
            ('demo-donor-1', 'donor@lifelink.demo', 'Aarav Deshmukh', 'donor', '+91 98220 11101'),
            ('demo-donor-2', 'donor2@lifelink.demo', 'Sneha Joshi', 'donor', '+91 98220 11102'),
            ('demo-patient-1', 'patient@lifelink.demo', 'Rohan Kulkarni', 'patient', '+91 98220 22201'),
            ('demo-hospital-1', 'hospital@lifelink.demo', 'Dr. Ananya Sharma (City General)', 'hospital', '+91 20 2610 9000'),
            ('demo-bank-1', 'bank@lifelink.demo', 'Priya Nair (KEM Blood Bank)', 'blood_bank', '+91 20 2612 5600'),
            ('demo-org-1', 'organizer@lifelink.demo', 'Vikram Patil (Youth Red Cross)', 'organizer', '+91 98220 44401'),
            ('demo-admin-1', 'admin@lifelink.demo', 'Dr. Arvind Mehta (SBTC Admin)', 'admin', '+91 20 2600 1001'),
        ]

        for pid, email, name, role, phone in demo_accounts:
            db.add(Profile(id=pid, email=email, full_name=name, phone=phone, city='Pune', district='Pune', email_verified=True))
            db.add(UserRole(profile_id=pid, role=role, is_active=True))

        db.add_all(
            [
                DonorProfile(
                    id='donor-prof-1',
                    profile_id='demo-donor-1',
                    blood_group='O-',
                    last_donation_date=date.today() - timedelta(days=120),
                    is_available=True,
                    medical_eligibility_confirmed=True,
                    qr_token='LLAI-DONOR-O-NEG-001',
                    total_donations=6,
                    points=600,
                    response_rate=0.95,
                    preferred_channel='all',
                    latitude=18.5210,
                    longitude=73.8690,
                ),
                DonorProfile(
                    id='donor-prof-2',
                    profile_id='demo-donor-2',
                    blood_group='B+',
                    last_donation_date=date.today() - timedelta(days=140),
                    is_available=True,
                    medical_eligibility_confirmed=False,
                    qr_token='LLAI-DONOR-B-POS-002',
                    total_donations=3,
                    points=300,
                    response_rate=0.88,
                    preferred_channel='in_app',
                    latitude=18.5290,
                    longitude=73.8440,
                ),
            ]
        )

    if db.query(Hospital).count() == 0:
        hospitals = [
            Hospital(
                id='hosp-1',
                admin_profile_id='demo-hospital-1',
                name='City General Trauma Hospital',
                license_number='MH-HSP-2026-101',
                verification_status='verified',
                district='Pune',
                address='212 Station Road, Sassoon Chowk, Pune',
                latitude=18.5256,
                longitude=73.8732,
                phone='+91 20 2610 9000',
            ),
            Hospital(
                id='hosp-2',
                name='St. Jude Cardiac & Emergency Institute',
                license_number='MH-HSP-2026-204',
                verification_status='verified',
                district='Pune',
                address='88 Senapati Bapat Road, Shivajinagar, Pune',
                latitude=18.5322,
                longitude=73.8295,
                phone='+91 20 2565 4400',
            ),
            Hospital(
                id='hosp-3',
                name='Sahyadri Neuro & ICU Center',
                license_number='MH-HSP-2026-309',
                verification_status='pending',
                district='Pune',
                address='Plot 30-C, Karve Road, Deccan, Pune',
                latitude=18.5109,
                longitude=73.8358,
                phone='+91 20 6721 5000',
            ),
        ]
        db.add_all(hospitals)

    if db.query(BloodBank).count() == 0:
        banks = [
            BloodBank(
                id='bank-1',
                manager_profile_id='demo-bank-1',
                name='KEM Regional Blood Bank',
                license_number='MH-BB-2026-1042',
                verification_status='verified',
                district='Pune',
                address='489 Sardar Moodliar Road, Rasta Peth, Pune',
                latitude=18.5204,
                longitude=73.8685,
                phone='+91 20 2612 5600',
                last_verified_at=datetime.utcnow() - timedelta(minutes=15),
            ),
            BloodBank(
                id='bank-2',
                name='Red Cross Central Blood Centre',
                license_number='MH-BB-2026-0881',
                verification_status='verified',
                district='Pune',
                address='593 MG Road, Camp, Pune',
                latitude=18.5158,
                longitude=73.8791,
                phone='+91 20 2636 1122',
                last_verified_at=datetime.utcnow() - timedelta(minutes=40),
            ),
            BloodBank(
                id='bank-3',
                name='Navjeevan Community Blood Bank',
                license_number='MH-BB-2026-5598',
                verification_status='pending',
                district='Pune',
                address='74 Tilak Road, Sadashiv Peth, Pune',
                latitude=18.5082,
                longitude=73.8489,
                phone='+91 20 2448 3311',
            ),
        ]
        db.add_all(banks)
        db.flush()

        groups = ['O-', 'O+', 'A+', 'B+', 'AB+', 'A-', 'B-', 'AB-']
        comp_ids = [('comp-prbc', 25), ('comp-plt', 4), ('comp-wb', 18), ('comp-ffp', 120)]
        for b_idx, bank in enumerate(banks[:2]):
            for g_idx, bg in enumerate(groups):
                for c_id, exp_days in comp_ids:
                    units = max(1, (14 - g_idx + b_idx * 2) if not bg.endswith('-') else (5 - (g_idx % 3)))
                    db.add(
                        BloodInventory(
                            blood_bank_id=bank.id,
                            component_id=c_id,
                            blood_group=bg,
                            units_available=units,
                            units_quarantined=2 if g_idx % 2 == 0 else 0,
                            units_reserved=0,
                            collection_date=date.today() - timedelta(days=2),
                            expiry_date=date.today() + timedelta(days=exp_days),
                        )
                    )

    if db.query(BloodRequest).count() == 0:
        db.add(
            BloodRequest(
                id='req-demo-1',
                requester_profile_id='demo-hospital-1',
                hospital_id='hosp-1',
                component_id='comp-prbc',
                patient_name='Emergency Trauma Case #T-204',
                blood_group='O-',
                units_needed=2,
                urgency='Critical',
                status='Verified',
                required_by=datetime.utcnow() + timedelta(hours=2),
                hospital_name='City General Trauma Hospital',
                district='Pune',
                latitude=18.5256,
                longitude=73.8732,
                is_sos=True,
                notes='RTA active bleed, crossmatch pending at blood bank.',
            )
        )

    if db.query(DonationCamp).count() == 0:
        db.add(
            DonationCamp(
                id='camp-demo-1',
                organizer_profile_id='demo-org-1',
                partner_bank_id='bank-1',
                title='Pune Mega Monsoon LifeLink Blood Drive',
                description='Community blood donation camp organized with KEM Regional Blood Bank.',
                district='Pune',
                venue_address='Fergusson College Main Hall, Shivajinagar, Pune',
                latitude=18.5236,
                longitude=73.8389,
                start_time=datetime.utcnow() + timedelta(days=3, hours=2),
                end_time=datetime.utcnow() + timedelta(days=3, hours=8),
                capacity=150,
                status='published',
            )
        )

    # Idempotent seed for Volunteer & Transport Partner roles + initial advanced module records
    if not db.query(Profile).filter(Profile.id == 'demo-volunteer-1').first():
        db.add(Profile(id='demo-volunteer-1', email='volunteer@lifelink.demo', full_name='Meera Kulkarni (Volunteer)', phone='+91 98220 55501', city='Pune', district='Pune', email_verified=True))
        db.add(UserRole(profile_id='demo-volunteer-1', role='volunteer', is_active=True))
        db.add(VolunteerProfile(id='vol-prof-1', profile_id='demo-volunteer-1', skills=['First Aid', 'Camp Coordination', 'Donor Outreach'], district='Pune', availability_status='available', verified_hours=18.5, tasks_completed=4))

    if not db.query(Profile).filter(Profile.id == 'demo-transport-1').first():
        db.add(Profile(id='demo-transport-1', email='transport@lifelink.demo', full_name='Suresh Pawar (MedExpress Cold-Chain)', phone='+91 98220 66601', city='Pune', district='Pune', email_verified=True))
        db.add(UserRole(profile_id='demo-transport-1', role='transport', is_active=True))
        db.add(TransportPartner(id='trans-1', profile_id='demo-transport-1', organization_name='MedExpress Cold-Chain Logistics', vehicle_number='MH-12-EM-4090', license_number='MH-TRN-2026-001', cold_chain_capable=True, verification_status='verified', district='Pune', phone='+91 98220 66601'))

    if db.query(VolunteerTask).count() == 0:
        db.add(
            VolunteerTask(
                id='vtask-demo-1',
                title='Camp Registration & Hydration Desk Support',
                description='Assist incoming donors with QR check-in and post-donation refreshment monitoring.',
                task_type='camp_support',
                district='Pune',
                camp_id='camp-demo-1',
                created_by='demo-org-1',
                status='open',
            )
        )

    if db.query(ImpactBadge).count() == 0:
        db.add(
            ImpactBadge(
                id='badge-demo-1',
                profile_id='demo-donor-1',
                badge_code='LIFE_SAVER_5',
                title='5+ Verified Donations',
                description='Completed 5+ medically cleared blood donations within safe cooldown intervals.',
            )
        )

    db.commit()
