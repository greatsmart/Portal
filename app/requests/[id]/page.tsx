import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { deleteRequest, setRequestStatus } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { Comments } from '@/components/comments';
import { WaitingPost } from '@/components/listing-check';
import { Icon } from '@/components/icons';
import { Avatar, PersonName } from '@/components/person';
import { PostActions, RequestBoard } from '@/components/post-card';
import { ListingGrid } from '@/components/posts';
import { MessageBox, ReportBox, TeamButton } from '@/components/tools';
import { CATEGORIES, count, timeAgo } from '@/lib/catalog';
import { findListings, getComments, getPost, getRequest, isTeam, myPostCheck } from '@/lib/data';
import { placeText } from '@/lib/places';
import { myId } from '@/lib/supabase/server';

export async function generateMetadata({ params }: PageProps<'/requests/[id]'>): Promise<Metadata> {
  const request = await getRequest((await params).id);
  return request ? { title: `Wanted: ${request.title}`, description: request.details.slice(0, 180) } : {};
}

export default async function RequestPage({ params }: PageProps<'/requests/[id]'>) {
  const request = await getRequest((await params).id);
  if (!request) notFound();
  const postId = request.post?.id ?? '';
  const [mine, team, matches, post, comments] = await Promise.all([
    myId(), isTeam(), findListings({ categories: [request.category], max: request.budget ?? undefined }, 4), getPost(postId), getComments(postId),
  ]);
  const own = mine === request.buyer_id;
  const check = own && request.status === 'hidden' ? await myPostCheck(postId) : null;
  return (
    <div className="wrap page">
      <div className="two">
        <article>
          <p className="quiet"><Link href={`/requests?category=${request.category}`}>{CATEGORIES[request.category].name}</Link> in {placeText(request)}, posted {timeAgo(request.created_at)}</p>
          <h1 className="sr">Looking for: {request.title}</h1>
          <RequestBoard request={request} />
          {post && (
            <PostActions post={post} title={request.title}>
              <a className="act" href="#comments"><Icon name="comment" />{post.comments > 0 ? count(post.comments) : 'Comment'}</a>
            </PostActions>
          )}
          {check && check.status !== 'approved' ? <WaitingPost id={postId} check={check} what="request" /> : request.status !== 'open' && (
            <p className="notice notice-bad">{request.status === 'closed' ? 'This request is closed.' : 'This request isn’t showing while our team looks at it.'}</p>
          )}
          <div className="prose">{request.details.split(/\n{2,}/).map((part, i) => <p key={i}>{part}</p>)}</div>
          {post && (
            <section className="talk" id="comments">
              <h2>Comments</h2>
              <Comments postId={post.id} owner={request.buyer_id} initial={comments} />
            </section>
          )}
        </article>
        <aside className="panel">
          <div className="seller"><Avatar person={request.buyer} size="l" /><h2><Link href={`/u/${request.buyer.handle}`}><PersonName person={request.buyer} /></Link></h2></div>
          {own ? (
            <div className="stack">
              {request.status !== 'hidden' && (
                <ActionForm action={setRequestStatus}>
                  <input type="hidden" name="id" value={request.id} />
                  <input type="hidden" name="status" value={request.status === 'open' ? 'closed' : 'open'} />
                  <Submit className="button button-wide">{request.status === 'open' ? 'Close request' : 'Open it again'}</Submit>
                </ActionForm>
              )}
              <details>
                <summary>Delete request</summary>
                <ActionForm action={deleteRequest}>
                  <input type="hidden" name="id" value={request.id} />
                  <p>This removes the request for good.</p>
                  <Submit className="button button-stop">Delete request</Submit>
                </ActionForm>
              </details>
            </div>
          ) : (
            <>
              {request.status === 'open' && (
                <MessageBox to={request.buyer_id} name={request.buyer.name} about="request" id={request.id} signedIn={Boolean(mine)} here={`/requests/${request.id}`} />
              )}
              <ReportBox kind="request" target={request.id} />
            </>
          )}
          {team && (
            <div className="team-tools">
              <h3>Portal team</h3>
              {request.status === 'hidden' && <p><Link href={`/team/post/${postId}`} prefetch={false}>See if it waits for approval</Link></p>}
              <TeamButton action="hide_request" target={request.id} yes={request.status !== 'hidden'}>
                {request.status === 'hidden' ? 'Show request again' : 'Hide request'}
              </TeamButton>
            </div>
          )}
        </aside>
      </div>
      {matches.items.length > 0 && (
        <section className="section">
          <h2>{own ? 'Listings that may suit you' : 'Listings like this'}</h2>
          <ListingGrid items={matches.items} />
        </section>
      )}
    </div>
  );
}
