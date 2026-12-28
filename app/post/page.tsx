import type { Metadata } from 'next';
import { savePost } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { PhotoPicker } from '@/components/photo-picker';
import { PostTabs } from '@/components/posts';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Share an update' };

export default async function NewPost() {
  const person = await requireMe('/post');
  return (
    <div className="narrow page">
      <PostTabs now="post" />
      <h1>Share an update</h1>
      <p className="lead">Show finished work, a new arrival, or a tip people can use. Everyone sees it in the feed.</p>
      <ActionForm action={savePost} className="stack">
        <label className="field"><span className="label">What’s new?</span><textarea name="body" rows={5} maxLength={1000} /></label>
        <PhotoPicker userId={person.id} hint="Up to 8. We remove the location stored inside each photo." />
        <Submit>Share post</Submit>
      </ActionForm>
    </div>
  );
}
