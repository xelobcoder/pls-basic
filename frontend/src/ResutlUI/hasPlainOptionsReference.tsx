interface Item {
     name: string;
     value: string | number;
     units: string;
     upperlimit: string | number;
     lowerlimit: string | number;
}

export default function HasPlainOptionsReference({ item }: { item: Item }) {
     return (
          <div className={"grid grid-3"}>
               <div className="text-capitalize">{item.name}</div>
               <div>{item.value}</div>
               <div>{item.units}</div>
               <div>
                    <span>{item.upperlimit}</span>
                    <span>{"-"}</span>
                    <span>{item.lowerlimit}</span>
               </div>
          </div>
     )
}