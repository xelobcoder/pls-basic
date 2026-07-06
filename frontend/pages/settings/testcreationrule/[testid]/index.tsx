"use client"
import React, { useState, useEffect, useCallback } from "react"
import { Card, Button } from "react-bootstrap"
import { customFetch, customPost, customPut, customDelete } from "@/lib/api"
import { DataTable } from "@/components/patients/data-table"
import { ColumnDef } from "@tanstack/react-table"
import { Plus, Pencil, Trash, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { type ParameterFormValues, type PlanType } from "@/lib/validations/test-creation-rule"
import { TestParameterDialog } from "@/components/settings/test-parameter-dialog"
import { TestCategoryDialog } from "@/components/settings/test-field-category-single-dialog"
import { useRouter } from "next/router"


interface Category {
	id: number
	name: string
	testId: string
	createdBy: number
}

interface TestCreationRule {
	id: number
	name: string
	value?: string
	hasUnits: boolean
	units?: string
	plan: PlanType
	plain?: string
	ordering: number
	textReference?: string
	upperLimit?: string
	lowerLimit?: string
	upperLimitMale?: string
	lowerLimitMale?: string
	upperLimitFemale?: string
	lowerLimitFemale?: string
	upperLimitChildren?: string
	lowerLimitChildren?: string
	upperLimitNeonates?: string
	lowerLimitNeonates?: string
	underCategory: boolean
	categoryId?: number
	options?: string
	testId: string
}

export default function TestCreationRulePage() {
	const { testid } = useRouter().query
	const testId = testid as string
	const [rules, setRules] = useState<TestCreationRule[]>([])
	const [isLoading, setIsLoading] = useState(false)
	const [isDialogOpen, setIsDialogOpen] = useState(false)
	const [selectedParameter, setSelectedParameter] = useState<TestCreationRule | null>(null)
	const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false)
	const [selectedCategory, _setSelectedCategory] = useState<{ id?: number; name: string; testId: string } | null>(null)
	const [testcreationrulecategories, setTestCreationRuleCategories] = useState<Category[]>([])

	const fetchCategories = useCallback(async () => {
		try {
			const response = await customFetch<Category[]>({
				path: `/testcreationrulecategories/test/${testId}`,
			})
			setTestCreationRuleCategories(response)
		} catch {
			toast.error("Failed to fetch test categories")
		}
	}, [testId])

	const fetchRules = useCallback(async () => {
		try {
			setIsLoading(true)
			const response = await customFetch<TestCreationRule[]>({
				path: `/testcreationrules/test/${testId}`,
				headers: {
					'Content-Type': 'application/json'
				}
			})
			setRules(response)
		} catch {
			toast.error("Failed to fetch test parameters")
		} finally {
			setIsLoading(false)
		}
	}, [testId])

	useEffect(() => {
		fetchRules();
		fetchCategories()
	}, [fetchRules])

	const handleDelete = async (rule: TestCreationRule) => {
		try {
			setIsLoading(true)
			await customDelete({ path: `/testcreationrules/${rule.id}` })
			setRules(prev => prev.filter(r => r.id !== rule.id))
			toast.success("Parameter deleted successfully")
		} catch {
			toast.error("Failed to delete parameter")
		} finally {
			setIsLoading(false)
		}
	}

	const handleEdit = (rule: TestCreationRule) => {
		setSelectedParameter(rule)
		setIsDialogOpen(true)
	}


	const handleSubmit = async (values: ParameterFormValues) => {
		try {
			setIsLoading(true)
			const payload = {
				...values,
				testId,
			}

			if (selectedParameter) {
				const response = await customPut<TestCreationRule>({
					path: `/testcreationrules/${selectedParameter.id}`,
					body: {
						id: selectedParameter.id,
						...payload,
					},
				})
				setRules(prev => prev.map(rule =>
					rule.id === selectedParameter.id ? response : rule
				))
				toast.success("Parameter updated successfully")
			} else {
				const response = await customPost<TestCreationRule>({
					path: `/testcreationrules`,
					body: payload,
				})
				setRules(prev => [...prev, response])
				toast.success("Parameter created successfully")
			}

			setIsDialogOpen(false)
			setSelectedParameter(null)
		} catch {
			toast.error("Failed to save parameter")
		} finally {
			setIsLoading(false)
		}
	}

	const PLAN_LABELS: Record<string, string> = {
		input: "Input",
		plain: "Plain (Text Area)",
		options: "Dropdown",
		textReference: "Text Reference",
		limits: "Range / Limits",
		greaterLess: "Compare (> / <)",
		greaterLessEqualTo: "Compare (>= / <=)",
		fetalBiometry: "Fetal Biometry",
		ultrasoundFields: "Ultrasound",
		time: "Time",
		datetime: "Date & Time",
		date: "Date",
	}

	const renderLimitsPreview = (rule: TestCreationRule) => {
		const hasDemographic = rule.lowerLimitMale || rule.upperLimitMale ||
			rule.lowerLimitFemale || rule.upperLimitFemale ||
			rule.lowerLimitChildren || rule.upperLimitChildren ||
			rule.lowerLimitNeonates || rule.upperLimitNeonates
		if (hasDemographic) {
			return (
				<div style={{ fontSize: '0.75rem', lineHeight: '1.4' }}>
					<div>M: {rule.lowerLimitMale || '-'} – {rule.upperLimitMale || '-'}</div>
					<div>F: {rule.lowerLimitFemale || '-'} – {rule.upperLimitFemale || '-'}</div>
					<div>C: {rule.lowerLimitChildren || '-'} – {rule.upperLimitChildren || '-'}</div>
					<div>N: {rule.lowerLimitNeonates || '-'} – {rule.upperLimitNeonates || '-'}</div>
				</div>
			)
		}
		if (rule.lowerLimit || rule.upperLimit) {
			return <span>{rule.lowerLimit || '-'} – {rule.upperLimit || '-'}</span>
		}
		return <span className="text-muted">-</span>
	}

	const columns: ColumnDef<TestCreationRule>[] = [
		{ accessorKey: "name", header: "Parameter Name" },
		{
			accessorKey: "plan",
			header: "Type",
			cell: ({ row }) => PLAN_LABELS[row.original.plan] || row.original.plan
		},
		{
			id: "reference",
			header: "Reference",
			cell: ({ row }) => {
				const rule = row.original
				if (rule.plan === 'limits') return renderLimitsPreview(rule)
				if (rule.plan === 'options') return <span style={{ fontSize: '0.8rem' }}>{rule.options}</span>
				if (rule.plan === 'textReference' || rule.plan === 'greaterLess' || rule.plan === 'greaterLessEqualTo') {
					return <span style={{ fontSize: '0.8rem' }}>{rule.textReference}</span>
				}
				return <span className="text-muted">-</span>
			}
		},
		{
			accessorKey: "hasUnits",
			header: "Units",
			cell: ({ row }) => row.original.hasUnits ? (row.original.units || 'Yes') : '-'
		},
		{ accessorKey: "ordering", header: "Order" },
		{
			id: "actions",
			cell: ({ row }) => {
				const rule = row.original
				return (
					<div className="d-flex align-items-center justify-content-end gap-2">
						<Button
							variant="outline-primary"
							size="sm"
							onClick={() => handleEdit(rule)}
						>
							<Pencil size={16} />
						</Button>

						<Button
							variant="outline-danger"
							size="sm"
							onClick={() => handleDelete(rule)}
						>
							<Trash size={16} />
						</Button>
					</div>
				)
			},
		},
	]

	return (
		<Card>
			<Card.Header>
				<div className="d-flex justify-content-between align-items-center">
					<div>
						<Card.Title>Test Parameters</Card.Title>
						<div className="text-muted small">Manage test parameters and rules</div>
					</div>
					<div className="d-flex gap-2">
						<Button size="sm" variant="outline-secondary" onClick={() => { fetchRules(); fetchCategories(); }}>
							<RefreshCw size={16} className="me-2" />
							Refresh
						</Button>
						<Button size="sm" onClick={() => setIsDialogOpen(true)}>
							<Plus size={16} className="me-2" />
							Add Parameter
						</Button>
						<Button
							size="sm"
							onClick={() => setIsCategoryDialogOpen(true)}
						>
							<Plus size={16} className="me-2" />
							Create Field Category
						</Button>
					</div>
				</div>
			</Card.Header>
			<Card.Body>
				<DataTable
					columns={columns}
					data={rules}
					pageCount={1}
					pagination={{ pageIndex: 0, pageSize: rules.length }}
					onPaginationChange={() => { }}
					isLoading={isLoading}
				/>
			</Card.Body>
			<TestParameterDialog
				open={isDialogOpen}
				onOpenChange={setIsDialogOpen}
				selectedParameter={selectedParameter ? {
					name: selectedParameter.name,
					value: selectedParameter.value,
					hasUnits: selectedParameter.hasUnits,
					units: selectedParameter.units,
					plan: selectedParameter.plan,
					plain: selectedParameter.plain,
					ordering: selectedParameter.ordering,
					textReference: selectedParameter.textReference,
					upperLimit: selectedParameter.upperLimit,
					lowerLimit: selectedParameter.lowerLimit, upperLimitMale: selectedParameter.upperLimitMale,
					lowerLimitMale: selectedParameter.lowerLimitMale,
					upperLimitFemale: selectedParameter.upperLimitFemale,
					lowerLimitFemale: selectedParameter.lowerLimitFemale,
					upperLimitChildren: selectedParameter.upperLimitChildren,
					lowerLimitChildren: selectedParameter.lowerLimitChildren,
					upperLimitNeonates: selectedParameter.upperLimitNeonates,
					lowerLimitNeonates: selectedParameter.lowerLimitNeonates, underCategory: selectedParameter.underCategory,
					categoryId: selectedParameter.categoryId,
					options: selectedParameter.options,
				} : undefined}
				onSubmit={handleSubmit}
				isLoading={isLoading}
				testId={testId}
				testcreationrulecategories={testcreationrulecategories}
			/>

			<TestCategoryDialog
				open={isCategoryDialogOpen}
				testcreationrulecategories={testcreationrulecategories}
				onOpenChange={setIsCategoryDialogOpen}
				selectedCategory={selectedCategory || undefined}
				testId={testId}
				fetchCategories={fetchCategories}
			/>
		</Card>
	)
}

