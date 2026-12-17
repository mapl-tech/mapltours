// ALL images confirmed to be from Jamaica on Pexels
export const P = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1280&h=960&fit=crop`
export const PD = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1000&h=800&fit=crop`
export const PH = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1920&h=1080&fit=crop`

// Hero, aerial of scenic coastal road, Buff Bay, Jamaica
export const HERO = '/media/img/14788935-hero.jpg'

// Hero video, aerial over the Negril coast, turquoise shallows, white sand,
// fishing boats and green hills. Pexels 20532693 by Amal Lohith, free for
// commercial use with no attribution required. Served locally (21MB, 1080p30,
// 32s) so the hero never depends on a third-party CDN.
// Replaced Pexels 35684532 (/hero-video.mp4), a hazy roadside shot that read
// flat and grey behind the headline.
/**
 * The home hero loop: the same four-shot montage bio.mapltours.com plays
 * (coast, jet skis, horseback, parasail; 13.7 s, no audio), one file per
 * screen size (see FeedView.HeroVideo). Every file is 8-bit 4:2:0 H.264 with
 * the moov atom first, which is what iOS needs to start it inline.
 */
export const HERO_VIDEO_540 = '/hero-montage-540.mp4'
export const HERO_VIDEO_720 = '/hero-montage-720.mp4'
export const HERO_VIDEO_1080 = '/hero-montage-1080.mp4'
/**
 * Phones get the slice of the frame they actually show (768x1080, x 576 to
 * 1344 of the 1080p montage, the poster's own crop), about 2 Mbps, with an
 * HEVC copy at about half that. Until Dec 17 2026 they got a 720x540 cut and
 * showed a 384-pixel-wide slice of it, drawn three times up.
 */
export const HERO_VIDEO_PHONE = '/hero-montage-phone-v2.mp4'
export const HERO_VIDEO_PHONE_HEVC = '/hero-montage-phone-v2.hevc.mp4'
/**
 * Its poster: the 1080p montage's first frame, cut to what a phone's hero shows
 * of the cover-cropped clip (768x1080, x 576 to 1344). At 720x540 a phone drew
 * it about 1.9x up, so Chrome sized it too small to count as the largest paint
 * and the clip took that role when it started, a second later.
 */
export const HERO_POSTER_PHONE = '/hero-montage-phone-768.webp'
/** Desktop poster: the montage's first frame, so nothing swaps scene when it starts. */
export const HERO_POSTER = '/hero-montage.webp'

// All destinations, confirmed Jamaica locations
export const DESTINATIONS: Record<string, string> = {
  // Each tile is the destination's famous landmark, self-hosted. Sourced from
  // the attraction's own site wherever possible (dunnsriverfallsja.com,
  // rosehall.com, rickscafejamaica.com), which is both the strongest proof
  // the photo is really that place and the safest licensing position.
  // The file this replaces was named for Dunn's River but showed a generic
  // long-exposure forest waterfall with no terraces and no climbers: not the
  // landmark, and not obviously Jamaica. Stock libraries are the trap here,
  // since a search for "Dunn's River Falls" on Pexels returns no photo of it
  // at all, only tropical waterfalls from Indonesia and Nigeria. This one is
  // documented as the falls on Wikimedia Commons and reads as the real place:
  // the limestone staircase, the climb, the pool at the foot of it.
  // Photo: Dr. Thomas Liptak, CC BY-SA 4.0, via Wikimedia Commons
  // https://commons.wikimedia.org/wiki/File:Jamaica_Ocho_Rios_Dunn's_River_Falls_1.jpg
  'Ocho Rios':   '/img/dest/ocho-rios-dunns-river-falls.jpg',  // Dunn's River Falls terraces
  'Montego Bay': '/img/dest/montego-bay-beach.jpg',       // banded turquoise water and palm, Pexels
  'Falmouth':    '/img/dest/falmouth-martha-brae-sunlit.jpg',  // sunlit Martha Brae raft, jamaicarafting.com
  'Negril':      '/img/dest/negril-ricks-cafe.jpg',       // Rick's Cafe on the West End cliffs
  'Nine Mile':   '/tours/nine-mile-trading-post.jpg',     // same photo as the Nine Mile tour card

  /* Editorial-only. These parishes are NOT bookable destinations (the tiles
     are derived from the tour catalogue), but the about page and the blog
     still write about them, so their imagery has to keep resolving. */
  'Blue Mountains':  '/media/img/9158428.jpg',
  'Kingston':        '/media/img/36977962.jpg',
  'Portland':        '/media/img/11820457.jpg',
  'Treasure Beach':  '/media/img/11820459.jpg',
}

// Culture section, Jamaica beach sunset
export const CULTURE_IMAGE = '/media/img/culture-unsplash.jpg'

// All experience images, confirmed Jamaica or Jamaica-specific content
export const EXPERIENCE_IMAGES: Record<number, string> = {
  1: 'https://www.rickscafejamaica.com/images/rickspics/r2/rick4.jpg', // Rick's Cafe Negril
  2: '/media/img/9158428.jpg',    // Blue Mountains, mountains shrouded in clouds and sunlight, Jamaica
  3: 'https://ichef.bbci.co.uk/ace/standard/976/cpsprodpb/154C0/production/_87623278_3.wassifasoundcrew,handsworthleisurecentre,birmingham,circa1983,courtesywassifaphotography.jpg', // Reggae Roots sound system
  4: 'https://images.unsplash.com/photo-1592415162645-c055a337b613?w=800&h=600&fit=crop&q=80', // Jerk Pit Master Devon, jerk chicken grill
  5: 'https://media-cdn.tripadvisor.com/media/attractions-splice-spp-674x446/0b/23/23/7a.jpg', // Dunn's River Falls
  6: 'https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/06/88/cb/b9.jpg', // Bob Marley Heritage Nine Mile
  7: '/media/img/11820459.jpg',   // Treasure Beach, colorful wooden boats, tropical Jamaica coast
  8: '/media/img/11820457.jpg',   // Bamboo Rafting, rafting on crystal-clear waters, Jamaica
  9: '/media/img/5005121.jpg',    // Snorkeling, tropical beach with palm trees and sailboats, Jamaica
  10: 'https://oaccessjamaica.com/wp-content/uploads/2015/07/nesta-michael-asafa-coronation-market.jpg', // Coronation Market Kingston
  11: '/media/img/10907379.jpg',  // Blue Hole, turquoise river through vibrant forest, Jamaica
  12: '/media/img/16147280.jpg',  // Luminous Lagoon (Falmouth), Jamaican flag on red boat on serene Falmouth water
  13: 'https://media.tacdn.com/media/attractions-splice-spp-674x446/07/9a/88/aa.jpg',  // Mystic Mountain, bobsled & rainforest, Ocho Rios
  14: 'https://media-cdn.tripadvisor.com/media/attractions-splice-spp-720x480/07/84/a6/8e.jpg', // Rastafari Indigenous Village
  15: '/media/img/10907379.jpg',  // Reach Falls, turquoise river through forest with boulders
  16: 'https://jamdownfoodie.com/wp-content/uploads/2022/07/IMG_2003-768x1024.jpg', // Devon House Patty & Ice Cream
  17: 'https://img.rezdy.com/PRODUCT_IMAGE/19048/rameshnewellstudio_19_lg.jpg', // Gloria's Seafood Port Royal
  18: 'https://paradiseinjatours.com/wp-content/uploads/2024/05/Scotchies-Jerk-Center-1-1.jpg', // Scotchies Jerk Centre
  19: 'https://dynamic-media-cdn.tripadvisor.com/media/photo-o/32/9e/86/cc/caption.jpg?w=1100&h=1100&s=1', // Miss T's Kitchen Ocho Rios
}
