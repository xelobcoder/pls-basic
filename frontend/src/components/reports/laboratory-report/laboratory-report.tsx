'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react'
import Barcode from 'react-barcode'
import dayjs from 'dayjs'
import { mergeReportSettings, type ReportSettings } from '@/hooks/useReportSettings'
import { ResultRow } from './result-rows'
import { containsReportMarkup, ReportContent, ReportRichText } from './report-rich-text'
import type {
  LaboratoryReportCompanyInfo,
  LaboratoryReportData,
  LaboratoryReportPatientInformation,
  LaboratoryReportRecord,
} from './types'
import styles from './laboratory-report.module.css'

interface LaboratoryReportProps {
  data: LaboratoryReportData
  settings?: Partial<ReportSettings> | null
  className?: string
  showWatermark?: boolean
  fallbackCompanyInfo?: Partial<LaboratoryReportCompanyInfo> | null
}

interface CombinedLaboratoryReportProps {
  reports: LaboratoryReportData[]
  settings?: Partial<ReportSettings> | null
  className?: string
  showWatermark?: boolean
  fallbackCompanyInfo?: Partial<LaboratoryReportCompanyInfo> | null
}

function hideBrokenLogo(event: SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.style.display = 'none'
  event.currentTarget.dataset.logoError = 'true'
}

function patientName(patient?: LaboratoryReportPatientInformation | null): string {
  if (!patient) return 'N/A'
  return [patient.firstname, patient.middlename, patient.lastname].filter(Boolean).join(' ') || 'N/A'
}

function formatDate(value?: string | null): string {
  if (!value) return ''
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : ''
}

function formatTime(value?: string | null): string {
  if (!value) return ''
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('hh:mm A') : ''
}

function formatDateTime(value?: string | null): string {
  if (!value) return ''
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleString()
}

function groupRecords(records: LaboratoryReportRecord[], data: LaboratoryReportData) {
  const sorted = [...records].sort((left, right) => {
    const leftOrder = typeof left.ordering === 'number' ? left.ordering : Number(left.ordering) || 0
    const rightOrder = typeof right.ordering === 'number' ? right.ordering : Number(right.ordering) || 0
    return leftOrder - rightOrder
  })
  const categories = data.testdetailcategory ?? []
  if (categories.length === 0) return { groups: [], uncategorized: sorted }

  const categoryNames = new Map(categories.map(category => [String(category.categoryid), category.categoryname]))
  const groups: Array<{ name: string; records: LaboratoryReportRecord[] }> = []
  const uncategorized: LaboratoryReportRecord[] = []

  for (const record of sorted) {
    const categoryName = categoryNames.get(String(record.categoryid ?? ''))
    if (!categoryName) {
      uncategorized.push(record)
      continue
    }
    let group = groups.find(item => item.name === categoryName)
    if (!group) {
      group = { name: categoryName, records: [] }
      groups.push(group)
    }
    group.records.push(record)
  }

  return { groups, uncategorized }
}

function getUltrasoundRecords(records: LaboratoryReportRecord[]): LaboratoryReportRecord[] {
  if (!Array.isArray(records)) return []
  return records.filter(record => record.value !== null && record.value !== undefined && containsReportMarkup(String(record.value)))
}

function BreakNameHeader({
  companyInfo,
  settings,
  logourl,
}: {
  companyInfo: LaboratoryReportCompanyInfo
  settings: ReportSettings
  logourl?: string | null
}) {
  const nameParts = (companyInfo.name || '').trim().split(/\s+/).filter(Boolean)
  const largeName = nameParts[0] || companyInfo.name || ''
  const subName = nameParts.slice(1).join(' ')
  const email = companyInfo.email || companyInfo.prNum
  const phone = [companyInfo.phonenumber, companyInfo.alternativenumber].filter(Boolean).join(' / ')
  const location = [companyInfo.address, companyInfo.street].filter(Boolean).join(', ')

  return (
    <header className={`${styles.letterheadShell} ${styles.header}`}>
      <div className={styles.letterheadAccentBar} aria-hidden="true" />
      <div className={styles.letterheadInner}>
        <div className={styles.logoSection}>
          {logourl ? (
            <div className={styles.logoBox}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logourl} alt="Laboratory logo" className={styles.logo} crossOrigin="anonymous" onError={hideBrokenLogo} />
            </div>
          ) : null}
          <div className={styles.headerBrandText}>
            <div
              className={styles.labNameLarge}
              style={{
                fontSize: `${settings.companyInfo.namefontsize && settings.companyInfo.namefontsize >= 16 ? settings.companyInfo.namefontsize : 22}px`,
                color: settings.companyInfo.color || '#0b3c7c',
                fontFamily: settings.companyInfo.fontFamily,
              }}
            >
              {largeName}
            </div>
            {subName ? (
              <div
                className={styles.labNameSub}
                style={{
                  fontSize: `${settings.companyInfo.subnameFontSize || 11.5}px`,
                  color: settings.companyInfo.subnameColor || '#0f766e',
                  fontFamily: settings.companyInfo.fontFamily,
                }}
              >
                {subName}
              </div>
            ) : null}
            {companyInfo.additionalInfo ? (
              <div className={styles.companyTagline}>{companyInfo.additionalInfo}</div>
            ) : null}
          </div>
        </div>
        {location || phone || email || companyInfo.website ? (
          <div className={styles.labContactHeader}>
            {location ? <div className={styles.contactRow}><span className={styles.contactTag}>ADDR</span><span>{location}</span></div> : null}
            {phone ? <div className={styles.contactRow}><span className={styles.contactTag}>TEL</span><span>{phone}</span></div> : null}
            {email ? <div className={styles.contactRow}><span className={styles.contactTag}>MAIL</span><span>{email}</span></div> : null}
            {companyInfo.website ? <div className={styles.contactRow}><span className={styles.contactTag}>WEB</span><span>{companyInfo.website}</span></div> : null}
          </div>
        ) : null}
      </div>
    </header>
  )
}

