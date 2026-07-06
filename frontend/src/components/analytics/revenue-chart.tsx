import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Line, LineChart, Area, AreaChart } from "recharts"
import { format } from "date-fns"
import { useState } from "react"
import { Button, ButtonGroup } from "react-bootstrap"
import { DailyRevenue } from "./types"

interface RevenueChartProps {
	data: DailyRevenue[]
	startDate: string
	endDate: string
	chartType?: 'bar' | 'line' | 'area'
}

export function RevenueChart({ data, startDate, endDate, chartType: initialChartType = 'bar' }: RevenueChartProps) {
	const [chartType, setChartType] = useState<'bar' | 'line' | 'area'>(initialChartType)
	const renderChart = () => {
		const commonProps = {
			data,
			margin: { top: 5, right: 30, left: 20, bottom: 5 }
		}

		const commonElements = (
			<>
				<CartesianGrid strokeDasharray="3 3" vertical={false} />
				<XAxis
					dataKey="date"
					tickLine={false}
					tickMargin={10}
					axisLine={false}
					tickFormatter={(value) => format(new Date(value), "MMM dd")}
				/>
				<YAxis
					tickLine={false}
					tickMargin={10}
					axisLine={false}
					tickFormatter={(value) => `₵${value}`}
				/>
				<Tooltip
					cursor={false}
					formatter={(value, name) => [`₵${value}`, name === 'revenue' ? 'Revenue' : 'Refunds']}
					labelFormatter={(label) => format(new Date(label), 'MMM dd, yyyy')}
				/>
			</>
		)

		switch (chartType) {
			case 'line':
				return (
					<LineChart {...commonProps}>
						{commonElements}
						<Line
							type="monotone"
							dataKey="revenue"
							stroke="#0d6efd"
							strokeWidth={2}
							dot={{ fill: '#0d6efd', strokeWidth: 2, r: 4 }}
						/>
						<Line
							type="monotone"
							dataKey="refunds"
							stroke="#dc3545"
							strokeWidth={2}
							dot={{ fill: '#dc3545', strokeWidth: 2, r: 4 }}
						/>
					</LineChart>
				)
			case 'area':
				return (
					<AreaChart {...commonProps}>
						{commonElements}
						<Area
							type="monotone"
							dataKey="revenue"
							stackId="1"
							stroke="#0d6efd"
							fill="#0d6efd"
							fillOpacity={0.6}
						/>
						<Area
							type="monotone"
							dataKey="refunds"
							stackId="2"
							stroke="#dc3545"
							fill="#dc3545"
							fillOpacity={0.6}
						/>
					</AreaChart>
				)
			default:
				return (
					<BarChart {...commonProps}>
						{commonElements}
						<Bar
							dataKey="revenue"
							fill="#0d6efd"
							radius={4}
						/>
						<Bar
							dataKey="refunds"
							fill="#dc3545"
							radius={4}
						/>
					</BarChart>
				)
		}
	}

	return (
		<div className="rounded border bg-light p-3">
			<div className="mb-3 d-flex justify-content-between align-items-start">
				<div>
					<h3 className="h5 mb-1">Revenue Overview</h3>
					<p className="text-muted small">
						{format(new Date(startDate), 'MMMM dd, yyyy')} - {format(new Date(endDate), 'MMMM dd, yyyy')}
					</p>
				</div>
				<ButtonGroup size="sm">
					<Button
						variant={chartType === 'bar' ? 'primary' : 'outline-primary'}
						onClick={() => setChartType('bar')}
					>
						Bar
					</Button>
					<Button
						variant={chartType === 'line' ? 'primary' : 'outline-primary'}
						onClick={() => setChartType('line')}
					>
						Line
					</Button>
					<Button
						variant={chartType === 'area' ? 'primary' : 'outline-primary'}
						onClick={() => setChartType('area')}
					>
						Area
					</Button>
				</ButtonGroup>
			</div>
			<div>
				<ResponsiveContainer width="100%" height={240}>
					{renderChart()}
				</ResponsiveContainer>
			</div>
		</div>
	)
}