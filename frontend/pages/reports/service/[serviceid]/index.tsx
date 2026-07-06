'use client'

import { useRouter } from 'next/router'
import { FormalLabReport } from '@/components/reports/formal-lab-report'

export default function ReportViewForService() {
	const router = useRouter()
	const rawServiceId = Array.isArray(router.query.serviceid) ? router.query.serviceid[0] : router.query.serviceid
	const isMulti = rawServiceId === 'multi'

	const billingId = Array.isArray(router.query.billingid)
		? router.query.billingid[0]
		: Array.isArray(router.query.billingId)
			? router.query.billingId[0]
			: router.query.billingid || router.query.billingId
	const selectedServicesValue = Array.isArray(router.query.services)
		? router.query.services[0]
		: Array.isArray(router.query.serviceIds)
			? router.query.serviceIds[0]
			: router.query.services || router.query.serviceIds || ''
	const selectedServiceIds = String(selectedServicesValue)
		.split(',')
		.map((value) => value.trim())
		.filter(Boolean)

	if (isMulti) {
		// Multi-service report: all IDs are in ?services=id1,id2,...
		return <FormalLabReport serviceIds={selectedServiceIds} />
	}

	return <FormalLabReport serviceId={rawServiceId} billingId={billingId} selectedServiceIds={selectedServiceIds} />
}
