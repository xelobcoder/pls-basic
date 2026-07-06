import React from 'react'
import styles from './report.module.css';

interface CategoryOutlookReportProps {
  title: string;
  category: string;
}

export default function CategoryOutlookReport({ title,category }: CategoryOutlookReportProps) {
  return (
    <div>
      <div className={styles.reportTitle}>{`${category } REPORT`|| "LABORATORY REPORT"}</div>
      <div className={styles.specimenTitle}>{title}</div>
    </div>
  )
}
