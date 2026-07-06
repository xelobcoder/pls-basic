
interface Props {
     literature: string;
}

export default function UseClinicalLiteratureReview({ literature }: Props) {


     return <section>
          <div>
               <h6>Clinical Notes</h6>
               <div dangerouslySetInnerHTML={{ __html: literature }} />
          </div>
     </section>
}