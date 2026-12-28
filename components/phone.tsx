'use client';

import { useState } from 'react';
import { showPhone } from '@/app/actions';
import { whatsappUrl } from '@/lib/catalog';
import { Icon } from './icons';
import { say, useNeedsAccount } from './viewer';

/** Shows a phone number only when a member asks for it. */
export function PhoneButtons({ person, name, text }: { person: string; name: string; text: string }) {
  const needsAccount = useNeedsAccount();
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  if (phone) {
    return (
      <>
        <a className="button button-whatsapp" href={whatsappUrl(phone, text)} target="_blank" rel="noreferrer">WhatsApp</a>
        <a className="button button-quiet" href={`tel:${phone}`}><Icon name="phone" size={19} />{phone}</a>
      </>
    );
  }
  return (
    <button type="button" className="button button-quiet" disabled={busy} onClick={async () => {
      if (needsAccount()) return;
      setBusy(true);
      const { phone: found, error } = await showPhone(person);
      setBusy(false);
      if (found) setPhone(found);
      else if (error) say(error);
    }}><Icon name="phone" size={19} />Show number<span className="sr"> of {name}</span></button>
  );
}
