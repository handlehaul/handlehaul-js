/**
 * Next.js App Router route handler: GET /api/recent-follows/<username>
 *
 * The API key stays on the server (HANDLEHAUL_API_KEY in .env.local or your
 * host's secrets). Browser code calls this route, never the HandleHaul API directly.
 * The route is not an open proxy: one endpoint, validated input.
 * Rows are the latest follows only when `order` is "newest_first"; the list does not promise it.
 */
import { HandleHaul, HandleHaulError } from 'handlehaul';

const hh = new HandleHaul(); // reads process.env.HANDLEHAUL_API_KEY

const USERNAME = /^[A-Za-z0-9._]{1,30}$/;

export async function GET(_req: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  if (!USERNAME.test(username)) return Response.json({ error: 'Invalid username' }, { status: 400 });

  try {
    const { data, meta } = await hh.instagram.following(username);
    return Response.json(
      {
        username,
        order: meta.order,
        recentFollows: data.slice(0, 25).map((u) => ({
          position: u.position,
          username: u.username,
          fullName: u.full_name,
          isVerified: u.is_verified,
          picture: u.profile_pic_url,
        })),
      },
      // Live data is cached for 60 s upstream; cache a little here too.
      { headers: { 'Cache-Control': 's-maxage=60, stale-while-revalidate=300' } },
    );
  } catch (err) {
    if (err instanceof HandleHaulError) {
      const status = err.code === 'private_account' || err.code === 'user_not_found' ? err.status : 502;
      return Response.json({ error: err.code }, { status });
    }
    throw err;
  }
}
