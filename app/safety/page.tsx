import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Stay safe' };

export default function Safety() {
  return (
    <div className="narrow page prose">
      <h1>Stay safe</h1>
      <p className="lead">On Portal you deal with the other person directly. These habits stop most scams.</p>
      <h2>Homes and land</h2>
      <ul>
        <li>Visit the property yourself, or send someone you trust. Never pay to “hold” a place you haven’t seen.</li>
        <li>Have your own lawyer check the ownership papers and the seller’s right to sell or let.</li>
        <li>Ask for every fee in writing, including agency and agreement fees.</li>
      </ul>
      <h2>Rooms and flatmates</h2>
      <ul>
        <li>Meet a possible flatmate in a public place first, in daytime, and tell a friend where you are.</li>
        <li>See the room together, and ask the landlord or caretaker to confirm it is free.</li>
        <li>Write down who pays what, and pay the landlord or agent directly instead of sending everything through one flatmate.</li>
      </ul>
      <h2>Reels and lives</h2>
      <ul>
        <li>A nice video is not a viewing. See the place, car or work in person before you pay.</li>
        <li>Never pay during a live, even if someone says others are about to take it.</li>
        <li>Don’t put your phone number, address or account number in the chat.</li>
      </ul>
      <h2>Cars</h2>
      <ul>
        <li>Check the car, its papers and the driver’s licence before you pay a deposit.</li>
        <li>Agree who pays for fuel, damage and extra hours.</li>
      </ul>
      <h2>Repairs</h2>
      <ul>
        <li>Agree the price and the work in a message, so you both have a record.</li>
        <li>Pay for materials against a receipt, and pay the balance when the job is done.</li>
      </ul>
      <h2>What the Checked badge means</h2>
      <p>The badge means we confirmed who the person is. Where we have looked at a property’s ownership papers, the listing says so. Neither is a guarantee of the deal, so do your own checks too. Likes and followers show interest, not trust.</p>
      <h2>If something feels wrong</h2>
      <p>Stop, keep the messages and don’t pay. Use “Report” on the post, comment or profile. If you have lost money, tell your bank and the police straight away.</p>
      <p>Portal will never ask you for a payment, your password or a code sent to your phone.</p>
    </div>
  );
}
