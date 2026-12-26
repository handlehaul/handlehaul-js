# Next.js route handler

`app/api/recent-follows/[username]/route.ts` exposes one endpoint that returns 25 accounts an Instagram user follows. They are the latest follows only when `order` is `newest_first`.

```bash
npm install handlehaul
echo 'HANDLEHAUL_API_KEY=hh_test_...' >> .env.local
```

Then fetch `/api/recent-follows/natgeo` from your page. The key never reaches the browser:

- the route runs on the server and reads `HANDLEHAUL_API_KEY`,
- it validates the username and calls one endpoint only (not an open proxy),
- it keeps answers for 60 seconds on your own host.
