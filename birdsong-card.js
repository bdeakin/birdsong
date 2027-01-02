/* Bird song page: the river with the birds heard this week, and a chart of the last 24 hours. Both scroll.
   A tap on a bird opens its page: map, notes and sources (info/, land.json).
   Data comes from the birdsong integration (BirdNET-Go), pictures from art.json (plates of the 1830s, see README). */
const VER = new URL(import.meta.url).search;
const HERE = new URL('.', import.meta.url).href;
const ART = await (await fetch(HERE + 'art.json' + VER)).json();
const SEASON = await fetch(HERE + 'season.json' + VER).then(r => r.json()).catch(() => null);
const SONGS = await fetch(HERE + 'songs.json' + VER).then(r => r.json()).catch(() => ({})); // {species: {f: file, by, lic, url}}
const INFO = {}; let LAND; // one bird's page (info/<bird>.json, tools/make_info_build.py), fetched when it is opened
const info = sci => INFO[sci] ||= fetch(`${HERE}info/${sci.toLowerCase().replace(/ /g, '-')}.json${VER}`).then(r => { if (!r.ok) throw Error(r.status); return r.json() }).catch(e => { delete INFO[sci]; throw e });
const land = () => LAND ||= fetch(HERE + 'land.json' + VER).then(r => r.json()).catch(e => { LAND = null; throw e });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n1 = v => Math.round(v * 10) / 10, many = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
const clock = t => new Date(t * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const hourName = t => new Date(t * 1000).toLocaleTimeString('en-US', { hour: 'numeric' });
/* steady pretend-random numbers, so birds do not jump about between redraws */
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hash = t => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1;
const ALIAS = { 'American Herring Gull': 'Herring Gull', 'European Herring Gull': 'Herring Gull', 'Northern House Wren': 'House Wren', 'Northern Yellow Warbler': 'Yellow Warbler', 'Eastern Warbling-Vireo': 'Warbling Vireo', 'Myrtle Warbler': 'Yellow-rumped Warbler', 'American Barn Owl': 'Barn Owl', 'Common Starling': 'European Starling', 'Rock Dove': 'Rock Pigeon', 'Northern Raven': 'Common Raven', 'Great Northern Loon': 'Common Loon' };
const plate = name => ART[ALIAS[name] || name]; // {f: file, r: width / height, z: size, at: air | tree | low, c: colour}
const src = a => `${HERE}art/${a.f}${VER}`;

/* How usual a bird is here at that time of year: BirdNET's range model for the station's place, four weeks to a month (tools/make_season.py). */
const USUAL = { c: 'Common', u: 'Uncommon', r: 'Rare' };
function usual(b, t) { const d = new Date(t * 1000); return !SEASON || !b.sci || b.sci === b.name ? '' : SEASON[b.sci]?.[d.getMonth() * 4 + Math.min(3, Math.floor((d.getDate() - 1) / 7))] || 'r' }
const season = t => { const d = new Date(t * 1000); return `${d.getDate() <= 10 ? 'early' : d.getDate() <= 20 ? 'mid' : 'late'} ${d.toLocaleDateString('en-US', { month: 'long' })}`.replace('mid ', 'mid-') };

/* ---------- the river ---------- */
/* Seats birds in loose rows, most heard first: flyers and tree birds above, water and shore birds along the bottom. */
function compose(birds, W, H, tall) { // few birds: fewer rows, so each is bigger
  const most = H < 480 ? 1 : Math.min(tall ? 4 : 3, Math.round((H - (tall ? 112 : 18) - 62) / 190)); let L;
  for (let nr = Math.min(2, most); nr <= most; nr++) { L = seat(birds, W, H, tall, nr); if (L.length <= 1) break }
  return L;
}
const CAP = 54; // room for the name, how usual it is, and when
function seat(birds, W, H, tall, nr) {
  const one = H < 480, top = tall ? 112 : one ? 54 : 18, foot = 62, rh = (H - top - foot) / nr, gap = tall ? 14 : 26, pages = [];
  const measure = b => {
    const a = plate(b.name), area = (rh * (tall ? .82 : .9)) ** 2 * (.62 + .38 * a.z); // big birds bigger, small ones still easy to see
    let h = Math.sqrt(area / a.r), w = h * a.r; const k = Math.min(1, (rh * .98 - CAP) / h, (W * (tall ? .56 : .34)) / w); return { b, a, w: w * k, h: h * k, need: Math.max(w * k, Math.max(Math.min(b.name.length, 20) * 8.2, 134)) + gap };
  };
  for (const it of birds.filter(b => plate(b.name)).map(measure)) {
    const rows = it.a.at === 'low' ? [nr - 1] : it.a.at === 'air' ? [0, 1, 2, 3] : [1, 0, 2, 3];
    for (let p = 0; p < 60; p++) {
      const pg = pages[p] || (pages[p] = Array.from({ length: nr }, () => ({ used: 0, items: [] })));
      const r = rows.find(i => i < nr && pg[i].used + it.need <= (i === 0 && !p && !tall && !one ? W - 280 : W - 16) + (pg[i].items.length ? 0 : 1e4) && !(it.a.at !== 'low' && i === nr - 1 && nr > 1 && pg[i].items.some(x => x.a.at === 'low') && pg[i].used > W * .55));
      if (r != null) { pg[r].items.push(it); pg[r].used += it.need; break }
    }
  }
  return pages.map((pg, p) => pg.flatMap((row, i) => {
    const wide = i === 0 && !p && !tall && !one ? W - 280 : W, items = row.items.sort((a, b) => hash(a.b.name) - hash(b.b.name)), slack = Math.max(0, wide - row.used), g = slack / (items.length + 1); let x = g;
    return items.map(it => {
      const r = rnd(hash(it.b.name)); r(); const cx = x + it.need / 2 + (r() - .5) * g * .7, y0 = top + rh * i, y = i === nr - 1 && it.a.at === 'low' ? y0 + rh - it.h - CAP : y0 + (rh - it.h - CAP) * (.15 + .7 * r()); x += it.need + g;
      return { ...it, x: Math.max(4, Math.min(W - it.w - 4, cx - it.w / 2)), y };
    });
  }));
}
/* A still copy (tools/make_public.py) never says today or ago, since it is read on any day: STILL holds its last moment. */
let STILL = null;
const dayOf = t => new Date(t * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
/* "12 minutes ago", "today, 7:15 AM", "yesterday, 4:30 PM", "Monday, 6:40 AM" */
function ago(t, now) {
  if (STILL) return `${dayOf(t)}, ${clock(t)}`;
  const m = Math.floor((now - t) / 60), day = x => { const d = new Date(x * 1000); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) }, n = day(now) - day(t);
  if (m < 2) return 'just now'; if (m < 60) return `${m} minutes ago`;
  return `${n <= 0 ? 'today' : n === 1 ? 'yesterday' : (n > 6 ? 'last ' : '') + new Date(t * 1000).toLocaleDateString('en-US', { weekday: 'long' })}, ${clock(t)}`;
}
const tag = b => { const u = usual(b, b.last); return u ? `<small class="us ${u}">${USUAL[u]}</small>` : '' };
const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
const SPK = '<svg class="spk" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
/* How close the latest call sounded (near.py): 1 far, 2 medium, 3 close; or perhaps flying over. */
const NEAR = ['', 'far', 'medium', 'close'];
const ring = n => `<svg class="nr" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8" opacity=".55"/>${n < 3 ? '<circle cx="12" cy="12" r="1.8" fill="currentColor" opacity=".7"/>' : ''}<circle cx="${[0, 18.4, 15.8, 12][n]}" cy="${[0, 5.6, 8.2, 12][n]}" r="4.4" fill="currentColor"/></svg>`; // the station in the middle, the bird at the edge, halfway or right there
const WING = '<svg class="nr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 9.5c4.5-3 8-1.5 10.5 5 2.5-6.5 6-8 10.5-5"/></svg>';
const nearWord = b => b.near?.up ? 'overhead?' : NEAR[b.near?.last || 0], nearIcon = b => b.near?.up ? WING : b.near?.last ? ring(b.near.last) : '', nearSay = b => b.near?.up ? 'may be flying over' : b.near?.last ? `sounds ${NEAR[b.near.last]}` : '';
const NEARKEY = `${ring(3)}close ${ring(2)}medium ${ring(1)}far ${WING}overhead?`;
const songOf = b => SONGS[b.sci];
function figure({ b, a, x, y, w, h }, i) {
  const so = songOf(b);
  return `<figure class="bird" style="left:${n1(x)}px;top:${n1(y)}px;width:${n1(w)}px;--d:${(i * 1.7 % 11).toFixed(1)}s" data-sci="${esc(b.sci)}"><button class="hit" data-open="${esc(b.sci)}" aria-label="About the ${esc(b.name)}"><img class="${a.at}" src="${esc(src(a))}" width="${Math.round(w)}" height="${Math.round(h)}" alt=""></button><figcaption data-open="${esc(b.sci)}"><span class="nm">${esc(b.name)}${so ? `<button class="spb" data-song="${esc(b.sci)}" aria-label="Play the ${esc(b.name)}">${SPK}</button>` : ''}</span>${tag(b)}<small>${nearIcon(b)}<span class="ago"></span></small></figcaption></figure>`;
}

/* ---------- the chart ---------- */
/* Sunrise and sunset, good to a few minutes, to shade the night. */
function sun(day, lat, lon) {
  const J = Math.floor(day / 86400 + 2440587.5 + .5) - 2451545 + .0008, js = J - lon / 360, rad = Math.PI / 180, M = (357.5291 + .98560028 * js) % 360, C = 1.9148 * Math.sin(M * rad) + .02 * Math.sin(2 * M * rad), la = (M + C + 282.9372) % 360, jt = 2451545 + js + .0053 * Math.sin(M * rad) - .0069 * Math.sin(2 * la * rad), dec = Math.asin(Math.sin(la * rad) * Math.sin(23.44 * rad)), c = (Math.sin(-.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
  if (Math.abs(c) > 1) return null; const w = Math.acos(c) / rad / 360, u = j => (j - 2440587.5) * 86400; return [u(jt - w), u(jt + w)];
}

const CSS = `:host{display:block;height:calc(100vh - var(--header-height,56px));height:calc(100dvh - var(--header-height,56px) - var(--safe-area-inset-top,0px));color-scheme:light;--ink:#2a2420;--soft:#5d6358;font-family:"Avenir Next",Avenir,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink)}
*{box-sizing:border-box}button{font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer}button:focus-visible{outline:3px solid #2a6f8f;outline-offset:2px}
.app{position:relative;height:100%;overflow:hidden;background:#f3eee0}
.scr{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity 1.2s,visibility 0s 1.2s}.scr.on{opacity:1;visibility:visible;transition:opacity 1.2s}
#garden{background:#eef0e6 center/cover no-repeat}#garden.tall{background-position:22% 50%}
#birds,#rowsc{overflow:hidden scroll;overscroll-behavior:contain;outline-offset:-3px}#birds{position:absolute;inset:0;scroll-snap-type:y mandatory;scrollbar-width:none}#birds::-webkit-scrollbar{display:none}.stretch{position:relative;height:100%;scroll-snap-align:start;overflow:hidden}
.bird{position:absolute;margin:0}.bird img{display:block;width:100%;height:auto;filter:drop-shadow(0 1px 1.5px #4a423033)}
.ttl h1{font:italic 400 32px/36px Cochin,Baskerville,"Hoefler Text","Palatino Linotype",Palatino,Georgia,serif;color:#4a3c2c}
figcaption{text-align:center;font:italic 400 19px/22px Cochin,Baskerville,"Hoefler Text","Palatino Linotype",Palatino,Georgia,serif;letter-spacing:.01em;color:#5a4a38;white-space:nowrap;width:max-content;position:relative;left:50%;transform:translateX(-50%);text-shadow:0 0 3px #f8f5ea,0 0 6px #f8f5ea,0 0 10px #f8f5ea}
figcaption small{display:block;font-size:14px;line-height:16px;color:#6f5f4b}
figcaption .nr,.nk .nr{width:16px;height:16px;vertical-align:-3px;margin-right:4px}.nk{margin:3px 0 0;font-size:14px;line-height:19px;color:#454b42}.nk .nr{margin:0 3px 0 7px}.hd .nk{margin:0}.pb .nr{width:22px;height:22px;vertical-align:-5px;margin-right:6px}
figcaption .u{color:#7a4a12;font-weight:600}figcaption .r{color:#a3201c;font-weight:700}#plot text.u,#plot tspan.u{fill:#7a4a12;font-weight:600}#plot text.r,#plot tspan.r{fill:#a3201c;font-weight:700}.tip .r{color:#a3201c}
.hit{display:block;width:100%}[data-song]{cursor:pointer;-webkit-tap-highlight-color:transparent}.nm{position:relative}.spk{width:15px;height:15px;opacity:.6;position:absolute}.sing .spk{opacity:1;color:#1f6b3a;animation:pulse 1s ease-in-out infinite}.sing .nm{color:#1f6b3a}@keyframes pulse{50%{opacity:.35}}
.pl{position:absolute}.ps{width:40px;height:40px}.ps .spk{left:6px;top:12px}.spb{position:absolute;left:100%;top:-9px;width:44px;height:40px}.spb .spk{left:3px;top:13px}
[data-open]{cursor:pointer;-webkit-tap-highlight-color:transparent}
.page{position:absolute;inset:0;z-index:4;background:#2a242066;display:grid;place-items:center;padding:14px}.page[hidden]{display:none}
.sheet{position:relative;background:#fbf7ec;border-radius:18px;width:min(1080px,100%);max-height:100%;height:100%;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 10px 40px #2a242055}
.ph{display:flex;align-items:center;gap:16px;padding:12px 12px 10px 20px;border-bottom:1.5px solid #ddd6c1;flex:none}.ph img{height:72px;width:auto;max-width:110px;object-fit:contain}.ph>div{flex:1;min-width:0}
.ph h2{font:italic 400 30px/34px Cochin,Baskerville,"Hoefler Text","Palatino Linotype",Palatino,Georgia,serif;margin:0;color:#4a3c2c}.ph p{margin:0;color:var(--soft);font-size:15px;line-height:1.35}
.pbtn{flex:none;height:46px;border-radius:23px;border:1.5px solid #1f6b3a;color:#1f6b3a;font-weight:600;font-size:16px;padding:0 18px 0 14px;display:flex;align-items:center;gap:8px;background:#fffdf7}.pbtn .spk{position:static;opacity:1;width:20px;height:20px}.pbtn.x{border-color:#cfc8b2;color:var(--ink);width:46px;padding:0;justify-content:center}.pbtn.x svg{width:20px;height:20px}
.pb{flex:1;min-height:0;overflow:hidden auto;overscroll-behavior:contain;padding:16px 20px 24px;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:0 28px;align-content:start;font-size:16px;line-height:1.5}
.pb h3{font-size:17px;line-height:1.3;margin:18px 0 4px;font-weight:700}.pb .c>h3:first-child{margin-top:0}.pb p{margin:0 0 6px}.pb a{color:#1d5f80}.pb .full{grid-column:1/-1;border-top:1.5px solid #ddd6c1;margin-top:22px;padding-top:16px}
.map{display:block;width:100%;height:auto;background:#dfe6e2;border-radius:12px}.key{display:flex;flex-wrap:wrap;gap:2px 16px;margin:8px 0 4px;font-size:15px}.key span{display:flex;align-items:center;gap:6px}.key i{width:15px;height:15px;border-radius:4px;flex:none}
.pb .sm{font-size:14px;line-height:1.45;color:var(--soft)}.cr{font-size:13px;line-height:1;font-weight:600;text-decoration:none;display:inline-block;padding:5px 2px;margin:-5px 0;vertical-align:3px;color:#1d5f80;cursor:pointer}
.pb dl{display:grid;grid-template-columns:max-content 1fr;gap:3px 16px;margin:0 0 6px}.pb dt{color:var(--soft)}.pb dd{margin:0}
.yr{display:block;width:100%;height:auto}.pb ol{margin:0;padding:0;list-style:none}.pb li{display:grid;grid-template-columns:30px 1fr;padding:7px 6px 7px 0;border-radius:8px;font-size:15px;line-height:1.4;overflow-wrap:anywhere}.pb li.hi{background:#f2e3b6}.pb li b{font-weight:600;color:var(--soft)}
@media(max-width:760px){.page{padding:0}.sheet{border-radius:0}.pb{display:block;padding:14px 14px 30px}.pb .c+.c{margin-top:20px}.ph{gap:10px;padding:8px 10px 8px 14px;flex-wrap:wrap}.ph img{height:52px;max-width:64px}.ph h2{font-size:25px;line-height:28px}.ph #pplay{order:3;flex:1 0 100%;justify-content:center;height:44px}}
@media(max-height:480px){.ph img{height:44px}.ph{padding-top:6px;padding-bottom:6px}}
.now{position:absolute;left:50%;transform:translateX(-50%);bottom:max(8px,env(safe-area-inset-bottom));background:#fffdf7;border:1.5px solid #1f6b3a;border-radius:25px;min-height:50px;min-width:236px;padding:5px 20px;font-size:13px;line-height:1.3;color:var(--ink);text-align:center;z-index:3;width:max-content;max-width:calc(100% - 24px)}.now b{font-size:16px}.now[hidden]{display:none}
.bird img{transform-origin:50% 80%;animation:sway 11s var(--d) ease-in-out infinite}.bird img.air{animation-name:glide}
@keyframes sway{0%,70%,100%{transform:none}78%{transform:rotate(-1.3deg)}88%{transform:rotate(1deg)}}
@keyframes glide{0%,100%{transform:none}35%{transform:translate(5px,-6px) rotate(-1.2deg)}70%{transform:translate(-4px,3px) rotate(.8deg)}}
.ttl{max-width:296px;position:absolute;top:14px;right:18px;text-align:right;text-shadow:0 0 8px #f8f5ea,0 0 8px #f8f5ea,0 0 3px #f8f5ea;pointer-events:none}
h1{font-size:25px;line-height:1.15;margin:0;font-weight:700;letter-spacing:-.01em}.sub{margin:2px 0 0;font-size:16px;color:#454b42}
#chart{background:#f7f3e7;padding:16px 22px 66px;display:flex;flex-direction:column}
#chart .hd{display:flex;justify-content:space-between;align-items:baseline;gap:4px 24px;flex-wrap:wrap;margin-bottom:8px}#chart .sub{color:var(--soft)}
#plot{flex:1;min-height:0;display:flex;flex-direction:column}#rowsc{flex:0 1 auto;min-height:0;scrollbar-width:thin}#rows{position:relative}#rows>svg{display:block;width:100%;touch-action:pan-y}#axis{flex:none;height:24px;width:100%;display:block;overflow:visible}
#plot text{fill:var(--ink)}#plot tspan.nw{fill:var(--soft);font-weight:400}#plot .ax{fill:var(--soft);font-size:14px}#plot .bn{font-size:17px;font-weight:600}#plot .ct{font-size:19px;font-weight:700;text-anchor:end}#plot .pk{font-size:14px;fill:var(--soft);text-anchor:end}
.tip{position:absolute;pointer-events:none;background:#fffdf7;border:1.5px solid var(--ink);border-radius:10px;padding:7px 11px;font-size:15px;line-height:1.3;white-space:nowrap;z-index:3}.tip b{display:block}.tip .nr{width:18px;height:18px;vertical-align:-4px;margin-right:4px}.nq{margin-right:8px}
.nav{position:absolute;left:0;right:0;bottom:max(10px,env(safe-area-inset-bottom));display:flex;justify-content:center;pointer-events:none;z-index:2}
.nav>div{display:flex;pointer-events:auto;background:#fffdf7ee;border:1.5px solid #cfd0c0;border-radius:24px;padding:2px}
.nav button{height:42px;padding:0 17px;border-radius:21px;font-size:15px;font-weight:600;color:#4d5349}.nav button.on{background:#dfe8d2;color:var(--ink)}.nav #more{padding:0 13px;display:grid;place-items:center}.nav #more:disabled{opacity:.25;cursor:default}.nav svg{width:19px;height:19px}
.note{position:absolute;left:18px;bottom:66px;max-width:min(420px,calc(100% - 36px));background:#fffdf7;border:1.5px solid var(--ink);border-radius:14px;padding:10px 14px;font-size:15px;line-height:1.4;z-index:2}.note:empty,.tip[hidden]{display:none}
.none{margin:auto;text-align:center;font-size:19px;color:var(--soft)}
@media(max-width:600px){.ttl{left:14px;right:14px;top:10px;max-width:none}h1{font-size:22px}.ttl h1{font-size:27px;line-height:30px}#chart{padding:12px 12px 66px}#plot .bn{font-size:15px}.note{left:12px;bottom:62px}}
@media(max-height:480px){.ttl{max-width:none;display:flex;gap:12px;align-items:baseline}.nk{display:none}}
@media(prefers-reduced-motion:reduce){.bird img{animation:none}.scr,.scr.on{transition:none}}`;

/* Pretend calls for the preview, before the microphone is up. */
function sample(now) {
  const r = rnd(20261231), start = (Math.floor(now / 900) + 1) * 900 - 86400;
  const L = [['Northern Cardinal', 'Cardinalidae', 210, 'dawn'], ['Black-capped Chickadee', 'Paridae', 184, 'day'], ['Blue Jay', 'Corvidae', 131, 'day'], ['Canada Goose', 'Anatidae', 96, 'dusk'], ['Song Sparrow', 'Passerellidae', 88, 'dawn'], ['Carolina Wren', 'Troglodytidae', 74, 'dawn'], ['American Crow', 'Corvidae', 66, 'day'], ['Herring Gull', 'Laridae', 61, 'day'], ['Downy Woodpecker', 'Picidae', 40, 'day'], ['Tufted Titmouse', 'Paridae', 37, 'day'], ['White-breasted Nuthatch', 'Sittidae', 29, 'day'], ['House Finch', 'Fringillidae', 27, 'day'], ['Great Horned Owl', 'Strigidae', 22, 'night'], ['Dark-eyed Junco', 'Passerellidae', 19, 'day'], ['American Goldfinch', 'Fringillidae', 16, 'day'], ['Eastern Bluebird', 'Turdidae', 11, 'day'], ['Mourning Dove', 'Columbidae', 9, 'dawn'], ['Bald Eagle', 'Accipitridae', 3, 'day']];
  return { setup: true, sample: true, now, start, slot: 900, last_ok: now, error: null, birds: L.map(([name, family, week, when]) => { const slots = Array.from({ length: 96 }, (_, i) => { const h = new Date((start + i * 900) * 1000).getHours() + (i % 4) / 4, bell = (m, w) => Math.exp(-(((h - m + 36) % 24 - 12) ** 2) / w), p = { dawn: bell(7.5, 2.5) + .25 * bell(15, 12), day: .8 * bell(9, 7) + .5 * bell(14.5, 5), dusk: bell(8, 1.5) + bell(16.5, 1.2), night: bell(22, 6) + .7 * bell(4.5, 2) }[when]; return Math.floor(p * week / 34 * (.3 + 1.5 * r()) + r() * .75) }); const day = slots.reduce((a, b) => a + b, 0); return { name, sci: name, family, week: Math.max(week, day), day, last: (j => j < 0 ? now - 86400 * (1.2 + week % 4) : Math.min(now - 60 * (week % 9), start + j * 900 + 60 * (week % 15)))(slots.findLastIndex(v => v)), best: .9, slots } }) };
}

/* ---------- what a bird's page says; every statement carries the number of its source ---------- */
const CSS_ESC = s => window.CSS?.escape ? window.CSS.escape(s) : s;
const COL = { year: '#6d3f8c', summer: '#dd7a1c', winter: '#2f79b5', pass: '#d9b91f' }, KEY = { year: 'All year', summer: 'Summer', winter: 'Winter', pass: 'Spring or fall only' };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FOOD = { 'Frugivore': 'fruit', 'Granivore': 'seeds and nuts', 'Nectarivore': 'nectar', 'Herbivore terrestrial': 'plants on land', 'Herbivore aquatic': 'water plants', 'Invertivore': 'insects and other small animals without a backbone', 'Vertivore': 'animals with a backbone, such as mice and birds', 'Aquatic predator': 'fish and other water animals', 'Scavenger': 'carrion', 'Omnivore': 'a mix, with no one kind of food above 60%' };
const MOVE = { 1: 'Stays put all year.', 2: 'Migrates in part: some birds travel far, or most travel a short way.', 3: 'Migrates: most birds travel a long way.' };
const RED = { LC: 'Least concern', NT: 'Near threatened', VU: 'Vulnerable', EN: 'Endangered', CR: 'Critically endangered' };
const spot = (lat, lon) => { const r = Math.PI / 180, a = lat * r, b = (lon + 88) * r, c = 22 * r, k = Math.sqrt(2 / (1 + Math.sin(c) * Math.sin(a) + Math.cos(c) * Math.cos(a) * Math.cos(b))); return [500 + 470 * k * Math.cos(a) * Math.sin(b), 520 - 470 * k * (Math.cos(c) * Math.sin(a) - Math.sin(c) * Math.cos(a) * Math.cos(b))] }; // as in make_info_build.py
const safe = u => /^https?:\/\//.test(u) ? esc(u) : '#', link = (u, t) => `<a href="${safe(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
function mapSvg(d, l, hass) {
  const m = d.map || {}, kinds = Object.keys(KEY).filter(k => m[k + 1] || m[k + 2]); let hm = '';
  if (hass.latitude != null) { const [x, y] = spot(hass.latitude, hass.longitude); hm = `<circle cx="${n1(x)}" cy="${n1(y)}" r="11" fill="#fff" stroke="#2a2420" stroke-width="5"/><text x="${n1(x + 22)}" y="${n1(y + 11)}" font-size="32" font-weight="700" fill="#2a2420" stroke="#fff" stroke-width="8" paint-order="stroke" stroke-linejoin="round">Here</text>` }
  return { kinds, svg: `<svg class="map" viewBox="${d.north ? '110 0 810 650' : '0 0 1000 1180'}" role="img" aria-label="${esc('Map of the Americas. ' + (kinds.length ? 'Reported: ' + kinds.map(k => KEY[k].toLowerCase()).join(', ') : 'No sightings to show'))}"><path d="${l.land}" fill="#f4efe0"/><g>${kinds.map(k => `<path d="${m[k + 1] || ''}" fill="${COL[k]}" opacity=".4"/><path d="${m[k + 2] || ''}" fill="${COL[k]}"/>`).join('')}</g><path d="${l.land}" fill="none" stroke="#8a8370" stroke-width="1.4"/><path d="${l.lakes}" fill="#dfe6e2" stroke="#8a8370" stroke-width="1"/><path d="${l.lines}" fill="none" stroke="#8a837088" stroke-width="1"/><path d="${l.borders}" fill="none" stroke="#6f6857" stroke-width="1.8"/>${hm}</svg>` };
}
function yearSvg(sci) { // 48 quarter months, taller means more usual
  const q = SEASON?.[sci]; if (!q) return ''; const now = new Date(), at = now.getMonth() * 4 + Math.min(3, Math.floor((now.getDate() - 1) / 7)), HT = { c: 44, u: 27, r: 9 }, F = { c: '#1f6b3a', u: '#b07a2c', r: '#c9c2ad' };
  return `<svg class="yr" viewBox="0 0 480 78" role="img" aria-label="How usual it is here through the year: ${MON.map((m, i) => `${m} ${USUAL[[...q.slice(i * 4, i * 4 + 4)].sort()[0]].toLowerCase()}`).join(', ')}">${[...q].map((c, i) => `<rect x="${i * 10 + 1}" y="${54 - HT[c]}" width="8" height="${HT[c]}" rx="2" fill="${F[c]}"/>`).join('')}<path d="M${at * 10 + 5} 57l5 7h-10z" fill="#2a2420"/>${MON.map((m, i) => `<text x="${i * 40 + 20}" y="76" text-anchor="middle" font-size="13" fill="#5d6358">${m}</text>`).join('')}</svg><div class="key">${['c', 'u', 'r'].filter(c => q.includes(c)).map(c => `<span><i style="background:${F[c]}"></i>${USUAL[c]}</span>`).join('')}</div>`;
}
/* one quarter hour, closest first */
function nearSlot(b, j) {
  const q = b.near?.slots?.[j]; if (!q) return ''; const left = b.slots[j] - q.reduce((a, v) => a + v, 0);
  return `<br>${[[2, ring(3), 'close'], [1, ring(2), 'medium'], [0, ring(1), 'far'], [3, WING, 'overhead?']].filter(x => q[x[0]]).map(([i, ic, w]) => `<span class="nq">${ic}${b.slots[j] > 1 ? q[i] + ' ' : ''}${w}</span>`).join(' ')}${left > 0 ? ` <span class="nq">${left} not measured</span>` : ''}`;
}
function nearHtml(b) {
  const q = b.near, [f, m, c] = q.n;
  return `<h3>How close it sounds</h3><p>${nearIcon(b)}The latest call ${nearSay(b)}. This week: ${c} close, ${m} medium, ${f} far.${q.over ? ` ${q.over === 1 ? 'One call' : `${q.over} calls`} may have come from a bird flying over.` : ''}</p><p class="sm">A rough guide, not a distance. It goes by how much the call stands out from the background, allowing for the size of the bird. A bird that faces away or sings softly sounds farther than it is. Flying over is a guess for faint calls of geese, swans and gulls, and for night calls in the migration season.</p>`;
}
function sheet(d, l, b, u, so, hass) {
  // sources: Wikipedia is 1, then the works its sentences rest on, then the data behind the map and the figures
  const src = [`${link(d.wiki.url, `“${d.wiki.title}”, Wikipedia`)}, the version read on ${esc(d.got)}. Text under ${link('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0')}, shortened.`];
  for (const r of d.refs) { const rest = r.u.filter(x => !/web\.archive\.org|archive\.(today|is|ph)/.test(x[0])), old = r.u.find(x => /web\.archive\.org|archive\.(today|is|ph)/.test(x[0])); src.push(`${esc(r.t)} ${rest.slice(0, 2).map(x => link(x[0], new URL(x[0]).hostname.replace(/^www\./, ''))).join(', ')}${old ? `${rest.length ? ', ' : ''}${link(old[0], 'saved copy')}` : ''}${r.u.length ? '' : '<span class="sm">Wikipedia gives no link for it.</span>'} <span class="sm">Cited by Wikipedia.</span>`) }
  const add = h => src.push(h), yrs = d.gbif.years.replace(',', ' to '), G = add(`${link(`https://www.gbif.org/occurrence/search?${d.gbif.name ? `verbatim_scientific_name=${encodeURIComponent(d.gbif.name)}` : `taxon_key=${d.gbif.key}`}&year=${d.gbif.years}&has_coordinate=true`, 'GBIF.org: sightings of this bird')}, ${esc(yrs)}, read ${esc(d.got)}. Mostly birders' lists from eBird. Counts per area: ${link('https://techdocs.gbif.org/en/openapi/v2/maps', 'GBIF maps service')}. Coasts and borders: ${link('https://www.naturalearthdata.com/', 'Natural Earth')}.`), A = add(`Tobias and others (2022), “AVONET: morphological, ecological and geographical data for all birds”, Ecology Letters. ${link('https://doi.org/10.1111/ele.13898', 'doi.org/10.1111/ele.13898')}, data ${link('https://doi.org/10.6084/m9.figshare.16586228', 'on Figshare')}.`), N = SEASON?.[d.sci] ? add(`BirdNET range model, run for this place on the bird station. It is learned from eBird lists. ${link('https://github.com/birdnet-team/BirdNET-Analyzer', 'BirdNET-Analyzer')}. Common, uncommon and rare are this page's own limits.`) : 0, I = d.iucn?.id ? add(`${link(`https://www.iucnredlist.org/search?query=${encodeURIComponent(d.sci)}&searchType=species`, 'IUCN Red List')}, category as passed on by ${link(`https://www.gbif.org/species/${d.gbif.key}`, 'GBIF')}.`) : 0, P = so ? add(`Recording by ${esc(so.by)}, ${esc(so.lic)}. ${link(so.url, new URL(so.url).hostname.replace(/^www\./, ''))}.`) : 0;
  const c = (...n) => n.map(i => `<a class="cr" href="#" role="button" data-ref="${i}" aria-label="Source ${i}">[${i}]</a>`).join(''), say = L => L.map(([t, n]) => esc(t) + (n.length ? c(...n) : c(1))).join(' ');
  const f = d.facts, g = f.mass, oz = g / 28.3495, w = g >= 1000 ? `${n1(g / 1000)} kg (${n1(oz / 16)} lb)` : `${g < 20 ? n1(g) : Math.round(g)} g (${oz >= 16 ? n1(oz / 16) + ' lb' : n1(oz) + ' oz'})`, M = l ? mapSvg(d, l, hass) : null, mv = d.parts.find(p => p.k === 'move');
  const part = p => `<h3>${p.t}</h3><p>${say(p.x)}</p>`;
  return `<div class="c"><h3>Where it is reported</h3>${M?.kinds.length ? `${M.svg}<div class="key">${M.kinds.map(k => `<span><i style="background:${COL[k]}"></i>${KEY[k]}</span>`).join('')}</div><p class="sm">Strong color: reported most often, compared with other birds there. Pale: now and then. Blank can also mean few birders. Winter is December to February, summer June to August. ${c(G)}</p>` : '<p>No map for this bird.</p>'}</div>
<div class="c">${d.about.length ? `<h3>The bird</h3>${d.as && d.as.toLowerCase() !== b.name.toLowerCase() ? `<p class="sm">The station calls it ${esc(b.name)}. These notes are about the ${esc(d.as)}, the one that lives here.</p>` : ''}<p>${say(d.about)}</p>` : ''}${mv ? part(mv) : `<h3>Migration</h3><p>${MOVE[f.move]}${c(A)}</p>`}<h3>Here through the year</h3>${N ? `${yearSvg(d.sci)}<p class="sm">How likely birders' lists say it is around here. The mark is today. ${c(N)}</p>` : '<p>Not on the list of birds expected around here, so treat it as rare or a mistake.</p>'}<p>Heard ${many(b.week, 'time')} by the station ${STILL ? `in the week to ${dayOf(STILL.at)}` : 'in the last seven days'}${b.last ? `, last ${ago(b.last, Date.now() / 1000)}` : ''}.</p>${b.near?.last ? nearHtml(b) : ''}</div>
<div class="full c"><h3>In short</h3><dl><dt>Weight</dt><dd>${w} on average ${c(A)}</dd><dt>Lives in</dt><dd>${esc(f.habitat.toLowerCase().replace('human modified', 'towns, farms and gardens'))} ${c(A)}</dd><dt>Eats mostly</dt><dd>${esc(FOOD[f.food] || f.food)} ${c(A)}</dd>${I ? `<dt>Worldwide</dt><dd>${esc(RED[d.iucn.code] || d.iucn.code)} on the Red List ${c(I)}</dd>` : ''}${P ? `<dt>Recording</dt><dd>by ${esc(so.by)} ${c(P)}</dd>` : ''}</dl>${d.parts.filter(p => p.k !== 'move').map(part).join('')}</div>
<div class="full c"><h3>Sources</h3><p class="sm">The passages are Wikipedia's own sentences. A number is the work Wikipedia gives for that sentence; [1] alone means Wikipedia names none for it. We did not check those works ourselves.</p><ol>${src.map((h, i) => `<li id="r${i + 1}" tabindex="-1"><b>${i + 1}</b><span>${h}</span></li>`).join('')}</ol></div>`;
}

const pic = (a, x, y, w, h) => a ? `<image href="${esc(src(a))}" x="${x}" y="${n1(y)}" width="${w}" height="${n1(h)}"/>` : '';

class BirdsongCard extends HTMLElement {
  /* The public page (tools/make_site.py) sets web; its answer carries web: true and shift, the seconds between the reader's clock and the station's. */
  setConfig(c) { this._cfg = { title: 'Birds heard this week', preview: false, ...c }; STILL = c.still || null; } // still: {at: last moment, shift: seconds between the reader's clock and the station's}
  getCardSize() { return 12 }
  set hass(h) { const first = !this._hass; this._hass = h; if (first) this._start() }
  connectedCallback() { if (this._hass) this._start() }
  disconnectedCallback() { if (this._au) this._stop(); clearInterval(this._t1); this._ro?.disconnect(); this._on = false }
  $(id) { return this.shadowRoot.getElementById(id) }
  _start() {
    if (this._on || !this.isConnected) return; this._on = true;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' }).innerHTML = `<style>${CSS}</style><div class="app"><section class="scr" id="garden"><div id="birds" role="group" tabindex="0"><div class="stretch"></div></div></section><section class="scr" id="chart"><div class="hd"><h1>Who sang when</h1><p class="sub" id="cs"></p></div><div id="plot"><div id="rowsc" role="group" aria-label="Calls in the last 24 hours" tabindex="0"><div id="rows"></div></div><svg id="axis" aria-hidden="true"></svg></div></section><div class="note" id="note" role="status"></div><div class="tip" id="tip" hidden></div><div class="page" id="page" hidden></div><button class="now" id="now" aria-live="polite" hidden></button><nav class="nav"><div><button id="g0">Birds</button><button id="g1">Last 24 hours</button><button id="more" aria-label="Scroll down"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/></svg></button></div></nav></div>`;
      this.$('g0').onclick = () => this._pick('garden'); this.$('g1').onclick = () => this._pick('chart'); this.$('more').onclick = () => { const e = this._scroller(); this._to(e, e.scrollTop + e.clientHeight * (this._kind === 'garden' ? 1 : .85)) };
      this._au = new Audio(); this._au.onended = () => this._stop(); this._au.onerror = () => { if (this._sci) { this._stop(); this._say('That recording didn\'t load.') } };
      this.$('now').onclick = () => this._stop();
      this.shadowRoot.addEventListener('click', e => { const t = e.target.closest?.('[data-song],[data-open]'); if (!t) return; if (t.dataset.song) this._play(t.dataset.song); else this._open(t.dataset.open, t) });
      const pg = this.$('page'); pg.addEventListener('click', e => { if (e.target === pg) return this._shut(); const c = e.target.closest?.('[data-ref]'); if (c) { e.preventDefault(); this._cite(+c.dataset.ref) } }); this.shadowRoot.addEventListener('keydown', e => { if (!this._at) return; if (e.key === 'Escape') { e.stopPropagation(); this._shut() } if (e.key === 'Tab') { const L = [...pg.querySelectorAll('button,a[href],[tabindex="0"]')].filter(x => x.offsetParent), f = L[0], l = L.at(-1), a = this.shadowRoot.activeElement; if (e.shiftKey && a === f) { e.preventDefault(); l.focus() } else if (!e.shiftKey && a === l) { e.preventDefault(); f.focus() } } });
      const ch = this.$('chart'); ch.addEventListener('pointermove', e => this._hover(e)); ch.addEventListener('pointerdown', e => this._hover(e)); ch.addEventListener('pointerleave', () => this._hover(null));
      for (const id of ['birds', 'rowsc']) this.$(id).addEventListener('scroll', () => { this._hover(null); this._nav() }, { passive: true });
    }
    if (STILL) this.$('g1').textContent = '24 hours';
    this._kind ||= 'garden'; this._load(); if (!STILL) this._t1 = setInterval(() => this._load(), 60000);
    this._ro = new ResizeObserver(() => { const w = this.clientWidth, h = this.clientHeight; if (w && h && (w !== this._w || h !== this._h)) { this._w = w; this._h = h; this._draw() } }); this._ro.observe(this);
  }
  async _load() {
    let d; try { d = await this._hass.callWS({ type: 'birdsong/birds' }) } catch (e) { d = e?.code === 'unknown_command' ? { setup: false } : { ...(this._d || { setup: true, birds: [] }), error: 'home' } }
    if (!d.setup && this._cfg.preview) d = sample(Date.now() / 1000);
    this._d = d; this._draw();
  }
  _scroller() { return this.$(this._kind === 'garden' ? 'birds' : 'rowsc') }
  _to(e, top) { e.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) }
  /* A tap plays the bird, another tap stops it. */
  _play(sci) {
    if (this._sci === sci) return this._stop(); const so = SONGS[sci]; if (!so) return; const b = (this._d?.birds || []).find(x => x.sci === sci);
    this._sci = sci; this._au.src = `${HERE}songs/${so.f}${VER}`; this._au.play().catch(e => { if (e.name !== 'AbortError' && this._sci === sci) { this._stop(); this._say('Couldn\'t play that recording.') } });
    this._say(`<b>${esc(b?.name || '')}</b> · tap to stop<br>Recorded by ${esc(so.by)}, ${esc(so.lic)}`, true); this._mark();
  }
  _stop() { this._sci = null; this._au.pause(); this._say(''); this._mark() }
  _say(html, stay) { const n = this.$('now'); clearTimeout(this._nt); n.innerHTML = html; n.hidden = !html; if (html && !stay) this._nt = setTimeout(() => { n.hidden = true; this._mark() }, 4000); this._mark() }
  _mark() { this.shadowRoot.querySelector('.nav').style.visibility = this.$('now').hidden ? '' : 'hidden'; this.shadowRoot.querySelectorAll('.bird,.pl').forEach(f => f.classList.toggle('sing', !!this._sci && f.dataset.sci === this._sci)); const pb = this.$('pplay'); if (pb) pb.innerHTML = this._playText(pb.dataset.song) }
  /* ---------- one bird's page: map, notes, sources ---------- */
  _playText(sci) { return this._sci === sci ? `${SPK}Stop` : `${SPK}Play its song` }
  async _open(sci, from) {
    const b = (this._d?.birds || []).find(x => x.sci === sci); if (!b) return; const pg = this.$('page'); this._at = sci; this._from = from?.dataset?.open; this._hover(null);
    const a = plate(b.name), so = songOf(b), u = usual(b, b.last), head = f => `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pn"><div class="ph">${a ? `<img src="${esc(src(a))}" alt="">` : ''}<div><h2 id="pn">${esc(b.name)}</h2><p><i>${esc(b.sci)}</i>${f ? `, family ${esc(f)}` : ''}</p></div>${so ? `<button class="pbtn" id="pplay" data-song="${esc(sci)}">${this._playText(sci)}</button>` : ''}<button class="pbtn x" id="px" aria-label="Close">${X}</button></div><div class="pb" id="pb" tabindex="0" role="group" aria-label="About the ${esc(b.name)}">`;
    const put = (f, body) => { pg.innerHTML = head(f) + body + '</div></div>'; pg.hidden = false; this.$('px').onclick = () => this._shut(); this.$('px').focus({ preventScroll: true }) };
    put('', '<p>Looking it up…</p>'); this._mark();
    try { const [d, l] = await Promise.all([info(sci), land().catch(() => null)]); if (this._at === sci) put(d.gbif.family, sheet(d, l, b, u, so, this._hass.config || {})) }
    catch { if (this._at === sci) put('', '<p>There are no notes for this bird, or they didn\'t load. Close this and try again.</p>') }
  }
  _shut() { const o = this._from; this._at = null; this.$('page').hidden = true; this.$('page').innerHTML = ''; this._mark(); if (o) this.shadowRoot.querySelector(`#${this._kind} button[data-open="${CSS_ESC(o)}"]`)?.focus({ preventScroll: true }) }
  _cite(n) { const li = this.$('r' + n); if (!li) return; this.$('pb').querySelectorAll('li.hi').forEach(e => e.classList.remove('hi')); li.classList.add('hi'); li.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); (li.querySelector('a') || li).focus?.({ preventScroll: true }) }
  /* a tap on the tab that is open goes back to the top */
  _pick(kind) { if (this._kind === kind) return this._to(this._scroller(), 0); this._kind = kind; this._show() }
  _draw() {
    const d = this._d, w = this._w, h = this._h; if (!d || !w || !h) return;
    const birds = d.birds || [], tall = w < h * .9;
    this.$('garden').style.backgroundImage = `url("${HERE}river.webp${VER}")`; this.$('garden').classList.toggle('tall', tall);
    this._seats = compose(birds, w, h, tall); const more = birds.filter(b => !plate(b.name)).map(b => { const u = usual(b, b.last); return b.name + (u && u !== 'c' ? ` (${USUAL[u].toLowerCase()})` : '') });
    const day = birds.filter(b => b.day).sort((a, b) => b.day - a.day || a.name.localeCompare(b.name));
    this._rows = day;
    const calls = birds.reduce((a, b) => a + b.week, 0); let gs = birds.length ? `${d.sample ? 'Sample birds, until the microphone is set up' : `${many(birds.length, 'kind')}, ${many(calls, 'call')}${d.web ? `. Updated ${ago(d.now, Date.now() / 1000 + d.shift)}${Math.abs(d.shift) > 60 ? ', NJ time' : ''}` : STILL ? `, up to ${new Date(STILL.at * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}` : ''}`}` : 'None yet. Listening.'; if (more.length) gs += `. Also heard: ${more.slice(0, 2).join(', ')}${more.length > 2 ? ` and ${more.length - 2} more` : ''}`;
    this._river(gs); this._chart();
    this.$('note').textContent = d.sample ? '' : !d.setup ? 'The bird station isn\'t connected yet. Add it in Home Assistant under Settings, Devices & services, Birdsong.' : d.error === 'home' ? `Can't ${this._cfg.web ? 'load the newest birds' : 'reach Home Assistant'}. Trying again every minute.` : d.web && Date.now() / 1000 + d.shift - d.now > 3600 ? 'The station hasn\'t sent anything for a while. These are the last birds it sent.' : d.error ? `${{ offline: 'The bird station isn\'t answering', login: 'The bird station asks for a login' }[d.error] || 'The bird station gave an odd answer'}${d.last_ok ? `. Last heard from ${new Date(d.last_ok * 1000).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}.` : '';
    this._show();
  }
  /* One stretch of river per screen height, under each other; scrolling stops at whole stretches. The river itself stays put. */
  _river(sub) {
    const el = this.$('birds'), at = el.scrollTop, S = this._seats.length ? this._seats : [[]], all = S.flat(), t = Date.now() / 1000 + (this._d.shift || 0); let i = 0;
    const html = S.map((L, n) => `<div class="stretch">${L.map(x => figure(x, i++)).join('')}${n ? '' : `<div class="ttl"><h1>${esc(this._cfg.title)}</h1><p class="sub">${esc(sub)}</p>${all.some(x => x.b.near?.last) ? `<p class="nk">${NEARKEY}</p>` : ''}</div>`}</div>`).join('');
    if (this._gh !== html) { this._gh = html; el.innerHTML = html; el.scrollTop = at; el.setAttribute('aria-label', all.length ? 'Birds heard: ' + all.map(x => x.b.name + (usual(x.b, x.b.last) || x.b.near?.last ? ` (${[usual(x.b, x.b.last) && USUAL[usual(x.b, x.b.last)].toLowerCase(), nearSay(x.b)].filter(Boolean).join(', ')})` : '')).join(', ') : 'An empty river') }
    el.querySelectorAll('.ago').forEach((e, n) => { const v = all[n]?.b.last ? ago(all[n].b.last, t) : ''; if (e.textContent !== v) e.textContent = v });
  }
  _show() { const g = this._kind === 'garden'; this.$('garden').classList.toggle('on', g); this.$('chart').classList.toggle('on', !g); this._hover(null); this._nav(); this._mark() }
  _nav() {
    const g = this._kind === 'garden', e = this._scroller();
    for (const [id, on] of [['g0', g], ['g1', !g]]) { this.$(id).classList.toggle('on', on); this.$(id).setAttribute('aria-current', on) }
    this.$('more').style.display = e.scrollHeight > e.clientHeight + 8 ? '' : 'none'; this.$('more').disabled = e.scrollTop + e.clientHeight >= e.scrollHeight - 8;
  }
  _chart() {
    const d = this._d, rows = this._rows || [], w = this._w, h = this._h, nar = w < 600, total = (d.birds || []).reduce((a, b) => a + b.day, 0), kinds = (d.birds || []).filter(b => b.day).length;
    this.$('cs').textContent = d.sample ? 'Sample birds, until the microphone is set up' : total ? `${STILL ? `24 hours to ${ago(STILL.at)}` : 'Last 24 hours'}: ${many(kinds, 'kind')}, ${many(total, 'call')}. Taller means more calls.` : 'Last 24 hours';
    const plot = this.$('rows'), axis = this.$('axis'); if (!rows.length) { plot.innerHTML = '<p class="none">No birds heard in the last 24 hours.</p>'; axis.innerHTML = ''; this._geo = null; return }
    const PW = this.$('rowsc').clientWidth, PH = this.$('plot').clientHeight, x0 = nar ? 8 : 252, x1 = PW - (nar ? 8 : 116), top = 4, rh = Math.max(nar ? 66 : 60, Math.min(nar ? 92 : 84, (PH - 24 - top) / rows.length)), X = t => x0 + (t - d.start) / 86400 * (x1 - x0), end = d.start + 86400, bot = top + rh * rows.length; let hrs = '';
    const max = Math.max(1, ...(d.birds || []).flatMap(b => b.slots)), lat = this._hass.config?.latitude ?? 40.4, lon = this._hass.config?.longitude ?? -74; let o = '';
    // night, from sunset to sunrise
    let prev = d.start, dark = []; for (let k = -1; k <= 2; k++) { const z = STILL?.shift || d.shift || 0, s = sun(d.start - z + k * 86400, lat, lon); if (s) dark.push(s.map(v => v + z)) }
    dark.sort((a, b) => a[0] - b[0]); for (let i = 0; i < dark.length - 1; i++) { const a = Math.max(d.start, dark[i][1]), b = Math.min(end, dark[i + 1][0]); if (b > a) { o += `<rect class="night" x="${n1(X(a))}" y="${top}" width="${n1(X(b) - X(a))}" height="${n1(bot - top)}" fill="#dfe3e6"/>`; if (!nar && X(b) - X(a) > 60) o += `<text class="ax" x="${n1((X(a) + X(b)) / 2)}" y="${n1(top + 15)}" text-anchor="middle">Night</text>` } }
    const step = nar ? 6 : 3; for (let t = Math.ceil(d.start / 3600) * 3600; t <= end; t += 3600) { const hr = new Date(t * 1000).getHours(); if (hr % step) continue; const x = X(t); o += `<line x1="${n1(x)}" x2="${n1(x)}" y1="${top}" y2="${n1(bot)}" stroke="#cdcbbb" stroke-width="1"/>`; if (x > x0 + 16 && x < x1 - 16) hrs += `<text class="ax" x="${n1(x)}" y="18" text-anchor="middle">${hr === 0 ? 'Midnight' : hr === 12 ? 'Noon' : hourName(t)}</text>` }
    rows.forEach((b, i) => {
      const y = top + rh * (i + 1) - 4, hh = rh - (nar ? 30 : 10), a = plate(b.name), c = a?.c || '#8c7a64', Y = v => v ? 3 + Math.sqrt(v / max) * (hh - 3) : 0, bw = (x1 - x0) / 96, q = b.slots, P = [];
      q.forEach((v, j) => P.push([x0 + bw * (j + .5), y - Y(v)]));
      let p = `M${n1(x0)},${y} L${n1(P[0][0])},${n1(P[0][1])}`; for (let j = 1; j < P.length; j++) { const m = (P[j - 1][0] + P[j][0]) / 2; p += ` C${n1(m)},${n1(P[j - 1][1])} ${n1(m)},${n1(P[j][1])} ${n1(P[j][0])},${n1(P[j][1])}` } p += ` L${n1(x1)},${y}`;
      const pk = q.indexOf(Math.max(...q)), when = `most ${clock(d.start + pk * 900)}`, u = usual(b, b.last);
      if (i) o += `<line x1="0" x2="${PW}" y1="${n1(top + rh * i)}" y2="${n1(top + rh * i)}" stroke="#dcd9c9" stroke-width="1"/>`;
      if (nar) o += `${pic(a, 0, top + rh * i + 1, 28, 24)}<text class="bn" data-i="${i}" x="32" y="${n1(top + rh * i + 18)}">${esc(b.name)}</text><text class="pk" x="${PW - 4}" y="${n1(top + rh * i + 18)}">${u ? `<tspan class="${u}">${USUAL[u]}</tspan>, ` : ''}${many(b.day, 'call')}</text>`;
      else { o += `${pic(a, 0, top + rh * i + 3, 68, rh - 6)}<text class="bn" data-i="${i}" x="74" y="${n1(top + rh * (i + .5) + (u ? 1 : 6))}">${esc(b.name)}</text>${u ? `<text class="ax us ${u}" data-i="${i}" x="74" y="${n1(top + rh * (i + .5) + 18)}">${USUAL[u]}${nearWord(b) ? `<tspan class="nw">, ${nearWord(b)}</tspan>` : ''}</text>` : ''}<text class="ct" x="${PW}" y="${n1(top + rh * (i + .5) + 1)}">${b.day}</text><text class="pk" x="${PW}" y="${n1(top + rh * (i + .5) + 18)}">${when}</text>` }
      o += `<path d="${p} Z" fill="${c}"/><path d="${p}" fill="none" stroke="#2a2420" stroke-width="1.5" stroke-linejoin="round"/>`;
    });
    axis.innerHTML = hrs; plot.innerHTML = `<svg height="${n1(bot)}" role="img" aria-label="${esc('Calls in the last 24 hours. ' + rows.map(b => `${b.name} ${b.day}${usual(b, b.last) ? ', ' + USUAL[usual(b, b.last)].toLowerCase() : ''}`).join(', '))}">${o}<line id="cur" y1="${top}" y2="${n1(bot)}" stroke="#2a2420" stroke-width="1.4" visibility="hidden"/></svg>`;
    if (!nar) plot.querySelectorAll('.bn').forEach(t => { if (t.getComputedTextLength() > 142) { t.setAttribute('textLength', 142); t.setAttribute('lengthAdjust', 'spacingAndGlyphs') } });
    // the name of a bird opens its page; the speaker after the last word plays it
    plot.querySelectorAll(nar ? '.bn' : '.bn,.us').forEach(t => { const i = +t.dataset.i, b = rows[i], so = songOf(b); if (!b.sci || (!nar && usual(b, b.last) && t.classList.contains('bn'))) return; const q = t.getBBox(), y = top + rh * i, hgt = nar ? Math.min(44, rh) : rh, sx = q.x + q.width; plot.insertAdjacentHTML('beforeend', `<button class="pl" data-sci="${esc(b.sci)}" data-open="${esc(b.sci)}" aria-label="About the ${esc(b.name)}" style="left:0;top:${n1(y)}px;width:${nar ? n1(sx + 2) : x0 - 4}px;height:${n1(hgt)}px"></button>${so ? `<button class="pl ps" data-sci="${esc(b.sci)}" data-song="${esc(b.sci)}" aria-label="Play the ${esc(b.name)}" style="left:${n1(sx)}px;top:${n1(q.y + q.height / 2 - 20)}px">${SPK}</button>` : ''}`) });
    this._geo = { x0, x1, top, rh, rows };
  }
  _hover(e) {
    const tip = this.$('tip'), g = this._geo, cur = this.$('cur'), hide = () => { tip.hidden = true; cur?.setAttribute('visibility', 'hidden') }; if (!e || !g || this._at || e.target.closest?.('[data-song],[data-open]')) return hide();
    const R = this.$('rows').getBoundingClientRect(), A = this.getBoundingClientRect(), x = e.clientX - R.left, y = e.clientY - R.top, r = Math.floor((y - g.top) / g.rh), j = Math.floor((x - g.x0) / (g.x1 - g.x0) * 96), b = g.rows[r]; if (!b || j < 0 || j > 95) return hide();
    const t = this._d.start + j * 900, X = g.x0 + (j + .5) * (g.x1 - g.x0) / 96; cur.setAttribute('x1', X); cur.setAttribute('x2', X); cur.setAttribute('visibility', 'visible');
    const us = usual(b, b.last); tip.innerHTML = `<b>${esc(b.name)}</b>${clock(t)} to ${clock(t + 900)}: ${b.slots[j] ? many(b.slots[j], 'call') : 'none'}${nearSlot(b, j)}${us ? `<br><span class="${us}">${USUAL[us]} here in ${season(b.last)}</span>` : ''}`; tip.hidden = false;
    const tw = tip.offsetWidth, px = R.left - A.left + X; tip.style.left = Math.max(6, Math.min(A.width - tw - 6, px + 14 + tw > A.width ? px - tw - 14 : px + 14)) + 'px'; tip.style.top = Math.max(4, R.top - A.top + g.top + g.rh * r - tip.offsetHeight - 4) + 'px';
  }
}
customElements.define('birdsong-card', BirdsongCard);
