// Updated usage examples for the enhanced DashboardLayout component:

// Basic usage (default):
// <DashboardLayout>
//   <YourPageContent />
// </DashboardLayout>

// With custom title:
// <DashboardLayout title="Patient Management">
//   <PatientList />
// </DashboardLayout>

// With search functionality:
// <DashboardLayout
//   title="Reports"
//   showSearch={true}
//   onSearch={(query) => console.log('Searching:', query)}
// >
//   <ReportsContent />
// </DashboardLayout>

// With custom actions:
// <DashboardLayout
//   title="Analytics"
//   customActions={
//     <div className="d-flex gap-2">
//       <Button variant="success">Export Data</Button>
//       <Button variant="info">Generate Report</Button>
//     </div>
//   }
// >
//   <AnalyticsContent />
// </DashboardLayout>

// Hide default action buttons:
// <DashboardLayout showActionButtons={false}>
//   <ReadOnlyContent />
// </DashboardLayout>

// Full featured example:
// <DashboardLayout
//   title="Laboratory Dashboard"
//   showSearch={true}
//   onSearch={handleSearch}
//   customActions={
//     <div className="d-flex gap-2">
//       <Button variant="outline-primary">Import</Button>
//       <Button variant="primary">Create New</Button>
//     </div>
//   }
// >
//   <DashboardContent />
// </DashboardLayout>

// New Features:
// - Mobile menu toggle button (hamburger menu)
// - Optional search bar in the center
// - Enhanced styling with gradients and shadows
// - Better responsive design
// - Improved user profile section with gradient avatar
// - Configurable action buttons and custom actions