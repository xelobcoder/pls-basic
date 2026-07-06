'use client';

import OrganizationsClient from "@/components/organizations/organizationClient";
import { Suspense } from "react";


export default function OrganizationsPage() {
     return <Suspense fallback={<div>Loading...</div>}>
      <OrganizationsClient />
    </Suspense>
}
