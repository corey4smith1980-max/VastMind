# VastMind public launch checklist

This is what still needs a person, after the code in this branch is merged to `main` and Railway deploys it. Do these in order. Never paste secret values into git, issues, or chat.

## 1. Merge and deploy

- Protect `main` on GitHub: require the CI workflow, dismiss stale reviews, and disallow force-pushes.
- Merge the launch pull request. Railway should deploy from `main`.
- Confirm each service becomes healthy on its probe before traffic moves:
  - API `GET /api/healthz`
  - Web `GET /healthz/`
  - Gateway `GET /healthz`
  - Mobile `GET /healthz`
- The API runs `pnpm --filter @workspace/db run migrate` before the new process starts. Running it again is safe. If the database already had tables from an earlier setup, the first run records that schema and does not replay `CREATE TABLE`.

## 2. Environment on Railway

Set these on the services that use them. Values stay in Railway, not in the repo. See `.env.example` for the full list.

- `DATABASE_URL` from the Railway Postgres plugin (private URL).
- `VASTMIND_AUTH_URL` = the public `https` origin members type, such as the custom domain once DNS is live. Until then, the gateway URL.
- `VASTMIND_AUTH_SECRET` or `SESSION_SECRET`, at least 32 random characters. Rotating this signs everyone out. It does not delete accounts.
- `API_UPSTREAM`, `WEB_UPSTREAM`, and `MOBILE_UPSTREAM` on the gateway, using private Railway URLs.
- `CLERK_ENABLED` and `NEXT_PUBLIC_CLERK_ENABLED` stay unset or `false` unless a member still signs in only through Clerk. Turning the flag on does not delete passkey accounts. Turning it off does not delete Clerk users; those members sign in again after they add a passkey, or you turn the flag on until they do.
- `PUBLIC_APP_ORIGIN` if the public hostname is not the default gateway host.

## 3. Custom domain DNS

- Create the domain in Railway on the gateway service, not on the API or web service. The gateway is the only public door.
- At the DNS host, add the CNAME Railway shows for `www` (or the subdomain). For an apex domain, use the A/ALIAS record Railway shows. Do not point the apex at a single container IP you copy by hand.
- Wait until the certificate status is issued. HSTS is sent only on HTTPS responses.
- Set `VASTMIND_AUTH_URL` and `PUBLIC_APP_ORIGIN` to `https://` plus that hostname, then redeploy the API and web services. Passkeys are bound to that hostname.
- Open `/sign-up`, `/sign-up/`, `/sign-in`, `/sign-in/`, `/mobile`, and `/mobile/` on the new host. Each should land on the right page.

## 4. Email authentication (SPF, DKIM, DMARC)

VastMind does not send mail yet. Before any product mail (invites, security notices, receipts):

- Pick one sending domain, such as `mail.example.com`, and one provider.
- Publish an SPF TXT record that lists only that provider.
- Enable DKIM in the provider and publish the TXT record they give you.
- Publish a DMARC TXT record on `_dmarc`. Start with `p=none` and a report address, then move to `p=quarantine` and `p=reject` after reports look clean.
- Set `VAPID_SUBJECT` to a `mailto:` on that domain when you enable web push. That is not the same as DKIM, but it should be a mailbox you read.

## 5. Key rotation

Rotate, one at a time, and redeploy after each change:

- `VASTMIND_AUTH_SECRET` / `SESSION_SECRET` (ends every session; accounts remain).
- Database password, then update `DATABASE_URL`.
- Object-storage access key and secret, then update the storage variables.
- `VAPID_PRIVATE_KEY` (browsers must resubscribe).
- `TURN_CREDENTIAL`.
- Clerk secret and publishable keys, only if `CLERK_ENABLED` is on. Then remove them when the flag goes back off.

Keep the previous value until the new deploy is healthy, then delete it.

## 6. Postgres backups

- Turn on Railway Postgres backups (or the provider's point-in-time recovery) before inviting the public.
- Note the retention window and where a restore would be created. A restore is a new database; point `DATABASE_URL` at it only after you decide the old one is abandoned.
- Run one restore drill to a scratch database and confirm `users` and `"session"` are present. Do not run that drill against production.

## 7. After launch

- Watch the gateway and API health checks. A failed deploy should leave the previous replica in place because each service has a healthcheck path.
- If sign-up or sign-in starts returning 429, that is the rate limit and lockout working. Locks clear after the backoff, or when the API process restarts.
- Members can review and end other sessions under Account Security. Changing a password or recovering an account ends every session.
