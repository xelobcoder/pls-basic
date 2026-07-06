


export default function UseResultCommentSingle({comments}: {comments: string}) {
    

     return (
          <section className="mt-2">
               {/* {!multiple &&  <h5>Comments</h5>} */}
          return <div style={{ fontSize: '15px' }} dangerouslySetInnerHTML={{ __html: comments }} />
          </section>
     )
}