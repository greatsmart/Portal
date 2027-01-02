# Portal

**Setting it up, backups, restoring and what is ready: [READINESS.md](READINESS.md).**

A place to find, offer and ask for homes, cars, gadgets, lessons and services, in any country. It started in Port Harcourt.

Buyers and sellers deal with each other directly. Portal does not handle payments.

## What it does

- **A feed** of updates, listings and requests, with likes, comments, saves, sharing, following and activity alerts.
- **Reels** at `/reels`: upright videos of up to 90 seconds with sound, a tagged listing, and “Take it or run” votes. A data saver waits for a tap before it loads a video.
- **Tagging:** `@name` links to a person and tells them, `#topic` opens the reels that use it.
- **Campus** at `/campus`: rooms, flatmates and requests near UNIPORT, RSU and IAUE. Rent listings can show the price split between people.
- **Navon** at `/navon`: an AI search helper. It turns “a two-bedroom in Woji under 1.5 million” into a search and shows the matching listings. It never reads what sellers write, so a listing can't steer it. It stays hidden until `ANTHROPIC_API_KEY` is set. When the AI can't answer, for example without credit, it matches plain words to the filters instead (`lib/navon-simple.ts`), and tries the AI again after five minutes.
- **Any country:** listings, requests and profiles have a country and a city, and prices keep the seller’s currency. Portal does not convert prices. Online services show in every country. Members start in the city on their profile, and visitors start in Port Harcourt. The place button at the top changes it for the feed, Explore and Wanted now, or switches to everywhere.
- **Deals** at `/deals`: two people write down what they agreed, for how much and when. The other person accepts, and only the buyer can mark it finished. Both get a receipt to print. Portal never touches the money.
- **Saved searches** at `/account/searches`: a new match, or a price that drops into range, shows under Activity, and by email for people who ask for it.
- **Your week** at `/account/report`: what a seller’s listings did in seven days, how the prices compare, and what would help.
- **QR menus** at `/account/menu`: a menu or price list at `/m/<name>`, with a code to print and an order button for WhatsApp.
- **From the makers** at `/makers`: the owner’s other projects, labelled as their own.
- **Listings** with photos, prices, areas, search and filters. A listing without a photo shows a coloured picture for its kind.
- **Requests:** people say what they are looking for, and sellers see the ones that match what they do.
- **Profiles** that work as a shopfront at `/u/<name>`, with reviews, following and a Checked badge.
- **Messages** on the site, plus WhatsApp and Call for sellers who add a phone number. Members open a number one at a time, up to 40 people a day.
- **Quick search:** Ctrl K, ⌘K or `/` opens a menu that goes anywhere on the site and switches dark mode. The search bar at the top opens the same menu, and can pass the words to Navon.
- **Service and area pages** at `/find`: one page for each kind of listing and each part of Port Harcourt. A page stays out of search engines until something is listed there, so there are no empty pages in Google.
- **Survey** at `/ready`, and “coming soon” buttons for payment, an app and a business plan. Each says at once that the thing does not exist yet, then asks. Answers carry no name and no account.
- **Dark mode, large text and keyboard use** at `/account/look`, kept in one cookie. Motion follows the device’s “reduce motion” setting.
- **Safety:** reviews only after a finished deal, blocking, reports, and a `/team` page to deal with reports, give badges and close accounts. Chat warns about messages that ask for codes or quick payment.

## Security

- **Access rules are in the database** (`supabase/migrations/`), so they hold even when someone skips the site and talks to the database directly. A request counts only while its session still exists and, for people with two-step sign-in, after the code.
- **Accounts:** two-step sign-in with an authenticator app, passwords of 10 or more characters checked against known leaks, the current password to change it, and “Sign out everywhere else”.
- **The team page needs two-step sign-in**, and every team action is written to `private.team_log`.
- **One person, one account.** Email addresses are kept in one plain form, so `a.da+x@gmail.com` and `ada@gmail.com` are the same. A mobile number is proved with a texted code and opens one account for good.
- **Files** go to a private waiting room. The server looks inside, draws photos again from their pixels and throws away anything else. Identity photos stay in a private folder.
- **Unusual deals wait for a person** and nobody is locked out. Each deal keeps the device, internet address and account age behind it, and `/team` shows why it waits.
- **The browser holds no keys** and never talks to the database itself.
- **Signing out** ends the sign-in on the server. A new password ends it on every device. A sign-in token lasts 15 minutes.
- **The browser** never holds the sign-in where a script could read it, and runs only scripts that carry the code `proxy.ts` makes for each page.
- **Limits** on posts, comments, messages, uploads, reports and phone numbers are counted in the database. Deleting a post doesn’t give the slot back.

If a member loses their authenticator, confirm who they are in person or on a call, then remove the factor under Authentication, Users in Supabase.

## Privacy

