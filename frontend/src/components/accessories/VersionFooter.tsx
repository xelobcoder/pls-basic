import React from 'react'

export default function VersionFooter() {
     const version = process.env.NEXT_PUBLIC_APP_VERSION || 'v1.0.0'
     return (
          <footer className="text-center small text-muted mt-3">
               Prime Basic {version}
          </footer>
     )
}
