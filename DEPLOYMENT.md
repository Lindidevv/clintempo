
# Kosovo pilot hosting

The clinic server and the existing ChatGPT Sites demo are separate applications. Create a dedicated Vercel project linked to the clinic source through GitHub. Keep pilot records fictional. The application starts with an empty patient list for every account.

## Runtime and configuration

The Vercel function runs on Node.js 24 in Frankfurt. It serves the Albanian and English sign-in and workspace as well as the clinic API. It uses a persistent PostgreSQL database, since the function filesystem is temporary. The local installation continues to use SQLite. [Vercel runtime](https://vercel.com/docs/functions/runtimes) · [Vercel Postgres](https://vercel.com/docs/postgres)

Set the following as server-side environment variables for the clinic project. Create a separate database for the pilot. Keep database and email credentials out of browser bundles, Git and shared logs.

| Variable | Value |
| --- | --- |
| `ORL_PUBLIC_ORIGIN` | Exact HTTPS origin of the installation, without a trailing slash. On Vercel production, the legacy ClinTempo origin is mapped to the branded origin for account requests and links. |
| `DATABASE_URL` | Pooled PostgreSQL connection string from the connected database. Use an encrypted connection, a dedicated role and a database in an approved region. |
| `ORL_DATA_KEY` | Persistent 32-byte key encoded as base64. Generate once with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Store the key in the host's secret settings and keep a secured backup separate from the database. |
| `ORL_MAIL_FROM` | Verified sender address for account email. |
| `ORL_RESEND_API_KEY` | Scoped key for sending verification and recovery emails. |
| `ORL_SMTP_URL` | Alternative authenticated SMTP transport. |

Only account links are emailed. The hosted app needs the database, data key and HTTPS origin to start. It reports degraded readiness and keeps account registration and recovery unavailable until email transport is configured. Neon can also supply the pooled connection through DATABASE_URL_POOLED or POSTGRES_URL. The first request initializes the SQL tables. Keep previews on separate test credentials and separate data. [Resend send API](https://resend.com/docs/api-reference/emails/send-email)

## Netlify alternative

Import the same GitHub repository into an authorized Netlify account. The checked-in configuration uses modern Netlify Functions and the same PostgreSQL, encryption, origin and email settings. Add the variables with Functions scope. Set the Functions runtime variable `AWS_LAMBDA_JS_RUNTIME` to `nodejs24.x` in Netlify. For the Kosovo deployment, confirm the Netlify function and database regions, since the default compute region can differ from the database. [Netlify Functions configuration](https://docs.netlify.com/build/functions/configuration/)

## Verify the hosted pilot

1. Confirm `/healthz` returns 200 and `/` redirects to `/account` without a valid session.
2. Use two independent browsers and synthetic clinic accounts. Verify account email, sign in, add a synthetic patient, close a visit and reopen the report. Check that a second clinic cannot load or change that visit.
3. Redeploy using the same database and key. Verify the data survives. Confirm account recovery using a real test inbox and that the prior session expires after password reset.
4. Exercise a PostgreSQL backup and restore in a separate environment using the matching encryption key. Review the restore and failure-handling process with the operating clinic.

## Before real patient use

The pilot allows one doctor account per clinic. Clinical onboarding, staff roles, MFA, retention and export workflows, and record-level audit review need separate implementation or operational validation. The current database uses a versioned encrypted snapshot per clinic. The Vercel pilot accepts a maximum of 4 MB of JSON per saved clinic snapshot, including attachments. Move to record-level storage and dedicated object storage before broader clinical rollout.

Before enabling real records, review responsibilities, privacy notices, processor terms, transfer arrangements, backups, incident handling and document templates for use in Kosovo. An EU compute region alone does not establish suitability. [Kosovo Law No. 06/L-082](https://gzk.rks-gov.net/ActDocumentDetail.aspx?ActID=18616) · [Kosovo Information and Privacy Agency](https://aip.rks-gov.net/en/personal-data-protection/legislation/)
