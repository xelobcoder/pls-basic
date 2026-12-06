import type { ReportSettings } from '@/hooks/useReportSettings'

export interface LaboratoryReportCompanyInfo {
  name: string
  address: string
  street?: string
  phonenumber?: string
  email?: string
  prNum?: string
  alternativenumber?: string
  additionalInfo?: string
  website?: string
  motto?: string
}

export interface LaboratoryReportPatientInformation {
  firstname: string
  lastname: string
  middlename?: string
  fullpatientid: string
  age: number
  agetype: string
  gender: string
  dob?: string
  organization?: string
}

export interface LaboratoryReportReferrer {
  clinicianId?: number
  organizationId?: number
  facility_name?: string
  facility_email?: string
  facility_phone?: string
  clinician_name?: string
  clinician_email?: string
  clinician_phone?: string
}

export interface LaboratoryReportSampling {
  id?: number
  billingid?: string | number
  collectionEndDate?: string
  resultEntryEnd?: string
}

export interface LaboratoryReportTestInfo {
  reportitle?: string
  method?: string
  instrumentation?: string
}

export interface LaboratoryReportCategory {
  categoryid: number
  categoryname: string
  testid?: string
}

export interface LaboratoryReportDrug {
  ascensionid: number
  id: number
  sensitivity: string
  drug: string
}

export interface LaboratoryReportValidator {
  username: string
  employeeid: number
}

export interface LaboratoryReportRecord {
  id?: number
  name?: string
  plan?: string
  value?: string | number | null
  hasUnits?: boolean
  units?: string
  textReference?: string
  plain?: string
  lowerlimit?: string | number | null
  upperlimit?: string | number | null
  ordering?: number | string
  categoryid?: number | string | null
  flag?: string | null
  indicator?: string | null
}

/** The Lobnos-compatible payload returned as `report` by the printout endpoint. */
export interface LaboratoryReportData {
  ascensionid?: number
  patientid?: number
  billingid?: string | number
  companyInfo?: LaboratoryReportCompanyInfo | null
  patientInformation?: LaboratoryReportPatientInformation | null
  referrerFacility?: LaboratoryReportReferrer | null
  records: LaboratoryReportRecord[]
  resultsettings?: Partial<ReportSettings> | null
  testname?: string | null
  testInfo?: LaboratoryReportTestInfo | null
  testdetailcategory?: LaboratoryReportCategory[] | null
  samplingInformation?: LaboratoryReportSampling | null
  comments?: string | null
  literatureReview?: string | null
  hasDrugs?: boolean
  drugList?: LaboratoryReportDrug[] | null
  validators?: LaboratoryReportValidator[] | null
  resultentry?: string | null
  enteredOn?: string | null
  lastupdatedon?: string | null
  generalValidation?: { username: string } | null
  logourl?: string | null
}
