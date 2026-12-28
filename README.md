# Portal

A place for people in Port Harcourt to find, offer and ask for homes, cars and the services that look after them.

Buyers and sellers deal with each other directly. Portal does not handle payments.

## What it does

- **A feed** of updates, listings and requests, with likes, comments, saves, sharing, following and activity alerts.
- **Reels** at `/reels`: upright videos of up to 90 seconds with sound, a tagged listing, and “Take it or run” votes. A data saver waits for a tap before it loads a video.
- **Tagging:** `@name` links to a person and tells them, `#topic` opens the reels that use it.
- **Campus** at `/campus`: rooms, flatmates and requests near UNIPORT, RSU and IAUE. Rent listings can show the price split between people.
- **Listings** with photos, prices, areas, search and filters. A listing without a photo shows a coloured picture for its kind.
- **Requests:** people say what they are looking for, and sellers see the ones that match what they do.
- **Profiles** that work as a shopfront at `/u/<name>`, with reviews, following and a Checked badge.
- **Messages** on the site, plus WhatsApp and Call buttons for sellers who add a phone number.
- **Safety:** reviews only after both people have written to each other, blocking, reports, and a `/team` page to deal with reports and give badges.

## Preview and live

Without a database the site runs as a **preview**: sample people and posts from `lib/sample.ts`. Visitors look around as a made-up member, and likes, saves and comments stay in their own browser until they leave. Nothing can be posted. Setting the two Supabase variables in `.env.example` makes it live.

### Live rooms are a demo

`/live` shows made-up rooms from `lib/live.ts`, in the preview only. “Go live” opens the camera for practice and sends nothing. Real broadcasts need a streaming service and a server route that lets people into a room. Gifts are free daily points, kept in the browser. Paid gifts would need a licensed payment partner.

### Going live

1. Create a Supabase project and run `supabase/migrations/` on it (`pnpm exec supabase link`, then `pnpm exec supabase db push`).
2. In Supabase, under Authentication:
   - set the site URL, and allow `https://<your site>/auth/callback**` as a redirect address;
   - keep email confirmation on, and set the minimum password length to 8;
   - connect an email service. The built-in one sends only a few emails an hour.
3. In Vercel, set the three variables from `.env.example`, then redeploy.
4. Join on the site, then make yourself part of the team in the Supabase SQL editor:
   `insert into private.admins select id from auth.users where email = 'you@example.com';`
5. Have a lawyer review `/terms` and `/privacy`, then remove the draft notes.

## Work on it

You need Node.js 22 and pnpm. The live version also needs Docker for a local database.

| Command | What it does |
|---|---|
| `pnpm install` | Installs everything |
| `pnpm dev` | Runs the site at http://localhost:3000 |
| `pnpm exec supabase start` | Starts a local database, and prints the values for `.env.local` |
| `pnpm test` | Checks prices, phone numbers and links |
| `pnpm test:db` | Checks who can see and change what. Needs the local database |
| `pnpm typecheck` | Checks types |

Access rules live in the database, in `supabase/migrations/`. Add a new migration for every change, and a test for every new rule.

The sample photos in `public/sample/` are free to use with credit. The videos in `public/reels/` are made from them. `/photo-credits` names the photographers, so keep that page for as long as the photos are there.
