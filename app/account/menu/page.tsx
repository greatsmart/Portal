import type { Metadata } from 'next';
import Link from 'next/link';
import { renderSVG } from 'uqr';
import { addMenuItem, changeMenuItem, saveMenu } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { CurrencySelect } from '@/components/place';
import { PrintButton } from '@/components/print';
import { getMenu } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import { currencyOf, money } from '@/lib/places';
import { siteUrl } from '@/lib/site';

export const metadata: Metadata = { title: 'QR menu' };

export default async function EditMenu() {
  const person = await requireMe('/account/menu');
  const found = await getMenu(person.id);
  const menu = found?.menu;
  const items = found?.items ?? [];
  const address = `${siteUrl()}/m/${person.handle}`;
  const code = `data:image/svg+xml,${encodeURIComponent(renderSVG(address, { border: 2 }))}`;
  const sections = [...new Set(items.map((i) => i.section).filter(Boolean))];
  return (
    <div className="narrow page">
      <div className="no-print stack">
        <h1>QR menu</h1>
        <p className="lead">A menu or price list that opens when a customer scans the code. Change a price here and the printed code still works.</p>
        <ActionForm action={saveMenu} className="stack">
          <input type="hidden" name="country" value={person.country ?? ''} />
          <label className="field"><span className="label">Name at the top</span><input name="title" required minLength={2} maxLength={60} defaultValue={menu?.title ?? person.name} /></label>
          <label className="field"><span className="label">Note under the name</span><input name="note" maxLength={200} placeholder="Opening hours or how long food takes" defaultValue={menu?.note} /></label>
          <div className="pair">
            <label className="field"><span className="label">WhatsApp for orders</span><input name="phone" type="tel" placeholder="Optional" defaultValue={menu?.phone ?? ''} /></label>
            <label className="field"><span className="label">Currency</span><CurrencySelect value={menu?.currency ?? currencyOf(person.country)} /></label>
          </div>
          <p className="hint">Everyone who opens the menu can see this number, even without an account.</p>
          <label className="tick"><input type="checkbox" name="is_open" defaultChecked={menu?.is_open ?? true} /> <span>Show the menu to customers</span></label>
          <Submit>Save menu</Submit>
        </ActionForm>
      </div>
      {menu && (
        <>
          <section className="section no-print">
            <h2>Items</h2>
            <ActionForm action={addMenuItem} className="stack" clearWhenDone>
              <div className="pair">
                <label className="field"><span className="label">Item</span><input name="name" required minLength={2} maxLength={80} /></label>
                <label className="field"><span className="label">Price in {menu.currency}</span><input name="price" inputMode="numeric" required /></label>
              </div>
              <div className="pair">
                <label className="field"><span className="label">Section</span><input name="section" maxLength={40} placeholder="Rice, Drinks" list="menu-sections" /></label>
                <label className="field"><span className="label">Short description</span><input name="about" maxLength={200} /></label>
              </div>
              <datalist id="menu-sections">{sections.map((s) => <option key={s} value={s} />)}</datalist>
              <Submit className="button button-quiet">Add item</Submit>
            </ActionForm>
            <ul className="queue menu-edit">
              {items.map((i) => (
                <li key={i.id}>
                  <div><p><strong>{i.name}</strong> {money(i.price, menu.currency)}</p><p className="quiet">{[i.section, i.available ? '' : 'Sold out'].filter(Boolean).join(', ')}</p></div>
                  {([[i.available ? 'hide' : 'show', i.available ? 'Mark sold out' : 'Back in stock'], ['delete', 'Delete']] as const).map(([action, name]) => (
                    <ActionForm key={action} action={changeMenuItem}>
                      <input type="hidden" name="id" value={i.id} /><input type="hidden" name="do" value={action} />
                      <Submit className="link-button">{name}<span className="sr"> {i.name}</span></Submit>
                    </ActionForm>
                  ))}
                </li>
              ))}
            </ul>
          </section>
          <section className="section">
            <h2 className="no-print">Your code</h2>
            <div className="qr-card">
              <p className="qr-name">{menu.title}</p>
              <img src={code} alt={`QR code that opens ${address}`} width={260} height={260} />
              <p>Scan to see the menu</p>
              <p className="quiet">{address.replace(/^https?:\/\//, '')}</p>
            </div>
            <p className="empty-do no-print"><PrintButton>Print the code</PrintButton><a className="button button-quiet" href={code} download="menu-code.svg">Download it</a><Link href={`/m/${person.handle}`}>See what customers see</Link></p>
          </section>
        </>
      )}
    </div>
  );
}
