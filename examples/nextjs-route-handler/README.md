# Next.js route handler

`app/api/recent-follows/[username]/route.ts` exposes one endpoint that returns the 25 accounts an Instagram user followed most recently.

```bash
npm install handlehaul
echo 'HANDLEHAUL_API_KEY=kd_test_...' >> .env.local
```

Then fetch `/api/recent-follows/natgeo` from your page. The key never reaches the browser:

- the route runs on the server and reads `HANDLEHAUL_API_KEY`,
- it validates the username and calls one endpoint only (not an open proxy),
- it caches answers for 60 seconds.
