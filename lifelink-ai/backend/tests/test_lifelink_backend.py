import os
from datetime import date, timedelta

os.environ['DATABASE_URL'] = 'sqlite:///./test_lifelink.db'
os.environ['ALLOW_DEV_AUTH_HEADER'] = 'true'

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402
from app.ml.compatibility_rules import get_compatible_donor_groups, is_cooldown_satisfied  # noqa: E402
from app.ml.fraud_detector import fraud_detector  # noqa: E402


def test_component_specific_compatibility_rules():
    # PRBC universal donor is O-
    assert get_compatible_donor_groups('AB+', 'PRBC') == ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']
    assert get_compatible_donor_groups('O-', 'PRBC') == ['O-']
    # FFP universal donor is AB (plasma compatibility is inverse of RBC)
    ffp_o_neg = get_compatible_donor_groups('O-', 'FFP')
    assert 'AB+' in ffp_o_neg and 'AB-' in ffp_o_neg
    assert get_compatible_donor_groups('AB+', 'FFP') == ['AB-', 'AB+']
    # Whole blood strict type-specific
    assert get_compatible_donor_groups('O-', 'WHOLE_BLOOD') == ['O-']

    ok_recent, _ = is_cooldown_satisfied(date.today() - timedelta(days=30), 'PRBC')
    assert ok_recent is False
    ok_plt, _ = is_cooldown_satisfied(date.today() - timedelta(days=20), 'PLATELETS')
    assert ok_plt is True


def test_fraud_detector_never_auto_rejects():
    res = fraud_detector.score_request(
        requests_last_24h=7,
        units_needed=20,
        duplicate_patient_count=2,
        duplicate_doc_hash_count=1,
        hour_burst_count=5,
    )
    assert res['flagged'] is True
    assert res['requires_human_review'] is True
    assert res['auto_rejected'] is False
    assert res['risk_score'] >= 70.0