function DefaultHeader({
  companyInfo,
  settings,
  logourl,
}: {
  companyInfo: LaboratoryReportCompanyInfo
  settings: ReportSettings
  logourl?: string | null
}) {
  const phone = [companyInfo.phonenumber, companyInfo.alternativenumber].filter(Boolean).join(' / ')
  const email = companyInfo.email || companyInfo.prNum
  const location = [companyInfo.address, companyInfo.street].filter(Boolean).join(', ')

  return (
    <header className={`${styles.letterheadShell} ${styles.companyInfoResult}`}>
      <div className={styles.letterheadAccentBar} aria-hidden="true" />
      <div className={styles.letterheadInner}>
        <div className={styles.defaultBrandGroup}>
          {logourl ? (
            <div className={styles.logoBox}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logourl} alt="Laboratory logo" className={styles.companyLogo} crossOrigin="anonymous" onError={hideBrokenLogo} />
            </div>
          ) : null}
          <div className={styles.headerBrandText}>
            <div
              className={styles.companyName}
              style={{
                fontSize: `${settings.companyInfo.namefontsize && settings.companyInfo.namefontsize >= 16 ? settings.companyInfo.namefontsize : 21}px`,
                color: settings.companyInfo.color || '#0b3c7c',
                fontFamily: settings.companyInfo.fontFamily,
              }}
            >
              {companyInfo.name}
            </div>
            {companyInfo.additionalInfo ? (
              <div className={styles.companyTagline}>{companyInfo.additionalInfo}</div>
            ) : (
              <div className={styles.companySubtitle}>Clinical Diagnostics &amp; Medical Laboratory</div>
            )}
          </div>
        </div>
        {location || phone || email || companyInfo.website ? (
          <div className={styles.labContactHeader}>
            {location ? <div className={styles.contactRow}><span className={styles.contactTag}>ADDR</span><span>{location}</span></div> : null}
            {phone ? <div className={styles.contactRow}><span className={styles.contactTag}>TEL</span><span>{phone}</span></div> : null}
            {email ? <div className={styles.contactRow}><span className={styles.contactTag}>MAIL</span><span>{email}</span></div> : null}
            {companyInfo.website ? <div className={styles.contactRow}><span className={styles.contactTag}>WEB</span><span>{companyInfo.website}</span></div> : null}
          </div>
        ) : null}
      </div>
    </header>
  )
}

