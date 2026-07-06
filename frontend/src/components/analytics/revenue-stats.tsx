

interface RevenueStatsProps {
  totalRevenue: number
  totalRefunds: number
  netRevenue: number
  transactionCount: number
}

export function RevenueStats({ totalRevenue, totalRefunds, netRevenue, transactionCount }: RevenueStatsProps) {
  return (
    <div className="row g-4">
      <div className="col-md-6 col-lg-3">
        <div className="card h-100">
          <div className="card-body">
            <h5 className="card-title text-muted small">Total Revenue</h5>
            <p className="card-text fs-4 fw-bold">₵{totalRevenue.toLocaleString()}</p>
          </div>
        </div>
      </div>

      <div className="col-md-6 col-lg-3">
        <div className="card h-100">
          <div className="card-body">
            <h5 className="card-title text-muted small">Total Refunds</h5>
            <p className="card-text fs-4 fw-bold text-danger">₵{Math.abs(totalRefunds).toLocaleString()}</p>
          </div>
        </div>
      </div>

      <div className="col-md-6 col-lg-3">
        <div className="card h-100">
          <div className="card-body">
            <h5 className="card-title text-muted small">Net Revenue</h5>
            <p className="card-text fs-4 fw-bold text-success">₵{netRevenue.toLocaleString()}</p>
          </div>
        </div>
      </div>

      <div className="col-md-6 col-lg-3">
        <div className="card h-100">
          <div className="card-body">
            <h5 className="card-title text-muted small">Transactions</h5>
            <p className="card-text fs-4 fw-bold">{transactionCount}</p>
          </div>
        </div>
      </div>
    </div>
  )
}