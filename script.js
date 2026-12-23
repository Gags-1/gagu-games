'use strict';

const el = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const home = document.body.dataset.page === 'home';
const view = ['favorites', 'recent'].includes(params.get('view')) ? params.get('view') : 'home';
const icons = {
  home: '<path d="M3 10 12 3l9 7v10H15v-6H9v6H3Z"/>',
  heart: '<path d="M12 21C10 19 2 14 2 8a5.4 5.4 0 0 1 10-2A5.4 5.4 0 0 1 22 8c0 6-8 11-10 13Z"/>',
  clock: '<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l3 2"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1m7.9 8h.1M12 12h.1M8 16h.1M16 8h.1" stroke-width="3"/>',
  star: '<path d="m12 2 3 6.5 7 .9-5 5 1.2 7L12 18l-6.2 3.4L7 14.4l-5-5 7-.9Z" fill="currentColor"/>',
  play: '<path fill="currentColor" d="M5 4Q5 2 7 3L21 11Q22 12 21 13L7 21Q5 22 5 20Z"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  prev: '<path d="m15 5-7 7 7 7" stroke-width="3"/>',
  next: '<path d="m9 5 7 7-7 7" stroke-width="3"/>',
  back: '<path d="m10 5-7 7 7 7M3 12h18"/>',
  controller: '<path d="M6 6h12Q21 6 22 18q0 3-5-2H7q-5 5-5 2Q3 6 6 6Z M6 11h4m-2-2v4m7-2h.2m2.8-2h.2"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><circle cx="5" cy="12" r="3"/><path d="m8 11 7-5M8 13l7 5"/>',
  expand: '<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
  collapse: '<path d="M4 10h6V4m4 0v6h6m0 4h-6v6m-4 0v-6H4"/>',
  trophy: '<path d="M7 5H2q0 7 6 7m9-7h5q0 7-6 7M6 3h12q0 12-6 12T6 3Zm6 12v6m-4 0h8"/>'
};
function icon(name) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
}
const brand = '<a class="logo" href="./"><img src="assets/logo.svg" alt="">Gagu<span class="second">Games</span></a>';
const sections = { home: ['Home','home'], favorites: ['Favorites','heart'], recent: ['Recent','clock'] };
const sectionLink = tab => tab === 'home' ? './' : './?view=' + tab;
el('header').innerHTML = '<div class="container bar">' + brand + '<nav aria-label="Main">' +
  Object.entries(sections).map(([tab, [title, glyph]]) =>
    '<a href="' + sectionLink(tab) + '"' + (home && view === tab ? ' aria-current="page"' : '') + '>' + icon(glyph) + title + '</a>').join('') +
  '</nav><form class="search" role="search" action="./">' + icon('search') +
  '<input id="q" aria-label="Search games" name="q" type="search" placeholder="Search games…" autocomplete="off"><kbd>/</kbd></form>' +
  '<button id="random" type="button" class="random button" aria-label="Surprise me" title="Play a random game" disabled>' +
  icon('dice') + '<span>Surprise me</span></button></div>';
document.querySelector('footer').innerHTML = '<div class="container">' + brand + '<p>Serious about silly games.</p></div>';
document.querySelectorAll('[data-icon]').forEach(node => node.innerHTML = icon(node.dataset.icon));
const search = el('q');
const narrow=matchMedia('(max-width:610px)');
function sizeSearch(){search.placeholder=narrow.matches?'Search':'Search games…';}
sizeSearch();narrow.addEventListener('change',sizeSearch);
document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.target.closest('input,dialog')) {
    event.preventDefault(); search.focus();
  }
});

// Storage is optional so private browsing and strict tracking settings still allow play.
const memory = new Map();
function read(key, fallback = []) {
  try { return JSON.parse(localStorage.getItem('gagu.' + key)) ?? fallback; }
  catch { return memory.get(key) ?? fallback; }
}
function write(key, data) {
  memory.set(key, data);
  try { localStorage.setItem('gagu.' + key, JSON.stringify(data)); } catch {}
}
const playLink = game => 'play.html?game=' + encodeURIComponent(game.id);
let games = [], favorites = read('favorites'), recent = read('recent');
let refresh = () => {};

