import { readFileSync } from 'node:fs'
import { site } from './metadata.mjs'

const guide = JSON.parse(readFileSync(new URL('./Information.json', import.meta.url)))
const web = {
  support: [
    {
      title: 'Fly the sleigh',
      text: 'Tap, click or press Space in short bursts to climb. Let go to glide down. Pause to check the route, then choose Resume or End flight. After a landing, try again to beat your best score.',
    },
    {
      title: 'Collect all 20 stamps',
      text: 'Fly over a stop to earn its stamp. Open the passport on the title screen to see where you’ve been. Your stamps carry over each January. From December 25 to 31, the web game shows the final standings and your Christmas gift. Flights start again on January 1.',
    },
    {
      title: 'Play with friends',
      text: 'On the website, open Leaderboard, then Friends. Choose a nickname of 1–12 letters (A–Z) or digits. Create a board and use Invite to share a link or QR code, or open a friend’s link and choose Join board. Each board holds 16 pilots. If scores stop updating, check your connection and choose Refresh.',
    },
    {
      title: 'Find your progress',
      text: 'Use the same browser and device you played on. An installed game or a downloaded copy may have separate saves. Clearing site data or closing a private window can erase progress. If you play on a Friends board, leave it before clearing storage.',
    },
    {
      title: 'Fly offline or fix a loading problem',
      text: 'Load the title screen online first. Solo play works offline while your browser keeps the game files. Friends, the trailer and these pages need a connection. To update, close all game tabs and reopen online. If there’s no sound, check the speaker button and your device volume.',
    },
  ],
  privacy: [
    {
      title: 'Solo flights and saved progress',
      text: 'The game stores your pilot name, language, sound settings, yearly scores, simulated standings and passport stamps in your browser. It caches game files for offline play. Starting a new year keeps older seasons and stamps. The game has no advertising or analytics.',
    },
    {
      title: 'Optional Friends boards',
      text: 'Creating or joining a board sends your nickname and a random player key to Supabase, which runs the boards. Your browser keeps the key and board identifier. The service stores a hash of the key to identify your entry. Your board score starts at zero. The game sends new best scores while you’re a member. Anyone with the invite link or QR code can join if there’s space and see the nicknames and scores. Use a nickname and share the invite privately.',
    },
    {
      title: 'Leave a board or erase progress',
      text: 'In Friends, choose Leave board, then Remove me, before clearing your site data. This removes your entry and deletes the board if you were the last player. Clearing site data removes local progress and your key, but leaves any online entry in place. A board expires 60 days after creation or 30 days after the last join or new best score, whichever comes first. Expired boards are inaccessible and scheduled for hourly deletion.',
    },
    {
      title: 'Cards and downloads',
      text: 'Your Christmas card includes your pilot name, year, rank, score and award. Check it before saving or sharing it. Manage copies in the places you send them. The downloadable game keeps its own local records and has no Friends connection.',
    },
  ],
}

export function navigation(active) {
  const home = active === 'teaser' ? './' : '../'
  const links = [
    ['game', '', 'Play'],
    ['teaser', 'teaser.html', 'Trailer'],
    ['support', 'support/', 'Support'],
    ['privacy', 'privacy/', 'Privacy'],
  ]
  return `<nav class="siteNav" aria-label="Main">
    <a class="brand" href="${home}"><img width="44" height="44" src="${home}sleigh-192.png" alt="">Starlight Sleigh</a>
    <div>${links.map(([key, path, text]) => `<a href="${home}${path}"${active === key ? ' aria-current="page"' : ''}>${text}</a>`).join('')}</div>
  </nav>`
}

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const topics = (items) =>
  items.map(({ title, text }) => '<h3>' + escape(title) + '</h3><p>' + escape(text) + '</p>').join('\n')

export function informationPage(path) {
  const privacy = path === 'privacy'
  const title = privacy ? 'Privacy policy' : 'Support'
  const description = privacy
    ? 'How Starlight Sleigh saves your progress, what Friends boards share and how to remove your data.'
    : 'How to play Starlight Sleigh, collect passport stamps, join friends and get help on the web, iPhone and iPad.'
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0a0f29">
<meta name="referrer" content="no-referrer">
<meta name="description" content="${description}">
<link rel="canonical" href="${site}${path}/">
<link rel="icon" href="../sleigh-192.png" type="image/png">
<link rel="stylesheet" href="../site.css">
<title>${title} · Starlight Sleigh</title>
</head>
<body class="information">
${navigation(path)}
<main>
<header>
<h1>${title}</h1>
${privacy ? '<p>Effective ' + escape(guide.effective) + '</p>' : ''}
<p>${privacy ? 'For privacy questions or deletion requests, email' : 'Need help? Email'} <a href="mailto:${guide.contact}">${guide.contact}</a></p>
${privacy ? '' : '<p>Include your device, browser or system version and what went wrong. Leave out personal details and invite links.</p>'}
<div class="jump"><a href="#web">Web game</a><a href="#ios">iPhone &amp; iPad</a></div>
</header>
<section id="web">
<h2>Web game</h2>
${topics(web[path])}
${
  privacy
    ? `<h3>Hosting and support</h3>
<p><a href="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages">GitHub Pages</a> logs IP addresses for security when you visit this site. When you use Friends, <a href="https://supabase.com/kb/troubleshooting/discovering-and-interpreting-api-errors-in-the-logs-7xREI9">Supabase</a> may log request details such as your IP address and browser. If you email support, the developer uses your address and message to help you and keeps them only as needed to resolve the issue or meet legal obligations.</p>`
    : ''
}
</section>
<section id="ios">
<h2>iPhone &amp; iPad</h2>
${topics(privacy ? guide.policy : guide.support)}
</section>
<footer><a href="../">Play the game</a><a href="../${privacy ? 'support' : 'privacy'}/">${privacy ? 'Support' : 'Privacy policy'}</a></footer>
</main>
</body>
</html>
`
}
