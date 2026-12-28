"use client"

import React, { useEffect } from "react"
import { useState } from "react"
import { customFetch } from "@/lib/api"
import { toast } from "sonner"
import { Button, Card, Table, Spinner, Pagination } from "react-bootstrap"
import { currencyFormatter } from "@/lib/utility"
import { DollarSign } from "lucide-react"
import DateFilterReusable from '@/components/DateFilterReusable'
import styles from '../../../styles/SmsTemplateList.module.css'

interface Commission {
     refererId: number
     referrer: string
     refererType: "practitioner" | "organization"
     commissionRate: number
     totalPayable: number
     totalPaid: number
     totalCommission: number
}

interface CommissionsResponse {
     commissions: Commission[]
     page: number
     pageSize: number
     total: number
}

export default function CommissionsPage() {
     const [commissions, setCommissions] = useState<Commission[]>([])
     const [loading, setLoading] = useState(false)
     const [pagination, setPagination] = useState({
          page: 1,
          pageSize: 10,
          total: 0
     })
     const [dateFilter, setDateFilter] = useState<string>("")
     const [startDate, setStartDate] = useState<string | undefined>(undefined)
     const [endDate, setEndDate] = useState<string | undefined>(undefined)

     async function loadCommissions(page: number = 1) {
          try {
               setLoading(true)
               const params: Record<string, string> = { page: page.toString() }
               if (startDate) params.startDate = startDate
               if (endDate) params.endDate = endDate

               const response = await customFetch<CommissionsResponse>({
                    path: "/billings/commissions",
                    params,
               })

               setCommissions(response.commissions || [])
               setPagination({
                    page: response.page || 1,
                    pageSize: response.pageSize || 10,
                    total: response.total || 0
               })
          } catch {
               toast.error("Failed to load commissions")
               setCommissions([])
          } finally {
               setLoading(false)
          }
     }

     useEffect(() => {
          loadCommissions()
     }, [startDate, endDate])

     return (
          <div className="pls-page-container">
               <div className="pls-page-header">
                    <div className="pls-page-title-group">
                         <h1 className="pls-page-title">
                              <DollarSign className="pls-page-title-icon" size={24} />
                              Referral Commissions
                         </h1>
                         <p className="pls-page-subtitle">
                              Audit referral commission accruals, payout calculations, and service volume totals.
                         </p>
                    </div>
               </div>

               <div className="pls-card">
                    <div className="pls-toolbar">
                         <div className="small fw-semibold text-muted">
                              Filter Payout Range:
                         </div>
                         <DateFilterReusable
                              label="Filter by date"
                              value={dateFilter}
                              onChange={(newVal) => setDateFilter(newVal)}
                              onDateRangeChange={(start, end) => {
                                   setStartDate(start)
                                   setEndDate(end)
                              }}
                              className="w-auto"
                         />
                    </div>

                    <div>
                         {loading && (
                              <div className="text-center py-5 text-muted small">
                                   <div className="spinner-border spinner-border-sm text-primary me-2" role="status" />
                                   Calculating commission accruals...
                              </div>
                         )}

                         {!loading && commissions.length > 0 && (
                              <div className="table-responsive">
                                   <table className="table align-middle mb-0">
                                        <thead>
                                             <tr>
                                                  <th style={{ paddingLeft: 18 }}>Referrer ID</th>
                                                  <th>Referrer Name</th>
                                                  <th>Type</th>
                                                  <th>Commission Rate</th>
                                                  <th className="text-end">Service Amount</th>
                                                  <th className="text-end" style={{ paddingRight: 18 }}>Commission Due</th>
                                             </tr>
                                        </thead>
                                        <tbody>
                                             {commissions.map((commission) => (
                                                  <tr key={`${commission.refererType}-${commission.refererId}`}>
                                                       <td style={{ paddingLeft: 18, fontVariantNumeric: 'tabular-nums' }} className="fw-medium">{commission.refererId}</td>
                                                       <td className="fw-semibold">{commission.referrer}</td>
                                                       <td>
                                                            <span className="pls-badge badge-muted">
                                                                 {commission.refererType}
                                                            </span>
                                                       </td>
                                                       <td style={{ fontVariantNumeric: 'tabular-nums' }}>{commission.commissionRate}%</td>
                                                       <td className="text-end" style={{ fontVariantNumeric: 'tabular-nums' }}>{currencyFormatter(commission.totalPayable)}</td>
                                                       <td className="text-end fw-bold" style={{ paddingRight: 18, color: '#15803d', fontVariantNumeric: 'tabular-nums' }}>
                                                            {currencyFormatter(commission.totalCommission)}
                                                       </td>
                                                  </tr>
                                             ))}
                                        </tbody>
                                        <tfoot>
                                             <tr>
                                                  <td colSpan={4} className="text-end fw-bold py-3">Total Commission Accrued:</td>
                                                  <td className="text-end fw-bold py-3" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                                       {currencyFormatter(commissions.reduce((sum, c) => sum + (c.totalPayable || 0), 0))}
                                                  </td>
                                                  <td className="text-end fw-bold py-3" style={{ paddingRight: 18, color: '#15803d', fontSize: '1rem', fontVariantNumeric: 'tabular-nums' }}>
                                                       {currencyFormatter(commissions.reduce((sum, c) => sum + (c.totalCommission || 0), 0))}
                                                  </td>
                                             </tr>
                                        </tfoot>
                                   </table>
                              </div>
                         )}

                         {!loading && commissions.length === 0 && (
                              <div className="text-center text-muted py-5">
                                   <DollarSign size={36} className="text-muted mb-2 opacity-50" />
                                   <p className="mb-0 fw-medium">No commissions data found for the selected date range.</p>
                                   <p className="small text-muted mt-1">Adjust the date filter above to view earlier payouts.</p>
                              </div>
                         )}
                    </div>
               </div>
          </div>
     )
}