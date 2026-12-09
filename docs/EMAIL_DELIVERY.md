# Email delivery for public registration

## Current status

The hosted project has **0 Auth users and 0 identities** as of the 2026-12-09 read-only inspection. No custom SMTP is configured. Supabase's built-in mailer only delivers to addresses on the project team, is limited to about two messages per hour, and has no delivery SLA. It cannot safely support public registration.

Email confirmation remains enabled. It has not been disabled, and no registration flow has been opened publicly.

## What public registration requires

1. A sending domain the owner controls, with SPF, DKIM and preferably DMARC records.
2. A custom SMTP provider configured in Supabase Auth.
3. A Supabase Auth email rate limit compatible with the provider's allowance.
4. Redirect URLs for the production origin.
5. CAPTCHA or another bot control before announcing public sign-up.
6. Hosted acceptance with disposable accounts: registration, confirmation, resend, login, reset, logout, account switching, session expiry, deletion, isolation and progress sync.

## Zero-cost SMTP options

Checked against provider documentation in December 2026. Limits can change; reconfirm before activation.

| Provider | Free allowance | Free-tier notes | Suitability |
| --- | --- | --- | --- |
| [Resend](https://resend.com/pricing) | 3,000/month, 100/day | Requires a verified domain; SMTP on ports 465/587. | Good first choice for low-volume Auth mail if the owner owns a domain. |
| [Brevo](https://www.brevo.com/pricing/) | 300/day | Free forever, account approval required, transactional SMTP included; free-plan branding may appear. | Good fallback with a higher daily cap. |
| [SMTP2GO](https://www.smtp2go.com/pricing/) | 1,000/month, 200/day | Domain verification improves limits; SMTP available. | Workable, lower monthly cap. |
| [Mailjet](https://www.mailjet.com/pricing/) | 6,000/month, 200/day | SMTP available; sender/domain verification required. | Workable alternative. |
| Amazon SES | 3,000/month for the first 12 months | Not a permanent free tier; production access request required. | Not recommended for a permanent zero-cost promise. |
| SendGrid | 100/day for 60 days | Time-limited free allowance. | Not suitable for a permanent zero-cost promise. |

Supabase starts custom-SMTP projects at 30 Auth emails per hour. Raise the Auth rate limit only within the provider's free allowance. A busy launch can hit either limit.

## Recommendation

- If the owner owns a domain and can add DNS records: use **Resend free** first, with **Brevo free** as a standby. Keep email confirmation on. Start with a small invitation-only group, then raise the limit after delivery is verified.
- If the owner does not own a domain: **do not open public email registration**. A shared or consumer sender address has poor deliverability and is not a safe production configuration. Run a guest-first beta with restricted administrator access, and keep email registration closed until a domain and SMTP provider are approved.
- Do not activate a paid email service, buy a domain, or change email-verification settings without explicit owner approval.

## Configuration outline

Use the Supabase dashboard or Management API only after approval. Never commit SMTP credentials.

```text
Host:     smtp.resend.com
Port:     465 (implicit TLS) or 587 (STARTTLS)
User:     resend
Password: <provider API key, stored only in the Supabase secret configuration>
From:     no-reply@<verified auth subdomain>
```

After configuration, send one confirmation and one recovery message to a disposable owner-controlled address. Record the message IDs, delivery result and timestamps. Do not use real learner addresses for acceptance.

## Acceptance record to fill after approval

| Check | Result |
| --- | --- |
| Registration with confirmation | Not run |
| Confirmation link returns to production origin | Not run |
| Resend verification | Not run |
| Password login | Not run |
| Password reset | Not run |
| Logout and account switching | Not run |
| Session expiry | Not run |
| Account deletion | Not run |
| Cross-account isolation | Not run |
| Progress synchronization | Not run |

No hosted Auth acceptance result is claimed until these rows contain real evidence.
