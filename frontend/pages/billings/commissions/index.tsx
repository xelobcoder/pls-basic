"use client"

import React, { useEffect } from "react"
import { useState } from "react"
import { customFetch } from "@/lib/api"
import { toast } from "sonner"
import { Button, Card, Table, Spinner, Pagination } from "react-bootstrap"
import { currencyFormatter } from "@/lib/utility"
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

               setCommissions(response.commissions)
               setPagination({
                    page: response.page,
                    pageSize: response.pageSize,
                    total: response.total
               })
          } catch (error) {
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
          <div className="container py-4">
               <Card>
                    <Card.Header>
                         <div className="d-flex justify-content-between align-items-start">
                              <div>
                                   <Card.Title>Commissions Report</Card.Title>
                                   <Card.Subtitle className="text-muted">
                                        View total commissions earned by referrers within a date range
                                   </Card.Subtitle>
                              </div>
                              <DateFilterReusable
                                   label="Filter by date"
                                   value={dateFilter}
                                   onChange={(newVal) => {
                                        setDateFilter(newVal)
                                   }}
                                   onDateRangeChange={(start, end) => {
                                        setStartDate(start)
                                        setEndDate(end)
                                   }}
                                   className="w-auto"
                              />
                         </div>
                    </Card.Header>
                    <Card.Body>

                         {commissions.length > 0 && (
                              <>
                                   <div className="table-responsive">
                                        <table className={`${styles.table}`}>
                                             <thead>
                                                  <tr>
                                                       <th>Referer ID</th>
                                                       <th>Referrer</th>
                                                       <th>Type</th>
                                                       <th>Commission Rate</th>
                                                       <th>Service Amount</th>
                                                       <th>Total Commission</th>
                                                  </tr>
                                             </thead>
                                             <tbody>
                                                  {commissions.map((commission) => (
                                                       <tr key={`${commission.refererType}-${commission.refererId}`}>
                                                            <td>{commission.refererId}</td>
                                                            <td>{commission.referrer}</td>
                                                            <td>
                                                                 <span className={`badge ${commission.refererType === 'practitioner' ? 'bg-primary' : 'bg-success'}`}>
                                                                      {commission.refererType.charAt(0).toUpperCase() + commission.refererType.slice(1)}
                                                                 </span>
                                                            </td>
                                                            <td className="text-center">{commission.commissionRate}%</td>
                                                            <td className="text-end">{currencyFormatter(commission.totalPayable)}</td>
                                                            <td className="text-end fw-bold">
                                                                 {currencyFormatter(commission.totalCommission)}
                                                            </td>
                                                       </tr>
                                                  ))}
                                             </tbody>
                                             <tfoot>
                                                  <tr>
                                                       <td colSpan={5} className="text-end fw-bold">Total:</td>
                                                       <td className="text-end fw-bold">
                                                            {currencyFormatter(commissions.reduce((sum, c) => sum + c.totalCommission, 0))}
                                                       </td>
                                                  </tr>
                                             </tfoot>
                                        </table>
                                   </div>
                              </>
                         )}

                         {commissions.length === 0 && !loading && (
                              <div className="text-center text-muted py-4">
                                   <p>No commissions data available. Select a date range and generate the report.</p>
                              </div>
                         )}
                    </Card.Body>
               </Card>
          </div>
     )
}