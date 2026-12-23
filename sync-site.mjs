// Exécuté localement, jamais sur Pages. N'importe que les contenus publiés.
import { readFile, readdir, writeFile } from 'node:fs/promises';
const root = new URL('../../site/content/', import.meta.url);
const read = async url => JSON.parse(await readFile(url, 'utf8'));
const live = item => item.published === true && !item.draft;
const articles = [];
for (const name of await readdir(new URL('journal/', root))) {
  if (!name.endsWith('.json')) continue;
  const {published, draft, order, title, category, excerpt, body, image, alt} =
    await read(new URL('journal/' + name, root));
  if (live({published, draft})) articles.push({published, order, title, category, excerpt, body, image, alt});
}
const local = await read('agenda.json');
const {events, pending} = await read(new URL('data/agenda.json', root));
local.events = events.filter(live).map(e => {
  const match = local.events.find(old => old.date === e.date && old.venue === e.venue && old.url === e.url);
  return match?.source ? {...e,source:match.source} : e;
});
local.pending = pending?.visible && !pending.draft ? pending : null;
local.articles = articles.sort((a,b) => a.order - b.order);
local.updated = new Date().toISOString().slice(0,10);
await writeFile('agenda.json', JSON.stringify(local,null,2)+'\n');
