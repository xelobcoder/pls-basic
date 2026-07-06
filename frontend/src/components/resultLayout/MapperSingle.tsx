import React from 'react'

export default function MapperSingle({ item, key }: { item: any, key: number }) {
  const { name, value, units } = item
  return (
    <div key={key}>
      <span>{name}</span>
      <span>{value}</span>
      <span>{units}</span>
    </div>
  )
}
