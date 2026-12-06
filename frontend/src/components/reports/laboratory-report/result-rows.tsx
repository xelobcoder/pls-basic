import type { CSSProperties } from 'react'
import type { ReportSettings } from '@/hooks/useReportSettings'
import type { LaboratoryReportRecord } from './types'

interface ResultRowProps {
  record: LaboratoryReportRecord
  settings: ReportSettings
}

const boldWeight = (enabled: boolean): CSSProperties['fontWeight'] => (enabled ? 500 : 'normal')

export function normalizeDisplayFlag(value?: string | null): 'H' | 'L' | '' {
  const flag = String(value ?? '').trim().toUpperCase()
  return flag === 'H' || flag === 'L' ? flag : ''
}

function parseNumber(value?: string | number | null): number {
  if (value === null || value === undefined) return Number.NaN
  return Number.parseFloat(String(value).trim().replace(/^[><=]+/, ''))
}

export function determineLimitsFlag(
  value: string | number | null | undefined,
  upperLimit: string | number | null | undefined,
  lowerLimit: string | number | null | undefined
): 'H' | 'L' | '' {
  if (value === null || value === undefined || value === '') return ''
  const numericValue = parseNumber(value)
  const numericUpper = parseNumber(upperLimit)
  const numericLower = parseNumber(lowerLimit)
  if (Number.isNaN(numericValue) || Number.isNaN(numericUpper) || Number.isNaN(numericLower)) return ''
  if (numericValue > numericUpper) return 'H'
  if (numericValue < numericLower) return 'L'
  return ''
}

function parseOperatorAndValue(textReference?: string): { operator: string | null; value: number } {
  if (!textReference) return { operator: null, value: Number.NaN }
  const source = textReference.trim()
  let operatorPart = ''
  let numericText = ''

  for (const character of source) {
    if (character === '<' || character === '>' || character === '=') {
      operatorPart += character
    } else if (/\d/.test(character) || (character === '.' && numericText)) {
      numericText += character
    }
  }

  if (!operatorPart || !numericText) return { operator: null, value: Number.NaN }

  let operator: string | null = null
  if (operatorPart.includes('=')) {
    if (operatorPart.includes('<')) operator = '<='
    else if (operatorPart.includes('>')) operator = '>='
    else return { operator: null, value: Number.NaN }
  } else if (operatorPart.includes('<') && !operatorPart.includes('>')) {
    operator = '<'
  } else if (operatorPart.includes('>') && !operatorPart.includes('<')) {
    operator = '>'
  }

  return { operator, value: Number.parseFloat(numericText) }
}

export function determineGreaterLessFlag(
  value: string | number | null | undefined,
  textReference?: string
): 'H' | 'L' | 'N' | '' {
  if (value === null || value === undefined || value === '' || !textReference) return ''
  const { operator, value: referenceValue } = parseOperatorAndValue(textReference)
  const numericValue = Number.parseFloat(String(value).trim())
  if (!operator || Number.isNaN(referenceValue) || Number.isNaN(numericValue)) return ''

  if (operator === '>') return numericValue > referenceValue ? 'N' : 'L'
  if (operator === '>=') return numericValue >= referenceValue ? 'N' : 'L'
  if (operator === '<') return numericValue < referenceValue ? 'N' : 'H'
  if (operator === '<=') return numericValue <= referenceValue ? 'N' : 'H'
  return ''
}

function formatFetalBiometryValue(rawValue: string | number | null | undefined): string {
  if (rawValue === null || rawValue === undefined || rawValue === '') return ''
  const text = String(rawValue).trim()
  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed === 'object') {
      const bpd = Number(parsed.BPD ?? parsed.bpd ?? 0)
      const fl = Number(parsed.FL ?? parsed.fl ?? 0)
      const hc = Number(parsed.HC ?? parsed.hc ?? 0)
      const ac = Number(parsed.AC ?? parsed.ac ?? 0)
      const parts = [
        parsed.BPD ?? parsed.bpd ? `BPD: ${parsed.BPD ?? parsed.bpd} mm` : '',
        parsed.FL ?? parsed.fl ? `FL: ${parsed.FL ?? parsed.fl} mm` : '',
        parsed.HC ?? parsed.hc ? `HC: ${parsed.HC ?? parsed.hc} mm` : '',
        parsed.AC ?? parsed.ac ? `AC: ${parsed.AC ?? parsed.ac} mm` : '',
      ].filter(Boolean)
      if (bpd > 0 && fl > 0 && hc > 0 && ac > 0) {
        const log10Efw =
          1.3596 +
          0.0064 * (hc / 10) +
          0.0424 * (ac / 10) +
          0.174 * (fl / 10) +
          0.00061 * (bpd / 10) * (ac / 10) -
          0.00386 * (ac / 10) * (fl / 10)
        parts.push(`EFW: ${Math.round(Math.pow(10, log10Efw))} g`)
      }
      return parts.join(' | ') || text
    }
  } catch {
    // Keep original value if not JSON.
  }
  return text
}

function rowStyles(settings: ReportSettings): CSSProperties {
  return {
    fontSize: `${settings.testBody.fontSize}px`,
    fontFamily: settings.testBody.fontFamily,
    color: settings.testBody.color,
  }
}

function flagColor(settings: ReportSettings, flag: 'H' | 'L' | ''): string {
  if (!settings.testBody.hasColorsForFlags) return settings.testBody.color
  if (flag === 'H') return settings.testBody.hightFlagColor
  if (flag === 'L') return settings.testBody.lowFlagColor
  return settings.testBody.color
}

