import type { HandleHaulOptions } from './core.js';
import { HandleHaulRoot, Instagram, TikTok } from './generated/resources.js';

/**
 * Official client for the HandleHaul API: public Instagram and TikTok data as JSON.
 *
 * ```ts
 * import { HandleHaul } from 'handlehaul';
 *
 * const hh = new HandleHaul(); // reads HANDLEHAUL_API_KEY
 * const { data } = await hh.instagram.following('natgeo');
 * console.log(data[0].username); // the account @natgeo followed most recently
 *
 * const { data: tiktok } = await hh.tiktok.profile('nasa');
 * console.log(tiktok.counts.followers);
 * ```
 */
export class HandleHaul extends HandleHaulRoot {
  /** Instagram: profiles, newest-first followers and following, posts, reels, stories, comments, hashtags, places, audio, search. */
  readonly instagram: Instagram;
  /** TikTok: profiles, posts, followers and following, comments, transcripts, sounds, hashtags, search. */
  readonly tiktok: TikTok;

  constructor(options: HandleHaulOptions = {}) {
    super(options);
    this.instagram = new Instagram(this);
    this.tiktok = new TikTok(this);
  }
}

export default HandleHaul;
