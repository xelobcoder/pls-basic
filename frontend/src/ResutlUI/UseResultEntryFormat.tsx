
interface Props {
     testid: string | number;
     billingid: string | number;
}

interface Data {
     resultentry: string;
     validatedBy: string;
}

export default function UseResultEntryScientist({ data }: { data: { id: number; name: string; role: string } | undefined }) {
     const { id, name, role } = data || { id: 0, name: "", role: "" };



     return <div>
          <div className="grid grid-50 ui">
               <span className="text-uppercase">
                    <span className="fw-bold">Validated By</span>: {name} ({role})
               </span>
          </div>
     </div>;
}