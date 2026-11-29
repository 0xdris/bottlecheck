# BottleCheck

Bottle authentication for breweries. A React app for consumers and staff, with a Vercel serverless API on Postgres (Neon).

## What it does
- **Consumers** scan the QR code on a bottle and see whether it is authentic, with its details. No sign-in, no payment, no personal details.
- **Brewery staff** create batches of codes, print QR sheets, download CSVs, and see their bottles, checks, and batches.
- **Platform admins** see every brewery, alerts for suspicious scans, and can withdraw a code.

## One-time setup
1. **Database.** Create a free Neon project. Run `db/schema.sql` in the Neon SQL editor.
2. **Environment variables.** Set these in Vercel (Project → Settings → Environment Variables), or in `.env.local` for local runs:
   - `DATABASE_URL`: the Neon connection string
   - `SESSION_SECRET`: at least 32 random characters. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
3. **Install.** Run `npm install`.
4. **Load the first codes.** Run `npm run import-codes -- ./codes-batch-001/codes.csv`. The brewery must already exist in the database; the schema adds Sample Brewery Ltd.
5. **Create staff accounts.**
   ```
   npm run create-staff -- --email admin@yourdomain.com --password "a long passphrase" --role platform_admin
   npm run create-staff -- --email staff@samplebrewery.com --password "a long passphrase" --role brewery_staff --brewery "Sample Brewery Ltd"
   ```

## Run locally
- `npm run dev` for the app
- `npm test` for the rule and session tests (these don't need a database)

## Deploy
Push to GitHub and import the repository in Vercel, or run `vercel --prod` from this folder. Vercel builds the front end (`dist`) and turns each file in `api/` into an endpoint.

## Endpoints
| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/api/verify` | Anyone | Check a code. Body: `{"code": "..."}` (a code or a link) |
| POST | `/api/auth/login` | Staff | Sign in |
| POST | `/api/auth/logout` | Staff | Sign out |
| GET | `/api/auth/me` | Staff | Who is signed in |
| GET | `/api/brewery/summary` | Brewery | Dashboard figures, bottles, recent checks |
| GET | `/api/brewery/code-batches` | Brewery | List batches. `?ref=BATCH-001` lists its codes |
| POST | `/api/brewery/code-batches` | Brewery | Create a batch: `{"batchRef": "BATCH-002", "count": 50}` |
| GET | `/api/admin/overview` | Platform admin | Breweries and alerts |
| POST | `/api/admin/revoke` | Platform admin | Withdraw a code: `{"code": "..."}` |

## Results a consumer can see
`authentic`, `already_verified`, `withdrawn`, `locked`, `not_registered`, `unknown`.

## Before the client goes live
- Upgrade Vercel to Pro (the Hobby plan is for personal, non-commercial use) and move the database to a paid plan.
- Add a backup and restore check on the database.
- Move the staff screens to a separate, private address if the client wants it.
- Review the consumer and staff wording with the client's legal adviser.

## Not in this version
- Batch-level pricing and invoices (the code batches record counts, not money yet)
- A password reset flow for staff (use the create-staff script for now)
- Automatic locking of codes after 30 days (set the status by hand in the database until this is built)
