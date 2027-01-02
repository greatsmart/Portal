# Portal readiness file

Everything needed to run Portal, put it online, and bring it back after something goes wrong. Last checked on 2 January 2027.

**Where Portal stands:** https://portal-portharcourt.vercel.app is a preview with sample people and no database. Nobody can join yet. The protections below are built and tested on a test database. They start working for real people on the day the database is connected.

## 1. Install

You need [Node.js 22](https://nodejs.org), [pnpm](https://pnpm.io) and Git. For the full version on your own computer you also need [Docker](https://www.docker.com).

```bash
git clone https://github.com/greatsmart/Portal.git
cd Portal
pnpm install
```

## 2. Run it on your computer

**The preview**, with sample people: run `pnpm dev`, then open http://localhost:3000.

**The full version**, with sign-up:

1. Start Docker, then run `pnpm exec supabase start`. It makes a private database on your computer and prints an address and two keys.
2. Copy `.env.example` to `.env.local`. Fill in `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` with what it printed.
3. Run `pnpm dev`. Emails appear at http://localhost:54324 and are not really sent.
4. Codes by text need real keys. Without them, run this on your own database only: `update private.settings set phone_needed = false;`

Stop the database with `pnpm exec supabase stop`.

## 3. Build and check

| Command | What it does |
|---|---|
| `pnpm build` | Builds the version that goes online |
| `pnpm start` | Runs that version on your computer |
| `pnpm typecheck` | Finds mistakes in the code |
| `pnpm test` | Checks prices, phone numbers, emails, files and signatures |
| `pnpm test:db` | Checks who can see and change what. Needs the local database |
| `pnpm audit` | Lists known weaknesses in the packages |

## 4. Environment variables

These are the settings and keys the app reads. Put them in Vercel under Project, Settings, Environment Variables, and mark every secret as "Sensitive". Never put one in the code, in a chat or in a screenshot. Redeploy after a change.

| Name | Secret? | Needed for | In Vercel today |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | No | Links in emails and shares | Yes |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Opening Portal to real people | No |
| `SUPABASE_PUBLISHABLE_KEY` | Keep private | The same | No |
| `SUPABASE_SECRET_KEY` | **Yes** | Uploads, codes, deal checks, leaving, the daily job | No |
| `CRON_SECRET` | **Yes** | The daily job. Any long random text | No |
| `TERMII_URL`, `TERMII_KEY`, `TERMII_SENDER` | Key: **yes** | Texting codes | No |
| `LOOKUP_KEY`, `LOOKUP_SECRET` | **Yes** | Refusing internet numbers (Twilio) | No |
| `SMS_COUNTRIES` | No | Countries we text. `NG` if empty | No |
| `RESEND_API_KEY`, `MAIL_FROM` | Key: **yes** | Emails | No |
| `ANTHROPIC_API_KEY` | **Yes** | Navon's AI answers | Yes, but the account has no credit |
| `AI_MODEL` | No | Choosing another AI model | No, not needed |
| `NAVON_LOG_TEXT`, `NAVON_COLLECT_URL`, `NAVON_COLLECT_KEY` | Key: **yes** | Keeping Navon chats for training | Yes |
| `POSTHOG_KEY`, `POSTHOG_HOST` | No | Counting visits and survey answers | Yes |
| `EDGE_KEY` | **Yes** | Only with Cloudflare | No |
| `PAYSTACK_WEBHOOK_SECRET` | **Yes** | Only when Portal takes payments | No |

If a key leaks: make a new one at the company that gave it, put it in Vercel, redeploy, then delete the old one.

## 5. Put it online

Vercel watches the `main` branch on GitHub. Every push to `main` is built and goes live in about a minute. If the build fails, the old version stays up.

- **See it happen:** Vercel, project `portal-ph`, Deployments.
- **Undo a bad release:** open the last good deployment there, and choose "Instant Rollback". This changes the site, not the database.
- **Database changes** are files in `supabase/migrations/`. Take a backup first, then run `pnpm exec supabase db push`. Do this before the matching code goes live.
- **The first launch:** follow "Going live" in the [README](README.md).

## 6. Services connected

| Service | What it does | Today |
|---|---|---|
| GitHub | Keeps the code (`greatsmart/Portal`, public) | Connected |
| Vercel | Runs the site and the daily job | Connected |
| PostHog | Counts survey answers, and visits after Accept | Connected |
| Anthropic | Navon's AI answers | Key saved, no credit. Navon uses a simple search until then |
| Railway | Stores Navon training chats, in your Solvaura service | Settings saved |
| Have I Been Pwned | Warns about leaked passwords. Gets five scrambled characters, never the password | Used when people join. No account needed |
| TikTok, YouTube and X | Give the words of a post when someone brings in its link | Ready. No account needed |
| Supabase | Accounts, posts, messages and files | **Waiting.** Needs its own project |
| Termii | Texts the codes | **Waiting.** Needs an account, a registered sender name and the DND route |
| Twilio Lookup | Tells a real SIM from an internet number | **Waiting.** Needs an account |
| Resend | Emails | **Waiting.** Needs your own domain |
| Cloudflare | An extra shield | **Waiting.** Needs your own domain. See section 9 |
| Paystack | Payments, later | **Closed.** Portal takes no payments |

## 7. The backup plan

| What | Where the copy is |
|---|---|
| The code | GitHub, with its full history |
| The settings and keys | Your password manager. Vercel will not show a secret again, so save each one the day you make it |
| The database and uploaded files | Nothing to back up yet. From launch: the two layers below |

**Layer 1: Supabase's own daily backup.** The free plan has none. The Pro plan keeps the last 7 days. Be on Pro before real people join. Going back to an exact minute costs extra and can wait.

**Layer 2: Portal's own locked copy, once a week and before each database change.** Supabase's backups leave out photos, videos and ID photos. This one has them. It also still works if the Supabase account itself is lost.

1. Make a file called `.env.backup` in the project folder. Git ignores it. It needs:
   ```
   BACKUP_DB_URL=        # Supabase, Connect, "Session pooler", with the database password
   NEXT_PUBLIC_SUPABASE_URL=
   SUPABASE_SECRET_KEY=
   BACKUP_PASSWORD=      # 16 or more characters, kept in your password manager
   ```
2. With Docker running, run `node --env-file=.env.backup scripts/backup.mjs`.
3. Move the new file from `backups/` to two places that are not this computer, such as a private cloud folder and a USB drive. Never put it on GitHub: the code there is public.
4. Delete copies older than 30 days, so people who left don't stay in old copies.

Without `BACKUP_PASSWORD` nobody can open the file, including you. This computer needs `gpg` and `psql` (PostgreSQL 17 tools).

**The most you can lose:** a day of posts and messages (layer 1), or a week of photos and videos (layer 2). Run layer 2 daily once people post a lot.

**Practise a restore every three months.** A backup nobody has tried is only a hope.

## 8. Restore from a backup

**The site is broken but the data is fine.** Use Instant Rollback in Vercel (section 5).

**Something was deleted or damaged in the last 7 days.** In Supabase, open Database, Backups, and restore a day. The site is down while it runs, and everything after that moment is lost. Take a layer 2 copy first. Files that were deleted do not come back this way.

**The whole database is gone, or the account is lost.** Use layer 2:

1. Make a new Supabase project, in the same region.
2. Get the code as it was at the backup, then run `pnpm exec supabase link` and `pnpm exec supabase db push`. This builds the empty tables and the access rules.
3. Set up sign-in as in "Going live", step 2, in the README.
4. Make `.env.restore` like `.env.backup`, with the **new** project's address, keys and database password, and the **same** `BACKUP_PASSWORD`.
5. Run `node --env-file=.env.restore scripts/restore.mjs backups/portal-….tar.gpg`. It refuses a project that already has people in it, and it loads the database completely or not at all.
6. Put the new address and keys in Vercel, and redeploy.
7. Check: sign in, open a listing with photos, open a deal, open `/team`.

Everyone keeps their password and two-step sign-in, and signs in again once. Anyone who deleted their account after the backup was made will be back, so close those accounts again.

**Practised on 2 January 2027** on a test database: 170 accounts and 9 files were backed up, the database was wiped, and the backup was restored. Every table and file came back identical, an old password worked, and all 59 database checks passed on the restored copy. It has not been practised on a hosted Supabase project, because Portal doesn't have one yet. Do that once before launch.

## 9. Your security list

"Ready" means built and tested, and working from the day the database is connected.

| You asked for | How it works | State |
|---|---|---|
| KYC | People send an ID photo and a face photo. A person on your team compares them. Needed for deals of ₦5,000,000 or more | Ready |
| Sellers nobody knows | Homes, land, rooms and car hire wait for an ID, papers and your team, every time. In other kinds, a new seller's first three listings wait. Sellers with the Checked badge skip the first three. The seller can correct and send again, and the account stays open | Ready |
| Reels, updates and requests | A new member's first three posts of any kind wait for your team. Until we know who someone is, words that seem to offer a home, land, a room or a car, and videos without words, wait every time | Ready |
| Posts that get reports | Three members with a proved number and an account older than a day hide a post until your team looks. Nothing else is locked | Ready |
| Hide error details and providers | People see plain messages. The technical reason goes only to the private log. The framework header is off | Live |
| Only real pictures and videos | The server looks inside each file. Photos are drawn again, so hidden code can't survive. Videos are checked for the right structure, not re-made | Ready |
| Human or script | Joining faster than a person could type is stopped with a "check and try again". 15 actions in 10 seconds are flagged; above 40 are refused for a moment. More than 200 page requests in 10 seconds from one person are refused for a moment, not counting pages the browser loads ahead. One internet address may make 2,000, because many people on one mobile network share an address | Ready |
| Device, internet address and account age on each transaction | Kept with each deal. Nothing locks by itself | Ready |
| Hold and wait for review (PND) | An unusual deal waits for your team, and the person is told their account is fine | Ready |
| One plain form for emails | Lower case. For Gmail, dots and everything after + are dropped | Ready |
| One number, one account | Google's phone number library, then a SIM check, then the code | Ready, waits for Termii and Twilio |
| 3 codes an hour | Counted by person and by number, never by internet address. Emails: one each 20 minutes for an address | Ready |
| Passwords | Scrambled with bcrypt by Supabase, at least 10 characters, checked against known leaks, tries limited | Ready |
| Only your own data (RLS) | The database itself refuses. Changing the number in an address shows "not found" | Ready |
| Signed webhooks | A payment message with a wrong or old signature is refused. The same message twice counts once | Built, closed |
| No double charge | Each payment has one record and a lock. A payment that comes twice, late or with the wrong amount is flagged for your team | Built, closed |
| Server decides the price | The browser never sends a price for anything Portal sells. A deal shows the listed price beside the agreed one | Ready |
| Keys out of the browser | No key is in the browser, and it never talks to the database directly | Live |
| Private files behind a sign-in | ID photos open only for your team, for two minutes, and each opening is written down. Listing photos are public on purpose | Ready |
| Admin locked | `/team` shows "not found" to everyone without the role and two-step sign-in | Live |
| Hidden from Google | Private pages carry a "noindex" mark | Live |
| Sign out everywhere | Signing out ends it on the server. A token lasts 15 minutes. A new password signs out every device | Ready |
| DDoS | Vercel's protection is on for every site. Cloudflare is prepared | Live. Cloudflare waits for a domain |
| Posts from social media and back | Paste or share a link from TikTok, Instagram, X, Facebook or YouTube. After posting, share buttons send it out again | Ready. Fully automatic posting waits for developer accounts |

From the picture: packages have no known weaknesses and none is unused; debug mode is off online; the Git history has no keys in it; no private files are exposed; other websites can't read Portal's data through a visitor's browser.

**About Cloudflare.** It can't sit in front of a `vercel.app` address, so it needs your own domain. Vercel advises against a second shield in front of its own, because its protection then sees less. Start with Vercel's, and turn on "Attack Mode" in Vercel's Firewall page during an attack. If you still want Cloudflare: proxy the domain, set SSL to "Full (strict)", keep page caching off, add a rule that puts the header `x-edge-key` on each request, and save the same text in Vercel as `EDGE_KEY`.

## 10. How I would abuse Portal

I acted as the attacker. These worked, or could have, and are now closed:

| The trick | What stops it now |
|---|---|
| Get a cheap service approved, then turn it into a house for sale | A change of words, photos, place or kind sends it back to your team |
| Use new accounts to report a rival off the site | Reports from accounts made today don't count, and your team can show the post again |
| Open many accounts with one Gmail address, using dots and + | One plain form for emails |
| Scam someone, then delete the account to wipe the proof | Records stay closed away during a dispute and for the legal period |
| Send a harmful file straight to the storage, past the site | Nothing goes to storage without a one-time ticket, and the server checks it after |
| Swap a good photo for a harmful file on the way | The server looks at what arrived, and throws it away |
| Use the join page to find out who has an account | The same answer for everyone |
| Record fake deals between two of my accounts to win reviews | Deals from one device wait for your team |
| Tap twice, or send again, to make two deals | The second one returns the first |
| Make Portal text thousands of codes and run up the bill | 3 an hour for each person and number, and 500 a day for the whole site |
| Copy someone's sign-in and use it after they sign out | It is dead on the server |
| Stuff the survey with answers | A limit for each address. It is loose, because people share addresses, so treat the numbers as a guide |

**What can still happen:**

- Comments, profile words and QR menus are not looked at before they show. Members can report comments and profiles.
- The word check is a guess. Someone can write around it after three approved posts, or speak an offer in a video. Reports catch those.
- Papers can be forged. Someone must read them, and call the owner when in doubt.
- Two friends with two phones can record a deal that never happened. Look at reports before trusting a new seller's reviews.
- A good fake ID can fool a person looking at a photo. A KYC company checks against the NIN database, and costs money for each check.
- People can agree anything outside Portal. That is why the site says not to pay before seeing the thing.
- No site is unhackable. Have an outside tester try before the big launch.

## 11. When someone deletes their account

- **No deals, no confirmed ID:** everything is deleted at once.
- **Deals or payments:** the page, posts, chats and photos go. The record of the deal stays, closed to everyone but the team, until 31 December of the seventh year after it.
- **Confirmed ID:** kept for 5 years after they leave.
- **Open dispute, fraud check or police request:** everything is kept until your team ends it on `/team`.

These dates follow the Nigeria Tax Administration Act 2025 (six years after the tax year; the 2025 tax laws replaced CITA), CAMA 2020 (six years) and the Money Laundering Act 2022 (five years). A lawyer must confirm them, and whether the money laundering rules apply to Portal at all.

## 12. Before real people join

- [ ] A Supabase project for Portal, on a paid plan with backups
- [ ] A Termii account, with the sender name registered and the DND route on
- [ ] A Twilio account for the number check
- [ ] Your own domain, then Resend for emails
- [ ] Registered business name, number, address, email and phone in `lib/business.ts`
- [ ] A lawyer's review of the terms, the privacy policy and section 11
- [ ] Two-step sign-in on your GitHub, Vercel and Supabase accounts
- [ ] The first backup, and one practice restore on a hosted project
- [ ] One real code sent to a real phone. So far codes went only to a stand-in service
- [ ] An outside security test
