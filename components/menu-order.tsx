'use client';

import { useState } from 'react';
import { whatsappUrl } from '@/lib/catalog';
import { money } from '@/lib/places';
import type { Menu, MenuItem } from '@/lib/types';

/** The menu, with a small order that opens in WhatsApp when the owner takes orders there. */
export function MenuOrder({ menu, items }: { menu: Menu; items: MenuItem[] }) {
  const [order, setOrder] = useState<Record<string, number>>({});
  const change = (id: string, by: number) => setOrder((now) => ({ ...now, [id]: Math.min(50, Math.max(0, (now[id] ?? 0) + by)) }));
  const picked = items.filter((i) => order[i.id]);
  const total = picked.reduce((sum, i) => sum + i.price * order[i.id], 0);
  const words = `Hello ${menu.title}, I would like to order:\n${picked.map((i) => `${order[i.id]} x ${i.name}, ${money(i.price * order[i.id], menu.currency)}`).join('\n')}\nTotal: ${money(total, menu.currency)}`;
  return (
    <>
      {[...new Set(items.map((i) => i.section))].map((section) => (
        <section key={section} className="menu-section">
          {section && <h2>{section}</h2>}
          <ul>
            {items.filter((i) => i.section === section).map((i) => (
              <li key={i.id} data-off={!i.available || undefined}>
                <div><h3>{i.name}</h3>{i.about && <p className="quiet">{i.about}</p>}<p className="price">{money(i.price, menu.currency)}</p></div>
                {!i.available ? <span className="tag">Sold out</span> : menu.phone && (
                  <div className="menu-count">
                    {order[i.id] > 0 && <><button type="button" className="round" onClick={() => change(i.id, -1)}><span aria-hidden="true">−</span><span className="sr">One {i.name} fewer</span></button><span aria-live="polite">{order[i.id]}</span></>}
                    <button type="button" className="round" onClick={() => change(i.id, 1)}><span aria-hidden="true">+</span><span className="sr">Add {i.name}</span></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {menu.phone && total > 0 && (
        <p className="menu-order"><strong>{money(total, menu.currency)}</strong><a className="button button-lime" href={whatsappUrl(menu.phone, words)} target="_blank" rel="noreferrer">Order on WhatsApp</a></p>
      )}
    </>
  );
}
