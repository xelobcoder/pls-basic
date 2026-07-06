import React from 'react'
import styles from './report.module.css'

export default function MapperLimits({ item }: { item: any, key: number }) {
    const { upperLimit, lowerLimit, value, name, units } = item
    const flag = value > upperLimit ? 'H' : value < lowerLimit ? 'L' : 'N'
    
    return (
        <div className={styles.reportGrid}>
            <span >{name}</span>
            <span >{value}</span>
            <span>{units}</span>
            <span >{lowerLimit} - {upperLimit}</span>
            <span >{flag}</span>
        </div>
    )
}
