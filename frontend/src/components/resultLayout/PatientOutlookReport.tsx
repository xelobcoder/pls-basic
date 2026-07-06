import React from 'react'
import styles from './report.module.css';

function InfoItem({ label, value }: { label?: string; value: string }) {
    return (
      <div className={styles.infoItem}>
        {label && (
          <>
            <div className={styles.infoLabel}>{label}</div>
            <div className={styles.infoSeparator}>:</div>
          </>
        )}
        <div  style={{textTransform:"capitalize"}}><strong>{value}</strong></div>
      </div>
    );
  }

interface PatientOutlookReportProps {
  patientId: string;
  patientName: string;
  dateOfBirth: string;
  gender: string;
  reportDate: string;
}

export default function PatientOutlookReport({
  patientId,
  patientName,
  dateOfBirth,
  gender,
  reportDate
}: PatientOutlookReportProps) {
  return (
    <div className={styles.patientInfo}>
      <div className={styles.patientInfoLeft}>
        <InfoItem label="Name" value={patientName} />
        <InfoItem label="Sex" value={gender || 'Not specified'} />
        <InfoItem label="Date of Birth" value={dateOfBirth} />
        <InfoItem label="Report Date" value={reportDate} />
      </div>
      <div className={styles.patientInfoRight}>
        <InfoItem label="Patient ID" value={patientId} />
        <InfoItem label="Reg. Date" value={reportDate} />
        <InfoItem label="Clinic/Dept." value="NIL" />
        <InfoItem label="Requester" value="Self" />
      </div>
    </div>
  )
}