- **Age comes first.** `/join` asks for a date of birth before anything else. Under 13, it stops in the browser: nothing is sent or kept. The database refuses a missing or under-13 age too. People of 13 to 17 need a parent or guardian’s consent, and only the month they turn 18 is kept, so live rooms stay closed until then. Nothing about age is kept for adults.
- **Nothing is counted before Accept.** Accept and Reject look the same and take one tap. There is no analytics, advertising or recording script on any page, for anyone. After Accept, the server sends the page address and a random number to PostHog.
- **Delete my account** at `/account/delete` removes the account and its photos from the database, not only from the page. If the person made deals or passed the identity check, those records stay closed away until the legal date, then `/api/daily` removes them.
- **Emails** have a one-tap stop link that needs no sign-in.
- **Code from other companies:** Next.js and React (the site), the Supabase library (database and sign-in), the Anthropic library (Navon, server only) and `uqr` (QR codes). None of them runs tracking in the browser.
- **Services that receive data** are listed for visitors on `/privacy`, from `lib/business.ts`. When a service is added or removed, change that list in the same commit.

## Preview and live

Without a database the site runs as a **preview**: sample people and posts from `lib/sample.ts`. Visitors look around as a made-up member, and likes, saves and comments stay in their own browser until they leave. Nothing can be posted. Setting the two Supabase variables in `.env.example` makes it live.

### Live rooms are a demo

`/live` shows made-up rooms from `lib/live.ts`, in the preview only. “Go live” opens the camera for practice and sends nothing. Real broadcasts need a streaming service and a server route that lets people into a room. Gifts are free daily points, kept in the browser. Paid gifts would need a licensed payment partner.

### Going live

1. Create a Supabase project and run `supabase/migrations/` on it (`pnpm exec supabase link`, then `pnpm exec supabase db push`).
2. In Supabase, under Authentication:
   - set the site URL, and allow `https://<your site>/auth/callback**` as a redirect address;
   - keep email confirmation on, set the minimum password length to 10, and require the current password for a change;
   - turn on two-step sign-in with an authenticator app (TOTP);
   - set the access token expiry to 900 seconds, and the shortest time between two emails to the same person to 20 minutes;
   - turn on “IP address forwarding” under Rate Limits. It needs `SUPABASE_SECRET_KEY` in Vercel. Without both, all visitors share one sign-in limit;
   - under Rate Limits, allow 1800 token refreshes, 100 sign-ups and sign-ins and 100 token verifications in 5 minutes. They count by internet address, and many people on one mobile network share one;
   - on the Pro plan, turn on leaked password protection;
   - connect an email service. The built-in one sends only a few emails an hour.
3. In Vercel, set the variables from `.env.example`, then redeploy. Without the text message keys nobody can confirm a phone, so nobody can post. To open before they arrive, run `update private.settings set phone_needed = false;` and turn it on again afterwards.
4. Join on the site, then make yourself part of the team in the Supabase SQL editor:
   `insert into private.admins select id from auth.users where email = 'you@example.com';`
   Then turn on two-step sign-in in your account. The team page stays closed until you do. Turn it on for Supabase, Vercel and GitHub too
5. For Navon, set `ANTHROPIC_API_KEY` in Vercel, with a monthly spending limit on the key. The database allows 20 questions a day for each member and 300 for the site; the preview allows about 100 a day for each running server. The default model, Claude Opus 5.6, needs 30-day data retention on the Anthropic account.
6. For emails, set `RESEND_API_KEY`, `MAIL_FROM`, `CRON_SECRET` and `SUPABASE_SECRET_KEY`. `vercel.json` calls `/api/daily` once a day at 06:00 UTC. It sends the match emails, and a report each week to every seller who asked for one.
7. Fill in `lib/business.ts`: registered name, registration number, address, email and phone. `/business` shows them.
8. Have a lawyer review `/terms`, `/privacy`, `/refunds` and `/cookies`, then remove the draft notes.
9. Before selling a plan, set `PLAN_PRICE` in `lib/business.ts` and connect a payment company. The price, next payment date and how to cancel already show beside the button, and `/account/plan` has the cancel button. The payment company’s server should write to `public.subscriptions`, and must stop charging when `cancelled_at` is set.

## Work on it

You need Node.js 22 and pnpm. The live version also needs Docker for a local database.

| Command | What it does |
|---|---|
| `pnpm install` | Installs everything |
| `pnpm dev` | Runs the site at http://localhost:3000 |
| `pnpm exec supabase start` | Starts a local database, and prints the values for `.env.local` |
| `pnpm test` | Checks prices, places, phone numbers and links |
| `pnpm test:db` | Checks who can see and change what. Needs the local database |
| `pnpm typecheck` | Checks types |
| `node --env-file=.env.backup scripts/backup.mjs` | Makes a locked backup. See [READINESS.md](READINESS.md) |

Access rules live in the database, in `supabase/migrations/`. Add a new migration for every change, and a test for every new rule.

The team page shows how the market is doing: answers within 24 hours, people who come back, and which cities are active. Two accounts working together can still record a deal that never happened, so look at reports before trusting a new seller’s reviews.

The sample photos in `public/sample/` are free to use with credit. The videos in `public/reels/` are made from them. `/photo-credits` names the photographers, so keep that page for as long as the photos are there.
