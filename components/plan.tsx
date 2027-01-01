/** The three things to know before paying. They always stand right beside the button. */
export const PlanTerms = ({ price, renews, cancel }: { price: string; renews: string; cancel: string }) => (
  <dl className="details plan-terms">
    <div><dt>Price</dt><dd>{price}</dd></div>
    <div><dt>Renews</dt><dd>{renews}</dd></div>
    <div><dt>How to cancel</dt><dd>{cancel}</dd></div>
  </dl>
);
