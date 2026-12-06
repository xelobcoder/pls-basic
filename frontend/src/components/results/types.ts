export interface TestCreationRule {
  id: number
  testId: string | null
  name: string
  value: string | null
  hasUnits: boolean
  units: string
  plan: string
  plain?: string
  textReference: string
  upperLimit: string
  lowerLimit: string
  upperLimitMale?: string | null
  lowerLimitMale?: string | null
  upperLimitFemale?: string | null
  lowerLimitFemale?: string | null
  upperLimitChildren?: string | null
  lowerLimitChildren?: string | null
  upperLimitNeonates?: string | null
  lowerLimitNeonates?: string | null
  options: string
  ordering?: number | string | null
  categoryid?: number | string | null
}

export interface LinkedDrug {
  drugId: string
  name: string
}

export interface TestResult {
  id: number
  testId: string
  name: string
  value: string
  plan: string
  drugId?: string
  drugName?: string
  upperLimit?: string
  lowerLimit?: string
  options?: string
  textReference?: string
  plain?: string
}

export interface TestResults {
  results: TestResult[]
}