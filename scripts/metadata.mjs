const site = 'https://tomastech.github.io/starlight-sleigh/'
export const manifest = {
  id: new URL(site).pathname,
  name: 'Starlight Sleigh',
  short_name: 'Starlight',
  description:
    'Fly Santa and three kittens through candy arches at 20 stops around the world. Collect bells, deliver presents and chase your best score, even offline.',
  lang: 'en',
  dir: 'ltr',
  categories: ['games', 'entertainment'],
  start_url: './',
  scope: './',
  display: 'standalone',
  orientation: 'any',
  theme_color: '#0a0f29',
  background_color: '#0a0f29',
  prefer_related_applications: false,
  icons: [
    { src: 'sleigh-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'sleigh-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'sleigh-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
  screenshots: [
    {
      src: 'sleigh-wide.jpg',
      type: 'image/jpeg',
      sizes: '1280x720',
      form_factor: 'wide',
      label: 'Santa and the kittens set off over the rooftops under the northern lights.',
    },
    {
      src: 'sleigh-tall.jpg',
      type: 'image/jpeg',
      sizes: '780x1688',
      form_factor: 'narrow',
      label: 'Flying through a candy arch past a Christmas robot and penguin in Cagnes-sur-Mer.',
    },
  ],
}
const image = site + 'starlight-sleigh-card.jpg'
const video = site + 'Starlight-Sleigh.mp4'
const alt = 'A reindeer pulls Santa and three kittens over a snowy village beneath the northern lights.'
const teaser = {
  '@type': 'VideoObject',
  name: 'Starlight Sleigh · Gameplay Teaser',
  description:
    'From a three-point crash to first place in 20 seconds. Watch Santa collect bells, trigger Starlight Surge and unwrap a Christmas keepsake.',
  url: site + 'teaser.html',
  thumbnailUrl: image,
  contentUrl: video,
  encodingFormat: 'video/mp4',
  duration: 'PT20S',
  uploadDate: '2026-12-13T15:53:57Z',
  inLanguage: 'en',
}
const game = {
  '@type': 'VideoGame',
  name: 'Starlight Sleigh · Race to Christmas',
  description:
    'Fly Santa’s sleigh through candy arches, collect bells and race for the Christmas podium. Play this free 3D game on your phone or computer.',
  url: site,
  image,
  inLanguage: 'en',
  genre: 'Arcade',
  gamePlatform: 'Web browser',
  playMode: 'https://schema.org/SinglePlayer',
  isAccessibleForFree: true,
  trailer: teaser,
}

export function metadata(page, friends = false) {
  const item = page === 'teaser' ? teaser : { ...game }
  if (page === 'game' && friends) {
    item.playMode = [game.playMode, 'https://schema.org/MultiPlayer']
    item.description =
      'Fly Santa’s sleigh through candy arches and race for the Christmas podium. Invite friends with a QR code and compete on a shared leaderboard.'
  }
  const { name, description, url } = item
  const title = page === 'teaser' ? name : 'Starlight Sleigh · Free Christmas Flying Game'
  const tags = {
    description,
    robots: 'max-image-preview:large, max-video-preview:-1',
    'og:type': page === 'teaser' ? 'video.other' : 'website',
    'og:site_name': 'Starlight Sleigh',
    'og:url': url,
    'og:title': name,
    'og:description': description,
    'og:image': image,
    'og:image:secure_url': image,
    'og:image:type': 'image/jpeg',
    'og:image:width': 1200,
    'og:image:height': 630,
    'og:image:alt': alt,
    'og:video': video,
    'og:video:secure_url': video,
    'og:video:type': 'video/mp4',
    'og:video:width': 1600,
    'og:video:height': 900,
    'twitter:card': 'summary_large_image',
    'twitter:title': name,
    'twitter:description': description,
    'twitter:image': image,
    'twitter:image:alt': alt,
  }
  const schema = JSON.stringify({ '@context': 'https://schema.org', ...item }).replaceAll('<', '\\u003c')
  return [
    `<title>${title}</title>`,
    `<link rel="canonical" href="${url}">`,
    ...(page === 'game'
      ? [
          '<link rel="manifest" href="manifest.webmanifest">',
          '<link rel="icon" type="image/png" sizes="192x192" href="sleigh-192.png">',
          '<link rel="apple-touch-icon" sizes="180x180" href="sleigh-apple.png">',
          `<meta name="application-name" content="${manifest.name}">`,
          `<meta name="apple-mobile-web-app-title" content="${manifest.short_name}">`,
          '<meta name="mobile-web-app-capable" content="yes">',
          '<meta name="apple-mobile-web-app-capable" content="yes">',
          '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
        ]
      : [
          '<link rel="icon" type="image/png" sizes="192x192" href="starlight-sleigh-icon.png">',
          '<link rel="apple-touch-icon" sizes="192x192" href="starlight-sleigh-icon.png">',
        ]),
    ...Object.entries(tags).map(([key, value]) => {
      const field = key.startsWith('og:') ? 'property' : 'name'
      const text = String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('"', '&quot;')
        .replaceAll('<', '&lt;')
      return `<meta ${field}="${key}" content="${text}">`
    }),
    `<script type="application/ld+json">${schema}</script>`,
  ].join('\n    ')
}

export const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${site}</loc></url>
  <url><loc>${teaser.url}</loc></url>
</urlset>
`
