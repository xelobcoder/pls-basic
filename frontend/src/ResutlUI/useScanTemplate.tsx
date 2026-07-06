
interface Props {
     result: string;
     servicePanelName?: string;
}

export default function UseScanResultTemplate(data: Props) {
     const { result, servicePanelName } = data;
     return (
          <div>
               <h5 className="text-uppercase text-center border-bottom border-top border-2 border-secondary">
                    {servicePanelName}
               </h5>
               <div dangerouslySetInnerHTML={{ __html: result }} />
          </div>
     )
}