'use client'
import PractitionersClient from '@/components/practioners/PractionersClient'
import React, { Suspense } from 'react'

export default function PractitionerPage() {
  return ( <Suspense fallback={<div>Loading...</div>}>
      <PractitionersClient/>
    </Suspense>
  )
}
