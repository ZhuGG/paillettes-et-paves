import { mkdir, rm, cp, readFile, writeFile, stat } from 'node:fs/promises';
import { validDate } from './agenda.mjs';
const data = JSON.parse(await readFile('agenda.json','utf8'));
const live = item => item.published === true && !item.draft;
data.events = data.events.filter(e => live(e) && validDate(e.date));
data.articles = data.articles.filter(live);
if (!data.pending?.visible || data.pending.draft) delete data.pending;

await rm('dist',{recursive:true,force:true});
await mkdir('dist/assets',{recursive:true});
const files = ['index.html','arcade.css','arcade.js','avion.mjs','flipper.mjs','tournee.mjs','orchestre.mjs','assets/vedettes.webp','micro.mjs','volley.mjs','affiche.mjs','fil.mjs',
  'agenda.mjs','icon.svg','assets/AILERON-LICENSE.txt','assets/Aileron-Black.otf','assets/Aileron-Regular.otf',
  'assets/anton-0.ttf','assets/anton-OFL.txt','assets/sprites-v3.webp','assets/logo.webp',
  ...[0,1,2,3,4,5].map(i=>'assets/jeu-'+i+'.webp'),
  ...data.articles.map(a=>a.image).filter(name=>/^\/images\/[\w-]+\.webp$/.test(name)).map(name=>name.replace('/images/','assets/'))];
await writeFile('dist/.nojekyll','');
await writeFile('dist/agenda.json',JSON.stringify(data));
let bytes = (await stat('dist/agenda.json')).size;
for(const file of new Set(files)){
  await cp(file,'dist/'+file);
  bytes += (await stat(file)).size;
}
if(bytes > 1450000) throw new Error('Export trop lourd : '+bytes+' octets');
console.log('Export Pages dans dist/ · '+bytes+' octets au total');
