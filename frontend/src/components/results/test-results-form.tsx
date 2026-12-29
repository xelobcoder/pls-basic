import React from 'react'
import { Button, Form } from 'react-bootstrap'
import { useForm, SubmitHandler } from "react-hook-form"
import { LinkedDrug, TestCreationRule, TestResults } from '@/components/results/types'
import entryStyles from './test-results-form.module.css'
import { Save, ArrowLeft, ShieldCheck } from 'lucide-react'
import { RichTextEditor } from '@/components/editor/RichTextEditor'

interface TestResultsFormProps {
	testRules: TestCreationRule[]
	isCompleted: boolean
	onSubmit: SubmitHandler<TestResults>
	onSaveAndReturn?: SubmitHandler<TestResults>
	servicePanelName: string,
	isNew: boolean,
	isSubmitting: boolean
	validateResultsAction: () => void
	patient?: { age: number; ageType: string; gender: string } | null
	hasDrugs?: boolean
	drugs?: LinkedDrug[]
	drugResults?: Record<string, string>
	testId?: string
}

type AgeGroup = 'male' | 'female' | 'children' | 'neonates'
type Flag = 'H' | 'L' | 'N' | ''

const DRUG_SENSITIVITY_OPTIONS = [
	{ value: 'none', label: 'Not Tested' },
	{ value: 'sensitive', label: 'Sensitive' },
	{ value: 'resistant', label: 'Resistant' },
	{ value: 'intermediate', label: 'Intermediate' },
	{ value: 'reactive', label: 'Reactive' },
]

function getAgeGroup(patient: { age: number; ageType: string; gender: string }): AgeGroup {
	const ageTypeRaw = (patient.ageType || 'Yrs').toLowerCase()
	const age = patient.age ?? 0
	const gender = (patient.gender || '').toLowerCase()
	if (ageTypeRaw === 'days' && age <= 28) return 'neonates'
	if (ageTypeRaw === 'months' || (ageTypeRaw.startsWith('yr') && age < 18)) return 'children'
	if (gender === 'male' || gender === 'm') return 'male'
	return 'female'
}