function DondeeHeader({
  companyInfo,
  settings,
  logourl,
  onLogoError,
}: {
  companyInfo: LaboratoryReportCompanyInfo
  settings: ReportSettings
  logourl?: string | null
  onLogoError?: () => void
}) {
  const phone = [companyInfo.phonenumber, companyInfo.alternativenumber].filter(Boolean).join(' / ')
  const email = companyInfo.email || companyInfo.prNum
  const location = [companyInfo.address, companyInfo.street].filter(Boolean).join(', ')

  return (
    <header className={`${styles.letterheadShell} ${styles.dondeeHeader}`}>
      <div className={styles.letterheadAccentBar} aria-hidden="true" />
      <div className={styles.dondeeRow} style={!logourl ? { gridTemplateColumns: 'minmax(0, 1fr) auto' } : undefined}>
        {logourl ? (
          <div className={styles.logoBox}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logourl} alt="Laboratory logo" className={styles.dondeeLogo} crossOrigin="anonymous" onError={onLogoError ?? hideBrokenLogo} />
          </div>
        ) : null}
        <div
          className={styles.dondeeCenter}
          style={!logourl ? { alignItems: 'flex-start', textAlign: 'left' } : undefined}
        >
          <div
            className={styles.dondeeName}
            style={{
              fontSize: `${settings.companyInfo.namefontsize && settings.companyInfo.namefontsize >= 16 ? settings.companyInfo.namefontsize : 22}px`,
              color: settings.companyInfo.color || '#0b3c7c',
              fontFamily: settings.companyInfo.fontFamily,
            }}
          >
            {companyInfo.name}
          </div>
          {companyInfo.additionalInfo ? (
            <div className={styles.companyTagline}>{companyInfo.additionalInfo}</div>
          ) : (
            <div className={styles.companySubtitle}>Clinical Diagnostics &amp; Medical Laboratory</div>
          )}
        </div>
        {location || phone || email || companyInfo.website ? (
          <div className={styles.labContactHeader}>
            {location ? <div className={styles.contactRow}><span className={styles.contactTag}>ADDR</span><span>{location}</span></div> : null}
            {phone ? <div className={styles.contactRow}><span className={styles.contactTag}>TEL</span><span>{phone}</span></div> : null}
            {email ? <div className={styles.contactRow}><span className={styles.contactTag}>MAIL</span><span>{email}</span></div> : null}
            {companyInfo.website ? <div className={styles.contactRow}><span className={styles.contactTag}>WEB</span><span>{companyInfo.website}</span></div> : null}
          </div>
        ) : null}
      </div>
    </header>
  )
}

function FullWidthHeader({
  companyInfo,
  settings,
  logourl,
}: {
  companyInfo: LaboratoryReportCompanyInfo
  settings: ReportSettings
  logourl?: string | null
}) {
  const phone = [companyInfo.phonenumber, companyInfo.alternativenumber].filter(Boolean).join(' / ')
  const email = companyInfo.email || companyInfo.prNum
  const location = [companyInfo.address, companyInfo.street].filter(Boolean).join(', ')

  return (
    <header className={styles.fullWidthHeader}>
      <div className={styles.fullWidthTopRow}>
        {logourl ? (
          <div className={styles.logoBox}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logourl} alt="Laboratory logo" className={styles.companyLogo} crossOrigin="anonymous" onError={hideBrokenLogo} />
          </div>
        ) : null}
        <div className={styles.fullWidthTitleBlock}>
          <div
            className={styles.fullWidthName}
            style={{
              fontSize: `${settings.companyInfo.namefontsize && settings.companyInfo.namefontsize >= 16 ? settings.companyInfo.namefontsize : 24}px`,
              color: settings.companyInfo.color || '#0f172a',
              fontFamily: settings.companyInfo.fontFamily,
            }}
          >
            {companyInfo.name}
          </div>
          {companyInfo.additionalInfo ? (
            <div className={styles.companyTagline}>{companyInfo.additionalInfo}</div>
          ) : null}
        </div>
      </div>
      <div className={styles.fullWidthDivider} />
      {companyInfo.address ? <div className={styles.fullWidthAddress}>{companyInfo.address}</div> : null}
      {companyInfo.street ? <div className={styles.fullWidthAddress}>{companyInfo.street}</div> : null}
      {phone || email ? (
        <div className={styles.fullWidthContact}>
          {phone ? (
            <>
              <span style={{ fontWeight: 700 }}>Tel:</span> {phone}
            </>
          ) : null}
          {email ? (
            <span>
              {phone ? ' • ' : ''}
              <span style={{ fontWeight: 700 }}>Email:</span> {email}
            </span>
          ) : null}
        </div>
      ) : null}
    </header>
  )
}

function resolveEffectiveCompanyInfo(
  companyInfo?: LaboratoryReportCompanyInfo | null,
  fallbackCompanyInfo?: Partial<LaboratoryReportCompanyInfo> | null
): LaboratoryReportCompanyInfo | null {
  const merged: LaboratoryReportCompanyInfo = {
    name: companyInfo?.name || fallbackCompanyInfo?.name || '',
    address: companyInfo?.address || fallbackCompanyInfo?.address || '',
    street: companyInfo?.street || fallbackCompanyInfo?.street || '',
    phonenumber: companyInfo?.phonenumber || fallbackCompanyInfo?.phonenumber || '',
    alternativenumber: companyInfo?.alternativenumber || fallbackCompanyInfo?.alternativenumber || '',
    email: companyInfo?.email || fallbackCompanyInfo?.email || '',
    prNum: companyInfo?.prNum || fallbackCompanyInfo?.prNum || '',
    additionalInfo: companyInfo?.additionalInfo || fallbackCompanyInfo?.additionalInfo || '',
    website: companyInfo?.website || fallbackCompanyInfo?.website || '',
  }
  const hasAnyContent = Object.values(merged).some(value => Boolean(value && String(value).trim()))
  return hasAnyContent ? merged : null
}

