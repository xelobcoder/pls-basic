"use client"
import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/router"
import { Button, Form } from "react-bootstrap"
import { useTheme } from "next-themes"
import Select, { type StylesConfig } from "react-select"
import {
  ArrowLeft,
  Building2,
  Check,
  CreditCard,
  History,
  Stethoscope,
  User,
} from "lucide-react"
import { toast } from "sonner"
import { customFetch, customPost } from "@/lib/api"
import { useApp } from "@/context/AppContext"
import { buildReceiptUrl, getReceiptPreferences } from "@/lib/receipt-preferences"
import { openInAppOrTab } from "@/lib/navigation"
import { dailyRequestUrl } from "@/lib/laboratory-workflow"
import { PatientInfo } from "@/components/billing/patient-info"
import { Cart } from "@/components/billing/cart"
import type {
  ApiResponse,
  CartItem,
  Organization,
  Patient,
  Practitioner,
  TestPanel,
  TransactionType,
} from "@/components/billing/types"

interface PaymentModeOption {
  id: number
  name: string
  isActive: boolean
}

interface CategoryOption {
  id: number
  category: string
  description?: string
}

interface CreateTransactionResponse {
  billingId: string
  patientId: string
  count: number
}

interface PanelSelectOption {
  value: number
  label: string
  data: TestPanel
  categoryName: string
  tierPrice: number
}

const PRICING_TIERS: Array<{
  value: "normal" | "corporate" | "nhis" | "phis" | "staff" | "insurance" | "partner"
  label: string
}> = [
  { value: "normal", label: "Normal Price" },
  { value: "corporate", label: "Corporate Price" },
  { value: "nhis", label: "NHIS Price" },
  { value: "phis", label: "PHIS Price" },
  { value: "staff", label: "Staff Price" },
  { value: "insurance", label: "Insurance Price" },
  { value: "partner", label: "Partner Price" },
]

function buildSelectStyles<T>(isDark: boolean): StylesConfig<T, false> {
  const bg = isDark ? "#111827" : "#ffffff"
  const border = isDark ? "#334155" : "#cbd5e1"
  const text = isDark ? "#f1f5f9" : "#111827"
  const muted = isDark ? "#94a3b8" : "#64748b"
  const hoverBg = isDark ? "#1e293b" : "#f1f5f9"
  const focusRing = isDark ? "0 0 0 3px rgba(56, 189, 248, 0.2)" : "0 0 0 3px rgba(0, 79, 113, 0.14)"

  return {
    control: (base, state) => ({
      ...base,
      minHeight: "42px",
      fontSize: "13.5px",
      backgroundColor: bg,
      borderColor: state.isFocused ? (isDark ? "#38bdf8" : "#004f71") : border,
      boxShadow: state.isFocused ? focusRing : "none",
      color: text,
    }),
    input: (base) => ({
      ...base,
      color: text,
      fontSize: "13.5px",
    }),
    placeholder: (base) => ({
      ...base,
      color: muted,
    }),
    singleValue: (base) => ({
      ...base,
      color: text,
    }),
    menu: (base) => ({
      ...base,
      backgroundColor: bg,
      border: `1px solid ${border}`,
      boxShadow: "0 8px 24px rgba(0, 0, 0, 0.16)",
      fontSize: "13px",
      zIndex: 1060,
    }),
    menuList: (base) => ({
      ...base,
      maxHeight: "340px",
    }),
    option: (base, state) => ({
      ...base,
      backgroundColor: state.isSelected
        ? "#004f71"
        : state.isFocused
          ? hoverBg
          : bg,
      color: state.isSelected ? "#ffffff" : text,
      cursor: "pointer",
      padding: "8px 12px",
    }),
  }
}

function getTierPrice(
  test: TestPanel,
  tier: "normal" | "corporate" | "nhis" | "phis" | "staff" | "insurance" | "partner"
): number {
  switch (tier) {
    case "nhis":
      return Number(test.nhisPrice ?? 0)
    case "corporate":
      return Number(test.corporatePrice ?? 0)
    case "phis":
      return Number(test.phisPrice ?? 0)
    case "staff":
      return Number(test.staffPrice ?? 0)
    case "insurance":
      return Number(test.insurancePrice ?? 0)
    case "partner":
      return Number(test.partnerPrice ?? 0)
    default:
      return Number(test.price ?? 0)
  }
}

