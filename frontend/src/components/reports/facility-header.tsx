'use client'

import { useEffect, useState } from 'react'
import { customFetch } from '@/lib/api'
import Image from 'next/image'

interface FacilityInfo {
	ID: number
	FacilityName: string
	Address: string
	Phone: string
	Email: string
	Website: string
	Image: string
}

interface FacilityResponse {
	data: FacilityInfo[]
	meta: {
		page: number
		pageSize: number
		total: number
	}
}

export function FacilityHeader() {
	const [facility, setFacility] = useState<FacilityInfo | null>(null)
	const imageUrl = `/api/backend/facilities/images/${encodeURIComponent(facility?.Image || '')}`
	useEffect(() => {
		async function loadFacilityInfo() {
			try {
				const response = await customFetch<FacilityResponse>({
					path: '/facilities'
				})
				setFacility(response.data[0])
			} catch {
				console.error('Failed to load facility info')
			}
		}

		loadFacilityInfo()
	}, [])

	if (!facility) return null

	return (
		<div className="mb-8">
			<div className="flex justify-between items-start">
				<div className="flex gap-4">
					{/* <Image
						src={""}
						alt="Facility Logo"
						width="200"
						height="50"
						className="print:grayscale object-contain w-auto h-auto"
						onError={(e) => {
							e.currentTarget.src = "/logo.png"
						}}
					/> */}
				</div>
				<div className="text-sm space-y-1">
					<div className="flex items-center gap-2">

						<span>{facility.FacilityName}</span>
					</div>
					<div className="flex items-center gap-2">

						<span>{facility.Email}</span>
					</div>
					<div className="flex items-center gap-2">

						<span>{facility.Address}</span>
					</div>
					<div className="flex items-center gap-2">

						<span>{facility.Phone}</span>
					</div>
				</div>
			</div>
		</div>
	)
}