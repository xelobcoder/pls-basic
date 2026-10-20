import React from 'react'
import styles from './report.module.css'
import Image from 'next/image'

interface FacillityOutlookReportProps {
  facilityName: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  image: string;
}

export default function FacillityOutlookReport({
  facilityName,
  address,
  phone,
  email,
  website,
  image
}: FacillityOutlookReportProps) {

  return (
    <div>
      <header className={styles.header}>
        <div className={styles.logoContainer}>
        <Image 
            src={image ? `/api/backend/facilities/images/${encodeURIComponent(image)}` : "/favicon.ico"}
            alt="Facility Logo" 
            width="200"
            height="50"
            className="print:grayscale object-contain w-auto h-auto"
            onError={(e) => {
              e.currentTarget.src = "/favicon.ico"
            }}
          />
        </div>
        {/* <h3 style={{textTransform:'uppercase'}}>{facilityName}</h3> */}
        <div className={styles.contactInfo}>
          <p>🏢 <span>{facilityName}</span></p>
          <p>✉️ <span>{address}</span></p>
          <p>📧 <span>{email}</span></p>
          <p>📞 <span>{phone}</span></p>
          {website && <p>🌐 <span>{website}</span></p>}
        </div>
      </header>
    </div>
  )
}