export default function NewTransactionPage() {
  const router = useRouter()
  const { resolvedTheme, theme } = useTheme()
  const isDark = (resolvedTheme || theme) === "dark"

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [practitioners, setPractitioners] = useState<Practitioner[]>([])
  const [testPanels, setTestPanels] = useState<TestPanel[]>([])
  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [paymentModes, setPaymentModes] = useState<PaymentModeOption[]>([])
  const [cart, setCart] = useState<CartItem[]>([])
  const [patient, setPatient] = useState<Patient | null>(null)
  const [discount, setDiscount] = useState(0)
  const [transactionType, setTransactionType] = useState<TransactionType>({ type: "walking" })
  const [collectInitialPayment, setCollectInitialPayment] = useState(true)
  const [selectedPaymentMode, setSelectedPaymentMode] = useState("")
  const [initialPaymentAmount, setInitialPaymentAmount] = useState(0)
  const [pricingTier, setPricingTier] = useState<
    "normal" | "corporate" | "nhis" | "phis" | "staff" | "insurance" | "partner"
  >("normal")
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | "all">("all")

  const billedby = useApp()?.user?.employeeid
  const selectedBillingId = Array.isArray(router.query.billingId)
    ? router.query.billingId[0]
    : router.query.billingId
  const patientIdParam = Array.isArray(router.query.patientId)
    ? router.query.patientId[0]
    : router.query.patientId

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.price || 0), 0),
    [cart]
  )
  const discountAmount = Math.min(Math.max(0, Number(discount || 0)), subtotal)
  const totalPricing = Math.max(0, subtotal - discountAmount)

  useEffect(() => {
    if (collectInitialPayment) {
      setInitialPaymentAmount(Number(totalPricing.toFixed(2)))
    } else {
      setInitialPaymentAmount(0)
    }
  }, [collectInitialPayment, totalPricing])

  useEffect(() => {
    setCart((prev) =>
      prev.map((item) => ({
        ...item,
        price: getTierPrice(item, pricingTier),
      }))
    )
  }, [pricingTier, patient])

  useEffect(() => {
    async function fetchPatient() {
      if (!patientIdParam) return
      try {
        const data = await customFetch<Patient>({
          path: `/clients/${encodeURIComponent(patientIdParam)}`,
        })
        setPatient(data)

        const org = data.patientOrganization?.toLowerCase()
        if (org?.includes("nhis")) setPricingTier("nhis")
        else if (org?.includes("corporate") || org?.includes("company")) setPricingTier("corporate")
        else if (org?.includes("phis")) setPricingTier("phis")
        else if (org?.includes("staff")) setPricingTier("staff")
        else if (org?.includes("insurance")) setPricingTier("insurance")
        else if (org?.includes("partner")) setPricingTier("partner")
        else setPricingTier("normal")
      } catch {
        toast.error("Failed to load patient information")
      }
    }
    fetchPatient()
  }, [patientIdParam])

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true)
        const [orgsResponse, practResponse, panelsResponse, categoriesResponse, paymentModesResponse] =
          await Promise.all([
            customFetch<ApiResponse<Organization>>({
              path: "/organizations",
              params: { pageSize: 500 },
            }),
            customFetch<ApiResponse<Practitioner>>({
              path: "/practitioners",
              params: { pageSize: 500 },
            }),
            customFetch<TestPanel[]>({
              path: "/panels",
              params: { pageSize: 500 },
            }),
            customFetch<CategoryOption[]>({ path: "/categories" }).catch(() => []),
            customFetch<PaymentModeOption[]>({ path: "/payment-modes" }),
          ])

        setOrganizations(orgsResponse.data || [])
        setPractitioners(practResponse.data || [])
        setTestPanels(Array.isArray(panelsResponse) ? panelsResponse : [])
        setCategories(Array.isArray(categoriesResponse) ? categoriesResponse : [])

        const activePaymentModes = (paymentModesResponse || []).filter((mode) => mode.isActive)
        setPaymentModes(activePaymentModes)

        const cashMode = activePaymentModes.find((mode) => mode.name?.toLowerCase() === "cash")
        if (cashMode) {
          setSelectedPaymentMode(cashMode.id.toString())
        } else if (activePaymentModes.length > 0) {
          setSelectedPaymentMode(activePaymentModes[0].id.toString())
        }
      } catch {
        toast.error("Failed to load required billing data")
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  const categoryMap = useMemo(() => {
    const map: Record<number, string> = {}
    for (const cat of categories) {
      map[cat.id] = cat.category
    }
    return map
  }, [categories])

  const cartIds = useMemo(() => new Set(cart.map((item) => item.primKey)), [cart])

  const addToCart = (test: TestPanel) => {
    setCart((prev) => {
      if (prev.some((item) => item.primKey === test.primKey)) {
        toast.info(`${test.name} is already in the cart`)
        return prev
      }
      return [...prev, { ...test, price: getTierPrice(test, pricingTier) }]
    })
  }

  const removeFromCart = (primKey: number) => {
    setCart((prev) => prev.filter((item) => item.primKey !== primKey))
  }

  const applyDiscountPercent = (percent: number) => {
    const next = Number(((subtotal * percent) / 100).toFixed(2))
    setDiscount(next)
  }

  const handleCompleteTransaction = async () => {
    try {
      setSubmitting(true)

      if (!patientIdParam) {
        toast.error("Patient is required for this transaction")
        return
      }

      if (cart.length === 0) {
        toast.error("Please add at least one test panel")
        return
      }

      if (collectInitialPayment && initialPaymentAmount < 0) {
        toast.error("Initial payment amount cannot be negative")
        return
      }

      if (collectInitialPayment && initialPaymentAmount > totalPricing + 0.005) {
        toast.error("Initial payment cannot exceed the total amount")
        return
      }

      if (collectInitialPayment && initialPaymentAmount > 0 && !billedby) {
        toast.error("Unable to record payment: missing logged-in staff")
        return
      }

      if (collectInitialPayment && initialPaymentAmount > 0 && !selectedPaymentMode) {
        toast.error("Please select a payment mode")
        return
      }

      const transactionData = {
        patientId: patientIdParam,
        billingId: selectedBillingId,
        services: cart.map((item) => ({
          testId: item.testId,
          patientId: patientIdParam,
          price: item.price,
          refererType: transactionType.type,
          refererId: transactionType.id,
          billedBy: billedby?.toString(),
        })),
        discount: discountAmount,
        total: totalPricing,
        pricingTier,
      }

      const response = await customPost<CreateTransactionResponse>({
        path: "/services",
        body: transactionData,
      })

      const createdBillingId = response.billingId
      let paidNow = 0

      if (collectInitialPayment && initialPaymentAmount > 0) {
        const billedByNum = typeof billedby === "string" ? parseInt(billedby, 10) : billedby
        await customPost({
          path: "/payment-history/bulk",
          body: {
            billingId: createdBillingId,
            billedBy: billedByNum || 0,
            payments: [
              {
                paymentMode: selectedPaymentMode,
                amount: Number(initialPaymentAmount.toFixed(2)),
                transactionType: "CREDIT",
              },
            ],
          },
        })
        paidNow = Number(initialPaymentAmount.toFixed(2))
      }

      const remainingAmount = Number((totalPricing - paidNow).toFixed(2))

      if (remainingAmount > 0.005) {
        toast.success("Transaction saved. Continue to complete payment.")
        router.push(`/patients/payment/${createdBillingId}`)
      } else {
        toast.success("Transaction completed successfully")
        if (getReceiptPreferences().autoPrintAfterBilling) {
          openInAppOrTab(buildReceiptUrl(createdBillingId, { autoPrint: true }))
        }
        router.push(dailyRequestUrl(createdBillingId))
      }

      setCart([])
      setDiscount(0)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to complete transaction"
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  const organizationOptions = useMemo(
    () => organizations.map((org) => ({ value: org.id, label: org.name })),
    [organizations]
  )

  const practitionerOptions = useMemo(
    () =>
      practitioners.map((pract) => ({
        value: pract.id,
        label: `${pract.title} ${pract.firstName} ${pract.lastName}`,
      })),
    [practitioners]
  )

  const testPanelOptions = useMemo<PanelSelectOption[]>(
    () =>
      testPanels
        .filter((panel) => selectedCategoryId === "all" || panel.category === selectedCategoryId)
        .map((panel) => ({
          value: panel.primKey,
          label: `${panel.name} (${panel.testId})`,
          data: panel,
          categoryName: categoryMap[panel.category] || `#${panel.category}`,
          tierPrice: getTierPrice(panel, pricingTier),
        })),
    [testPanels, selectedCategoryId, categoryMap, pricingTier]
  )

  const panelSelectStyles = useMemo(() => buildSelectStyles<PanelSelectOption>(isDark), [isDark])
  const entitySelectStyles = useMemo(
    () => buildSelectStyles<{ value: number; label: string }>(isDark),
    [isDark]
  )

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center py-5">
        <div className="spinner-border text-primary me-2" role="status" />
        <span className="text-muted">Loading billing setup...</span>
      </div>
    )
  }

  const balanceAfterSave = Math.max(totalPricing - (collectInitialPayment ? initialPaymentAmount : 0), 0)

  return (
    <div className="pls-page-container" style={{ gap: "16px", paddingTop: "16px" }}>
      {/* Patient & Billing Header Bar */}
      <div
        className="pls-form-surface px-4 py-3 d-flex flex-column flex-xl-row justify-content-between align-items-xl-center gap-3"
        style={{
          borderLeft: "4px solid var(--pps-gold, #ffcb05)",
        }}
      >
        <div className="min-w-0 flex-fill">
          <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => router.back()}
              className="d-inline-flex align-items-center gap-1"
            >
              <ArrowLeft size={14} />
              Back
            </Button>
            <h1 className="h5 fw-bold mb-0">New Billing Transaction</h1>
            {selectedBillingId && (
              <span
                className="px-2 py-0 rounded small fw-semibold"
                style={{
                  background: "var(--pps-gold-soft, #fef9c3)",
                  color: "#854d0e",
                  border: "1px solid var(--pps-gold-border, #fde047)",
                }}
              >
                Bill #{selectedBillingId}
              </span>
            )}
          </div>
          {patientIdParam && <PatientInfo patientId={patientIdParam} singleRow />}
        </div>

        <div className="d-flex align-items-center gap-2 flex-wrap flex-shrink-0">
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() =>
              router.push(`/patients/${encodeURIComponent(patientIdParam || "")}/billing/history`)
            }
            className="d-inline-flex align-items-center gap-1"
          >
            <History size={14} />
            Billing History
          </Button>
          <div
            className="px-3 py-1 rounded border text-center"
            style={{ minWidth: "90px" }}
          >
            <div className="text-muted" style={{ fontSize: "0.7rem", textTransform: "uppercase" }}>
              Panels
            </div>
            <div className="fw-bold">{cart.length}</div>
          </div>
          <div
            className="px-3 py-1 rounded border text-center"
            style={{ minWidth: "120px" }}
          >
            <div className="text-muted" style={{ fontSize: "0.7rem", textTransform: "uppercase" }}>
              Total Payable
            </div>
            <div
              className="fw-bold"
              style={{ color: "var(--theme-accent, #004f71)", fontVariantNumeric: "tabular-nums" }}
            >
              GHS {totalPricing.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3 align-items-start">
        {/* Left column: Forms + Searchable React Select Test Selector */}
        <div className="col-lg-7 col-xl-8">
          <div className="pls-form-surface" style={{ padding: "24px" }}>
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pb-2 mb-3 border-bottom">
              <span
                className="fw-bold small text-uppercase"
                style={{ color: "var(--theme-accent, #004f71)", letterSpacing: "0.04em" }}
              >
                Billing Details &amp; Test Selection
              </span>
              <span className="text-muted small">
                Type to search test panels, filter, and click to add directly to the cart
              </span>
            </div>

            <div className="row g-3">
              {/* Transaction Type */}
              <div className="col-md-7">
                <Form.Label>Transaction Type</Form.Label>
                <div className="d-flex gap-2 flex-wrap">
                  {[
                    { type: "walking" as const, label: "Walk-in Patient", icon: User },
                    { type: "organization" as const, label: "Organization", icon: Building2 },
                    { type: "practitioner" as const, label: "Practitioner", icon: Stethoscope },
                  ].map((option) => {
                    const Icon = option.icon
                    const active = transactionType.type === option.type
                    return (
                      <button
                        key={option.type}
                        type="button"
                        onClick={() => setTransactionType({ type: option.type })}
                        className="btn btn-sm d-inline-flex align-items-center gap-2 px-3 py-2 fw-semibold"
                        style={{
                          background: active ? "#004f71" : "var(--theme-card-bg, #ffffff)",
                          color: active ? "#ffffff" : "var(--bs-body-color, #374151)",
                          border: `1px solid ${active ? "#004f71" : "var(--bs-border-color, #cbd5e1)"}`,
                          borderRadius: "6px",
                        }}
                      >
                        <Icon size={15} />
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Pricing Tier */}
              <div className="col-md-5">
                <Form.Label>Pricing Tier</Form.Label>
                <Form.Select
                  value={pricingTier}
                  onChange={(e) => setPricingTier(e.target.value as typeof pricingTier)}
                >
                  {PRICING_TIERS.map((tier) => (
                    <option key={tier.value} value={tier.value}>
                      {tier.label}
                    </option>
                  ))}
                </Form.Select>
              </div>

              {/* Conditional Organization or Practitioner */}
              {transactionType.type === "organization" && (
                <div className="col-12">
                  <Form.Label>Organization</Form.Label>
                  <Select
                    options={organizationOptions}
                    placeholder="Type to search organizations..."
                    isClearable
                    value={organizationOptions.find((o) => o.value === transactionType.id) ?? null}
                    onChange={(option) =>
                      setTransactionType({ type: "organization", id: option?.value })
                    }
                    styles={entitySelectStyles}
                  />
                </div>
              )}

              {transactionType.type === "practitioner" && (
                <div className="col-12">
                  <Form.Label>Practitioner</Form.Label>
                  <Select
                    options={practitionerOptions}
                    placeholder="Type to search practitioners..."
                    isClearable
                    value={practitionerOptions.find((p) => p.value === transactionType.id) ?? null}
                    onChange={(option) =>
                      setTransactionType({ type: "practitioner", id: option?.value })
                    }
                    styles={entitySelectStyles}
                  />
                </div>
              )}

              {/* Optional Category Narrowing + Main React Select Test Panel Picker */}
              {categories.length > 0 && (
                <div className="col-md-4">
                  <Form.Label>Filter Category (Optional)</Form.Label>
                  <Form.Select
                    value={selectedCategoryId}
                    onChange={(e) =>
                      setSelectedCategoryId(
                        e.target.value === "all" ? "all" : Number(e.target.value)
                      )
                    }
                  >
                    <option value="all">All Categories ({testPanels.length})</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.category}
                      </option>
                    ))}
                  </Form.Select>
                </div>
              )}

              <div className={categories.length > 0 ? "col-md-8" : "col-12"}>
                <Form.Label>Test Panels (Type to Filter &amp; Click to Add)</Form.Label>
                <Select<PanelSelectOption, false>
                  options={testPanelOptions}
                  value={null}
                  placeholder="Type test name, code, or category..."
                  isClearable
                  isSearchable
                  blurInputOnSelect={false}
                  closeMenuOnSelect={false}
                  styles={panelSelectStyles}
                  filterOption={(candidate, rawInput) => {
                    const q = rawInput.trim().toLowerCase()
                    if (!q) return true
                    const opt = candidate.data
                    return (
                      opt.data.name.toLowerCase().includes(q) ||
                      opt.data.testId.toLowerCase().includes(q) ||
                      opt.categoryName.toLowerCase().includes(q)
                    )
                  }}
                  formatOptionLabel={(option) => {
                    const inCart = cartIds.has(option.value)
                    return (
                      <div className="d-flex align-items-center justify-content-between gap-2">
                        <div className="min-w-0 flex-fill">
                          <div className="fw-semibold text-truncate">{option.data.name}</div>
                          <div className="small opacity-75">
                            {option.data.testId} · {option.categoryName}
                          </div>
                        </div>
                        <div className="d-flex align-items-center gap-2 flex-shrink-0">
                          <span className="fw-bold" style={{ fontVariantNumeric: "tabular-nums" }}>
                            GHS {option.tierPrice.toFixed(2)}
                          </span>
                          {inCart && (
                            <span
                              className="badge d-inline-flex align-items-center gap-1"
                              style={{ background: "#ffcb05", color: "#111827" }}
                            >
                              <Check size={11} />
                              In Cart
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  }}
                  onChange={(option) => {
                    if (option?.data) {
                      addToCart(option.data)
                    }
                  }}
                />
                <div className="small text-muted mt-1">
                  Dropdown stays ready after clicking so you can quickly search and add multiple tests.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Sticky Cart & Payment Checkout */}
        <div className="col-lg-5 col-xl-4">
          <div className="pls-form-surface sticky-top" style={{ top: "16px", padding: "20px" }}>
            <Cart
              items={cart}
              categoryMap={categoryMap}
              onRemove={removeFromCart}
              onClear={() => {
                setCart([])
                setDiscount(0)
              }}
              discount={discount}
              onDiscountChange={setDiscount}
              onComplete={handleCompleteTransaction}
              pricingTier={pricingTier}
              showDiscount={false}
            />

            {cart.length > 0 && (
              <div className="mt-3 pt-3 border-top d-flex flex-column gap-3">
                {/* Discount Row */}
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <Form.Label className="mb-0">Discount Amount (GHS)</Form.Label>
                    <div className="d-flex gap-1">
                      {[0, 5, 10].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => applyDiscountPercent(pct)}
                          className="btn btn-outline-secondary btn-sm py-0 px-2"
                          style={{ fontSize: "0.72rem" }}
                        >
                          {pct === 0 ? "None" : `${pct}%`}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="input-group input-group-sm">
                    <span className="input-group-text">GHS</span>
                    <Form.Control
                      type="number"
                      value={discount}
                      onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                      min={0}
                      max={subtotal}
                      step="0.01"
                      placeholder="0.00"
                    />
                  </div>
                </div>

                {/* Payment Collection Controls */}
                <div className="p-3 rounded border">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="fw-bold small d-inline-flex align-items-center gap-1">
                      <CreditCard size={15} style={{ color: "var(--theme-accent, #004f71)" }} />
                      Collect Payment Now
                    </span>
                    <Form.Check
                      type="switch"
                      id="collect-initial-payment"
                      checked={collectInitialPayment}
                      onChange={(e) => setCollectInitialPayment(e.target.checked)}
                    />
                  </div>

                  {collectInitialPayment ? (
                    <div className="d-flex flex-column gap-2">
                      <div>
                        <Form.Label className="small text-muted mb-1">Payment Mode</Form.Label>
                        <Form.Select
                          size="sm"
                          value={selectedPaymentMode}
                          onChange={(e) => setSelectedPaymentMode(e.target.value)}
                        >
                          {paymentModes.map((mode) => (
                            <option key={mode.id} value={mode.id.toString()}>
                              {mode.name}
                            </option>
                          ))}
                        </Form.Select>
                      </div>

                      <div>
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <Form.Label className="small text-muted mb-0">Amount Paying Now (GHS)</Form.Label>
                          <div className="d-flex gap-1">
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm py-0 px-2"
                              style={{ fontSize: "0.72rem" }}
                              onClick={() => setInitialPaymentAmount(Number(totalPricing.toFixed(2)))}
                            >
                              Full
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm py-0 px-2"
                              style={{ fontSize: "0.72rem" }}
                              onClick={() => setInitialPaymentAmount(Number((totalPricing / 2).toFixed(2)))}
                            >
                              50%
                            </button>
                          </div>
                        </div>
                        <Form.Control
                          type="number"
                          size="sm"
                          min={0}
                          max={totalPricing}
                          step="0.01"
                          value={initialPaymentAmount}
                          onChange={(e) => setInitialPaymentAmount(Math.max(0, Number(e.target.value) || 0))}
                        />
                        <div className="d-flex justify-content-between small mt-2 pt-2 border-top">
                          <span className="text-muted">Balance Remaining</span>
                          <span
                            className="fw-bold"
                            style={{
                              color: balanceAfterSave > 0.005 ? "#b45309" : "#15803d",
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            GHS {balanceAfterSave.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="small text-muted">
                      Bill will be saved as <strong>Pending Payment</strong> (Balance: GHS{" "}
                      {totalPricing.toFixed(2)}).
                    </div>
                  )}
                </div>

                {/* Primary MTN Gold Checkout CTA */}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleCompleteTransaction}
                  className="pls-btn-primary w-100 justify-content-center py-2"
                  style={{ fontSize: "0.95rem" }}
                >
                  {submitting
                    ? "Processing Transaction..."
                    : collectInitialPayment && initialPaymentAmount > 0
                      ? `Complete & Collect GHS ${Number(initialPaymentAmount).toFixed(2)}`
                      : `Save Bill (GHS ${totalPricing.toFixed(2)})`}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
