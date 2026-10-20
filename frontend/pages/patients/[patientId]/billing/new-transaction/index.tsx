"use client"
import { useState, useEffect } from "react"
import { customFetch, customPost } from "@/lib/api"
import { toast } from "sonner"
import { Form, Card, Button } from 'react-bootstrap'
import type {
  Organization,
  Practitioner,
  TestPanel,
  CartItem,
  TransactionType,
  ApiResponse,
  Patient
} from "@/components/billing/types"
import { useRouter } from "next/router"
import { PatientInfo } from "@/components/billing/patient-info"
import Select from 'react-select'
import { Cart } from "@/components/billing/cart"
import { useApp } from "@/context/AppContext"
import { buildReceiptUrl } from "@/lib/receipt-preferences"
import { dailyRequestUrl } from '@/lib/laboratory-workflow'

interface PaymentModeOption {
  id: number
  name: string
  isActive: boolean
}

interface CreateTransactionResponse {
  billingId: string
  patientId: string
  count: number
}


const reactSelectCustomStyles = {
  control: (base: any) => ({
    ...base,
    height: "40px",
    minHeight: "30px",
    fontSize: '13px'
  }),
  input: (provided: any) => ({
    ...provided,
    height: '35px',
    fontSize: '13px'
  }),
  menu: (base: any) => ({
    ...base,
    maxHeight: "400px",
    fontSize: '12px',
    zIndex: 1060,
  }),
  menuList: (base: any) => ({
    ...base,
    maxHeight: "400px",
  }),
  valueContainer: (base: any) => ({
    ...base,
    overflow: "visible",
  }),
  singleValue: (base: any) => ({
    ...base,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  }),
};

