import React from 'react'
import styles from './report.module.css'

export default function MapperOptions({item, key}: {item: any, key:number}) {
  const {name, value, units} = item;
  return (
    <div className={styles.reportGrid}  key={key}>
      <span>{name}</span>
      <span>{value}</span>
      <span>{units}</span>
    </div>
  )
}
