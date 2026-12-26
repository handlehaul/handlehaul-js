import { HandleHaulPlatforms } from './generated/resources.js';

/**
 * Official client for the HandleHaul API: public social media data as JSON.
 *
 * ```ts
 * import { HandleHaul } from 'handlehaul';
 *
 * const hh = new HandleHaul(); // reads HANDLEHAUL_API_KEY
 * const { data } = await hh.instagram.profile('natgeo');
 * console.log(data.counts.followers);
 *
 * const { data: channel } = await hh.youtube.channel('@nasa');
 * console.log(channel.title);
 * ```
 */
export class HandleHaul extends HandleHaulPlatforms {}

export default HandleHaul;
