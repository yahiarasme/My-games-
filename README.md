# لَمّة — Arabic party games

First vertical slice: local pass-and-play prototype, not online multiplayer. Three games, nine sample questions, provisional scoring, mobile RTL interface and Motion transitions.

## Run locally

Node.js 22 recommended.

```sh
npm install
npm run dev
npm test
npm run build
```

## Remaining scope

Supabase authentication, private rooms, authoritative server timing/scoring, realtime synchronization, recovery, anti-cheat alerts, admin tools, PWA, original illustrations and deployment are not implemented. Refresh resets this prototype. Client-side sample answer keys are public and must not be used for online play. Plain CSS and emoji placeholders are used for this slice; Tailwind/shadcn and artwork are deferred. Chat and reactions remain V2. No runtime AI or paid services. See plan.md and context.md.
