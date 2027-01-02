import type { Metadata } from 'next';

export const metadata: Metadata = { robots: { index: true }, title: 'Stay safe' };

export default function Safety() {
  return (
    <div className="narrow page prose">
      <h1>Stay safe</h1>
      <p className="lead">On Portal you deal with the other person directly. These habits stop most scams.</p>
      <h2>Write it down as a deal</h2>
      <ul>
        <li>When you agree on something, open your conversation and choose “Record a deal”. You both get the same record of the price, the date and what is included.</li>
        <li>Confirm that it is finished only when you have what you paid for. After that you can review each other, and the review shows that the deal was real.</li>
        <li>Someone who wants you to leave Portal and pay quickly, without a record, is a warning sign.</li>
      </ul>
      <h2>People in other countries</h2>
      <ul>
        <li>Never send money abroad for a home, car or gadget you haven’t seen.</li>
        <li>For online lessons and services, start small and pay in stages.</li>
      </ul>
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
      <h2>Phones, laptops and electronics</h2>
      <ul>
        <li>Meet in a busy place in daytime, switch the device on and test it before you pay.</li>
        <li>For a phone, dial *#06# and check that the number matches the box and the receipt.</li>
        <li>Make sure the last owner has signed out of their Apple or Google account. A locked phone may be stolen.</li>
        <li>Before a repair, back up your files and sign out of your accounts. Never give a repairer your bank PIN.</li>
        <li>Selling yours? Erase it first, and hand it over only when the money shows in your own bank app, not in a screenshot.</li>
      </ul>
      <h2>Repairs</h2>
      <ul>
        <li>Agree the price and the work in a message, so you both have a record.</li>
        <li>Pay for materials against a receipt, and pay the balance when the job is done.</li>
      </ul>
      <h2>What the Checked badge means</h2>
      <p>The badge means we confirmed who the person is. Where we have looked at a property’s ownership papers, the listing says so. “Not checked yet” means we haven’t confirmed who they are, so take extra care. Comments aren’t looked at before they show. Neither is a guarantee of the deal, so do your own checks too. Likes and followers show interest, not trust.</p>
      <h2>Protect your account</h2>
      <ul>
        <li>Use a password that you don’t use anywhere else, and turn on two-step sign-in in your account.</li>
        <li>Check the address before you type your password. Portal never sends a sign-in link in a chat.</li>
        <li>Messages that ask for codes, PINs or quick payment show a warning. A missing warning doesn’t mean a message is safe.</li>
        <li>Our code texts come from Portal and arrive only when you ask for one on the site. Type the code there, and never give it to anyone who writes or calls.</li>
      </ul>
      <h2>If something feels wrong</h2>
      <p>Stop, keep the messages and don’t pay. Use “Report” on the post, comment or profile. If you have lost money, tell your bank and the police straight away.</p>
      <p>Portal will never ask you for a payment, your password or a code sent to your phone.</p>
    </div>
  );
}
