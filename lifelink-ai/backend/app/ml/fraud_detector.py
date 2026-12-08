import numpy as np
from sklearn.ensemble import IsolationForest


class FraudDetector:
    def __init__(self) -> None:
        # Train an IsolationForest on representative normal request behavior
        rng = np.random.default_rng(7)
        # Features: [requests_last_24h, units_needed, duplicate_patient_count, duplicate_doc_hash_count, hour_burst_count]
        normal = np.column_stack(
            [
                rng.integers(1, 3, size=250),
                rng.integers(1, 5, size=250),
                np.zeros(250),
                np.zeros(250),
                rng.integers(1, 2, size=250),
            ]
        )
        self.model = IsolationForest(contamination=0.05, random_state=42)
        self.model.fit(normal)

    def score_request(
        self,
        requests_last_24h: int,
        units_needed: int,
        duplicate_patient_count: int,
        duplicate_doc_hash_count: int,
        hour_burst_count: int,
    ) -> dict:
        features = np.array(
            [[requests_last_24h, units_needed, duplicate_patient_count, duplicate_doc_hash_count, hour_burst_count]],
            dtype=float,
        )
        raw_score = float(self.model.decision_function(features)[0])
        ml_anomaly_points = max(0.0, min(45.0, (0.15 - raw_score) * 120.0))

        reasons = []
        rule_points = 0.0

        if requests_last_24h >= 4:
            rule_points += 25.0
            reasons.append(f'High account request frequency ({requests_last_24h} requests in 24h)')
        if duplicate_patient_count >= 1:
            rule_points += 25.0
            reasons.append('Duplicate patient/hospital request pattern detected')
        if duplicate_doc_hash_count >= 1:
            rule_points += 30.0
            reasons.append('Supporting medical document hash already submitted on another request')
        if hour_burst_count >= 3:
            rule_points += 20.0
            reasons.append('Rapid burst of requests within 60 minutes')
        if units_needed >= 15:
            rule_points += 15.0
            reasons.append(f'Unusually large single request volume ({units_needed} units)')

        risk_score = round(min(100.0, ml_anomaly_points + rule_points), 1)
        flagged = risk_score >= 45.0 or len(reasons) > 0

        return {
            'risk_score': risk_score,
            'flagged': flagged,
            'requires_human_review': flagged,
            'auto_rejected': False,  # Safety policy: never auto-reject genuine emergency requests
            'reason_codes': reasons or ['Isolation Forest anomaly score elevated'],
        }


fraud_detector = FraudDetector()