function getRuleRange(rule: TestCreationRule, ageGroup: AgeGroup | null): { lower: string; upper: string } {
	if (rule.plan === 'limits' && ageGroup) {
		const pairs: Record<AgeGroup, { lower?: string | null; upper?: string | null }> = {
			male: { lower: rule.lowerLimitMale, upper: rule.upperLimitMale },
			female: { lower: rule.lowerLimitFemale, upper: rule.upperLimitFemale },
			children: { lower: rule.lowerLimitChildren, upper: rule.upperLimitChildren },
			neonates: { lower: rule.lowerLimitNeonates, upper: rule.upperLimitNeonates },
		}
		const specific = pairs[ageGroup]
		if (specific.lower || specific.upper) {
			return { lower: specific.lower || '', upper: specific.upper || '' }
		}
	}
	return { lower: rule.lowerLimit || '', upper: rule.upperLimit || '' }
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

function determineGreaterLessFlag(value: string | null | undefined, textReference?: string): Flag {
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

function determineLimitsFlag(value: string | null | undefined, lower: string, upper: string): Flag {
	const numericValue = Number.parseFloat(String(value ?? '').trim())
	const numericLower = Number.parseFloat(lower)
	const numericUpper = Number.parseFloat(upper)
	if (Number.isNaN(numericValue) || Number.isNaN(numericLower) || Number.isNaN(numericUpper)) return ''
	if (numericValue > numericUpper) return 'H'
	if (numericValue < numericLower) return 'L'
	return ''
}

function getRowTone(rule: TestCreationRule, value: string | null | undefined, ageGroup: AgeGroup | null): 'danger' | 'normal' | '' {
	const plan = (rule.plan || '').toLowerCase()
	if (plan === 'limits') {
		const { lower, upper } = getRuleRange(rule, ageGroup)
		const flag = determineLimitsFlag(value, lower, upper)
		if (flag === 'H' || flag === 'L') return 'danger'
		if (flag === '') {
			const numeric = Number.parseFloat(String(value ?? '').trim())
			if (!Number.isNaN(numeric) && lower && upper) return 'normal'
		}
		return ''
	}
	if (plan === 'greaterless' || plan === 'greaterlessequalto') {
		const flag = determineGreaterLessFlag(value, rule.textReference)
		if (flag === 'H' || flag === 'L') return 'danger'
		if (flag === 'N') return 'normal'
	}
	return ''
}

interface Biometry {
	BPD: string
	FL: string
	HC: string
	AC: string
}

function parseBiometryValue(rawValue?: string | null): Biometry {
	const fallback: Biometry = { BPD: '', FL: '', HC: '', AC: '' }
	if (!rawValue) return fallback

	try {
		const parsed = JSON.parse(rawValue)
		if (parsed && typeof parsed === 'object') {
			return {
				BPD: parsed.BPD ?? parsed.bpd ?? '',
				FL: parsed.FL ?? parsed.fl ?? '',
				HC: parsed.HC ?? parsed.hc ?? '',
				AC: parsed.AC ?? parsed.ac ?? '',
			}
		}
	} catch {
		// Not JSON, fall back to token parsing.
	}

	const getToken = (key: string) => {
		const match = rawValue.match(new RegExp(`${key}\\s*[:=]\\s*([0-9]*\\.?[0-9]+)`, 'i'))
		return match?.[1] || ''
	}

	return { BPD: getToken('BPD'), FL: getToken('FL'), HC: getToken('HC'), AC: getToken('AC') }
}

function calculateHadlockEfw({ BPD, FL, HC, AC }: Biometry): number | null {
	const bpd = Number(BPD)
	const fl = Number(FL)
	const hc = Number(HC)
	const ac = Number(AC)
	if ([bpd, fl, hc, ac].some((value) => Number.isNaN(value) || value <= 0)) return null

	const bpdCm = bpd / 10
	const flCm = fl / 10
	const hcCm = hc / 10
	const acCm = ac / 10

	const log10Efw =
		1.3596 +
		0.0064 * hcCm +
		0.0424 * acCm +
		0.174 * flCm +
		0.00061 * bpdCm * acCm -
		0.00386 * acCm * flCm

	return Math.round(Math.pow(10, log10Efw))
}

function BiometryInput({ value, onChange }: { value: string; onChange: (next: string) => void }) {
	const parsed = parseBiometryValue(value)
	const efw = calculateHadlockEfw(parsed)

	const update = (key: keyof Biometry, fieldValue: string) => {
		onChange(JSON.stringify({ ...parsed, [key]: fieldValue }))
	}

	return (
		<div>
			<div className="d-flex flex-wrap gap-2">
				{(['BPD', 'FL', 'HC', 'AC'] as const).map((key) => (
					<div key={key} style={{ minWidth: '70px' }}>
						<label className="small text-muted d-block mb-1">{key}</label>
						<Form.Control
							type="number"
							step="0.1"
							min="0"
							size="sm"
							value={parsed[key]}
							onChange={(event) => update(key, event.target.value)}
							style={{ width: '75px' }}
						/>
					</div>
				))}
			</div>
			<small className="text-muted d-block mt-1">
				{efw ? `Hadlock EFW: ${efw} g` : 'Enter BPD, FL, HC and AC (mm)'}
			</small>
		</div>
	)
}

export function TestResultsForm({
	testRules,
	onSubmit,
	onSaveAndReturn,
	validateResultsAction,
	servicePanelName,
	isSubmitting,
	isNew,
	isCompleted,
	patient,
	hasDrugs = false,
	drugs = [],
	drugResults = {},
	testId,
}: TestResultsFormProps) {
	const baseRows = React.useMemo(
		() => (testRules || []).filter((rule) => rule.plan !== 'drugSensitivity'),
		[testRules]
	)

	const drugRows = React.useMemo(() => {
		if (!hasDrugs || !drugs || drugs.length === 0) return []
		const existingDrugIDs = new Set(
			(testRules || [])
				.filter((rule) => rule.plan === 'drugSensitivity')
				.map((rule) => ((rule as TestCreationRule & { drugId?: string }).drugId || '').trim())
				.filter(Boolean)
		)
		return drugs
			.filter((drug) => !existingDrugIDs.has(drug.drugId))
			.map((drug) => ({
				id: 0,
				testId: testId || '',
				name: drug.name,
				value: null,
				hasUnits: false,
				units: '',
				plan: 'drugSensitivity',
				textReference: 'Sensitive | Resistant | Intermediate',
				upperLimit: '',
				lowerLimit: '',
				options: DRUG_SENSITIVITY_OPTIONS.map(option => option.value).join(','),
				drugId: drug.drugId,
				drugName: drug.name,
			}))
	}, [hasDrugs, drugs, testRules, testId])

	const buildRows = React.useCallback(() => [
		...baseRows.map(rule => ({
			id: rule.id,
			testId: testId || rule.testId || '',
			name: rule.name,
			value: rule.value || '',
			plan: rule.plan,
			drugId: (rule as TestCreationRule & { drugId?: string }).drugId,
			drugName: (rule as TestCreationRule & { drugName?: string }).drugName,
			upperLimit: rule.upperLimit || '',
			lowerLimit: rule.lowerLimit || '',
			textReference: rule.textReference || '',
			options: rule.options || '',
			plain: rule.plain || '',
		})),
		...drugRows.map(drug => ({
			id: drug.id,
			testId: drug.testId,
			name: drug.name,
			value: drugResults[drug.drugId] || 'none',
			plan: drug.plan,
			drugId: drug.drugId,
			drugName: drug.drugName,
			upperLimit: drug.upperLimit,
			lowerLimit: drug.lowerLimit,
			textReference: drug.textReference,
			options: drug.options,
			plain: '',
		})),
	], [baseRows, drugRows, drugResults, testId])

	const methods = useForm<TestResults>({
		defaultValues: { results: buildRows() }
	})

	React.useEffect(() => {
		methods.reset({ results: buildRows() })
	}, [buildRows, methods])

	const sortedRules = baseRows
	const sortedDrugRows = drugRows
	const ageGroup: AgeGroup | null = patient ? getAgeGroup(patient) : null

	const parseOptions = (raw: string) => (raw || '').split(',').map(option => option.trim()).filter(Boolean)

	const renderReference = (rule: TestCreationRule): React.ReactNode => {
		const plan = (rule.plan || '').toLowerCase()
		if (plan === 'limits') {
			const { lower, upper } = getRuleRange(rule, ageGroup)
			return lower || upper ? `${lower || 'min'}~${upper || 'max'}` : ''
		}
		if (plan === 'greaterless' || plan === 'greaterlessequalto') return rule.textReference || ''
		if (plan === 'textreference') {
			const references = (rule.textReference || '').split(/[\n,]/).map(part => part.trim()).filter(Boolean)
			return references.map((reference, index) => (
				<span key={index}>
					{reference}
					{index < references.length - 1 ? <br /> : null}
				</span>
			))
		}
		if (plan === 'fetalbiometry') {
			return rule.textReference || 'Hadlock EFW'
		}
		return rule.textReference || ''
	}

	const renderInput = (rule: TestCreationRule, index: number) => {
		const plan = (rule.plan || '').toLowerCase()
		const valuePath = `results.${index}.value` as const
		const id = `test-${rule.id}`

		if (plan === 'options') {
			const options = parseOptions(rule.options)
			return (
				<Form.Select
					id={id}
					value={methods.watch(valuePath) || ''}
					onChange={(event) => methods.setValue(valuePath, event.target.value)}
					size="sm"
				>
					<option value="">Select option</option>
					{options.map((option) => (
						<option key={option} value={option}>{option}</option>
					))}
				</Form.Select>
			)
		}

		if (plan === 'drugsensitivity') {
			return (
				<Form.Select
					id={id}
					value={methods.watch(valuePath) || 'none'}
					onChange={(event) => methods.setValue(valuePath, event.target.value)}
					size="sm"
				>
					{DRUG_SENSITIVITY_OPTIONS.map((option) => (
						<option key={option.value} value={option.value}>{option.label}</option>
					))}
				</Form.Select>
			)
		}

		if (plan === 'time' || plan === 'date' || plan === 'datetime') {
			const type = plan === 'datetime' ? 'datetime-local' : plan
			return <Form.Control id={id} type={type} size="sm" {...methods.register(valuePath)} />
		}

		if (plan === 'fetalbiometry') {
			return (
				<BiometryInput
					value={methods.watch(valuePath) || ''}
					onChange={(next) => methods.setValue(valuePath, next)}
				/>
			)
		}

		if (plan === 'greaterless' || plan === 'greaterlessequalto') {
			return <Form.Control id={id} type="text" inputMode="decimal" size="sm" {...methods.register(valuePath)} />
		}

		if (plan === 'limits') {
			return <Form.Control id={id} type="text" inputMode="decimal" size="sm" {...methods.register(valuePath)} />
		}

		if (plan === 'plain') {
			return <Form.Control as="textarea" id={id} rows={2} size="sm" {...methods.register(valuePath)} />
		}

		return <Form.Control id={id} type="text" size="sm" {...methods.register(valuePath)} />
	}

	const hasUltrasoundFields = sortedRules.some(
		(rule) => (rule.plan || '').toLowerCase() === 'ultrasoundfields'
	)

	const handleEnterNavigation = (event: React.KeyboardEvent<HTMLFormElement>) => {
		if (event.key !== 'Enter') return
		const target = event.target as HTMLElement | null
		if (!target || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON' || target.isContentEditable || target.closest('.ck-editor')) return
		event.preventDefault()
		const focusables = Array.from(
			event.currentTarget.querySelectorAll<HTMLElement>(
				'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])'
			)
		)
		const currentIndex = focusables.indexOf(target)
		if (currentIndex >= 0 && currentIndex + 1 < focusables.length) {
			focusables[currentIndex + 1].focus()
		}
	}

	return (
		<div>
			<div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 border-bottom pb-2">
				<h2 className="h5 fw-bold mb-0">{servicePanelName}</h2>
				{isCompleted && (
					<Button
						variant="outline-success"
						size="sm"
						onClick={() => { validateResultsAction() }}
					>
						<ShieldCheck size={16} className="me-1" />Validate Result
					</Button>
				)}
			</div>
			<Form onSubmit={methods.handleSubmit(onSubmit)} onKeyDown={handleEnterNavigation}>
				{hasUltrasoundFields ? (
					<div className="d-flex flex-column gap-3 my-2">
						{sortedRules.map((rule, index) => (
							<div
								key={rule.id || index}
								className="p-3 rounded border"
								style={{
									backgroundColor: 'var(--theme-card-bg, #ffffff)',
									borderColor: 'var(--bs-border-color, #d5d9de)',
								}}
							>
								<Form.Label htmlFor={`test-${rule.id}`} className="fw-bold mb-2">
									{rule.name}
								</Form.Label>
								<input type="hidden" {...methods.register(`results.${index}.id`)} />
								<input type="hidden" {...methods.register(`results.${index}.testId`)} />
								<input type="hidden" {...methods.register(`results.${index}.name`)} />
								<input type="hidden" {...methods.register(`results.${index}.plan`)} />
								<input type="hidden" {...methods.register(`results.${index}.textReference`)} />
								<input type="hidden" {...methods.register(`results.${index}.options`)} />
								<input type="hidden" {...methods.register(`results.${index}.plain`)} />
								<RichTextEditor
									value={methods.watch(`results.${index}.value`) || ''}
									onChange={(html) => methods.setValue(`results.${index}.value`, html, { shouldDirty: true })}
									placeholder={`Enter findings for ${rule.name}...`}
									minHeight={180}
								/>
							</div>
						))}
					</div>
				) : (
				<div className="table-responsive">
					<table className={`${entryStyles.entryTable} table table-bordered table-sm pls-result-entry-table`} aria-label="Laboratory result entry">
						<thead>
							<tr>
								<th style={{ width: '30%' }}>Parameter</th>
								<th style={{ width: '26%' }}>Value</th>
								<th style={{ width: '11%' }}>Unit</th>
								<th style={{ width: '22%' }}>Reference</th>
								<th style={{ width: '11%' }} className="d-none d-md-table-cell">Mode</th>
							</tr>
						</thead>
						<tbody>
							{sortedRules.length === 0 ? (
								<tr>
									<td colSpan={5} className="text-muted p-3">
										No parameters are configured for this test panel.
									</td>
								</tr>
							) : sortedRules.map((rule, index) => {
								const currentVal = methods.watch(`results.${index}.value`)
								const tone = getRowTone(rule, currentVal, ageGroup)
								const rowClass = tone === 'danger'
									? `table-danger ${entryStyles.rowDanger}`
									: tone === 'normal'
										? `table-success ${entryStyles.rowNormal}`
										: ''
								const liveFlag = (rule.plan || '').toLowerCase() === 'limits'
									? (() => {
										const { lower, upper } = getRuleRange(rule, ageGroup)
										return determineLimitsFlag(currentVal, lower, upper)
									})()
									: ((rule.plan || '').toLowerCase() === 'greaterless' || (rule.plan || '').toLowerCase() === 'greaterlessequalto')
										? determineGreaterLessFlag(currentVal, rule.textReference)
										: ''
								return (
								<tr key={rule.id || index} className={rowClass}>
									<td>
										<Form.Label htmlFor={`test-${rule.id}`}>{rule.name}</Form.Label>
										<input type="hidden" {...methods.register(`results.${index}.id`)} />
										<input type="hidden" {...methods.register(`results.${index}.testId`)} />
										<input type="hidden" {...methods.register(`results.${index}.name`)} />
										<input type="hidden" {...methods.register(`results.${index}.plan`)} />
										<input type="hidden" {...methods.register(`results.${index}.drugId`)} />
										<input type="hidden" {...methods.register(`results.${index}.drugName`)} />
										<input type="hidden" {...methods.register(`results.${index}.upperLimit`)} />
										<input type="hidden" {...methods.register(`results.${index}.lowerLimit`)} />
										<input type="hidden" {...methods.register(`results.${index}.textReference`)} />
										<input type="hidden" {...methods.register(`results.${index}.options`)} />
										<input type="hidden" {...methods.register(`results.${index}.plain`)} />
									</td>
									<td>{renderInput(rule, index)}</td>
									<td className="text-muted">{rule.hasUnits ? rule.units : ''}</td>
									<td className="text-muted">
										<div className="d-flex align-items-center justify-content-between gap-2">
											<span>{renderReference(rule)}</span>
											{(liveFlag === 'H' || liveFlag === 'L') && (
												<span className="badge bg-danger">{liveFlag}</span>
											)}
										</div>
									</td>
									<td className="text-muted d-none d-md-table-cell text-capitalize">
										<span className="badge bg-secondary bg-opacity-10 text-secondary border border-secondary-subtle">
											{rule.plan || 'plain'}
										</span>
									</td>
								</tr>
								)
							})}
						</tbody>
					</table>
				</div>
				)}

				{hasDrugs && sortedDrugRows.length > 0 && (
					<div className="mt-4">
						<h4 className="fw-semibold mb-3">Drugs Sensitivity Test</h4>
						<div className="table-responsive">
							<table className={`${entryStyles.entryTable} pls-result-entry-table`}>
								<thead>
									<tr>
										<th>Drug Name</th>
										<th>Sensitivity</th>
									</tr>
								</thead>
								<tbody>
									{sortedDrugRows.map((drug, index) => {
										const rowIndex = baseRows.length + index
										return (
											<tr key={"drug-" + drug.drugId}>
												<td>
													<Form.Label htmlFor={`test-${drug.drugId}`}>{drug.name}</Form.Label>
													<input type="hidden" {...methods.register(`results.${rowIndex}.id`)} />
													<input type="hidden" {...methods.register(`results.${rowIndex}.testId`)} />
													<input type="hidden" {...methods.register(`results.${rowIndex}.name`)} />
													<input type="hidden" {...methods.register(`results.${rowIndex}.plan`)} />
													<input type="hidden" {...methods.register(`results.${rowIndex}.drugId`)} />
													<input type="hidden" {...methods.register(`results.${rowIndex}.drugName`)} />
													<input type="hidden" {...methods.register(`results.${rowIndex}.textReference`)} />
													<input type="hidden" {...methods.register(`results.${rowIndex}.options`)} />
												</td>
												<td>{renderInput(drug, rowIndex)}</td>
											</tr>
										)
									})}
								</tbody>
							</table>
						</div>
					</div>
				)}

				<div className="d-flex flex-wrap gap-2 mt-3 border-top pt-3">
					<Button
						type="submit"
						variant="primary"
						size="sm"
						disabled={isSubmitting}
					>
						{isSubmitting ? (
							<>
								<span className="spinner-border spinner-border-sm me-2" />
								{isNew ? "Saving Record ......" : "Updating Record....."}
							</>
						) : (
							<><Save size={16} className="me-1" />Save Results</>
						)}
					</Button>
					{onSaveAndReturn && <Button type="button" variant="outline-primary" size="sm" disabled={isSubmitting} onClick={methods.handleSubmit(onSaveAndReturn)}><ArrowLeft size={16} className="me-1" />Save and Return</Button>}
				</div>
			</Form>
		</div>
	)
}