export default function NewTransactionPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [practitioners, setPractitioners] = useState<Practitioner[]>([])
  const [testPanels, setTestPanels] = useState<TestPanel[]>([])
  const [paymentModes, setPaymentModes] = useState<PaymentModeOption[]>([])
  const [cart, setCart] = useState<CartItem[]>([])
  const [patient, setPatient] = useState<Patient | null>(null)
  const [discount, setDiscount] = useState(0)
  const [transactionType, setTransactionType] = useState<TransactionType>({ type: "walking" })
  const [collectInitialPayment, setCollectInitialPayment] = useState(true)
  const [selectedPaymentMode, setSelectedPaymentMode] = useState('')
  const [initialPaymentAmount, setInitialPaymentAmount] = useState(0)
  const [pricingTier, setPricingTier] = useState<'normal' | 'corporate' | 'nhis' | 'phis' | 'staff' | 'insurance' | 'partner'>('normal')
  const billedby = useApp()?.user?.employeeid
  const selectedBillingId = Array.isArray(router.query.billingId) ? router.query.billingId[0] : router.query.billingId
  const subtotal = cart.reduce((sum, item) => sum + item.price, 0)
  const discountAmount = discount
  const totalPricing = Math.max(0, subtotal - discountAmount)

  useEffect(() => {
    if (collectInitialPayment) {
      setInitialPaymentAmount(Number(totalPricing.toFixed(2)))
    }
  }, [collectInitialPayment, totalPricing])

  useEffect(() => {
    // Update cart prices when pricing tier changes
    setCart(prev => prev.map(item => ({
      ...item,
      price: getPriceForPatient(item)
    })))
  }, [pricingTier, patient])

  useEffect(() => {
    async function fetchPatient() {
      if (!router.query.patientId) return
      try {
        const data = await customFetch<Patient>({
          path: `/clients/${router.query.patientId}`,
        })
        setPatient(data)

        // Auto-detect pricing tier based on patient organization
        const org = data.patientOrganization?.toLowerCase()
        if (org?.includes('nhis')) setPricingTier('nhis')
        else if (org?.includes('corporate') || org?.includes('company')) setPricingTier('corporate')
        else if (org?.includes('phis')) setPricingTier('phis')
        else if (org?.includes('staff')) setPricingTier('staff')
        else if (org?.includes('insurance')) setPricingTier('insurance')
        else if (org?.includes('partner')) setPricingTier('partner')
        else setPricingTier('normal')
      } catch (error) {
        toast.error("Failed to load patient information")
      }
    }
    fetchPatient()
  }, [router.query.patientId])

  const getPriceForPatient = (test: TestPanel) => {
    switch (pricingTier) {
      case 'nhis': return test.nhisPrice
      case 'corporate': return test.corporatePrice
      case 'phis': return test.phisPrice
      case 'staff': return test.staffPrice
      case 'insurance': return test.insurancePrice
      case 'partner': return test.partnerPrice
      default: return test.price
    }
  }

  const addToCart = (test: TestPanel) => {
    setCart(prev => {
      const existing = prev.find(item => item.primKey === test.primKey)
      if (existing) return prev
      const price = getPriceForPatient(test)
      return [...prev, { ...test, price }]
    })
  }

  const removeFromCart = (primKey: number) => {
    setCart(prev => prev.filter(item => item.primKey !== primKey))
  }

  const handleCompleteTransaction = async () => {
    try {
      setLoading(true);

      if (!router.query.patientId) {
        toast.error('Patient is required for this transaction')
        return
      }

      if (cart.length === 0) {
        toast.error('Please add at least one test panel')
        return
      }

      if (collectInitialPayment && initialPaymentAmount < 0) {
        toast.error('Initial payment amount cannot be negative')
        return
      }

      if (collectInitialPayment && initialPaymentAmount > totalPricing) {
        toast.error('Initial payment cannot exceed the total amount')
        return
      }

      if (collectInitialPayment && initialPaymentAmount > 0 && !billedby) {
        toast.error('Unable to record payment: missing logged-in staff')
        return
      }

      if (collectInitialPayment && initialPaymentAmount > 0 && !selectedPaymentMode) {
        toast.error('Please select a payment mode')
        return
      }

      const transactionData = {
        patientId: router.query.patientId,
        billingId: selectedBillingId,
        services: cart.map(item => ({
          testId: item.testId,
          patientId: router.query.patientId,
          price: item.price,
          refererType: transactionType.type,
          refererId: transactionType.id,
          billedBy: billedby?.toString()
        })),
        discount,
        total: totalPricing,
        pricingTier
      };

      const response = await customPost<CreateTransactionResponse>({
        path: '/services',
        body: transactionData
      });

      const createdBillingId = response.billingId
      let paidNow = 0

      if (collectInitialPayment && initialPaymentAmount > 0) {
        const billedByNum = typeof billedby === 'string' ? parseInt(billedby, 10) : billedby
        await customPost({
          path: '/payment-history/bulk',
          body: {
            billingId: createdBillingId,
            billedBy: billedByNum || 0,
            payments: [
              {
                paymentMode: selectedPaymentMode,
                amount: Number(initialPaymentAmount.toFixed(2)),
                transactionType: 'CREDIT',
              },
            ],
          },
        })
        paidNow = Number(initialPaymentAmount.toFixed(2))
      }

      const remainingAmount = Number((totalPricing - paidNow).toFixed(2))

      if (remainingAmount > 0) {
        toast.success('Transaction saved. Continue to complete payment.');
        router.push(`/patients/payment/${createdBillingId}`)
      } else {
        toast.success('Transaction completed successfully');
        window.open(buildReceiptUrl(createdBillingId, { autoPrint: true }), '_blank')
        router.push(dailyRequestUrl(createdBillingId))
      }

      setCart([]);
      setDiscount(0);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to complete transaction'
      toast.error(message)
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true)
        const [orgsResponse, practResponse, panelsResponse, paymentModesResponse] = await Promise.all([
          customFetch<ApiResponse<Organization>>({
            path: "/organizations",
            params: { pageSize: 500 }
          }),
          customFetch<ApiResponse<Practitioner>>({
            path: "/practitioners",
            params: { pageSize: 500 }
          }),
          customFetch<TestPanel[]>({
            path: "/panels",
            params: { pageSize: 500 }
          }),
          customFetch<PaymentModeOption[]>({ path: '/payment-modes' }),
        ])

        setOrganizations(orgsResponse.data)
        setPractitioners(practResponse.data)
        setTestPanels(panelsResponse)
        const activePaymentModes = (paymentModesResponse || []).filter(mode => mode.isActive)
        setPaymentModes(activePaymentModes)

        // Set default payment mode to CASH
        const cashMode = activePaymentModes.find(mode => mode.name?.toLowerCase() === 'cash')
        if (cashMode) {
          setSelectedPaymentMode(cashMode.id.toString())
        } else if (activePaymentModes.length > 0) {
          setSelectedPaymentMode(activePaymentModes[0].id.toString())
        }
      } catch {
        toast.error("Failed to load required data")
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  const organizationOptions = organizations.map(org => ({
    value: org.id,
    label: org.name
  }))

  const testPanelOptions = testPanels.map(panel => ({
    value: panel.primKey,
    label: panel.name,
    data: panel
  }))


  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center min-vh-50">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="container-fluid py-2">
      <Card className="border shadow-sm mb-3">
        <Card.Body className="p-2">
          <div className="fw-semibold text-dark mb-1">Patient Information</div>
          <div className="overflow-auto">
            <PatientInfo patientId={router.query.patientId as string} singleRow />
          </div>
        </Card.Body>
      </Card>

      <Card className="border-0 shadow-sm mb-3">
        <Card.Body className="p-3 d-flex flex-column flex-lg-row justify-content-between gap-3 align-items-lg-center">
          <div>
            <h6 className="mb-1">New Billing Transaction</h6>
            <p className="text-muted small mb-0">Add tests, capture payment, and finish checkout from one screen.</p>
          </div>
          <div className="d-flex gap-3 flex-wrap">
            <div className="px-2 py-1 rounded bg-light border">
              <div className="text-muted small">Panels</div>
              <div className="fw-semibold">{cart.length}</div>
            </div>
            <div className="px-2 py-1 rounded bg-light border">
              <div className="text-muted small">Subtotal</div>
              <div className="fw-semibold">GHS {subtotal.toFixed(2)}</div>
            </div>
            <div className="px-2 py-1 rounded bg-light border">
              <div className="text-muted small">Total</div>
              <div className="fw-semibold text-success">GHS {totalPricing.toFixed(2)}</div>
            </div>
          </div>
        </Card.Body>
      </Card>
      <div className="row g-3">
        {/* Left column - Forms */}
        <div className="col-lg-8">
          <div className="d-flex flex-column gap-3">
            <Card className="border shadow-sm">
              <Card.Body className="p-3">
                <div className="row g-3 align-items-end">
                  <div className="col-md-6">
                    <Form.Label className="fw-semibold text-muted mb-1">Transaction Type</Form.Label>
                    <Select
                      options={[
                        { value: "walking", label: "Walking Patient" },
                        { value: "organization", label: "Organization" },
                        { value: "practitioner", label: "Practitioner" }
                      ]}
                      value={{
                        value: transactionType.type,
                        label: transactionType.type === "walking" ? "Walking Patient" :
                          transactionType.type === "organization" ? "Organization" : "Practitioner"
                      }}
                      styles={reactSelectCustomStyles}
                      onChange={(option) => {
                        if (option) {
                          setTransactionType({ type: option.value as "walking" | "organization" | "practitioner" })
                        }
                      }}
                      className="basic-single"
                      classNamePrefix="select"
                    />
                  </div>
                  <div className="col-md-6">
                    <Form.Label className="fw-semibold text-muted mb-1">Test Panels</Form.Label>
                    <Select
                      options={testPanelOptions}
                      placeholder="Search test panels..."
                      isClearable
                      styles={reactSelectCustomStyles}
                      onChange={(option) => {
                        if (option?.data) {
                          addToCart(option.data)
                        }
                      }}
                      className="basic-single"
                      classNamePrefix="select"
                    />
                  </div>

                  <div className="col-md-6">
                    <Form.Label className="fw-semibold text-muted mb-1">Pricing Tier</Form.Label>
                    <Form.Select
                      value={pricingTier}
                      onChange={(e) => setPricingTier(e.target.value as typeof pricingTier)}
                      className="form-select"
                      style={{ height: '40px', fontSize: '13px' }}
                    >
                      <option value="normal">Normal Price</option>
                      <option value="corporate">Corporate Price</option>
                      <option value="nhis">NHIS Price</option>
                      <option value="phis">PHIS Price</option>
                      <option value="staff">Staff Price</option>
                      <option value="insurance">Insurance Price</option>
                      <option value="partner">Partner Price</option>
                    </Form.Select>
                    <div className="small text-muted mt-1">
                      Auto-detected from patient organization
                    </div>
                  </div>

                  {transactionType.type === "organization" && (
                    <div className="col-md-6">
                      <Form.Label className="fw-semibold text-muted mb-1">Organization</Form.Label>
                      <Select
                        options={organizationOptions}
                        placeholder="Search organizations..."
                        isClearable
                        onChange={(option) => {
                          setTransactionType({
                            type: "organization",
                            id: option?.value
                          })
                        }}
                        className="basic-single"
                        classNamePrefix="select"
                        styles={reactSelectCustomStyles}
                      />
                    </div>
                  )}

                  {transactionType.type === "practitioner" && (
                    <div className="col-md-6">
                      <Form.Label className="fw-semibold text-muted mb-1">Practitioner</Form.Label>
                      <Select
                        styles={reactSelectCustomStyles}
                        options={practitioners.map(pract => ({
                          value: pract.id,
                          label: `${pract.title} ${pract.firstName} ${pract.lastName}`,
                        }))}
                        placeholder="Search practitioners..."
                        isClearable
                        onChange={(option) => {
                          setTransactionType({
                            type: "practitioner",
                            id: option?.value
                          })
                        }}
                        className="basic-single"
                        classNamePrefix="select"
                      />
                    </div>
                  )}
                </div>
              </Card.Body>
            </Card>
          </div>
        </div>

        {/* Right column - Cart */}
        <div className="col-lg-4">
          <Card className="border shadow-sm sticky-top" style={{ top: '20px' }}>
            <Card.Body className="p-3">
              <div className="mb-3 pb-2 border-bottom">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <Form.Label className="fw-semibold text-muted mb-0">Collect Initial Payment</Form.Label>
                  <Form.Check
                    type="switch"
                    checked={collectInitialPayment}
                    onChange={(e) => setCollectInitialPayment(e.target.checked)}
                  />
                </div>

                {collectInitialPayment && (
                  <div className="d-flex flex-column gap-2">
                    <Form.Group>
                      <Form.Label className="small text-muted">Payment Mode</Form.Label>
                      <Form.Select
                        value={selectedPaymentMode}
                        onChange={(e) => setSelectedPaymentMode(e.target.value)}
                        size="sm"
                      >
                        {paymentModes.map(mode => (
                          <option key={mode.id} value={mode.id.toString()}>{mode.name}</option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </div>
                )}
              </div>
              <Cart
                items={cart}
                onRemove={removeFromCart}
                discount={discount}
                onDiscountChange={setDiscount}
                onComplete={handleCompleteTransaction}
                pricingTier={pricingTier}
                showDiscount={false}
              />

              {/* Discount and Amount Paid Fields at Bottom */}
              {cart.length > 0 && (
                <div className="mt-3 pt-3 border-top">
                  <div className="d-flex flex-column gap-3">
                    {/* Discount Field */}
                    <div>
                      <Form.Label className="fw-semibold text-muted mb-2">Discount Amount (₵)</Form.Label>
                      <div className="d-flex align-items-center gap-2">
                        <span className="text-muted">₵</span>
                        <Form.Control
                          type="number"
                          value={discount}
                          onChange={(e) => setDiscount(Number(e.target.value))}
                          min={0}
                          max={subtotal}
                          step="0.01"
                          className="form-control"
                          placeholder="Enter discount amount"
                        />
                      </div>
                      {discount > 0 && (
                        <div className="small text-muted mt-1">
                          Discount amount: -₵{discountAmount.toFixed(2)}
                        </div>
                      )}
                    </div>

                    {/* Amount Paid Field */}
                    {collectInitialPayment && (
                      <div>
                        <Form.Label className="fw-semibold text-muted mb-2">Amount Paying Now</Form.Label>
                        <Form.Control
                          type="number"
                          min={0}
                          step="0.01"
                          value={initialPaymentAmount}
                          onChange={(e) => setInitialPaymentAmount(Number(e.target.value))}
                          className="form-control"
                          placeholder="Enter amount to pay now"
                        />
                        <div className="small text-muted mt-1">
                          Outstanding after save: ₵{Math.max(totalPricing - initialPaymentAmount, 0).toFixed(2)}
                        </div>
                      </div>
                    )}

                    {/* Complete Transaction Button */}
                    <Button
                      variant="primary"
                      size="lg"
                      className="w-100 mt-3"
                      onClick={handleCompleteTransaction}
                      disabled={loading}
                    >
                      {loading ? 'Processing...' : 'Complete Transaction'}
                    </Button>
                  </div>
                </div>
              )}
            </Card.Body>
          </Card>
        </div>
      </div>
    </div>
  )
}