function favoriteButton(button, game) {
  button.dataset.fav = game.id;
  button.innerHTML = icon('heart');
  const saved = favorites.includes(game.id);
  button.setAttribute('aria-pressed', saved);
  button.title = (saved ? 'Remove from favorites' : 'Add to favorites');
  button.setAttribute('aria-label', button.title + ' — ' + game.title);
}
function syncFavorites() {
  document.querySelectorAll('[data-fav]').forEach(button => {
    const game = games.find(item => item.id === button.dataset.fav);
    if (game) favoriteButton(button,game);
  });
}
document.addEventListener('click',event => {
  const button = event.target.closest('[data-fav]');
  if (!button) return;
  const id = button.dataset.fav;
  favorites = favorites.includes(id) ? favorites.filter(x => x !== id) : [id, ...favorites];
  write('favorites', favorites);
  syncFavorites();
  if (view === 'favorites') refresh();
});
function card(game) {
  const item = document.createElement('article');
  item.className = 'card';
  item.innerHTML = '<a><img loading="lazy" alt=""><div class="card-copy"><h3></h3><p></p></div></a><button type="button"></button>';
  item.querySelector('a').href = playLink(game);
  item.querySelector('img').src = game.thumbnail;
  item.querySelector('h3').textContent = game.title;
  item.querySelector('p').textContent = game.category;
  favoriteButton(item.querySelector('button'),game);
  return item;
}
function featureCarousel(list) {
  let index = 0;
  const dots = el('dots');
  function show(position) {
    index = (position + list.length) % list.length;
    const game = list[index];
    const words = game.title.split(' ');
    const last = document.createElement('span');
    last.textContent = words.pop();
    el('feature-title').replaceChildren(words.join(' ') + (words.length ? ' ' : ''),last);
    el('summary').textContent = game.description;
    el('cover').src = game.thumbnail;
    el('feature').dataset.id=game.id;
    el('feature').style.setProperty('--tint', game.background || '#cbefff');
    el('feature').classList.toggle('dark',game.dark === true);
    el('start').href = playLink(game);
    el('start').setAttribute('aria-label','Play ' + game.title);
    favoriteButton(el('save'),game);
    [...dots.children].forEach((node,i) => node.setAttribute('aria-pressed',index === i));
  }
  list.forEach((game,i)=>{
    const dot = document.createElement('button');
    dot.setAttribute('aria-label','Show ' + game.title);
    dot.onclick = () => show(i);
    dots.append(dot);
  });
  dots.hidden = document.querySelector('.carousel').hidden = list.length < 2;
  el('prev').onclick = () => show(index-1);
  el('next').onclick = () => show(index+1);
  let origin;
  el('feature').addEventListener('touchstart',e => { origin = e.touches[0]; }, {passive:true});
  el('feature').addEventListener('touchend',e => {
    if (!origin || e.target.closest('button,a')) return;
    const dx = e.changedTouches[0].clientX-origin.clientX;
    if (Math.abs(dx)>60 && Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-origin.clientY)) show(index-Math.sign(dx));
  });
  show(0);
}
function library() {
  const featured = games.filter(game=>game.featured);
  if (view === 'home' && featured.length) featureCarousel(featured);
  const categories = ['All',...new Set(games.map(game=>game.category))];
  const category = categories.includes(params.get('category')) ? params.get('category') : 'All';
  search.value = params.get('q') || '';
  const chips = categories.map(name => {
    const chip = document.createElement('button');
    chip.textContent = name;
    chip.onclick = () => { filter=name; refresh(); };
    el('filters').append(chip);
    return chip;
  });
  let filter = category;
  refresh = () => {
    const query = search.value.trim().toLowerCase();
    const collection = view==='favorites' ? favorites : recent;
    const source = view==='home' ? games : collection.map(id => games.find(g=>g.id===id)).filter(Boolean);
    const matches = source.filter(game =>
      (filter==='All' || game.category===filter) && (game.title+' '+game.category).toLowerCase().includes(query));
    el('feature').hidden = view!=='home' || !featured.length || !!query || filter!=='All';
    el('shelf').textContent = view==='favorites'?'Favorites':view==='recent'?'Recently played':query?'Search results':'All games';
    el('filters').hidden = categories.length<=2 || !source.length;
    chips.forEach(chip=>chip.setAttribute('aria-pressed',chip.textContent===filter));
    el('cards').replaceChildren(...matches.map(card));
    el('empty').hidden=!!matches.length;
    if (!matches.length) {
      const info = source.length ? ['No games found','Try a different title or category.'] :
        view==='favorites' ? ['No favorites yet','Tap the heart on any game to keep it here.'] :
        ['No games played yet','Games you play will show up here.'];
      el('empty').querySelector('h3').textContent=info[0];
      el('empty').querySelector('p').textContent=info[1];
    }
    const url = new URL(location.href);
    for (const [key,val] of [['q',search.value],['category',filter==='All'?'':filter]]) {
      if (val) url.searchParams.set(key,val); else url.searchParams.delete(key);
    }
    history.replaceState(null,'',url);
  };
  search.addEventListener('input',refresh);
  search.form.onsubmit = e => { e.preventDefault();refresh();search.blur(); };
  window.addEventListener('pageshow',()=>{
    favorites=read('favorites',favorites);recent=read('recent',recent);syncFavorites();refresh();
  });
  refresh();
}

