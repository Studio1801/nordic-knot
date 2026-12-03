'use strict';
const STORE='https://www.nordic-knot.com/s/order';
const products=[
 ['salt','knots','Traditional Nordic-Knot','The signature salted knot. Vegan.','From $28',3,'salted'],
 ['variety','knots','Pretzel Variety Pack','Baker’s choice of salted, Cinnamon Sugar, Everything and Cheese-topped pretzels.','From $28',3,'variety-tray'],
 ['croissant','knots','Pretzel Croissants','Flaky, scratch-made pastry with a pretzel finish. Plain sesame or chocolate and salt.','From $28',3,'croissant'],
 ['unsalted','knots','Traditional Nordic-Knot, Unsalted','The classic knot without the salt topping. Good for freezing and reheating. Vegan.','From $28',3],
 ['dogs','knots','Pretzel Dogs','All-beef hot dogs wrapped in pretzel dough and topped with sesame.','From $28',3],
 ['braid','boards','Large Pretzel Braid','A gift-boxed, hand-shaped braid for the table.','$28',3],
 ['everything','boards','Everything Pretzel Braid','Gift-boxed braid topped with Nordic-Knot’s Everything seasoning.','$28',3,'braid'],
 ['cinnamon','boards','Cinnamon Sugar Pretzel Braid','A large braid filled with cinnamon sugar. Dip sold separately.','$28',3],
 ['salmon','boards','Nordic Smoked Salmon with Everything Braid','Smoked salmon, whipped cream cheese, capers and fresh vegetables. Serves 3 to 5.','$96',7,'salmon'],
 ['char','boards','Charcuterie with Pretzel Braid','Cured meats, cheeses, fruit, olives, vegetables and dips, with a large braid. Serves 3 to 8.','$159',7,'charcuterie'],
 ['minis','boards','Charcuterie with Mini Pretzels','A charcuterie spread with eight signature mini knots. Serves 3 to 8.','$159',7],
 ['party','gifts','Pretzel Party Box','A decorative braid and a baker’s assortment of knots in mixed sizes. Suggested for up to 20.','$159',3,'party'],
 ['gift','gifts','Scandinavian SORT GIPT Box','Signature pretzels and a sample of best-selling dips in a gift box.','$79',3,'gift'],
 ['sauce','dips','Awesome Sauce','Creamy cheddar with whole grain mustard, Worcestershire sauce and cayenne. Half pint.','$7',3,'sauce'],
 ['mustard','dips','House Mustard','Nordic-Knot’s signature whole grain and yellow mustard. Half pint.','$7',3],
 ['beer','dips','Beer Cheese','Thick, spreadable Carr Valley beer cheese. Half pint.','$7',3],
 ['brown','dips','Brown Sugar Cinnamon Cream Cheese','Whipped cream cheese for a Cinnamon Sugar pretzel or braid. Half pint.','$7',3],
 ['whipped','dips','Plain Whipped Cream Cheese','A classic for pretzels and braids. Half pint.','$6',3],
 ['cranberry','dips','Cranberry Honey Dijon','Sweet and a little spicy. Blended at the bakery.','$7',3]
].map(([id,cat,name,desc,price,lead,img])=>({id,cat,name,desc,price,lead,img}));
const categories={all:'All bakes',knots:'Knots & pastry',boards:'Braids & boards',gifts:'Boxes & gifts',dips:'Dips'};
const dates=document.querySelector('#dates'),filters=document.querySelector('#filters'),items=document.querySelector('#products'),countText=document.querySelector('#menu-count'),dateNote=document.querySelector('#date-note'),ticket=document.querySelector('#ticket-dialog'),demo=document.querySelector('#demo-dialog'),policy=document.querySelector('#policy-dialog'),cartBody=document.querySelector('#cart-body'),toast=document.querySelector('#toast');
const DAY=86400000, zone='America/New_York';
function dateOnly(now){
 const fmt=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'numeric',day:'numeric'});
 const p=Object.fromEntries(fmt.formatToParts(now).map(x=>[x.type,x.value]));
 return Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day));
}
const base=dateOnly(new Date());
function nextSaturdays(start,num=4){
 const d=new Date(start);
 let ahead=(6-d.getUTCDay()+7)%7;
 while(ahead<3)ahead+=7;
 return Array.from({length:num},(_,i)=>new Date(start+(ahead+7*i)*DAY));
}
const saturdays=nextSaturdays(base);
const full=d=>d.toLocaleDateString('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'});
const short=d=>d.toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
const month=d=>d.toLocaleDateString('en-US',{timeZone:'UTC',month:'short'});
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function write(key,val){try{localStorage.setItem(key,JSON.stringify(val))}catch{}}
let chosen=Math.max(0,saturdays.findIndex(d=>+d===read('nordic-knot-date-v1',null))),category='knots',cart=Object.create(null);
for(const [id,n] of Object.entries(read('nordic-knot-pickup-v1',{})??{})){
 if(products.some(p=>p.id===id)&&Number.isInteger(n)&&n>0)cart[id]=Math.min(n,49);
}
const isReady=p=>((+saturdays[chosen]-base)/DAY)>=p.lead;
const num=()=>Object.values(cart).reduce((a,b)=>a+b,0);
const actionLabel=(name,delta)=> (delta>0?'Add one ':'Remove one ')+name;
function quantity(p,context){
 const n=cart[p.id]||0;
 return `<div class="quantity"><button data-change="${p.id}" data-delta="-1" data-key="${context}-${p.id}-down" aria-label="${actionLabel(p.name,-1)}">−</button><b aria-label="Quantity ${n}">${n}</b><button data-change="${p.id}" data-delta="1" data-key="${context}-${p.id}-up" aria-label="${actionLabel(p.name,1)}"${n>=49||!isReady(p)?' disabled':''}>+</button></div>`;
}
function renderDates(){
 dates.innerHTML=saturdays.map((d,i)=>`<button class="date" data-date="${i}" aria-pressed="${i===chosen}" aria-label="${full(d)}"><span>${month(d)}</span><b>${d.getUTCDate()}</b></button>`).join('');
 const planned=products.filter(isReady).length;
 dateNote.textContent=`${full(saturdays[chosen])} · ${planned===products.length?'All items have enough lead time':'Some boards need a later Saturday'}`;
}
function renderFilters(){
 filters.innerHTML=Object.entries(categories).map(([k,t])=>`<button data-filter="${k}" aria-pressed="${category===k}">${t}</button>`).join('');
}
function renderProducts(){
 const listed=products.filter(p=>category==='all'||p.cat===category);
 countText.textContent=`${listed.length} selections · Guide prices from the live catalog`;
 items.innerHTML=listed.map(p=>{
  const available=isReady(p);
  const img=p.img?`<img class="product-image" src="assets/${p.img}.webp" loading="lazy" decoding="async" alt="" width="240" height="104">`:`<div class="no-image" aria-hidden="true"><img src="assets/knot.svg" alt="" width="38" height="32" style="filter:brightness(.38)"></div>`;
  const btn=cart[p.id]?quantity(p,'menu'):`<button class="add" data-change="${p.id}" data-delta="1" data-key="menu-${p.id}-up" aria-label="${available?'Add '+p.name+' to pickup list':p.name+' needs more notice'}"${available?'':' disabled'}>${available?'Add':'Later'}</button>`;
  return `<article class="product ${p.img?"has-photo":"text-product"}">${img}<div class="product-copy"><h3>${p.name}</h3><p>${p.desc}</p>${available?'':`<span class="product-meta">Choose a later Saturday</span>`}</div><div class="product-actions"><small>${p.price}</small>${btn}</div></article>`;
 }).join('');
}
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2,minimumFractionDigits:0});
function guidePrice(item){
 const fact=item.price.match(/^(From )?\$(\d[\d,]*(?:\.\d{1,2})?)$/i);
 return fact?{from:!!fact[1],cents:Math.round(Number(fact[2].replaceAll(',',''))*100)}:null;
}
function ticketTotal(list){
 let cents=0,from=false;
 for(const p of list){
  const price=guidePrice(p);if(!price)return null;
  cents+=price.cents*cart[p.id];from||=price.from;
 }
 return {from,cents};
}
function renderCart(){
 const list=Object.keys(cart).map(id=>products.find(p=>p.id===id));
 const count=num();
 const blocked=list.filter(p=>!isReady(p));
 const nextDate=blocked.length?saturdays.findIndex(d=>list.every(p=>(+d-base)/DAY>=p.lead)):-1;
 const total=list.length?ticketTotal(list):null;
 document.querySelectorAll('[data-cart-count]').forEach(s=>s.textContent=count);
 const dayOptions=saturdays.map((d,i)=>`<button type="button" data-ticket-date="${i}" aria-pressed="${i===chosen}" aria-label="${full(d)}"><span>${month(d)}</span><b>${d.getUTCDate()}</b></button>`).join('');
 const lineItems=list.map(p=>`<li><div><strong>${p.name}</strong><p>${p.price} each</p>${isReady(p)?'':'<p class="ticket-line-warning">Needs a later Saturday</p>'}</div>${quantity(p,'cart')}</li>`).join('');
 const chooseNext=blocked.length?(nextDate>=0?`<button class="button primary" type="button" data-ticket-date="${nextDate}" data-ticket-next>Plan for ${short(saturdays[nextDate])}</button>`:'<button class="button primary" type="button" data-ticket-menu>Review the menu</button>'):'';
 const storeAction=`<a class="button primary" href="${STORE}" target="_blank" rel="noopener">Open the Square store</a>`;
 cartBody.innerHTML=`
  <div class="ticket-scroll">
   <div class="ticket-date-block"><p class="ticket-label">01 / PICKUP DAY</p><h3>${full(saturdays[chosen])}</h3><div class="ticket-date-grid" role="group" aria-label="Change pickup date">${dayOptions}</div></div>
   <div class="ticket-lines"><div class="ticket-lines-head"><p class="ticket-label">02 / WHAT'S IN THE BAG</p><span>${count} ${count===1?'selection':'selections'}</span></div>
   ${list.length?`<ul class="cart-items">${lineItems}</ul>`:`<div class="ticket-empty"><img src="assets/knot.svg" width="48" height="39" alt=""><h3>Room for knots.</h3><p>Pick something from the menu or start with a tasting pairing.</p><button class="button secondary" type="button" data-ticket-menu>Browse the menu</button></div>`}</div>
  </div>
  <div class="ticket-finish">
   ${total?`<div class="ticket-subtotal"><span>Guide subtotal</span><strong>${total.from?'From ':''}${usd.format(total.cents/100)}</strong></div>`:''}
   ${blocked.length?'<p class="ticket-alert">Some selections need more notice. Pick a later Saturday or remove them from the list.</p>':''}
   <p>No order has been placed. Confirm items, prices, and pickup separately in Nordic-Knot’s Square store.</p>
   ${list.length?(blocked.length?chooseNext:storeAction):''}
   ${list.length?'<button class="ticket-copy" type="button" data-copy>Copy pickup list</button>':''}
  </div>`;
}
function changePickupDate(index,target){
 if(!Number.isInteger(index)||!saturdays[index])return;
 chosen=index;
 write('nordic-knot-date-v1',+saturdays[chosen]);
 renderDates();renderProducts();renderCart();paintBite(false);
 document.dispatchEvent(new Event('nordic:datechange'));
 const container=target==='ticket'?cartBody:dates;
 const selector=target==='ticket'?'.ticket-date-grid [data-ticket-date]':'[data-date]';
 [...container.querySelectorAll(selector)][chosen]?.focus({preventScroll:true});
 if(target==='ticket')document.querySelector('#ticket-status').textContent='Pickup plan set for '+full(saturdays[chosen])+'.';
}
function render(){renderDates();renderFilters();renderProducts();renderCart()}
function setCategory(next){category=next;renderFilters();renderProducts()}
function flash(msg){
 toast.textContent=msg;toast.classList.add('show');clearTimeout(flash.t);flash.t=setTimeout(()=>toast.classList.remove('show'),2200);
}
function restore(el,key){
 const t=document.querySelector(`[data-key="${key}"]`);
 if(t&&!t.disabled)t.focus({preventScroll:true});
 else if(el.closest('#ticket-dialog'))ticket.querySelector('[data-close]').focus({preventScroll:true});
}
const counterScenes={
 salt:{image:'salt-fall',alt:'Coarse salt falling over a stack of glossy Nordic-Knot pretzels',w:980,h:1470,words:['Malt.','Salt.','Gone.'],note:'A glossy crust, coarse salt and that first soft pull. Hand-shaped in Northern Virginia.',caption:'THE TRADITIONAL KNOT',ask:'Shop the knots',filter:'knots',announce:'The Salted, traditional Nordic-Knot pretzels'},
 flake:{image:'croissant',alt:'Dark, laminated pretzel croissants on parchment with visible flaky layers',w:1000,h:1000,words:['Crackly.','Flaky.','Salty.'],note:'A pretzel on the outside, a croissant in the middle. Try sesame or chocolate and salt.',caption:'THE PRETZEL CROISSANT',ask:'Shop knots and pastry',filter:'knots',announce:'The Flaky, pretzel croissants'},
 table:{image:'board-scene',alt:'A seeded pretzel braid surrounded by cured meats, fruit, cheese and dips',w:1200,h:1200,words:['Tear.','Dip.','Pass.'],note:'A handmade pretzel braid and a board full of good things to eat with it.',caption:'THE CHARCUTERIE PRETZEL BRAID',ask:'Shop braids and boards',filter:'boards',announce:'The Loaded, braids and grazing boards'}
};
let sceneKey='salt';let sceneToken=0;
const counterImage=document.querySelector('#hero-food');
const counterTabs=[...document.querySelectorAll('[data-counter]')];
const gallerySizes='(max-width: 680px) 100vw, 73vw';
const galleryVariants={salt:'assets/salt-fall-mobile.webp 640w, assets/salt-fall.webp 980w',table:'assets/board-scene-mobile.webp 630w, assets/board-scene.webp 990w'};
const reducedGallery=matchMedia('(prefers-reduced-motion: reduce)');
const sceneCache=new Map();
function prepareScene(key,low=false){
 const url='assets/'+counterScenes[key].image+'.webp';
 const set=galleryVariants[key]||'';
 const cacheKey=key+'-'+innerWidth+'-'+devicePixelRatio;
 if(sceneCache.has(cacheKey))return sceneCache.get(cacheKey);
 const img=new Image();
 if(low)img.fetchPriority='low';
 img.sizes=gallerySizes;img.srcset=set;img.src=url;
 const ready=typeof img.decode==='function'?img.decode():new Promise((resolve,reject)=>{
  if(img.complete){img.naturalWidth?resolve():reject();return}
  img.onload=resolve;img.onerror=reject;
 });
 sceneCache.set(cacheKey,ready);
 ready.catch(()=>sceneCache.delete(cacheKey));
 if(sceneCache.size>9)sceneCache.delete(sceneCache.keys().next().value);
 return ready;
}
let revealAnimation;

