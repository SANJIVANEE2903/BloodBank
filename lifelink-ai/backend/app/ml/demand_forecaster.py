from datetime import date, timedelta
from typing import Dict, List

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score


def generate_synthetic_demand_dataset(days: int = 180) -> pd.DataFrame:
    """Generate clearly labeled SYNTHETIC blood demand history for model benchmarking and demos."""
    rng = np.random.default_rng(42)
    start = date.today() - timedelta(days=days)
    records = []
    districts = ['Pune', 'Mumbai', 'Nagpur']
    blood_groups = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-']
    base_demand = {'O+': 14, 'A+': 10, 'B+': 12, 'AB+': 5, 'O-': 4, 'A-': 3, 'B-': 3, 'AB-': 2}
    district_factor = {'Pune': 1.0, 'Mumbai': 1.45, 'Nagpur': 0.85}

    for i in range(days):
        cur = start + timedelta(days=i)
        dow = cur.weekday()
        month = cur.month
        # Seasonal spike during monsoon/dengue months (July-October)
        seasonal = 1.32 if month in (7, 8, 9, 10) else 1.0
        weekend_dip = 0.9 if dow in (5, 6) else 1.05

        for dist in districts:
            for bg in blood_groups:
                lam = base_demand[bg] * district_factor[dist] * seasonal * weekend_dip
                units = int(max(1, rng.poisson(lam)))
                records.append(
                    {
                        'date': cur,
                        'day_index': i,
                        'day_of_week': dow,
                        'month': month,
                        'district': dist,
                        'blood_group': bg,
                        'units_requested': units,
                        'is_synthetic': True,
                    }
                )
    return pd.DataFrame(records)


def train_and_evaluate_forecasters() -> Dict:
    df = generate_synthetic_demand_dataset(180)
    df['district_code'] = df['district'].astype('category').cat.codes
    df['bg_code'] = df['blood_group'].astype('category').cat.codes
    df = df.sort_values(['district', 'blood_group', 'day_index']).reset_index(drop=True)
    df['lag_1'] = df.groupby(['district', 'blood_group'])['units_requested'].shift(1).fillna(df['units_requested'])
    df['rolling_7'] = (
        df.groupby(['district', 'blood_group'])['units_requested']
        .transform(lambda s: s.rolling(7, min_periods=1).mean())
    )

    feature_cols = ['day_of_week', 'month', 'district_code', 'bg_code', 'lag_1', 'rolling_7']
    split_day = int(df['day_index'].max() * 0.8)
    train_df = df[df['day_index'] <= split_day]
    test_df = df[df['day_index'] > split_day]

    X_train, y_train = train_df[feature_cols], train_df['units_requested']
    X_test, y_test = test_df[feature_cols], test_df['units_requested']

    # Baseline 1: 7-Day Moving Average
    ma_preds = test_df['rolling_7'].values

    # Model 2: Random Forest Regressor
    rf = RandomForestRegressor(n_estimators=80, max_depth=8, random_state=42)
    rf.fit(X_train, y_train)
    rf_preds = rf.predict(X_test)

    # Model 3: Gradient Boosted Trees (HistGradientBoostingRegressor - fast sklearn XGBoost equivalent)
    gb = HistGradientBoostingRegressor(max_iter=100, max_depth=6, random_state=42)
    gb.fit(X_train, y_train)
    gb_preds = gb.predict(X_test)

    def _metrics(y_true, y_pred, name: str) -> dict:
        mae = float(mean_absolute_error(y_true, y_pred))
        rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
        mape = float(np.mean(np.abs((y_true - y_pred) / np.maximum(y_true, 1))) * 100.0)
        r2 = float(r2_score(y_true, y_pred))
        return {
            'model': name,
            'mae': round(mae, 3),
            'rmse': round(rmse, 3),
            'mape_pct': round(mape, 2),
            'r2': round(r2, 3),
        }

    metrics = [
        _metrics(y_test, ma_preds, '7-Day Moving Average (Baseline)'),
        _metrics(y_test, rf_preds, 'Random Forest Regressor'),
        _metrics(y_test, gb_preds, 'HistGradientBoosting (XGBoost-style)'),
    ]

    return {
        'dataset_notice': 'SYNTHETIC / DEMO DATA: Metrics computed on held-out synthetic seasonal blood demand time series.',
        'metrics': metrics,
        'best_model': min(metrics, key=lambda m: m['rmse'])['model'],
        'model': rf,
        'df': df,
    }


def forecast_district_demand(
    district: str = 'Pune',
    blood_group: str = 'O+',
    horizon: str = 'weekly',
    available_inventory: int = 20,
) -> Dict:
    bundle = train_and_evaluate_forecasters()
    df = bundle['df']
    model: RandomForestRegressor = bundle['model']

    sub = df[(df['district'] == district) & (df['blood_group'] == blood_group)]
    if sub.empty:
        sub = df[(df['district'] == 'Pune') & (df['blood_group'] == 'O+')]

    latest = sub.iloc[-1]
    horizon_days = 1 if horizon == 'daily' else (7 if horizon == 'weekly' else 30)

    forecasts: List[dict] = []
    rolling_val = float(latest['rolling_7'])
    lag_val = float(latest['units_requested'])
    total_predicted = 0.0

    for step in range(1, horizon_days + 1):
        target = date.today() + timedelta(days=step)
        row = pd.DataFrame(
            [
                {
                    'day_of_week': target.weekday(),
                    'month': target.month,
                    'district_code': int(latest['district_code']),
                    'bg_code': int(latest['bg_code']),
                    'lag_1': lag_val,
                    'rolling_7': rolling_val,
                }
            ]
        )
        pred = float(max(1.0, model.predict(row)[0]))
        total_predicted += pred
        lag_val = pred
        rolling_val = (rolling_val * 6 + pred) / 7.0
        forecasts.append({'date': target.isoformat(), 'predicted_units': round(pred, 1)})

    gap = round(total_predicted - available_inventory, 1)
    shortage_risk = 'High' if gap > 10 else ('Moderate' if gap > 0 else 'Low')
    recommend_camp = shortage_risk in ('High', 'Moderate')

    return {
        'district': district,
        'blood_group': blood_group,
        'horizon': horizon,
        'is_synthetic_baseline': True,
        'dataset_notice': bundle['dataset_notice'],
        'total_predicted_units': round(total_predicted, 1),
        'current_available_units': available_inventory,
        'shortage_risk': shortage_risk,
        'camp_recommendation': (
            f'Recommended: Schedule blood donation camp in {district} targeting {blood_group} donors (+{max(5, int(gap))} units).'
            if recommend_camp
            else f'Stock sufficient for {horizon} horizon in {district}.'
        ),
        'daily_series': forecasts,
        'model_benchmarks': bundle['metrics'],
    }
