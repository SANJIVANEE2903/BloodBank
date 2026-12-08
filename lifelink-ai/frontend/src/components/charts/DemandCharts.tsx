'use client';

import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DemandForecastResponse } from '@/types';

export function DemandForecastChart({ data }: { data: DemandForecastResponse }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
        <span>
          <strong>SYNTHETIC / DEMO BASELINE:</strong> {data.dataset_notice}
        </span>
        <span
          className={`rounded-full px-2.5 py-0.5 font-bold ${
            data.shortage_risk === 'High'
              ? 'bg-red-500/20 text-red-300'
              : data.shortage_risk === 'Moderate'
                ? 'bg-amber-500/20 text-amber-300'
                : 'bg-emerald-500/20 text-emerald-300'
          }`}
        >
          Shortage Risk: {data.shortage_risk}
        </span>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data.daily_series}>
            <defs>
              <linearGradient id="cyanFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.45} />
                <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
            <YAxis stroke="#94a3b8" fontSize={11} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                border: '1px solid rgba(6,182,212,0.35)',
                borderRadius: '10px',
                color: '#f8fafc',
                fontSize: '12px',
              }}
            />
            <Area
              type="monotone"
              dataKey="predicted_units"
              stroke="#06b6d4"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#cyanFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="rounded-xl border border-cyan-500/20 bg-slate-900/70 p-3 text-xs text-cyan-200">
        {data.camp_recommendation}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2 pr-3">Model</th>
              <th className="py-2 pr-3">MAE</th>
              <th className="py-2 pr-3">RMSE</th>
              <th className="py-2 pr-3">MAPE %</th>
              <th className="py-2">R²</th>
            </tr>
          </thead>
          <tbody>
            {data.model_benchmarks.map((m) => (
              <tr key={m.model} className="border-b border-slate-800/60 text-slate-200">
                <td className="py-2 pr-3 font-semibold">{m.model}</td>
                <td className="py-2 pr-3 tabular-nums">{m.mae}</td>
                <td className="py-2 pr-3 tabular-nums">{m.rmse}</td>
                <td className="py-2 pr-3 tabular-nums">{m.mape_pct}%</td>
                <td className="py-2 tabular-nums">{m.r2}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
