# Better Auth signs Members in, and the Hub decides who may enter

Members enter the Hub with Google. Better Auth handles the exchange with Google, the cookies and the sessions; invitations and Roles are the Hub's own code. We compared it in `docs/research/hub-sign-in.md` with Auth.js, whose maintainers now recommend Better Auth, and with `openid-client`, which has a better security record but leaves sessions, sign-out and forged requests to code that nobody else would review.

Better Auth published 45 security advisories in the 18 months before this decision. All were fixed, and most were in features the Hub does not use. We accept that in exchange for using as little of it as possible and updating it promptly.

## Consequences

- No Better Auth plugins, and of all its addresses only Google's way back is published.
- An address is only used to accept an invitation. From then on, a Member is their Google account, so changing address does not lock them out, and an address that changes hands lets nobody in.
- Sessions are checked in the database on every request, with no cache, so removing a Member takes effect at once.
- The first Administrator comes from `HUB_ADMINISTRATOR`, and only while there is none.
- Vercel's Bun runtime is still in beta. A trial in a preview, with Neon, worked; if it stops, the Hub can run on Node.