export function CompanyHeader({
  companyInfo,
  settings,
  logourl,
  fallbackCompanyInfo,
}: {
  companyInfo?: LaboratoryReportCompanyInfo | null
  settings: ReportSettings
  logourl?: string | null
  fallbackCompanyInfo?: Partial<LaboratoryReportCompanyInfo> | null
}) {
  const [logoFailed, setLogoFailed] = useState(false)
  useEffect(() => {
    setLogoFailed(false)
  }, [logourl])

  const effectiveCompany = resolveEffectiveCompanyInfo(companyInfo, fallbackCompanyInfo)
  if (!effectiveCompany) return null
  const effectiveLogo = logourl && !logoFailed ? logourl : null
  const nameParts = (effectiveCompany.name || '').trim().split(/\s+/).filter(Boolean)
  const headerType = settings.companyInfo.headerType || 'default'
  if (headerType === 'default' && settings.companyInfo.breakname && nameParts.length > 1) {
    return <BreakNameHeader companyInfo={effectiveCompany} settings={settings} logourl={effectiveLogo} />
  }
  if (headerType === 'dondee') {
    return <DondeeHeader companyInfo={effectiveCompany} settings={settings} logourl={effectiveLogo} onLogoError={() => setLogoFailed(true)} />
  }
  if (headerType === 'fullwidth') {
    return <FullWidthHeader companyInfo={effectiveCompany} settings={settings} logourl={effectiveLogo} />
  }
  return <DefaultHeader companyInfo={effectiveCompany} settings={settings} logourl={effectiveLogo} />
}

export function PatientInformation({
  data,
  settings,
  isBulk = false,
}: {
  data: LaboratoryReportData
  settings: ReportSettings
  isBulk?: boolean
}) {
  const patient = data.patientInformation
  if (!patient) return null
  const sampling = data.samplingInformation
  const labReference = isBulk
    ? `${sampling?.billingid || data.billingid || ''}`
    : `${sampling?.billingid || data.billingid || ''}(${sampling?.id || data.ascensionid || ''})`
  const finalReportDate = sampling?.resultEntryEnd || data.lastupdatedon

  return (
    <section className={styles.patientInfoSection} style={{ fontFamily: settings.patientInfo.fontFamily }}>
      <div className={styles.infoBlock}>
        <div className={styles.infoPair}>
          <span className={styles.infoLabel}>Patient Name</span>: <span className={styles.infoValue}>{patientName(patient)}</span>
        </div>
        <div className={styles.infoPair}>
          <span className={styles.infoLabel}>Patient Ref</span>: <span className={styles.infoValue}>{patient.fullpatientid}</span>
        </div>
        <div className={styles.infoPair}>
          <span className={styles.infoLabel}>Age/Sex</span>:{' '}
          <span className={styles.infoValue}>
            {patient.age} {patient.agetype} ({patient.gender ? patient.gender.charAt(0).toUpperCase() : 'N/A'})
          </span>
        </div>
      </div>
      <div className={styles.infoBlock}>
        <div className={styles.infoPair}>
          <span className={styles.infoLabel}>Lab Ref.</span>: <span className={styles.infoValue}>{labReference || 'N/A'}</span>
        </div>
        {!isBulk ? (
          <>
            <div className={styles.infoPair}>
              <span className={styles.infoLabel}>Collection Date</span>:
              <span className={styles.infoValue}>{formatDate(sampling?.collectionEndDate)}</span>
              <span className={styles.infoTime}>{formatTime(sampling?.collectionEndDate)}</span>
            </div>
            <div className={styles.infoPair}>
              <span className={styles.infoLabel}>FINAL Report Date</span>:
              <span className={styles.infoValue}>{formatDate(finalReportDate)}</span>
              <span className={styles.infoTime}>{formatTime(finalReportDate)}</span>
            </div>
          </>
        ) : (
          <>
            <div className={styles.infoPair}>
              <span className={styles.infoLabel}>Print Date</span>:
              <span className={styles.infoValue}>{dayjs().format('YYYY-MM-DD')}</span>
              <span className={styles.infoTime}>{dayjs().format('hh:mm A')}</span>
            </div>
            {data.referrerFacility?.facility_name ? (
              <div className={styles.infoPair}>
                <span className={styles.infoLabel}>Facility</span>:{' '}
                <span className={styles.infoValue}>{data.referrerFacility.facility_name}</span>
              </div>
            ) : null}
          </>
        )}
      </div>
      {!isBulk && data.referrerFacility?.facility_name ? (
        <div className={styles.infoPair}>
          <span className={styles.infoLabel}>Referring Facility Name</span>:{' '}
          <span className={styles.infoValue}>{data.referrerFacility.facility_name}</span>
        </div>
      ) : null}
    </section>
  )
}