def test_full_api_workflows_and_rbac():
    if os.path.exists('./test_lifelink.db'):
        os.remove('./test_lifelink.db')

    with TestClient(app) as client:
        # 1. Health
        r_health = client.get('/health')
        assert r_health.status_code == 200
        assert r_health.json()['status'] == 'healthy'

        # 2. Auth enforcement (no headers -> 401, wrong role -> 403)
        assert client.get('/api/v1/admin/overview').status_code == 401
        assert (
            client.get(
                '/api/v1/admin/overview',
                headers={'X-Dev-User-Id': 'demo-patient-1', 'X-Dev-Role': 'patient'},
            ).status_code
            == 403
        )

        # 3. Patient creates Emergency SOS Request
        sos_res = client.post(
            '/api/v1/requests',
            headers={'X-Dev-User-Id': 'demo-patient-1', 'X-Dev-Role': 'patient'},
            json={
                'patient_name': 'Emergency Test Patient',
                'blood_group': 'O-',
                'component_code': 'PRBC',
                'units_needed': 2,
                'urgency': 'Critical',
                'hospital_name': 'City General Trauma Hospital',
                'district': 'Pune',
                'latitude': 18.5256,
                'longitude': 73.8732,
                'is_sos': True,
            },
        )
        assert sos_res.status_code == 200
        req_id = sos_res.json()['id']

        # 4. Hospital runs Smart Donor Matching Engine
        match_res = client.post(
            f'/api/v1/matching/{req_id}/run',
            headers={'X-Dev-User-Id': 'demo-hospital-1', 'X-Dev-Role': 'hospital'},
        )
        assert match_res.status_code == 200
        matches = match_res.json()['matches']
        assert len(matches) >= 1

        # Before consent, contact phone must be masked (None)
        list_before = client.get(
            '/api/v1/requests',
            headers={'X-Dev-User-Id': 'demo-patient-1', 'X-Dev-Role': 'patient'},
        ).json()['requests']
        target_req = next(r for r in list_before if r['id'] == req_id)
        assert target_req['matches'][0]['contact_phone'] is None

        # 5. Donor accepts match -> contact revealed with consent
        match_id = target_req['matches'][0]['match_id']
        resp_res = client.post(
            f'/api/v1/matching/{match_id}/respond',
            headers={'X-Dev-User-Id': 'demo-donor-1', 'X-Dev-Role': 'donor'},
            json={'consent_status': 'accepted'},
        )
        assert resp_res.status_code == 200

        list_after = client.get(
            '/api/v1/requests',
            headers={'X-Dev-User-Id': 'demo-patient-1', 'X-Dev-Role': 'patient'},
        ).json()['requests']
        target_after = next(r for r in list_after if r['id'] == req_id)
        assert target_after['status'] == 'Donor Accepted'
        assert target_after['matches'][0]['contact_phone'] is not None

        # 6. Inventory quarantine workflow (new collection goes to quarantine first)
        q_res = client.post(
            '/api/v1/inventory/movements',
            headers={'X-Dev-User-Id': 'demo-bank-1', 'X-Dev-Role': 'blood_bank'},
            json={
                'blood_bank_id': 'bank-1',
                'component_code': 'PRBC',
                'blood_group': 'O-',
                'movement_type': 'collection_quarantine',
                'units': 3,
                'reason': 'Morning donor collection',
            },
        )
        assert q_res.status_code == 200
        assert q_res.json()['units_quarantined'] >= 3

        # 7. AI Assistant multilingual extraction (English & Marathi)
        ai_en = client.post(
            '/api/v1/assistant/chat',
            json={'message': 'Need 2 units O- PRBC urgently at City General Pune'},
        )
        assert ai_en.status_code == 200
        assert ai_en.json()['extracted']['blood_group'] == 'O-'
        assert ai_en.json()['extracted']['component_code'] == 'PRBC'
        assert ai_en.json()['extracted']['units_needed'] == 2

        ai_mr = client.post(
            '/api/v1/assistant/chat',
            json={'message': 'पुणे रुग्णालय येथे तातडीचे 3 युनिट B+ प्लेटलेट्स पाहिजे', 'language': 'mr'},
        )
        assert ai_mr.status_code == 200
        assert ai_mr.json()['extracted']['language'] == 'mr'

        # 8. Demand Forecast & Model Benchmarks
        fc = client.get('/api/v1/analytics/demand/forecast?district=Pune&blood_group=O%2B&horizon=weekly')
        assert fc.status_code == 200
        assert fc.json()['is_synthetic_baseline'] is True
        assert len(fc.json()['model_benchmarks']) == 3

        # 9. Admin Facility Verification & Audit Logs
        ver = client.patch(
            '/api/v1/admin/facilities/hospital/hosp-3/verify',
            headers={'X-Dev-User-Id': 'demo-admin-1', 'X-Dev-Role': 'admin'},
            json={'verification_status': 'verified'},
        )
        assert ver.status_code == 200
        assert ver.json()['verification_status'] == 'verified'

        audits = client.get(
            '/api/v1/admin/audit-logs',
            headers={'X-Dev-User-Id': 'demo-admin-1', 'X-Dev-Role': 'admin'},
        )
        assert audits.status_code == 200
        assert len(audits.json()['audit_logs']) > 0

        # 10. Camp registration, organizer listing & QR check-in + inventory movements history
        book_res = client.post(
            '/api/v1/camps/camp-demo-1/register',
            headers={'X-Dev-User-Id': 'demo-donor-1', 'X-Dev-Role': 'donor'},
            json={'time_slot': '09:00-11:00'},
        )
        assert book_res.status_code == 200
        qr_code = book_res.json()['qr_attendance_code']

        regs_res = client.get(
            '/api/v1/camps/camp-demo-1/registrations',
            headers={'X-Dev-User-Id': 'demo-org-1', 'X-Dev-Role': 'organizer'},
        )
        assert regs_res.status_code == 200
        assert any(r['qr_attendance_code'] == qr_code for r in regs_res.json()['registrations'])

        checkin_res = client.post(
            '/api/v1/camps/camp-demo-1/check-in',
            headers={'X-Dev-User-Id': 'demo-org-1', 'X-Dev-Role': 'organizer'},
            json={'qr_attendance_code': qr_code},
        )
        assert checkin_res.status_code == 200
        assert checkin_res.json()['status'] == 'donated'

        moves_res = client.get(
            '/api/v1/inventory/bank-1/movements',
            headers={'X-Dev-User-Id': 'demo-bank-1', 'X-Dev-Role': 'blood_bank'},
        )
        assert moves_res.status_code == 200
        assert len(moves_res.json()['movements']) >= 1


