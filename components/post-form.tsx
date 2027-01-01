'use client';

import { useState } from 'react';
import { savePost } from '@/app/actions';
import { ActionForm, Submit } from './form';
import { PhotoPicker } from './photo-picker';
import { TagPeople } from './tag-people';
import { VideoPicker } from './video-picker';

export function PostForm({ userId, listings }: { userId: string; listings: { id: string; title: string }[] }) {
  const [text, setText] = useState('');
  const [video, setVideo] = useState(false);
  return (
    <ActionForm action={savePost} className="stack" draft="post">
      <VideoPicker onChange={setVideo} />
      <label className="field">
        <span className="label">Say something about it</span>
        <span className="hint">Tag people with @ and topics with #.</span>
        <textarea name="body" rows={4} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <TagPeople text={text} onPick={setText} />
      {!video && <PhotoPicker userId={userId} hint="Up to 8. We remove the location stored inside each photo." />}
      {listings.length > 0 && (
        <label className="field">
          <span className="label">Tag one of your listings</span>
          <select name="tagged" defaultValue=""><option value="">No listing</option>{listings.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select>
        </label>
      )}
      <Submit win="Show them">{video ? 'Post reel' : 'Share post'}</Submit>
    </ActionForm>
  );
}