function DrugsTable({ drugs }: { drugs: NonNullable<LaboratoryReportData['drugList']> }) {
  if (drugs.length === 0) return null
  const ordered = [...drugs].sort((left, right) => left.drug.localeCompare(right.drug))

  return (
    <section className={styles.drugSection} aria-label="Antimicrobial susceptibility results">
      <div className={styles.sectionHeading}>
        <h3 className={styles.sectionTitle}>Antimicrobial Susceptibility</h3>
        <span className={styles.sectionCount}>{ordered.length} agents tested</span>
      </div>
      <table className={styles.drugTable}>
        <thead>
          <tr>
            <th scope="col">Antimicrobial agent</th>
            <th scope="col">Interpretation</th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((drug, index) => {
            const sensitivity = drug.sensitivity?.trim() || 'Not reported'
            const statusClass =
              sensitivity.toLowerCase() === 'sensitive'
                ? styles.drugSensitive
                : sensitivity.toLowerCase() === 'resistant'
                  ? styles.drugResistant
                  : sensitivity.toLowerCase() === 'intermediate' || sensitivity.toLowerCase() === 'reactive'
                    ? styles.drugIntermediate
                    : styles.drugUnreported
            return (
              <tr key={`${drug.ascensionid}-${drug.id}-${index}`}>
                <td>{drug.drug}</td>
                <td className={statusClass}>{sensitivity}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

function SignatureBlock({
  data,
  settings,
  showBarcodeOverride,
}: {
  data: LaboratoryReportData
  settings: ReportSettings
  showBarcodeOverride?: boolean
}) {
  if (!settings.includeSignature) return null
  const validators = data.validators ?? []
  const enteredAndValidated = validators.find(validator => validator.username === data.resultentry)
  const otherValidators = validators.filter(validator => validator.username !== data.resultentry)
  const lastUpdated = formatDateTime(data.lastupdatedon)
  const enteredOn = formatDateTime(data.enteredOn)
  const ascensionRef = data.ascensionid || data.samplingInformation?.id
  const barcodeValue =
    data.billingid && ascensionRef
      ? `${data.billingid}-${ascensionRef}`
      : String(data.billingid || data.patientid || '')
  const allowBarcode = showBarcodeOverride ?? true
  const showBarcode = allowBarcode && settings.includeBarcode && Boolean(barcodeValue)

  if (!settings.useIndividualValidations && !showBarcode) return null

  return (
    <div
      data-signature-block
      className={[
        styles.signatureBlock,
        showBarcode ? styles.signatureBlockWithBarcode : '',
        'report-container',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {settings.useIndividualValidations ? (
        <div className={styles.signatureMeta}>
          {enteredAndValidated ? (
            <div className={styles.signatureRow}>
              <span>Result Entered &amp; Validated By:</span>
              <span>{data.resultentry || '—'}</span>
              <span className={styles.signatureDate}>{lastUpdated}</span>
            </div>
          ) : (
            <div className={styles.signatureRow}>
              <span>Result Entry By:</span>
              <span>{data.resultentry || '—'}</span>
              <span className={styles.signatureDate}>{enteredOn || lastUpdated}</span>
            </div>
          )}
          {otherValidators.map(validator => (
            <div key={validator.employeeid} className={styles.signatureRow}>
              <span>Validated By:</span>
              <span>{validator.username}</span>
              <span className={styles.signatureDate}>{lastUpdated}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.signatureMeta} />
      )}
      {showBarcode && barcodeValue ? (
        <div className={styles.barcodeRow}>
          <div className={styles.barcodeCard}>
            <Barcode
              value={String(barcodeValue)}
              format="CODE128"
              height={36}
              width={1.15}
              fontSize={9}
              font="monospace"
              textMargin={2}
              displayValue={true}
              margin={5}
              background="#ffffff"
              lineColor="#0f172a"
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}

function TestResultsTable({
  data,
  settings,
}: {
  data: LaboratoryReportData
  settings: ReportSettings
}) {
  const records = Array.isArray(data.records) ? data.records : []
  if (records.length === 0) return null

  const title =
    settings.useReportTitle !== false && data.testInfo?.reportitle
      ? data.testInfo.reportitle
      : data.testname || ''

  const ultrasoundRecords = getUltrasoundRecords(records)
  if (ultrasoundRecords.length > 0) {
    return (
      <div>
        <h5
          className={styles.testName}
          style={{
            backgroundColor: settings.testnameBackgroundColor,
            color: settings.testnameColor,
            fontSize: `${settings.testnameFontSize}px`,
          }}
        >
          {title}
        </h5>
        <div
          className={styles.ultrasoundContent}
          style={{
            fontFamily: settings.fontfamily || settings.testBody.fontFamily,
            fontSize: `${settings.testBody.fontSize || 14}px`,
            color: settings.testBody.color || 'black',
          }}
        >
          {ultrasoundRecords.length === 1 ? (
            <ReportRichText html={String(ultrasoundRecords[0].value ?? '')} />
          ) : (
            ultrasoundRecords.map((record, index) => (
              <div key={record.id ?? index} style={{ marginBottom: 12 }}>
                {record.name ? <div style={{ fontWeight: 700, marginBottom: 4 }}>{record.name}:</div> : null}
                <div style={{ marginLeft: record.name ? 8 : 0 }}>
                  <ReportRichText html={String(record.value ?? '')} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    )
  }

  const { groups, uncategorized } = groupRecords(records, data)
  const showGroups = groups.length > 0

  return (
    <div>
      <h5
        className={styles.testName}
        style={{
          backgroundColor: settings.testnameBackgroundColor,
          color: settings.testnameColor,
          fontSize: `${settings.testnameFontSize}px`,
        }}
      >
        {title}
      </h5>
      <table className={styles.resultTable}>
        <thead
          style={{
            backgroundColor: settings.testTableHeaderBackgroundColor,
            color: settings.testTableHeaderTextColor,
            fontSize: `${settings.testTableHeaderFontSize}px`,
          }}
        >
          <tr>
            <th style={{ width: '45%' }}>{settings.testBody.trFirstColumnName}</th>
            <th style={{ width: '20%' }}>{settings.testBody.trSecondColumnName}</th>
            <th style={{ width: '10%' }}>{settings.testBody.trThirdColumnName}</th>
            <th style={{ width: '20%' }}>{settings.testBody.trFourthColumnName}</th>
            <th style={{ width: '5%' }}>{settings.testBody.trFifthColumnName}</th>
          </tr>
        </thead>
        <tbody>
          {showGroups ? (
            <>
              {groups.map(group => (
                <FragmentGroup key={group.name} name={group.name} records={group.records} settings={settings} />
              ))}
              {uncategorized.length > 0 ? (
                <>
                  <tr className={styles.spacerRow}>
                    <td colSpan={5} />
                  </tr>
                  <tr className={styles.othersRow}>
                    <td colSpan={5}>Others</td>
                  </tr>
                  {uncategorized.map((record, index) => (
                    <ResultRow key={record.id ?? `others-${index}`} record={record} settings={settings} />
                  ))}
                </>
              ) : null}
            </>
          ) : (
            records.map((record, index) => (
              <ResultRow key={record.id ?? `record-${index}`} record={record} settings={settings} />
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

function FragmentGroup({
  name,
  records,
  settings,
}: {
  name: string
  records: LaboratoryReportRecord[]
  settings: ReportSettings
}) {
  return (
    <>
      <tr className={styles.categoryRow}>
        <td colSpan={5}>{name}</td>
      </tr>
      {records.map((record, index) => (
        <ResultRow key={record.id ?? `${name}-${index}`} record={record} settings={settings} />
      ))}
    </>
  )
}

function CommentsSection({ comments, settings }: { comments?: string | null; settings: ReportSettings }) {
  if (!comments || comments.trim().length === 0) return null
  const commentSettings = settings.comments
  return (
    <div className={styles.commentsSection}>
      {commentSettings.showHeading ? (
        <div className={styles.commentsHeading} style={{ color: commentSettings.headingColor }}>
          Comments
        </div>
      ) : null}
      <div
        style={{
          fontFamily: commentSettings.fontFamily,
          fontSize: `${commentSettings.fontSize}px`,
          color: commentSettings.color,
          backgroundColor: commentSettings.backgroundColor,
          fontStyle: commentSettings.fontStyle as CSSProperties['fontStyle'],
          fontWeight: commentSettings.fontWeight as CSSProperties['fontWeight'],
          textAlign: commentSettings.textAlign as CSSProperties['textAlign'],
        }}
      >
        <ReportRichText html={comments} />
      </div>
    </div>
  )
}

function LiteratureSection({ literature }: { literature?: string | null }) {
  if (!literature || literature.trim().length === 0) return null
  return (
    <section className={styles.literatureSection}>
      <div className={styles.sectionHeading}>
        <h3 className={styles.sectionTitle}>Clinical Notes</h3>
      </div>
      <div className={styles.richContent}>
        <ReportContent value={literature} />
      </div>
    </section>
  )
}

function Watermark({ text, subText }: { text: string; subText?: string }) {
  return (
    <div className={styles.watermarkOverlay}>
      <div className={styles.watermarkSeal}>
        <div className={styles.watermarkInner}>
          <span className={styles.watermarkText}>{text}</span>
          {subText ? <span className={styles.watermarkSubText}>ID: {subText}</span> : null}
        </div>
      </div>
    </div>
  )
}

function ReportFooterMeta({
  data,
  resolved,
}: {
  data: LaboratoryReportData
  resolved: ReportSettings
}) {
  return (
    <>
      {data.generalValidation ? (
        <div className={styles.generalValidation}>
          <span>{resolved.useGeneraralValidation ? 'Verified By:' : 'Printed By:'}</span>
          <span className={styles.generalValidationName}>{data.generalValidation.username}</span>
        </div>
      ) : null}
      {resolved.showEndOfResult ? <span className={styles.endOfReport}>******End of Report ******</span> : null}
      {resolved.includeLimitations ? (
        <div className={`${styles.disclaimer} report-container`} data-disclaimer>
          <span className={styles.disclaimerLabel}>PLEASE NOTE:</span>{' '}
          <span>
            {resolved.limitations ||
              'This modality has its own limitations and the impression should be considered only as a professional opinion and correlated with clinical and other relevant patient data.'}
          </span>
        </div>
      ) : null}
      <div className={`${styles.versionFooter} pdf-hide-footer`}>Prime Laboratory System Basic</div>
    </>
  )
}

export function LaboratoryReport({
  data,
  settings,
  className,
  showWatermark,
  fallbackCompanyInfo,
}: LaboratoryReportProps) {
  const resolved = mergeReportSettings(settings ?? data.resultsettings)
  const shouldShowWatermark = showWatermark ?? resolved.includeWatermark
  const effectiveCompany = resolveEffectiveCompanyInfo(data.companyInfo, fallbackCompanyInfo)
  const testInfo = data.testInfo
  const method = testInfo?.method?.trim()
  const instrumentation = testInfo?.instrumentation?.trim()

  return (
    <div
      className={[styles.page, className].filter(Boolean).join(' ')}
      data-laboratory-report
      style={{ '--font-family': resolved.fontfamily } as CSSProperties}
    >
      <div className={styles.result}>
        <div data-report-header>
          <CompanyHeader
            companyInfo={data.companyInfo}
            settings={resolved}
            logourl={data.logourl}
            fallbackCompanyInfo={fallbackCompanyInfo}
          />
          <div
            className={styles.reportTitleBar}
            style={{ backgroundColor: resolved.mainReportHeaderBgColor, color: resolved.mainReportHeaderColor }}
          >
            MEDICAL LABORATORY REPORT
          </div>
          <PatientInformation data={data} settings={resolved} />
        </div>
        <div style={{ position: 'relative', width: '100%' }}>
          {shouldShowWatermark && effectiveCompany?.name ? (
            <Watermark text={effectiveCompany.name} subText={data.patientInformation?.fullpatientid} />
          ) : null}
          <section className={styles.resultsArea}>
            <div data-test-section>
              <TestResultsTable data={data} settings={resolved} />
              {data.hasDrugs && data.drugList ? <DrugsTable drugs={data.drugList} /> : null}
              <LiteratureSection literature={data.literatureReview} />
              <CommentsSection comments={data.comments} settings={resolved} />
              <SignatureBlock data={data} settings={resolved} />
              {resolved.showMethod && method ? (
                <div className={styles.methodLine}>
                  <span className={styles.methodLabel}>Method: </span>
                  <span className={styles.methodValue}>{method}</span>
                </div>
              ) : null}
              {resolved.showMethod && instrumentation ? (
                <div className={styles.methodLine}>
                  <span className={styles.methodLabel}>Instrumentation: </span>
                  <span className={styles.methodValue}>{instrumentation}</span>
                </div>
              ) : null}
            </div>
            <div data-report-footer>
              <ReportFooterMeta data={data} resolved={resolved} />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

/** Combined multi-test laboratory report matching Lobnos lab-report-multiple layout. */
export function CombinedLaboratoryReport({
  reports,
  settings,
  className,
  showWatermark,
  fallbackCompanyInfo,
}: CombinedLaboratoryReportProps) {
  const headerRef = useRef<HTMLDivElement | null>(null)
  const footerRef = useRef<HTMLDivElement | null>(null)
  const sectionRefs = useRef<Array<HTMLElement | null>>([])
  const [printPageStarters, setPrintPageStarters] = useState<Set<number>>(() => new Set([0]))
  const [footerForceBreak, setFooterForceBreak] = useState(false)

  const computePrintPageStarters = useCallback(() => {
    try {
      if (reports.length === 0) {
        setPrintPageStarters(new Set())
        setFooterForceBreak(false)
        return
      }
      const headerH = headerRef.current ? headerRef.current.offsetHeight : 0
      const pageHeightPx = 1122
      const marginPx = 38
      const contentHeight = pageHeightPx - marginPx * 2

      const starters = new Set<number>([0])
      let remaining = contentHeight - headerH

      for (let i = 0; i < reports.length; i++) {
        const el = sectionRefs.current[i]
        const h = el ? el.offsetHeight : 0
        if (i === 0) {
          remaining -= h
          continue
        }
        if (h <= remaining) {
          remaining -= h
        } else {
          starters.add(i)
          remaining = (contentHeight - headerH) - h
        }
      }

      const footerH = (footerRef.current?.offsetHeight || 0) + 32
      setFooterForceBreak(remaining < footerH)
      setPrintPageStarters(starters)
    } catch {
      setPrintPageStarters(new Set([0]))
      setFooterForceBreak(false)
    }
  }, [reports.length])

  useEffect(() => {
    computePrintPageStarters()
    const handleBeforePrint = () => computePrintPageStarters()
    window.addEventListener('beforeprint', handleBeforePrint)
    return () => window.removeEventListener('beforeprint', handleBeforePrint)
  }, [computePrintPageStarters])

  if (reports.length === 0) return null
  const primary = reports[0]
  const resolved = mergeReportSettings(settings ?? primary.resultsettings)
  const shouldShowWatermark = showWatermark ?? resolved.includeWatermark
  const effectiveCompany = resolveEffectiveCompanyInfo(primary.companyInfo, fallbackCompanyInfo)

  const renderHeader = (reportForHeader: LaboratoryReportData) => (
    <>
      <CompanyHeader
        companyInfo={reportForHeader.companyInfo ?? primary.companyInfo}
        settings={resolved}
        logourl={reportForHeader.logourl || primary.logourl}
        fallbackCompanyInfo={fallbackCompanyInfo}
      />
      <div
        className={styles.reportTitleBar}
        style={{ backgroundColor: resolved.mainReportHeaderBgColor, color: resolved.mainReportHeaderColor }}
      >
        MEDICAL LABORATORY REPORT
      </div>
      <PatientInformation data={reportForHeader} settings={resolved} isBulk />
    </>
  )

  return (
    <div
      className={[styles.page, className].filter(Boolean).join(' ')}
      data-laboratory-report
      style={{ '--font-family': resolved.fontfamily } as CSSProperties}
    >
      <div className={styles.result}>
        <div ref={headerRef} data-report-header className={styles.screenHeader}>
          {renderHeader(primary)}
        </div>
        <div style={{ position: 'relative', width: '100%' }}>
          {shouldShowWatermark && effectiveCompany?.name ? (
            <Watermark text={effectiveCompany.name} subText={primary.patientInformation?.fullpatientid} />
          ) : null}
          <section className={styles.resultsArea}>
            {reports.map((report, index) => {
              const testResolved = mergeReportSettings(settings ?? report.resultsettings)
              const method = report.testInfo?.method?.trim()
              const instrumentation = report.testInfo?.instrumentation?.trim()
              const isLast = index === reports.length - 1
              const isPageStarter = printPageStarters.has(index)
              return (
                <section
                  key={`${report.ascensionid ?? index}-${index}`}
                  ref={el => { sectionRefs.current[index] = el }}
                  className={[
                    styles.testSection,
                    isPageStarter && index > 0 ? styles.breakBeforePage : '',
                  ].filter(Boolean).join(' ')}
                  data-test-section
                  data-test-idx={index}
                >
                  {isPageStarter ? (
                    <div className={styles.pageHeaderMarker} aria-hidden="true">
                      {renderHeader(report)}
                    </div>
                  ) : null}
                  <TestResultsTable data={report} settings={testResolved} />
                  {report.hasDrugs && report.drugList ? <DrugsTable drugs={report.drugList} /> : null}
                  {testResolved.showMethod && method ? (
                    <div className={styles.methodLine}>
                      <span className={styles.methodLabel}>Method: </span>
                      <span className={styles.methodValue}>{method}</span>
                    </div>
                  ) : null}
                  {testResolved.showMethod && instrumentation ? (
                    <div className={styles.methodLine}>
                      <span className={styles.methodLabel}>Instrumentation: </span>
                      <span className={styles.methodValue}>{instrumentation}</span>
                    </div>
                  ) : null}
                  <CommentsSection comments={report.comments} settings={testResolved} />
                  <LiteratureSection literature={report.literatureReview} />
                  <hr className={styles.testSectionRule} />
                  <SignatureBlock data={report} settings={testResolved} showBarcodeOverride={isLast} />
                </section>
              )
            })}
            <div
              ref={footerRef}
              data-report-footer
              className={footerForceBreak ? styles.footerForceBreak : undefined}
            >
              <ReportFooterMeta data={primary} resolved={resolved} />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