async function chooseScene(button){
 const next=button.dataset.counter;const seq=++sceneToken;if(next===sceneKey)return;
 const s=counterScenes[next],url='assets/'+s.image+'.webp';
 try{await prepareScene(next)}catch{return}
 if(seq!==sceneToken)return;
 sceneKey=next;
 counterTabs.forEach(x=>x.setAttribute('aria-pressed',String(x===button)));
 counterImage.closest('[data-plate]').dataset.plate=next;
 counterImage.width=s.w;counterImage.height=s.h;counterImage.alt=s.alt;counterImage.sizes=gallerySizes;counterImage.srcset=galleryVariants[next]||'';counterImage.src=url;
 const head=document.querySelector('#hero-title');[...head.children].forEach((x,i)=>x.textContent=s.words[i]);
 document.querySelector('#hero-note').textContent=s.note;
 document.querySelector('#stage-caption').textContent=s.caption;
 const shopLink=document.querySelector('#stage-shop');shopLink.dataset.stageCategory=s.filter;shopLink.textContent=s.ask;
 document.querySelector('#stage-announcement').textContent=s.announce;

 revealAnimation?.cancel();
 if(!reducedGallery.matches&&counterImage.animate){
  revealAnimation=counterImage.animate([{opacity:.83,transform:'scale(1.025)'},{opacity:1,transform:'none'}],{duration:560,easing:'cubic-bezier(.16,1,.3,1)'});
 }
}
counterTabs.forEach((button,i)=>{
 button.addEventListener('click',()=>chooseScene(button));
 function warm(){
  if(button.dataset.counter!==sceneKey&&!navigator.connection?.saveData)prepareScene(button.dataset.counter,true).catch(()=>{});
 }
 button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')warm()});
 button.addEventListener('focus',warm);
 button.addEventListener('keydown',event=>{
  const n=counterTabs.length,keys={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1};
  if(!(event.key in keys))return;
  event.preventDefault();counterTabs[keys[event.key]].focus({preventScroll:true});chooseScene(counterTabs[keys[event.key]]);
 });
});
const stage=document.querySelector('.salt-stage');let pointer=null,dragFrame=0,pull=0;
stage.addEventListener('pointerdown',event=>{
 if(!event.isPrimary||event.button!==0||event.target.closest('a,button'))return;
 pointer={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
 if(event.pointerType==='mouse')stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove',event=>{
 if(!pointer||pointer.id!==event.pointerId)return;
 const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;
 if(Math.abs(dx)>13&&Math.abs(dx)>1.2*Math.abs(dy))pointer.moved=true;
 if(pointer.moved){
  if(!reducedGallery.matches){
   pull=Math.max(-38,Math.min(38,dx*.19));
   if(!dragFrame)dragFrame=requestAnimationFrame(()=>{
    dragFrame=0;if(!pointer)return;
    stage.classList.add('counter-dragging');stage.style.setProperty('--pull',pull+'px');
   });
  }
 }
});
function releaseCounter(event,apply){
 if(!pointer||pointer.id!==event.pointerId)return;
 const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;
 if(dragFrame){cancelAnimationFrame(dragFrame);dragFrame=0;}
 stage.classList.remove('counter-dragging');stage.style.removeProperty('--pull');pointer=null;
 if(!apply||Math.abs(dx)<50||Math.abs(dx)<1.3*Math.abs(dy))return;
 const i=counterTabs.findIndex(b=>b.dataset.counter===sceneKey);
 chooseScene(counterTabs[(i+(dx<0?1:-1)+counterTabs.length)%counterTabs.length]);
}
stage.addEventListener('pointerup',e=>releaseCounter(e,true));
stage.addEventListener('pointercancel',e=>releaseCounter(e,false));
stage.addEventListener('lostpointercapture',e=>releaseCounter(e,false));
document.querySelector('#stage-shop').addEventListener('click',()=>setCategory(document.querySelector('#stage-shop').dataset.stageCategory));
const tasting=document.querySelector('.tasting');
const tasteImage=tasting.querySelector('.tasting-image');
const biteButton=document.querySelector('#bite-action');
const biteFeedback=document.querySelector('#bite-feedback');
const tastingList=tasting.querySelector('.tasting-list-link');
const bites={
 overview:{title:'Find your first bite.',note:'Tap the braid, mustard or grazing spread. Each has something worth bringing home.',action:'Browse braids and boards'},
 braid:{title:'Tear into the braid.',note:'Break through the glossy crust and pass a soft piece down the table. The braid is made to share.',action:'Browse braids and boards'},
 dip:{title:'Go grainy.',note:'Whole-grain mustard gives a sharp bite to a warm, salted Nordic-Knot. Try them together.',action:'Add a knot and mustard',items:['salt','mustard']},
 spread:{title:'Make it a board.',note:'Cured meats, cheeses, fruit, olives and a pretzel braid at the center. This one needs at least a week of notice.',action:'Add the charcuterie board',items:['char']}
};
let biteKey='overview';
function paintBite(showCopy=true){
 const b=bites[biteKey],needsDate=b.items?.some(id=>!isReady(products.find(p=>p.id===id)));
 if(showCopy){
  tasteImage.dataset.bite=biteKey;
  tasting.querySelectorAll('[data-bite-trigger]').forEach(pin=>pin.setAttribute('aria-pressed',String(pin.dataset.biteTrigger===biteKey)));
  document.querySelector('#bite-title').textContent=b.title;
  document.querySelector('#bite-note').textContent=b.note;
  biteFeedback.textContent='';tastingList.hidden=true;
 }
 biteButton.textContent=needsDate?'Choose a later Saturday':b.action;
}
tasting.querySelectorAll('[data-bite-trigger]').forEach(pin=>pin.addEventListener('click',()=>{
 biteKey=biteKey===pin.dataset.biteTrigger?'overview':pin.dataset.biteTrigger;paintBite();
}));
biteButton.addEventListener('click',()=>{
 const b=bites[biteKey],rows=(b.items??[]).map(id=>products.find(p=>p.id===id));
 if(!rows.length){
  setCategory('boards');document.querySelector('#menu').scrollIntoView();
  filters.querySelector('[data-filter="boards"]').focus({preventScroll:true});return;
 }
 if(rows.some(p=>!isReady(p))){
  document.querySelector('#menu').scrollIntoView();
  dates.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});return;
 }
 if(rows.some(p=>(cart[p.id]||0)>=49)){
  biteFeedback.textContent='One of these items is at the list limit. Adjust the quantity in your pickup list.';
  tastingList.hidden=false;return;
 }
 rows.forEach(p=>cart[p.id]=(cart[p.id]||0)+1);write('nordic-knot-pickup-v1',cart);
 renderProducts();renderCart();
 biteFeedback.textContent=rows.length>1?'Added a knot and house mustard for '+short(saturdays[chosen])+'.':'Added the charcuterie board for '+short(saturdays[chosen])+'.';
 tastingList.hidden=false;
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');
 if(!b)return;
 if(b.hasAttribute('data-open-ticket')){ticket.showModal();return}
 if(b.hasAttribute('data-open-demo')){renderDemo();demo.showModal();return}
 if(b.hasAttribute('data-open-policy')){policy.showModal();return}
 if(b.hasAttribute('data-close')){b.closest('dialog').close();return}
 if(b.hasAttribute('data-ticket-menu')){
  ticket.close();
  const active=filters.querySelector('[aria-pressed="true"]');
  document.querySelector('#menu').scrollIntoView();active?.focus({preventScroll:true});return;
 }
 if(b.hasAttribute('data-ticket-date')){changePickupDate(+b.dataset.ticketDate,'ticket');return}
 if(b.hasAttribute('data-date')){changePickupDate(+b.dataset.date,'menu');return}
 if(b.hasAttribute('data-filter')){setCategory(b.dataset.filter);filters.querySelector(`[data-filter="${category}"]`).focus({preventScroll:true});return}
 if(b.hasAttribute('data-change')){
  const id=b.dataset.change,p=products.find(o=>o.id===id),delta=+b.dataset.delta;
  if(delta>0&&!isReady(p))return;
  const n=Math.max(0,Math.min(49,(cart[id]||0)+delta));
  if(n)cart[id]=n;else delete cart[id];
  write('nordic-knot-pickup-v1',cart);renderProducts();renderCart();
  restore(b,b.dataset.key.endsWith('-down')&&!n?b.dataset.key.replace('-down','-up'):b.dataset.key);
  if(!ticket.open)flash(delta>0?'Added '+p.name:'Updated pickup list');
  else document.querySelector('#ticket-status').textContent=n?p.name+', quantity '+n+'.':p.name+' removed.';
  return;
 }
 if(b.hasAttribute('data-copy')){
   const orderText=['Nordic-Knot pickup list',full(saturdays[chosen]),...Object.entries(cart).map(([k,n])=>`${n} × ${products.find(p=>p.id===k).name}`),'Planning list only. Confirm dates, stock and order in Square.'].join('\n');
   try{await navigator.clipboard.writeText(orderText);b.textContent='Pickup list copied'}catch{
    const box=document.createElement('textarea');box.value=orderText;box.readOnly=true;box.setAttribute('aria-label','Pickup list text to copy');box.style.width='100%';b.insertAdjacentElement('afterend',box);box.select();b.textContent='Select and copy the list below';
   }
   return;
 }
 if(b.hasAttribute('data-demo-day')){demoDay=+b.dataset.demoDay;renderDemo();demo.querySelector(`[data-demo-day="${demoDay}"]`).focus({preventScroll:true})}
});
for(const d of [ticket,demo,policy])d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}});
let demoDay=0;
const demoOrders=[
 [{id:'018',title:'Café assortment',knots:32,boards:0,state:'New'},{id:'021',title:'Weekend pickup',knots:12,boards:0,state:'In the oven'},{id:'023',title:'Family gathering',knots:8,boards:1,state:'Packed'}],
 [{id:'026',title:'Office event',knots:24,boards:2,state:'New'},{id:'031',title:'Gifting order',knots:16,boards:0,state:'New'}],
 [{id:'044',title:'Market partner',knots:56,boards:0,state:'New'}]
];
const states=['New','In the oven','Packed','Handed off'];
function renderDemo(){
 const r=demoOrders[demoDay];
 document.querySelector('#demo-body').innerHTML=`<div class="demo-controls">${demoOrders.map((_,i)=>`<button data-demo-day="${i}" aria-pressed="${demoDay===i}">${short(saturdays[i])}</button>`).join('')}</div><div class="demo-metrics"><div><b>${r.reduce((a,o)=>a+o.knots,0)}</b><span>Knots to shape</span></div><div><b>${r.reduce((a,o)=>a+o.boards,0)}</b><span>Boards to pack</span></div><div><b id="demo-open">${r.filter(o=>o.state!=='Handed off').length}</b><span>Open pickups</span></div></div><h3>Sample pickup queue</h3><ul class="demo-orders">${r.map(o=>`<li><div><strong>${o.title}</strong><p class="mono">#${o.id} · ${o.knots} knots${o.boards?' · '+o.boards+' boards':''}</p></div><select data-demo-order="${o.id}" aria-label="Status for ${o.title}">${states.map(s=>`<option${o.state===s?' selected':''}>${s}</option>`).join('')}</select></li>`).join('')}</ul>`;
}
demo.addEventListener('change',e=>{
 const s=e.target.closest('select[data-demo-order]');
 if(!s||!states.includes(s.value))return;
 const r=demoOrders[demoDay];r.find(o=>o.id===s.dataset.demoOrder).state=s.value;
 document.querySelector('#demo-open').textContent=r.filter(o=>o.state!=='Handed off').length;
});
render();
