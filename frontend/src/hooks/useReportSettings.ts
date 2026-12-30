import { useEffect, useState } from 'react'
import { customFetch, customPut } from '@/lib/api'

export interface CompanyInfoSettings {
     namefontsize: number
     color: string
     breakname: boolean
     subnameFontSize: number
     subnameColor: string
     headerType: 'default' | 'dondee' | 'fullwidth'
     fontFamily: string
}

export interface PatientInfoSettings {
     fontFamily: string
}

export interface TestBodySettings {
     fontSize: number
     fontFamily: string
     color: string
     highlightFlags: boolean
     hightFlagColor: string
     hasColorsForFlags: boolean
     lowFlagColor: string
     boldenParameter: boolean
     boldenValue: boolean
     boldenUnits: boolean
     trFirstColumnName: string
     trSecondColumnName: string
     trThirdColumnName: string
     trFourthColumnName: string
     trFifthColumnName: string
}

export interface CommentSettings {
     fontFamily: string
     fontSize: number
     color: string
     backgroundColor: string
     fontStyle: string
     fontWeight: string
     textAlign: string
     showHeading: boolean
     headingColor: string
}

export interface ReportSettings {
     fontfamily: string
     testnameColor: string
     testnameBackgroundColor: string
     testnameFontSize: number
     mainReportHeaderBgColor: string
     mainReportHeaderColor: string
     testTableHeaderBackgroundColor: string
     testTableHeaderTextColor: string
     testTableHeaderFontSize: number
     comments: CommentSettings
     companyInfo: CompanyInfoSettings
     patientInfo: PatientInfoSettings
     testBody: TestBodySettings
     includeSignature: boolean
     includeLimitations: boolean
     limitations: string
     showEndOfResult: boolean
     template: number
     includeWatermark: boolean
     includeBarcode: boolean
     useGeneraralValidation: boolean
     useIndividualValidations: boolean
     showMethod: boolean
     useReportTitle: boolean
     useInstrumentation: boolean
}

export interface ResultEntrySettings {
     resultLockAfter24Hours: number
     isPinOnResultEntry: number
     isPinOnResultViewAfter24Hours: number
     maximumResultValidation: number
     minimumResultValidation: number
     staffQualifiedToValidationResult: Array<number | string>
     showPastTestResult: number
     showTaTAnalysis: number
}

export const DEFAULT_REPORT_SETTINGS: ReportSettings = {
     fontfamily: 'Candara, Calibri, Segoe, "Segoe UI", Optima, Arial, sans-serif',
     testnameColor: '#4169e1',
     testnameBackgroundColor: 'white',
     testnameFontSize: 15,
     mainReportHeaderBgColor: '#4169e1',
     mainReportHeaderColor: '#ffffff',
     testTableHeaderBackgroundColor: '#4169e1',
     testTableHeaderTextColor: '#ffffff',
     testTableHeaderFontSize: 13,
     comments: {
          fontFamily: 'Candara, Calibri, Segoe, "Segoe UI", Optima, Arial, sans-serif',
          fontSize: 13,
          color: 'black',
          backgroundColor: 'transparent',
          fontStyle: 'normal',
          fontWeight: 'normal',
          textAlign: 'left',
          showHeading: true,
          headingColor: 'black',
     },
     companyInfo: {
          namefontsize: 25,
          color: '#4169e1',
          breakname: false,
          subnameFontSize: 13,
          subnameColor: '#1e293b',
          headerType: 'default',
          fontFamily: 'Candara, Calibri, Segoe, "Segoe UI", Optima, Arial, sans-serif',
     },
     patientInfo: { fontFamily: 'Candara, Calibri, Segoe, "Segoe UI", Optima, Arial, sans-serif' },
     testBody: {
          fontSize: 15,
          fontFamily: 'Candara, Calibri, Segoe, "Segoe UI", Optima, Arial, sans-serif',
          color: 'black',
          highlightFlags: true,
          hightFlagColor: '#b91c1c',
          hasColorsForFlags: true,
          lowFlagColor: '#1d4ed8',
          boldenParameter: true,
          boldenValue: false,
          boldenUnits: false,
          trFirstColumnName: 'Investigation',
          trSecondColumnName: 'Observed Value',
          trThirdColumnName: 'Units',
          trFourthColumnName: 'Range',
          trFifthColumnName: 'Flag',
     },
     includeSignature: true,
     includeLimitations: true,
     limitations: 'A definitive clinical diagnosis requires careful consideration of all relevant clinical and diagnostic data.',
     showEndOfResult: true,
     template: 1,
     includeWatermark: true,
     includeBarcode: true,
     useGeneraralValidation: true,
     useIndividualValidations: true,
     showMethod: true,
     useReportTitle: true,
     useInstrumentation: false,
}

