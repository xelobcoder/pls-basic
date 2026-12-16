'use client'

import React from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export const CHART_PALETTE = [
  '#004f71', // MTN Ghana Corporate Teal-Blue
  '#eab308', // MTN Gold
  '#15803d', // Clinical Emerald
  '#0369a1', // Clinical Sky Blue
  '#d97706', // Warm Amber
  '#6366f1', // Indigo
  '#475569', // Slate
]

export const CHART_GRID_COLOR = 'var(--bs-border-color, #e2e8f0)'
export const CHART_AXIS_TICK = { fontSize: 11.5, fill: 'var(--bs-secondary-color, #64748b)' }

export function formatCompactNumber(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`
  if (Math.abs(val) >= 1_000) return `${(val / 1_000).toFixed(1)}k`
  return String(Math.round(val))
}

export function formatGhs(val: number): string {
  return `GHS ${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

type TooltipPayloadItem = {
  name?: string
  value?: number
  color?: string
  dataKey?: string
}

export function EnterpriseTooltip({
  active,
  payload,
  label,
  valueFormatter,
}: {
  active?: boolean
  payload?: TooltipPayloadItem[]
  label?: string
  valueFormatter?: (value: number, name?: string) => string
}) {
  if (!active || !payload || payload.length === 0) return null

  return (
    <div
      style={{
        background: 'var(--theme-card-bg, #ffffff)',
        border: '1px solid var(--bs-border-color, #e5e7eb)',
        borderRadius: 8,
        padding: '0.6rem 0.85rem',
        boxShadow: '0 8px 24px rgba(17, 24, 39, 0.16)',
        minWidth: 155,
      }}
    >
      {label ? (
        <div
          style={{
            fontSize: '0.73rem',
            fontWeight: 700,
            color: 'var(--bs-secondary-color, #6b7280)',
            marginBottom: '0.35rem',
            borderBottom: '1px solid var(--bs-border-color, #f3f4f6)',
            paddingBottom: '0.25rem',
          }}
        >
          {label}
        </div>
      ) : null}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        {payload.map((entry, idx) => {
          const numVal = Number(entry.value ?? 0)
          const formatted = valueFormatter ? valueFormatter(numVal, entry.name) : numVal.toLocaleString()
          return (
            <div
              key={`${entry.dataKey ?? entry.name}-${idx}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                fontSize: '0.8rem',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: 'var(--pps-ink-secondary, #374151)' }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: entry.color || CHART_PALETTE[0],
                    display: 'inline-block',
                  }}
                />
                <span>{entry.name}</span>
              </span>
              <strong style={{ color: 'var(--bs-body-color, #111827)', fontVariantNumeric: 'tabular-nums' }}>{formatted}</strong>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function SmoothAreaTrendChart({
  data,
  xKey,
  series,
  height = 260,
  valueFormatter,
}: {
  data: Array<Record<string, unknown>>
  xKey: string
  series: Array<{ key: string; name: string; color?: string }>
  height?: number
  valueFormatter?: (value: number, name?: string) => string
}) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <defs>
            {series.map((s, idx) => {
              const color = s.color || CHART_PALETTE[idx % CHART_PALETTE.length]
              return (
                <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.22} />
                  <stop offset="95%" stopColor={color} stopOpacity={0.01} />
                </linearGradient>
              )
            })}
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_GRID_COLOR} />
          <XAxis dataKey={xKey} tick={CHART_AXIS_TICK} axisLine={{ stroke: 'var(--bs-border-color, #e5e7eb)' }} tickLine={false} />
          <YAxis
            tick={CHART_AXIS_TICK}
            axisLine={false}
            tickLine={false}
            tickFormatter={v => formatCompactNumber(Number(v))}
            width={48}
          />
          <Tooltip content={<EnterpriseTooltip valueFormatter={valueFormatter} />} />
          {series.length > 1 ? <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} /> : null}
          {series.map((s, idx) => {
            const color = s.color || CHART_PALETTE[idx % CHART_PALETTE.length]
            return (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.name}
                stroke={color}
                strokeWidth={2.4}
                fill={`url(#grad-${s.key})`}
                activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff' }}
              />
            )
          })}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CleanBarChart({
  data,
  xKey,
  series,
  height = 250,
  valueFormatter,
}: {
  data: Array<Record<string, unknown>>
  xKey: string
  series: Array<{ key: string; name: string; color?: string }>
  height?: number
  valueFormatter?: (value: number, name?: string) => string
}) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_GRID_COLOR} />
          <XAxis dataKey={xKey} tick={CHART_AXIS_TICK} axisLine={{ stroke: 'var(--bs-border-color, #e5e7eb)' }} tickLine={false} />
          <YAxis
            tick={CHART_AXIS_TICK}
            axisLine={false}
            tickLine={false}
            tickFormatter={v => formatCompactNumber(Number(v))}
            width={48}
          />
          <Tooltip cursor={{ fill: 'rgba(17, 24, 39, 0.04)' }} content={<EnterpriseTooltip valueFormatter={valueFormatter} />} />
          {series.length > 1 ? <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} /> : null}
          {series.map((s, idx) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.name}
              fill={s.color || CHART_PALETTE[idx % CHART_PALETTE.length]}
              radius={[5, 5, 0, 0]}
              maxBarSize={36}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CleanDonutChart({
  data,
  height = 260,
  valueFormatter,
}: {
  data: Array<{ name: string; value: number; color?: string }>
  height?: number
  valueFormatter?: (value: number, name?: string) => string
}) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="45%"
            innerRadius={52}
            outerRadius={82}
            paddingAngle={2}
            stroke="var(--theme-card-bg, #ffffff)"
            strokeWidth={2}
          >
            {data.map((item, index) => (
              <Cell key={`cell-${index}`} fill={item.color || CHART_PALETTE[index % CHART_PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip content={<EnterpriseTooltip valueFormatter={valueFormatter} />} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11.5px', color: 'var(--pps-ink-secondary, #374151)' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CleanLineChart({
  data,
  xKey,
  series,
  height = 260,
  valueFormatter,
}: {
  data: Array<Record<string, unknown>>
  xKey: string
  series: Array<{ key: string; name: string; color?: string }>
  height?: number
  valueFormatter?: (value: number, name?: string) => string
}) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_GRID_COLOR} />
          <XAxis dataKey={xKey} tick={CHART_AXIS_TICK} axisLine={{ stroke: 'var(--bs-border-color, #e5e7eb)' }} tickLine={false} />
          <YAxis
            tick={CHART_AXIS_TICK}
            axisLine={false}
            tickLine={false}
            tickFormatter={v => formatCompactNumber(Number(v))}
            width={48}
          />
          <Tooltip content={<EnterpriseTooltip valueFormatter={valueFormatter} />} />
          {series.length > 1 ? <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} /> : null}
          {series.map((s, idx) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color || CHART_PALETTE[idx % CHART_PALETTE.length]}
              strokeWidth={2.5}
              dot={{ r: 3, strokeWidth: 2, fill: '#ffffff' }}
              activeDot={{ r: 5 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