function fullscreen() {
  const stage=el('stage');
  const restore=()=>{stage.classList.remove('wide');el('expand').focus({preventScroll:true});};
  el('expand').onclick=async()=>{
    try { await stage.requestFullscreen(); }
    catch { stage.classList.add('wide'); }
    el('game').focus();
  };
  el('exit').onclick=()=>document.fullscreenElement ? document.exitFullscreen() : restore();
  document.addEventListener('fullscreenchange',()=>{ if (!document.fullscreenElement) restore(); });
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && stage.classList.contains('wide')) restore()});
}
function sharing(game) {
  const dialog=el('share-dialog'),field=dialog.querySelector('input');
  field.value=location.href;
  el('share').onclick=async()=>{
    if (navigator.share) {
      try { await navigator.share({title:game.title+' • Gagu Games',url:field.value});return; }
      catch(e){ if (e.name==='AbortError') return; }
    }
    dialog.showModal();field.select();
  };
  el('copy').onclick=async()=>{
    field.select();
    try { await navigator.clipboard.writeText(field.value); }
    catch { if (!document.execCommand('copy')) { el('copy').textContent='Select and copy the link';return; } }
    dialog.close();el('notice').textContent='Link copied';
    setTimeout(()=>el('notice').textContent='',2200);
  };
  el('close').onclick=()=>dialog.close();
}
function player() {
  const game=games.find(item=>item.id===params.get('game'));
  if (!game) { el('main').innerHTML='<div class="empty"><h1>Game not found</h1><a href="./" class="button">Browse games</a></div>';return; }
  document.title=game.title+' • Gagu Games';
  el('game-title').textContent=game.title;
  el('guide').textContent=game.instructions;
  el('controls').textContent=game.controls;
  el('player').hidden=false;
  favoriteButton(el('save'),game);
  const other=games.filter(item=>game.category===item.category && item!==game)
    .concat(games.filter(item=>game.category!==item.category)).slice(0,5);
  el('others').hidden=!other.length;
  el('cards').replaceChildren(...other.map(card));
  const frame=el('game');
  frame.title=game.title;
  const bestKey='best.'+game.id;
  function showBest(value){
    if(value===null||!game.scoreLabel)return;
    el('best').hidden=false;
    el('best').innerHTML=icon('trophy');
    el('best').append(game.scoreLabel+' '+value);
  }
  showBest(read(bestKey,null));
  window.addEventListener('message',({source,origin,data})=>{
    if(origin!==location.origin || source!==frame.contentWindow || !data)return;
    if(data.type==='gagu:exit' && el('stage').classList.contains('wide')) el('exit').click();
    if(data.type!=='gagu:score' || !Number.isSafeInteger(data.score) || data.score<0)return;
    const previous=read(bestKey,null);
    if(previous===null || (game.lowerIsBetter ? data.score<previous : data.score>previous)){
      write(bestKey,data.score);showBest(data.score);
    }
  });
  frame.src=game.url;
  write('recent',[game.id,...recent.filter(id=>id!==game.id)].slice(0,24));
  fullscreen();sharing(game);
}
async function init() {
  const res=await fetch('games.json');
  if(!res.ok) throw Error('Could not open games.json');
  games=await res.json();
  if(!Array.isArray(games) || !games.length) throw Error('The game catalog is empty');
  const others=games.filter(g=>g.id!==params.get('game'));
  el('random').disabled=false;
  el('random').onclick=()=>location.assign(playLink(others[Math.floor(Math.random()*others.length)]||games[0]));
  home ? library() : player();
}
init().catch(error=>{
  console.error(error);
  el('main').innerHTML='<div class="empty"><h2>Couldn’t load the games</h2><p></p></div>';
  el('main').querySelector('p').textContent=location.protocol==='file:' ?
    'Open this folder through a local web server so the browser can read games.json.' : 'Check your connection and reload this page.';
});