export const DEFAULT_RESULT_ENTRY_SETTINGS: ResultEntrySettings = {
     resultLockAfter24Hours: 1,
     isPinOnResultEntry: 0,
     isPinOnResultViewAfter24Hours: 0,
     maximumResultValidation: 10,
     minimumResultValidation: 1,
     staffQualifiedToValidationResult: [],
     showPastTestResult: 1,
     showTaTAnalysis: 0,
}

export function mergeReportSettings(value?: Partial<ReportSettings> | null): ReportSettings {
     return {
          ...DEFAULT_REPORT_SETTINGS,
          ...value,
          comments: { ...DEFAULT_REPORT_SETTINGS.comments, ...value?.comments },
          companyInfo: { ...DEFAULT_REPORT_SETTINGS.companyInfo, ...value?.companyInfo },
          patientInfo: { ...DEFAULT_REPORT_SETTINGS.patientInfo, ...value?.patientInfo },
          testBody: { ...DEFAULT_REPORT_SETTINGS.testBody, ...value?.testBody },
     }
}

export function useReportSettings() {
     const [settings, setSettings] = useState<ReportSettings>(DEFAULT_REPORT_SETTINGS)
     const [resultEntrySettings, setResultEntrySettings] = useState<ResultEntrySettings>(DEFAULT_RESULT_ENTRY_SETTINGS)
     const [isLoading, setIsLoading] = useState(true)
     const [isSaving, setIsSaving] = useState(false)
     const [error, setError] = useState('')

     useEffect(() => {
          let active = true
          async function load() {
               try {
                    const [reportValue, entryValue] = await Promise.all([
                         customFetch<Partial<ReportSettings>>({ path: '/applicationsetting/resultsettings' }),
                         customFetch<Partial<ResultEntrySettings>>({ path: '/applicationsetting/resultentrysettings' }),
                    ])
                    if (!active) return
                    setSettings(mergeReportSettings(reportValue))
                    setResultEntrySettings({ ...DEFAULT_RESULT_ENTRY_SETTINGS, ...entryValue })
                    setError('')
               } catch (cause) {
                    if (active) setError(cause instanceof Error ? cause.message : 'Unable to load report settings')
               } finally {
                    if (active) setIsLoading(false)
               }
          }
          load()
          return () => { active = false }
     }, [])

     async function saveReportSettings(value: ReportSettings) {
          setIsSaving(true)
          try {
               const saved = await customPut<Partial<ReportSettings>>({ path: '/applicationsetting/resultsettings', body: value })
               const merged = mergeReportSettings(saved)
               setSettings(merged)
               setError('')
               return merged
          } catch (cause) {
               setError(cause instanceof Error ? cause.message : 'Unable to save report settings')
               throw cause
          } finally {
               setIsSaving(false)
          }
     }

     async function saveResultEntrySettings(value: ResultEntrySettings) {
          setIsSaving(true)
          try {
               const saved = await customPut<Partial<ResultEntrySettings>>({ path: '/applicationsetting/resultentrysettings', body: value })
               const merged = { ...DEFAULT_RESULT_ENTRY_SETTINGS, ...saved }
               setResultEntrySettings(merged)
               setError('')
               return merged
          } catch (cause) {
               setError(cause instanceof Error ? cause.message : 'Unable to save result entry settings')
               throw cause
          } finally {
               setIsSaving(false)
          }
     }

     return { settings, resultEntrySettings, isLoading, isSaving, error, saveReportSettings, saveResultEntrySettings }
}
