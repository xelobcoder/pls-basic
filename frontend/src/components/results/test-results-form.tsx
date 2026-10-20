import React from 'react'
import { Button, Form, Table } from 'react-bootstrap'
import { useForm, SubmitHandler } from "react-hook-form"
import { LinkedDrug, TestCreationRule, TestResults } from '@/components/results/types'
import styles from '../../../styles/SmsTemplateList.module.css'
import { Save, ArrowLeft, ShieldCheck } from 'lucide-react'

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
				textReference: 'Reactive | Sensitive',
				upperLimit: '',
				lowerLimit: '',
				options: 'reactive,sensitive,none',
				drugId: drug.drugId,
				drugName: drug.name,
			}))
	}, [hasDrugs, drugs, testRules, testId])

	const methods = useForm<TestResults>({
		defaultValues: {
			results: [
				...baseRows.map(rule => ({
					id: rule.id,
					testId: testId || rule.testId || "",
					name: rule.name,
					value: rule.value || "",
					plan: rule.plan,
					drugId: (rule as TestCreationRule & { drugId?: string }).drugId,
					drugName: (rule as TestCreationRule & { drugName?: string }).drugName,
					upperLimit: rule.upperLimit,
					lowerLimit: rule.lowerLimit,
					textReference: rule.textReference,
					options: rule.options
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
					options: drug.options
				}))
			]
		}
	})

	// Reset form when testRules, drugs, or drugResults change
	React.useEffect(() => {
		methods.reset({
			results: [
				...baseRows.map(rule => ({
					id: rule.id,
					testId: testId || rule.testId || "",
					name: rule.name,
					value: rule.value || "",
					plan: rule.plan,
					drugId: (rule as TestCreationRule & { drugId?: string }).drugId,
					drugName: (rule as TestCreationRule & { drugName?: string }).drugName,
					upperLimit: rule.upperLimit,
					lowerLimit: rule.lowerLimit,
					textReference: rule.textReference,
					options: rule.options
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
					options: drug.options
				}))
			]
		})
	}, [baseRows, drugRows, drugResults, testId, methods])

	const sortedRules = baseRows
	const sortedDrugRows = drugRows

	const ageGroup: AgeGroup | null = patient ? getAgeGroup(patient) : null

	const renderInput = (rule: TestCreationRule, index: number) => {
		if (rule.plan === 'textReference') {
			return (
				<Form.Control
					as="textarea"
					id={`test-${rule.id}`}
					{...methods.register(`results.${index}.value`)}
					className="min-h-[100px]"
					placeholder="Enter detailed text..."
				/>
			)
		}

		if (rule.plan === 'options') {
			const options = rule.options.split(',').map(opt => opt.trim())
			return (
				<Form.Select
					value={methods.watch(`results.${index}.value`)}
					onChange={(e) => methods.setValue(`results.${index}.value`, e.target.value)}
					className="w-auto"
					size="sm"
				>
					<option value="">Select option</option>
					{options.map((option) => (
						<option key={option} value={option}>
							{option}
						</option>
					))}
				</Form.Select>
			)
		}

		if (rule.plan === 'drugSensitivity') {
			return (
				<Form.Select
					value={methods.watch(`results.${index}.value`) || 'none'}
					onChange={(e) => methods.setValue(`results.${index}.value`, e.target.value)}
					className="w-auto"
					size="sm"
				>
					<option value="none">None</option>
					<option value="reactive">Reactive</option>
					<option value="sensitive">Sensitive</option>
				</Form.Select>
			)
		}

		return (
			<Form.Control
				id={`test-${rule.id}`}
				{...methods.register(`results.${index}.value`)}
				type={rule.plan === 'limits' ? 'number' : 'text'}
				step={rule.plan === 'limits' ? 'any' : undefined}
				className="w-auto"
				placeholder="Enter value"
			/>
		)
	}
	return (
		<div>
			<div>
				<h1 className="h5 fw-semibold mb-3 border-bottom pb-2">{servicePanelName}</h1>
				{isCompleted && (
					<Button
						variant="outline-success"
						size="sm"
						onClick={() => { validateResultsAction() }}
						className="mb-4"
					>
						<ShieldCheck size={16} className="me-1" />Validate Result
					</Button>
				)}
			</div>
			<Form onSubmit={methods.handleSubmit(onSubmit)}>
				<div className="table-responsive">
					<table className={`${styles.table} pls-result-entry-table`} aria-label="Laboratory result entry">
						<thead>
							<tr>
								<th style={{ width: '35%' }}>Parameter</th>
								<th style={{ width: '25%' }}>Value</th>
								<th>Unit</th>
								<th>Reference</th>
								<th className="d-none d-md-table-cell">Mode</th>
								<th className="d-none d-md-table-cell">Constraints</th>
							</tr>
						</thead>
						<tbody>
							{sortedRules.map((rule, index) => (
								<tr key={index + 1}>
									<td>
										<Form.Label htmlFor={`test-${rule.id}`}>{rule.name}</Form.Label>
										<input type="hidden" {...methods.register(`results.${index}.id`)} value={rule.id} />
										<input type="hidden" {...methods.register(`results.${index}.testId`)} value={testId || rule.testId || ''} />
										<input type="hidden" {...methods.register(`results.${index}.name`)} value={rule.name} />
										<input type="hidden" {...methods.register(`results.${index}.drugId`)} value={(rule as unknown as { drugId?: string }).drugId || ''} />
										<input type="hidden" {...methods.register(`results.${index}.drugName`)} value={(rule as unknown as { drugName?: string }).drugName || ''} />
									</td>
									<td>
										{renderInput(rule, index)}
									</td>
									<td className="text-muted">
										{rule.hasUnits && rule.units}
									</td>
									<td className="text-muted">
										{(() => {
											const { lower, upper } = getRuleRange(rule, ageGroup)
											return (lower || upper)
												? <span>{lower || 'min'} - {upper || 'max'}</span>
												: null
										})()}
									</td>
									<td className="d-none d-md-table-cell">{rule.plan}</td>
									<td className="d-none d-md-table-cell small">{rule.plan === 'options' ? rule.options : rule.textReference || ''}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>

				{hasDrugs && sortedDrugRows.length > 0 && (
					<div className="mt-4">
						<h4 className="fw-semibold mb-3">Drugs Sensitivity</h4>
						<div className="table-responsive">
							<table className={styles.table}>
								<thead>
									<tr>
										<th>Drug Name</th>
										<th>Sensitivity</th>
									</tr>
								</thead>
								<tbody>
									{sortedDrugRows.map((drug, index) => (
										<tr key={"drug-" + drug.drugId}>
											<td>
												<Form.Label htmlFor={`test-${drug.drugId}`}>{drug.name}</Form.Label>
												<input type="hidden" {...methods.register(`results.${baseRows.length + index}.id`)} value={drug.id} />
												<input type="hidden" {...methods.register(`results.${baseRows.length + index}.testId`)} value={drug.testId} />
												<input type="hidden" {...methods.register(`results.${baseRows.length + index}.name`)} value={drug.name} />
												<input type="hidden" {...methods.register(`results.${baseRows.length + index}.drugId`)} value={drug.drugId} />
												<input type="hidden" {...methods.register(`results.${baseRows.length + index}.drugName`)} value={drug.drugName} />
											</td>
											<td>
												{renderInput(drug, baseRows.length + index)}
											</td>
										</tr>
									))}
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