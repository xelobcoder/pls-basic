"use client"

import { customFetch } from "@/lib/api"
import { useEffect, useState } from "react"
import { RevenueStats } from "./revenue-stats"
import { RevenueChart } from "./revenue-chart"
import DateFilterReusable from '../DateFilterReusable'


interface DailyRevenue {
	date: string
	revenue: number
	refunds: number
	discounts: number
	transactions: number
}

interface AnalyticsData {
	totalRevenue: number
	totalRefunds: number
	netRevenue: number
	totalDiscounts: number
	transactionCount: number
	startDate: string
	endDate: string
	dailyRevenue: DailyRevenue[]
}


export function RevenueOverview() {
	const [data, setData] = useState<AnalyticsData | null>(null)
	const [loading, setLoading] = useState(true)
	const [dateFilter, setDateFilter] = useState<string>("")
	const [startDate, setStartDate] = useState<string>(() => {
		const today = new Date()
		const dayOfWeek = today.getDay() // 0 = Sunday, 1 = Monday, etc.
		const monday = new Date(today)
		monday.setDate(today.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1)) // Go back to Monday
		return monday.toISOString().split('T')[0]
	})
	const [endDate, setEndDate] = useState<string>(() => {
		const today = new Date()
		const dayOfWeek = today.getDay()
		const sunday = new Date(today)
		sunday.setDate(today.getDate() + (dayOfWeek === 0 ? 0 : 7 - dayOfWeek)) // Go forward to Sunday
		return sunday.toISOString().split('T')[0]
	})

	const fetchAnalytics = async (start?: string, end?: string) => {
		setLoading(true)
		try {
			const params: Record<string, string> = {}
			if (start) params.startDate = start
			if (end) params.endDate = end

			const response = await customFetch<AnalyticsData>({
				path: '/analytics/billing',
				params
			})
			setData(response)
		} catch {
			// Handle error silently or log if needed
		} finally {
			setLoading(false)
		}
	}

	useEffect(() => {
		fetchAnalytics(startDate, endDate)
	}, [])

	if (loading) {
		return (
			<div className="d-flex align-items-center justify-content-center" style={{ height: '24rem' }}>
				<div className="spinner-border" role="status">
					<span className="visually-hidden">Loading...</span>
				</div>
			</div>
		)
	}

	if (!data) return null

	return (
		<div>
			{/* Header with Date Filter on the Right */}
			<div className="d-flex justify-content-end mb-4">
				<DateFilterReusable
					label="Filter by date"
					value={dateFilter}
					onChange={(newVal) => {
						setDateFilter(newVal)
					}}
					onDateRangeChange={(start, end) => {
						setStartDate(start)
						setEndDate(end)
						fetchAnalytics(start, end)
					}}
					className="w-auto"
				/>
			</div>

			<RevenueStats
				totalRevenue={data.totalRevenue}
				totalRefunds={data.totalRefunds}
				netRevenue={data.netRevenue}
				transactionCount={data.transactionCount}
			/>
			<div className="row g-4 py-3">
				<div className="col">
					<RevenueChart
						data={data.dailyRevenue}
						startDate={startDate}
						endDate={endDate}
					/>
				</div>
			</div>
		</div>
	)
}