
import { Loader } from "lucide-react";
import { useState, useEffect } from "react";
import HasLimitReference from "./hasLimitsReference";
import styles from './MDSLancet.Template.module.css'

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

interface Props {
     data: Item[];
     servicePanelName?: string;
}

export default function UseCustomResultTemplating({ data, servicePanelName }: Props) {
     const result = data || [];
     const hasLimits = result.some((item: Item, index: number) => item.plan == "limits");
     const hasPlain = result.some((item: Item, index: number) => item.plan == "plain");


     if (hasLimits) {
          return (
               <>
                    <h5 className="text-uppercase ui text-center border-bottom  border-2 border-secondary">
                         <span className="fw-bold">
                              {servicePanelName}
                         </span>
                    </h5>
                    <table className={`${styles.resulttable} table-borderless table-sm`} >
                         <thead >
                              <tr>
                                   <th colSpan={2}>Parameter</th>
                                   <th scope="col">Value</th>
                                   <th scope="col">Units</th>
                                   <th scope="col">References</th>
                                   <th>Flags</th>
                              </tr>
                         </thead>
                         <tbody>
                              {result.map((item: Item, index: number) => {
                                   return <HasLimitReference key={index} item={item} />
                              })}
                         </tbody>
                    </table>
               </>
          )
     }


     if (hasPlain) {
          return (
               <>
                    <h5 className="text-uppercase text-center ui border-bottom border-top border-2 border-secondary">
                         {servicePanelName}
                    </h5>
                    <table className="alpha-result-table" >
                         <thead >
                              <tr>
                                   <th colSpan={2}>Parameter</th>
                                   <th>Value</th>
                                   <th>Units</th>
                                   <th>References</th>
                              </tr>
                         </thead>
                         <tbody>
                              {result.map((item: Item, index: number) => {
                                   return <HasLimitReference key={index} item={item} />
                              })}
                         </tbody>
                    </table>
               </>
          )
     }



     return (

          <table >
               <thead className={styles.resulttable}>
                    <tr>
                         <th className="text-capitalize"> test</th>
                         <th className="text-capitalize"> result</th>
                    </tr>
               </thead>
               <tbody>
                    {result.map((item: Item, index: number) => {
                         return (
                              <tr key={index}>
                                   <td>{item.name}</td>
                                   <td>{item.value}</td>
                              </tr>
                         );
                    })}
               </tbody>
          </table>

     )
}