def test_advanced_modules_and_security_fixes():
    with TestClient(app) as client:
        # 1. Public stats & regional coverage intelligence
        stats_res = client.get('/api/v1/public/stats')
        assert stats_res.status_code == 200
        assert 'verified_blood_banks' in stats_res.json()

        reg_res = client.get('/api/v1/analytics/regional-coverage')
        assert reg_res.status_code == 200
        assert len(reg_res.json()['districts']) >= 1

        # 2. LifeLink Command Center RBAC + overview
        assert (
            client.get(
                '/api/v1/command-center/overview',
                headers={'X-Dev-User-Id': 'demo-donor-1', 'X-Dev-Role': 'donor'},
            ).status_code
            == 403
        )
        cc_res = client.get(
            '/api/v1/command-center/overview',
            headers={'X-Dev-User-Id': 'demo-admin-1', 'X-Dev-Role': 'admin'},
        )
        assert cc_res.status_code == 200
        assert 'kpis' in cc_res.json() and 'supply_demand' in cc_res.json()

        # 3. Tenant leak fix: donor cannot see other patients' requests via GET /requests
        donor_reqs = client.get(
            '/api/v1/requests',
            headers={'X-Dev-User-Id': 'demo-donor-1', 'X-Dev-Role': 'donor'},
        )
        assert donor_reqs.status_code == 200
        assert len(donor_reqs.json()['requests']) == 0

        # 4. Blood Transportation Coordination + QR confirmation + Cold Chain
        disp_res = client.post(
            '/api/v1/transport/dispatches',
            headers={'X-Dev-User-Id': 'demo-bank-1', 'X-Dev-Role': 'blood_bank'},
            json={'request_id': 'req-demo-1', 'blood_bank_id': 'bank-1', 'partner_id': 'trans-1'},
        )
        assert disp_res.status_code == 200
        disp_id = disp_res.json()['id']
        qr_code = disp_res.json()['qr_delivery_code']

        temp_res = client.post(
            f'/api/v1/transport/dispatches/{disp_id}/temperature',
            headers={'X-Dev-User-Id': 'demo-transport-1', 'X-Dev-Role': 'transport'},
            json={'temperature_c': 4.1},
        )
        assert temp_res.status_code == 200
        assert temp_res.json()['status'] == 'normal'

        assert (
            client.post(
                f'/api/v1/transport/dispatches/{disp_id}/confirm-qr',
                headers={'X-Dev-User-Id': 'demo-transport-1', 'X-Dev-Role': 'transport'},
                json={'qr_delivery_code': 'WRONG-QR'},
            ).status_code
            == 400
        )
        assert (
            client.post(
                f'/api/v1/transport/dispatches/{disp_id}/confirm-qr',
                headers={'X-Dev-User-Id': 'demo-transport-1', 'X-Dev-Role': 'transport'},
                json={'qr_delivery_code': qr_code},
            ).status_code
            == 200
        )

        # 5. Family Emergency Control Room (consent required)
        circle_res = client.post(
            '/api/v1/family/circles',
            headers={'X-Dev-User-Id': 'demo-patient-1', 'X-Dev-Role': 'patient'},
            json={'name': 'Kulkarni Family Room', 'request_id': 'req-demo-1'},
        )
        assert circle_res.status_code == 200
        circle_id = circle_res.json()['id']

        inv_res = client.post(
            f'/api/v1/family/circles/{circle_id}/invite',
            headers={'X-Dev-User-Id': 'demo-patient-1', 'X-Dev-Role': 'patient'},
            json={'invited_email': 'volunteer@lifelink.demo', 'member_name': 'Meera', 'relationship': 'Sister'},
        )
        assert inv_res.status_code == 200
        member_id = inv_res.json()['member_id']

        consent_res = client.patch(
            f'/api/v1/family/members/{member_id}/consent',
            headers={'X-Dev-User-Id': 'demo-volunteer-1', 'X-Dev-Role': 'volunteer'},
            json={'consent_status': 'accepted'},
        )
        assert consent_res.status_code == 200
        assert consent_res.json()['consent_status'] == 'accepted'

        # 6. Volunteer Network + Impact
        task_res = client.post(
            '/api/v1/volunteers/tasks',
            headers={'X-Dev-User-Id': 'demo-org-1', 'X-Dev-Role': 'organizer'},
            json={'title': 'Emergency Logistics Assist', 'task_type': 'emergency_assist', 'district': 'Pune'},
        )
        assert task_res.status_code == 200
        task_id = task_res.json()['id']

        assert (
            client.post(
                f'/api/v1/volunteers/tasks/{task_id}/claim',
                headers={'X-Dev-User-Id': 'demo-volunteer-1', 'X-Dev-Role': 'volunteer'},
            ).status_code
            == 200
        )
        assert (
            client.post(
                f'/api/v1/volunteers/tasks/{task_id}/complete',
                headers={'X-Dev-User-Id': 'demo-org-1', 'X-Dev-Role': 'organizer'},
                json={'verified_hours': 2.5},
            ).status_code
            == 200
        )

        impact_res = client.get(
            '/api/v1/impact/me',
            headers={'X-Dev-User-Id': 'demo-volunteer-1', 'X-Dev-Role': 'volunteer'},
        )
        assert impact_res.status_code == 200
        assert impact_res.json()['volunteer_tasks_completed'] >= 1
        assert '90-day' in impact_res.json()['medical_safeguard_notice']

        # 7. Intelligent Document Processing (never auto-approved)
        req_p = client.post(
            '/api/v1/requests',
            headers={'X-Dev-User-Id': 'demo-patient-1', 'X-Dev-Role': 'patient'},
            json={
                'patient_name': 'Doc Test Patient',
                'blood_group': 'A+',
                'component_code': 'PRBC',
                'units_needed': 1,
                'urgency': 'High',
                'hospital_name': 'City General Trauma Hospital',
            },
        )
        doc_req_id = req_p.json()['id']
        up_res = client.post(
            f'/api/v1/requests/{doc_req_id}/documents',
            headers={'X-Dev-User-Id': 'demo-patient-1', 'X-Dev-Role': 'patient'},
            files={'file': ('rx.png', b'\x89PNG\r\n\x1a\nfake-image-bytes', 'image/png')},
        )
        assert up_res.status_code == 200
        assert up_res.json()['review_status'] == 'pending_review'
        doc_id = up_res.json()['document_id']

        rev_res = client.patch(
            f'/api/v1/documents/{doc_id}/review',
            headers={'X-Dev-User-Id': 'demo-admin-1', 'X-Dev-Role': 'admin'},
            json={'review_status': 'approved', 'review_notes': 'Verified hospital stamp'},
        )
        assert rev_res.status_code == 200
        assert rev_res.json()['verified'] is True
