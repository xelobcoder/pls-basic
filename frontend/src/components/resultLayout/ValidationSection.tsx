import React from 'react'
import styles from './report.module.css'

type Basic = {
  name: string;
  phone: string;
  role: string;
}

interface ValidationSectionProps {
  validation: Basic;
  entry: Basic;
}

export default function ValidationSection({ validation, entry }: ValidationSectionProps) {
  

  return (
    <div className={styles.validationSection}>
        <div style={{display:"grid",gridTemplateColumns:'30% 30% 30%'}}>
        <span>Result Entry By: </span>
        <span>{entry.name} ({entry.role})</span>
        <span>Contact: {entry.phone}</span>
        </div>
      <div style={{display:"grid",gridTemplateColumns:'30% 30% 30%'}}>
        <span>Result Validation By: </span>
        <span>{validation.name} ({validation.role})</span>
        <span>Contact: {validation.phone}</span>
      </div>
      <div>
      </div>
    </div>
  )
}

