interface Item {
     id: number
     testId: string | null
     name: string
     value: string | null
     hasUnits: boolean
     units: string
     plan: string
     textReference: string
     upperLimit: string
     lowerLimit: string
     options: string
}

export default function HasLimitReference({ item }: { item: Item }) {
     const { textReference, plan, hasUnits } = item
     let plainField = textReference && textReference.split(",").length > 1 ? (<>{textReference}</>) : (
          <span>{textReference}</span>
     )

     const reference = () => {
          if (plan === "textReference") {
               return plainField
          } else {
               return (
                    <span>
                         {item.lowerLimit} {" ~ "} {item.upperLimit}
                    </span>
               )
          }
     }

     const flags = () => {
          if (hasUnits && item.plan === "limits") {
               const { upperLimit, value, lowerLimit } = item
               const upper = parseFloat(upperLimit)
               const lower = parseFloat(lowerLimit)
               const current = parseFloat(value || "0")
               if (current > upper) {
                    return "H"
               } else if (current < lower) {
                    return "L"
               } else {
                    return ""
               }
          }
     }

     return (
          <tr className="p-0">
               <td colSpan={2} className="p-1 text-capitalize fw-bold">{item.name}</td>
               <td className="p-1">{item.value}</td>
               <td className="p-1">{item.units}</td>
               <td className="p-1">{reference()}</td>
               {hasUnits && <td>{flags()}</td>}
          </tr>
     )
}