function valueColor(settings: ReportSettings, flag: 'H' | 'L' | ''): string {
  if (!settings.testBody.highlightFlags) return settings.testBody.color
  return flagColor(settings, flag)
}

function displayUnits(record: LaboratoryReportRecord): string {
  if (record.hasUnits === false) return ''
  return record.units || ''
}

function FlagCell({ settings, flag }: { settings: ReportSettings; flag: 'H' | 'L' | '' }) {
  return (
    <td style={{ width: '5%' }}>
      {flag ? (
        <span style={{ color: flagColor(settings, flag), fontWeight: 500 }}>{flag}</span>
      ) : null}
    </td>
  )
}

function formatRangeText(lower?: string | number | null, upper?: string | number | null): string {
  const hasLower = lower !== null && lower !== undefined && String(lower).trim() !== ''
  const hasUpper = upper !== null && upper !== undefined && String(upper).trim() !== ''
  if (!hasLower && !hasUpper) return ''
  return `${hasLower ? lower : ''}~${hasUpper ? upper : ''}`
}

function LimitResultRow({ record, settings }: ResultRowProps) {
  const flag = normalizeDisplayFlag(
    record.flag ?? record.indicator ?? determineLimitsFlag(record.value, record.upperlimit, record.lowerlimit)
  )
  return (
    <tr data-result-flag={flag} style={rowStyles(settings)}>
      <td style={{ width: '45%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenParameter) }}>{record.name}</span>
      </td>
      <td style={{ width: '20%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenValue), color: valueColor(settings, flag) }}>
          {record.value}
        </span>
      </td>
      <td style={{ width: '10%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenUnits) }}>{displayUnits(record)}</span>
      </td>
      <td style={{ width: '20%' }}>
        {formatRangeText(record.lowerlimit, record.upperlimit)}
      </td>
      <FlagCell settings={settings} flag={flag} />
    </tr>
  )
}

function GreaterLessResultRow({ record, settings }: ResultRowProps) {
  const flag = normalizeDisplayFlag(
    record.flag ?? record.indicator ?? determineGreaterLessFlag(record.value, record.textReference)
  )
  return (
    <tr data-result-flag={flag} style={rowStyles(settings)}>
      <td style={{ width: '45%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenParameter) }}>{record.name}</span>
      </td>
      <td style={{ width: '20%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenValue), color: valueColor(settings, flag) }}>
          {record.value}
        </span>
      </td>
      <td style={{ width: '10%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenUnits) }}>{displayUnits(record)}</span>
      </td>
      <td style={{ width: '20%' }}>{record.textReference}</td>
      <FlagCell settings={settings} flag={flag} />
    </tr>
  )
}

function OptionsResultRow({ record, settings }: ResultRowProps) {
  return (
    <tr style={rowStyles(settings)}>
      <td style={{ width: '45%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenParameter) }}>{record.name}</span>
      </td>
      <td style={{ width: '20%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenValue) }}>{record.value}</span>
      </td>
      <td style={{ width: '10%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenUnits) }}>{displayUnits(record)}</span>
      </td>
      <td style={{ width: '25%' }} colSpan={2} />
    </tr>
  )
}

function TextReferenceResultRow({ record, settings }: ResultRowProps) {
  const references = (record.textReference || '').split(',')
  return (
    <tr style={rowStyles(settings)}>
      <td style={{ width: '45%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenParameter) }}>{record.name}</span>
      </td>
      <td style={{ width: '20%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenValue) }}>{record.value}</span>
      </td>
      <td style={{ width: '10%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenUnits) }}>{displayUnits(record)}</span>
      </td>
      <td style={{ width: '25%' }} colSpan={2}>
        {references.map((reference, index) => (
          <span key={index}>
            {reference}
            {index < references.length - 1 ? <br /> : null}
          </span>
        ))}
      </td>
    </tr>
  )
}

function InputResultRow({ record, settings }: ResultRowProps) {
  const formattedValue =
    (record.plan || '').toLowerCase() === 'fetalbiometry'
      ? formatFetalBiometryValue(record.value)
      : record.value
  return (
    <tr style={rowStyles(settings)}>
      <td style={{ width: '45%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenParameter) }}>{record.name}</span>
      </td>
      <td style={{ width: '55%' }} colSpan={4}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenValue) }}>{formattedValue}</span>
      </td>
    </tr>
  )
}

function PlainResultRow({ record, settings }: ResultRowProps) {
  return (
    <tr style={rowStyles(settings)}>
      <td style={{ width: '45%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenParameter) }}>{record.name}</span>
      </td>
      <td style={{ width: '20%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenValue) }}>{record.value}</span>
      </td>
      <td style={{ width: '10%' }}>
        <span style={{ fontWeight: boldWeight(settings.testBody.boldenUnits) }}>{displayUnits(record)}</span>
      </td>
      <td style={{ width: '25%' }} colSpan={2}>
        <span>{record.plain}</span>
      </td>
    </tr>
  )
}

export function ResultRow({ record, settings }: ResultRowProps) {
  const plan = (record.plan || '').toLowerCase()
  if (plan === 'limits') return <LimitResultRow record={record} settings={settings} />
  if (plan === 'greaterless' || plan === 'greaterlessequalto') {
    return <GreaterLessResultRow record={record} settings={settings} />
  }
  if (plan === 'options') return <OptionsResultRow record={record} settings={settings} />
  if (plan === 'textreference') return <TextReferenceResultRow record={record} settings={settings} />
  if (plan === 'input' || plan === 'fetalbiometry') return <InputResultRow record={record} settings={settings} />
  return <PlainResultRow record={record} settings={settings} />
}
