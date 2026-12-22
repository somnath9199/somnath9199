// Run from the repository root. Only public calendar totals and activity levels are drawn.
import { readFile, writeFile } from 'node:fs/promises';

const query = `query {
  user(login: "somnath9199") {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { weekday contributionCount contributionLevel } }
      }
    }
  }
}`;
const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query }),
  signal: AbortSignal.timeout(25000)
});
if (!response.ok) throw Error('GitHub API status ' + response.status);
const { data, errors } = await response.json();
if (errors?.length) throw Error(errors[0].message);
const { weeks, totalContributions } = data.user.contributionsCollection.contributionCalendar;
const days = weeks.flatMap(w => w.contributionDays);
if (!Number.isSafeInteger(totalContributions) || days.length < 350 || weeks.length > 54) {
  throw Error('Incomplete calendar. Keeping the last successful image.');
}
const colors = { NONE: '#242747', FIRST_QUARTILE: '#494586', SECOND_QUARTILE: '#8074cc',
  THIRD_QUARTILE: '#bd9af6', FOURTH_QUARTILE: '#72f5d6' };
const active = days.filter(d => d.contributionCount > 0).length;
const left = (1200 - (weeks.length * 21 - 5)) / 2;
const cells = weeks.map(({contributionDays}, w) => contributionDays.map(day => {
  const {weekday, contributionLevel} = day;
  if (!Object.hasOwn(colors, contributionLevel) || !Number.isInteger(weekday) || weekday < 0 || weekday > 6)
    throw Error('Invalid calendar entry');
  return `<rect x="${left+w*21}" y="${84+weekday*21}" width="16" height="16" rx="3" fill="${colors[contributionLevel]}"/>`;
}).join('')).join('');
const file = 'assets/night-train.svg';
const old = await readFile(file, 'utf8');
const train = old.includes('<!--train-->') ? old.split('<!--train-->')[1].split('<!--endtrain-->')[0] : old;
if (!train.startsWith('<svg') || !train.endsWith('</svg>')) throw Error('Invalid artwork');
const updated = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="445" viewBox="0 0 1200 445">
<title>${totalContributions} contributions across ${active} days in the past year</title>
<style>@keyframes scan{0%{transform:translateX(0);opacity:0}10%,90%{opacity:.15}100%{transform:translateX(1110px);opacity:0}}.scan{animation:scan 15s linear infinite}@media(prefers-reduced-motion:reduce){.scan{display:none}}</style>
<rect width="1200" height="445" rx="18" fill="#090e26"/>
<g font-family="monospace" font-size="25" fill="#f3f0ff">
<text x="${left}" y="52">${totalContributions.toLocaleString('en-US')} contributions</text>
<text x="${1200-left}" y="52" text-anchor="end" fill="#78ffdf">${active} active days · Past year</text></g>
${cells}<rect class="scan" opacity="0" x="35" y="82" width="20" height="146" fill="#b9fff4"/>
<g transform="translate(0 255)"><!--train-->${train}<!--endtrain--></g></svg>`;
await writeFile(file, updated);
