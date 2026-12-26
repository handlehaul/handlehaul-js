# Methods

Generated from the [OpenAPI document](https://api.handlehaul.com/openapi.json) by `scripts/generate.mjs`. Do not edit.

- Every method takes `signal`, `timeout`, `maxRetries` and `headers` in its options. Data methods also take `fresh: true`, and TikTok methods (except transcripts) `raw: true`.
- Methods marked "iterable" take `cursor` and have `.iterate()` and `.pages()`. The other lists answer in one page.
- Beta platforms may get new fields.

## Account

| Method | Endpoint | Returns |
|---|---|---|
| `resolve(url)` | `GET /v1/instagram/resolve` | `ResolveResult` |
| `status()` | `GET /v1/status` | `Status` |
| `account()` | `GET /v1/account` | `Account` |

## Instagram

| Method | Endpoint | Returns |
|---|---|---|
| `instagram.profileByUsername(username)` | `GET /v1/instagram/users/by-username/{username}` | `Profile` |
| `instagram.profileById(id)` | `GET /v1/instagram/users/by-id/{id}` | `Profile` |
| `instagram.profile(user, { by? })` | `GET /v1/instagram/users/{user}` | `Profile` |
| `instagram.followers(user, { by?, strictOrder? })` | `GET /v1/instagram/users/{user}/followers` | page of `FollowItem` (iterable) |
| `instagram.following(user, { by?, strictOrder? })` | `GET /v1/instagram/users/{user}/following` | page of `FollowItem` (iterable) |
| `instagram.posts(user, { by? })` | `GET /v1/instagram/users/{user}/posts` | page of `Post` (iterable) |
| `instagram.searchUsers(q)` | `GET /v1/instagram/search/users` | page of `User` (iterable) |
| `instagram.reels(user, { sort?, by? })` | `GET /v1/instagram/users/{user}/reels` | page of `Media` (iterable) |
| `instagram.tagged(user, { by? })` | `GET /v1/instagram/users/{user}/tagged` | page of `Media` (iterable) |
| `instagram.reposts(user, { by? })` | `GET /v1/instagram/users/{user}/reposts` | page of `Media` (iterable) |
| `instagram.stories(user, { by? })` | `GET /v1/instagram/users/{user}/stories` | page of `Story` (iterable) |
| `instagram.highlights(user, { by? })` | `GET /v1/instagram/users/{user}/highlights` | page of `Highlight` (iterable) |
| `instagram.accountDetails(user, { by? })` | `GET /v1/instagram/users/{user}/account-details` | `AccountDetails` |
| `instagram.related(user, { withPosts?, by? })` | `GET /v1/instagram/users/{user}/related` | page of `SuggestedUser` (iterable) |
| `instagram.postStats(ids)` | `GET /v1/instagram/posts/stats` | `Array<MediaStats>` |
| `instagram.post(post)` | `GET /v1/instagram/posts/{post}` | `Media` |
| `instagram.postComments(post, { sort? })` | `GET /v1/instagram/posts/{post}/comments` | page of `Comment` (iterable) |
| `instagram.postLikers(post)` | `GET /v1/instagram/posts/{post}/likers` | page of `User` (iterable) |
| `instagram.commentReplies(comment, { post })` | `GET /v1/instagram/comments/{comment}/replies` | page of `Comment` (iterable) |
| `instagram.commentLikers(comment)` | `GET /v1/instagram/comments/{comment}/likers` | page of `User` (iterable) |
| `instagram.story(story)` | `GET /v1/instagram/stories/{story}` | `Story` |
| `instagram.highlight(highlight)` | `GET /v1/instagram/highlights/{highlight}` | page of `Story` (iterable) |
| `instagram.searchHashtags(q)` | `GET /v1/instagram/search/hashtags` | page of `Hashtag` (iterable) |
| `instagram.searchPlaces({ q?, lat?, lng? })` | `GET /v1/instagram/search/places` | page of `Place` (iterable) |
| `instagram.searchAudio(q)` | `GET /v1/instagram/search/audio` | page of `Audio` (iterable) |
| `instagram.hashtag(tag)` | `GET /v1/instagram/hashtags/{tag}` | `Hashtag` |
| `instagram.hashtagPosts(tag)` | `GET /v1/instagram/hashtags/{tag}/posts` | page of `Media` (iterable) |
| `instagram.place(place)` | `GET /v1/instagram/places/{place}` | `Place` |
| `instagram.placePosts(place, { sort? })` | `GET /v1/instagram/places/{place}/posts` | page of `Media` (iterable) |
| `instagram.audioTrending()` | `GET /v1/instagram/audio/trending` | page of `Audio` (iterable) |
| `instagram.audio(audio)` | `GET /v1/instagram/audio/{audio}` | `Audio` |
| `instagram.audioReels(audio)` | `GET /v1/instagram/audio/{audio}/reels` | page of `Media` (iterable) |
| `instagram.searchFollowing(user, { q, by? })` | `GET /v1/instagram/users/{user}/following/search` | page of `User` (iterable) |
| `instagram.postLikersAll(post)` | `GET /v1/instagram/posts/{post}/likers/all` | page of `User` (iterable) |
| `instagram.searchPosts(q)` | `GET /v1/instagram/search/posts` | page of `Media` (iterable) |
| `instagram.embed(url)` | `GET /v1/instagram/oembed` | `Embed` |
| `instagram.longform(user, { by? })` | `GET /v1/instagram/users/{user}/longform` | page of `Longform` (iterable) |
| `instagram.postInsights(post)` | `GET /v1/instagram/posts/{post}/insights` | `PostInsights` |
| `instagram.addYoursTemplate(template)` | `GET /v1/instagram/add-yours/{template}` | `AddYoursTemplate` |
| `instagram.addYoursParticipants(template)` | `GET /v1/instagram/add-yours/{template}/participants` | page of `User` (iterable) |
| `instagram.addYoursStories(template, { userIds })` | `GET /v1/instagram/add-yours/{template}/stories` | page of `Story` (iterable) |

## TikTok

| Method | Endpoint | Returns |
|---|---|---|
| `tiktok.profile(user)` | `GET /v1/tiktok/users/{user}` | `TikTokProfile` |
| `tiktok.posts(user)` | `GET /v1/tiktok/users/{user}/posts` | page of `TikTokPost` (iterable) |
| `tiktok.reposts(user)` | `GET /v1/tiktok/users/{user}/reposts` | page of `TikTokPost` (iterable) |
| `tiktok.liked(user)` | `GET /v1/tiktok/users/{user}/liked` | page of `TikTokPost` (iterable) |
| `tiktok.followers(user)` | `GET /v1/tiktok/users/{user}/followers` | page of `TikTokUser` (iterable) |
| `tiktok.following(user)` | `GET /v1/tiktok/users/{user}/following` | page of `TikTokUser` (iterable) |
| `tiktok.playlists(user)` | `GET /v1/tiktok/users/{user}/playlists` | page of `TikTokPlaylist` (iterable) |
| `tiktok.stories(user)` | `GET /v1/tiktok/users/{user}/stories` | page of `TikTokPost` (iterable) |
| `tiktok.suggested(user)` | `GET /v1/tiktok/users/{user}/suggested` | page of `TikTokUser` |
| `tiktok.post(post)` | `GET /v1/tiktok/posts/{post}` | `TikTokPost` |
| `tiktok.postComments(post)` | `GET /v1/tiktok/posts/{post}/comments` | page of `TikTokComment` (iterable) |
| `tiktok.transcript(post, { lang? })` | `GET /v1/tiktok/posts/{post}/transcript` | `TikTokTranscript` |
| `tiktok.commentReplies(comment, { post })` | `GET /v1/tiktok/comments/{comment}/replies` | page of `TikTokComment` (iterable) |
| `tiktok.music(music)` | `GET /v1/tiktok/music/{music}` | `TikTokMusic` |
| `tiktok.musicPosts(music)` | `GET /v1/tiktok/music/{music}/posts` | page of `TikTokPost` (iterable) |
| `tiktok.hashtag(tag)` | `GET /v1/tiktok/hashtags/{tag}` | `TikTokHashtag` |
| `tiktok.hashtagPosts(tag)` | `GET /v1/tiktok/hashtags/{tag}/posts` | page of `TikTokPost` (iterable) |
| `tiktok.search(q, { type?, region? })` | `GET /v1/tiktok/search` | page of `TikTokSearchResult` (iterable) |
| `tiktok.transcriptByUrl({ url?, id?, lang? })` | `GET /v1/tiktok/post/transcript` | `TikTokTranscript` |

## YouTube (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `youtube.channel(channel)` | `GET /v1/youtube/channels/{channel}` | `YouTubeChannel` |
| `youtube.channelVideos(channel, { type? })` | `GET /v1/youtube/channels/{channel}/videos` | page of `YouTubeVideo` |
| `youtube.playlist(playlist)` | `GET /v1/youtube/playlists/{playlist}` | page of `YouTubeVideo` |
| `youtube.video(video)` | `GET /v1/youtube/videos/{video}` | `YouTubeVideo` |
| `youtube.videoComments(video, { sort? })` | `GET /v1/youtube/videos/{video}/comments` | page of `YouTubeComment` (iterable) |
| `youtube.commentReplies(comment, { video })` | `GET /v1/youtube/videos/{video}/comments/{comment}/replies` | page of `YouTubeComment` (iterable) |
| `youtube.transcript(video, { lang? })` | `GET /v1/youtube/videos/{video}/transcript` | `YouTubeTranscript` |
| `youtube.search(q, { type? })` | `GET /v1/youtube/search` | page of `YouTubeSearchResult` (iterable) |

## Reddit (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `reddit.subreddit(subreddit)` | `GET /v1/reddit/subreddits/{subreddit}` | `RedditSubreddit` |
| `reddit.subredditPosts(subreddit, { sort?, time?, limit? })` | `GET /v1/reddit/subreddits/{subreddit}/posts` | page of `RedditPost` |
| `reddit.postComments(post, { subreddit, limit? })` | `GET /v1/reddit/subreddits/{subreddit}/posts/{post}/comments` | page of `RedditComment` |
| `reddit.profile(username)` | `GET /v1/reddit/users/{username}` | `RedditUser` |
| `reddit.search(q, { limit? })` | `GET /v1/reddit/search` | page of `RedditSearchResult` |

## X (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `x.profile(username)` | `GET /v1/x/users/{username}` | `XUser` |
| `x.posts(username)` | `GET /v1/x/users/{username}/posts` | page of `XPost` (iterable) |
| `x.post(post)` | `GET /v1/x/posts/{post}` | `XPost` |

## Telegram (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `telegram.channelPosts(channel)` | `GET /v1/telegram/channels/{channel}/posts` | page of `TelegramPost` (iterable) |

## Bluesky (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `bluesky.profile(user)` | `GET /v1/bluesky/users/{user}` | `BlueskyUser` |
| `bluesky.posts(user)` | `GET /v1/bluesky/users/{user}/posts` | page of `BlueskyPost` (iterable) |
| `bluesky.followers(user)` | `GET /v1/bluesky/users/{user}/followers` | page of `BlueskyUser` (iterable) |

## Pinterest (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `pinterest.profile(username)` | `GET /v1/pinterest/users/{username}` | `PinterestUser` |
| `pinterest.search(q)` | `GET /v1/pinterest/search` | page of `PinterestPin` (iterable) |

## Threads (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `threads.profile(username)` | `GET /v1/threads/users/{username}` | `ThreadsUser` |
| `threads.posts(username)` | `GET /v1/threads/users/{username}/posts` | page of `ThreadsPost` |
| `threads.post(post)` | `GET /v1/threads/posts/{post}` | `ThreadsPostThread` |
| `threads.search(q)` | `GET /v1/threads/search` | page of `ThreadsPost` |
| `threads.searchUsers(q)` | `GET /v1/threads/search/users` | page of `ThreadsUserResult` |

## Twitch (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `twitch.channel(channel)` | `GET /v1/twitch/channels/{channel}` | `TwitchChannel` |
| `twitch.channelVideos(channel, { sort?, type? })` | `GET /v1/twitch/channels/{channel}/videos` | page of `TwitchVideo` (iterable) |

## Snapchat (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `snapchat.profile(username)` | `GET /v1/snapchat/users/{username}` | `SnapchatUser` |
| `snapchat.spotlight(spotlight)` | `GET /v1/snapchat/spotlight/{spotlight}` | `SnapchatSpotlight` |

## Facebook (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `facebook.profile(profile)` | `GET /v1/facebook/profiles/{profile}` | `FacebookProfile` |
| `facebook.searchPages(q)` | `GET /v1/facebook/search/pages` | page of `FacebookPage` |

## SoundCloud (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `soundcloud.profile(username)` | `GET /v1/soundcloud/users/{username}` | `SoundCloudUser` |

## Linktree (beta)

| Method | Endpoint | Returns |
|---|---|---|
| `linktree.profile(username)` | `GET /v1/linktree/users/{username}` | `LinktreeUser` |
