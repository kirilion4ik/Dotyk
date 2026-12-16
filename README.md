# Три дотики / Three Touches

Volleyball club site: pick a session, then your own spot on the court. A portfolio piece; the club, timetable and prices are made up.

Vue 3, Vue Router, GSAP, Vite · Cloudflare Worker + D1.

```
npm install
cp .dev.vars.example .dev.vars
npm run dev:api   # http://localhost:8792
npm run dev:web   # http://localhost:5185
npm test
```

- `src/components/Juggle.vue`: the ball with gravity on the first screen
- `src/views/HomeView.vue`: dig, set, spike driven by scroll
- `src/components/Court.vue`: the court, twelve radio buttons
- `worker/`: API and the database schema, created on the first request
- Admin: `/uk/admin`, password in the `ADMIN_PASSWORD` secret

Photos: [docs/photo-sources.md](docs/photo-sources.md).
