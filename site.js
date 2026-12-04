'use strict';
const STORE='https://www.nordic-knot.com/s/order';
const products=[
 ['salt','knots','Traditional Nordic-Knot','The signature salted knot. Vegan.','$28–$156',3,'salted',78],
 ['variety','knots','Pretzel Variety Pack','Baker’s choice of salted, Cinnamon Sugar, Everything and Cheese-topped pretzels.','$28–$156',3,'variety-tray',80],
 ['croissant','knots','Pretzel Croissants','Flaky, scratch-made pastry with a pretzel finish. Plain sesame or chocolate and salt.','$28–$84',3,'croissant',84],
 ['unsalted','knots','Traditional Nordic-Knot, Unsalted','The classic knot without the salt topping. Good for freezing and reheating. Vegan.','$28–$156',3,'',79],
 ['dogs','knots','Pretzel Dogs','All-beef hot dogs wrapped in pretzel dough and topped with sesame.','$28–$156',3,'',81],
 ['braid','boards','Large Pretzel Braid','A gift-boxed, hand-shaped braid for the table.','$28',3,'',7],
 ['everything','boards','Everything Pretzel Braid','Gift-boxed braid topped with Nordic-Knot’s Everything seasoning.','$28',3,'braid',89],
 ['cinnamon','boards','Cinnamon Sugar Pretzel Braid','A large braid filled with cinnamon sugar. Dip sold separately.','$28',3,'',90],
 ['salmon','boards','Nordic Smoked Salmon with Everything Braid','Smoked salmon, whipped cream cheese, capers and fresh vegetables. Serves 3 to 5.','$96',7,'salmon',106],
 ['char','boards','Charcuterie with Pretzel Braid','Cured meats, cheeses, fruit, olives, vegetables and dips, with a large braid. Serves 3 to 8.','$159',7,'charcuterie',77],
 ['minis','boards','Charcuterie with Mini Pretzels','A charcuterie spread with eight signature mini knots. Serves 3 to 8.','$159',7,'',122],
 ['party','gifts','Pretzel Party Box','A decorative braid and a baker’s assortment of knots in mixed sizes. Suggested for up to 20.','$159',3,'party',6],
 ['gift','gifts','Scandinavian SORT GIPT Box','Signature pretzels and a sample of best-selling dips in a gift box.','$79',3,'gift',150],
 ['sauce','dips','Awesome Sauce','Creamy cheddar with whole grain mustard, Worcestershire sauce and cayenne. Half pint.','$7',3,'sauce',121],
 ['mustard','dips','House Mustard','Nordic-Knot’s signature whole grain and yellow mustard. Half pint.','$7',3,'',53],
 ['beer','dips','Beer Cheese','Thick, spreadable Carr Valley beer cheese. Half pint.','$7',3,'',10],
 ['brown','dips','Brown Sugar Cinnamon Cream Cheese','Whipped cream cheese for a Cinnamon Sugar pretzel or braid. Half pint.','$7',3,'',91],
 ['whipped','dips','Plain Whipped Cream Cheese','A classic for pretzels and braids. Half pint.','$6',3,'',50],
 ['cranberry','dips','Cranberry Honey Dijon','Sweet and a little spicy. Blended at the bakery.','$7',3,'',140]
].map(([id,cat,name,desc,price,lead,img,sq])=>({id,cat,name,desc,price,lead,img,sq}));
const orderUrl=p=>`${STORE}?item=${p.sq}`;
// Square item names, so live prices from /api/menu can be matched to the cards above.
const squareNames={salt:'Traditional Nordic-Knot Pretzel',variety:'Nordic-Knot Pretzel Variety Pack',croissant:'Pretzel Croissants (Plain or Chocolate)',unsalted:'Traditional Nordic-Knot Pretzel, Unsalted',dogs:'Pretzel Dogs',braid:'Braid - Large',everything:'Everything Pretzel - Braid',cinnamon:'Cinnamon Sugar Pretzel - Braid',salmon:'Nordic Smoked Salmon with Everything Braid Platter',char:'Charcuterie Pretzel Braid',minis:'Charcuterie Mini Pretzels',party:'Pretzel Party Box',gift:'Scandinavian SORT GIPT Box',sauce:'Awesome Sauce',mustard:'Mustard',beer:'Beer Cheese',brown:'Brown Sugar and Cinnamon Cream Cheese',whipped:'Whipped Cream Cheese (plain)',cranberry:'Cranberry Honey Dijon'};
const squish=t=>String(t).toLowerCase().replace(/[^a-z0-9]/g,'');
const dollars=c=>'$'+(c%100?(c/100).toFixed(2):String(c/100));
let liveMenu=false;
function applyLiveMenu(data){
 if(!Array.isArray(data?.items)||!data.items.length)return false;
 const byName=new Map(data.items.map(i=>[squish(i.name),i]));
 for(const p of products){
  const hit=byName.get(squish(squareNames[p.id]||p.name));
  p.hidden=!hit;
  if(hit)p.price=hit.min===hit.max?dollars(hit.min):`${dollars(hit.min)}–${dollars(hit.max)}`;
 }
 return true;
}
const categories={all:'All bakes',knots:'Knots & pastry',boards:'Braids & boards',gifts:'Boxes & gifts',dips:'Dips'};
const dates=document.querySelector('#dates'),filters=document.querySelector('#filters'),items=document.querySelector('#products'),countText=document.querySelector('#menu-count'),dateNote=document.querySelector('#date-note'),demo=document.querySelector('#demo-dialog'),policy=document.querySelector('#policy-dialog'),toast=document.querySelector('#toast');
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
let chosen=Math.max(0,saturdays.findIndex(d=>+d===read('nordic-knot-date-v1',null))),category='knots';
const isReady=p=>((+saturdays[chosen]-base)/DAY)>=p.lead;
function renderDates(){
 dates.innerHTML=saturdays.map((d,i)=>`<button class="date" data-date="${i}" aria-pressed="${i===chosen}" aria-label="${full(d)}"><span>${month(d)}</span><b>${d.getUTCDate()}</b></button>`).join('');
 const shown=products.filter(p=>!p.hidden),planned=shown.filter(isReady).length;
 dateNote.textContent=`${full(saturdays[chosen])} · ${planned===shown.length?'All items have enough lead time':'Some boards need a later Saturday'}`;
}
function renderFilters(){
 filters.innerHTML=Object.entries(categories).map(([k,t])=>`<button data-filter="${k}" aria-pressed="${category===k}">${t}</button>`).join('');
}
function renderProducts(){
 const listed=products.filter(p=>!p.hidden&&(category==='all'||p.cat===category));
 countText.textContent=`${listed.length} selections · ${liveMenu?'Live prices from Square':'Guide prices from the live catalog'}`;
 items.innerHTML=listed.map(p=>{
  const available=isReady(p);
  const img=p.img?`<img class="product-image" src="assets/${p.img}.webp" loading="lazy" alt="" width="240" height="104">`:`<div class="no-image" aria-hidden="true"><img src="assets/knot.svg" alt="" width="38" height="32" style="filter:brightness(.38)"></div>`;
  const btn=`<a class="add" href="${orderUrl(p)}" target="_blank" rel="noopener" aria-label="Order ${p.name} in Nordic-Knot’s Square store (opens in a new tab)">Order</a>`;
  return `<article class="product ${p.img?"has-photo":"text-product"}">${img}<div class="product-copy"><h3>${p.name}</h3><p>${p.desc}</p>${available?'':`<span class="product-meta">Choose a later Saturday</span>`}</div><div class="product-actions"><small>${p.price}</small>${btn}</div></article>`;
 }).join('');
}
function render(){renderDates();renderFilters();renderProducts()}
function setCategory(next){category=next;renderFilters();renderProducts()}
function flash(msg){
 toast.textContent=msg;toast.classList.add('show');clearTimeout(flash.t);flash.t=setTimeout(()=>toast.classList.remove('show'),2200);
}
const counterScenes={
 salt:{image:'salt-fall',alt:'Coarse salt falling over a stack of glossy Nordic-Knot pretzels',w:980,h:1470,words:['Malt.','Salt.','Gone.'],note:'A glossy crust, coarse salt and that first soft pull. Hand-shaped in Northern Virginia.',caption:'THE TRADITIONAL KNOT',ask:'Shop the knots',filter:'knots',announce:'The Salted, traditional Nordic-Knot pretzels'},
 flake:{image:'croissant',alt:'Dark, laminated pretzel croissants on parchment with visible flaky layers',w:1000,h:1000,words:['Crackly.','Flaky.','Salty.'],note:'A pretzel on the outside, a croissant in the middle. Try sesame or chocolate and salt.',caption:'THE PRETZEL CROISSANT',ask:'Shop knots and pastry',filter:'knots',announce:'The Flaky, pretzel croissants'},
 table:{image:'charcuterie',alt:'A seeded pretzel braid surrounded by cured meats, fruit, cheese and dips',w:1200,h:1200,words:['Tear.','Dip.','Pass.'],note:'A handmade pretzel braid and a board full of good things to eat with it.',caption:'THE CHARCUTERIE PRETZEL BRAID',ask:'Shop braids and boards',filter:'boards',announce:'The Loaded, braids and grazing boards'}
};
let sceneKey='salt';let sceneToken=0;
const counterImage=document.querySelector('#hero-food');
const counterTabs=[...document.querySelectorAll('[data-counter]')];
async function chooseScene(button){
 const next=button.dataset.counter;const seq=++sceneToken;if(next===sceneKey)return;
 const s=counterScenes[next],url='assets/'+s.image+'.webp';
 const preload=new Image();preload.src=url;try{await preload.decode()}catch{return}
 if(seq!==sceneToken)return;
 sceneKey=next;
 counterTabs.forEach(x=>x.setAttribute('aria-pressed',String(x===button)));
 counterImage.closest('[data-plate]').dataset.plate=next;
 counterImage.width=s.w;counterImage.height=s.h;counterImage.alt=s.alt;counterImage.src=url;
 const head=document.querySelector('#hero-title');[...head.children].forEach((x,i)=>x.textContent=s.words[i]);
 document.querySelector('#hero-note').textContent=s.note;
 document.querySelector('#stage-caption').textContent=s.caption;
 const shopLink=document.querySelector('#stage-shop');shopLink.dataset.stageCategory=s.filter;shopLink.textContent=s.ask;
 document.querySelector('#stage-announcement').textContent=s.announce;
 document.querySelector('#stage-table-link').hidden=next!=='table';
 counterImage.classList.remove('fresh-crop');void counterImage.offsetWidth;counterImage.classList.add('fresh-crop');
}
counterTabs.forEach((button,i)=>{
 button.addEventListener('click',()=>chooseScene(button));
 button.addEventListener('keydown',event=>{
  const n=counterTabs.length,keys={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1};
  if(!(event.key in keys))return;
  event.preventDefault();counterTabs[keys[event.key]].focus({preventScroll:true});chooseScene(counterTabs[keys[event.key]]);
 });
});
const stage=document.querySelector('.salt-stage');let pointer=null;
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
  stage.classList.add('counter-dragging');
  stage.style.setProperty('--pull',Math.max(-38,Math.min(38,dx*.19))+'px');
 }
});
function releaseCounter(event,apply){
 if(!pointer||pointer.id!==event.pointerId)return;
 const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;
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
const bites={
 overview:{title:'Find your first bite.',note:'Start with a salted braid, dip it in grainy mustard, then pass the board around.',action:'Browse braids and boards'},
 braid:{title:'Tear into the braid.',note:'Break through the glossy crust and pass a soft piece down the table. The braid is made to share.',action:'Browse braids and boards'},
 dip:{title:'Go grainy.',note:'Whole-grain mustard gives a sharp bite to a warm, salted Nordic-Knot. Try them together.',action:'Order the house mustard',items:['mustard']},
 spread:{title:'Make it a board.',note:'Cured meats, cheeses, fruit, olives and a pretzel braid at the center. This one needs at least a week of notice.',action:'Order the charcuterie board',items:['char']}
};
let biteKey='overview';
function paintBite(showCopy=true){
 const b=bites[biteKey],needsDate=b.items?.some(id=>!isReady(products.find(p=>p.id===id)));
 if(showCopy){
  tasteImage.dataset.bite=biteKey;
  tasting.querySelectorAll('[data-bite-trigger]').forEach(pin=>pin.setAttribute('aria-pressed',String(pin.dataset.biteTrigger===biteKey)));
  document.querySelector('#bite-title').textContent=b.title;
  document.querySelector('#bite-note').textContent=b.note;
  biteFeedback.textContent='';
 }
 biteButton.textContent=needsDate?'Choose a later Saturday':b.action;
}
tasting.querySelectorAll('[data-bite-trigger]').forEach(pin=>pin.addEventListener('click',()=>{
 biteKey=biteKey===pin.dataset.biteTrigger?'overview':pin.dataset.biteTrigger;paintBite();
}));
biteButton.addEventListener('click',()=>{
 const b=bites[biteKey],rows=(b.items??[]).map(id=>products.find(p=>p.id===id)).filter(p=>!p.hidden);
 if(!rows.length){
  setCategory('boards');document.querySelector('#menu').scrollIntoView();
  filters.querySelector('[data-filter="boards"]').focus({preventScroll:true});return;
 }
 if(rows.some(p=>!isReady(p))){
  document.querySelector('#menu').scrollIntoView();
  dates.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});return;
 }
 window.open(orderUrl(rows[0]),'_blank','noopener');
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');
 if(!b)return;
 if(b.hasAttribute('data-open-demo')){renderDemo();demo.showModal();return}
 if(b.hasAttribute('data-open-policy')){policy.showModal();return}
 if(b.hasAttribute('data-close')){b.closest('dialog').close();return}
 if(b.hasAttribute('data-date')){chosen=+b.dataset.date;write('nordic-knot-date-v1',+saturdays[chosen]);renderDates();renderProducts();paintBite(false);dates.querySelector(`[data-date="${chosen}"]`).focus({preventScroll:true});return}
 if(b.hasAttribute('data-filter')){setCategory(b.dataset.filter);filters.querySelector(`[data-filter="${category}"]`).focus({preventScroll:true});return}
 if(b.hasAttribute('data-demo-day')){demoDay=+b.dataset.demoDay;renderDemo();demo.querySelector(`[data-demo-day="${demoDay}"]`).focus({preventScroll:true})}
});
const intro=document.querySelector('#intro-dialog');
for(const d of [demo,policy,intro])d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}});
let demoDay=0;
const demoOrders=[
 [{id:'018',title:'Café assortment',knots:32,boards:0,state:'New'},{id:'021',title:'Weekend pickup',knots:12,boards:0,state:'In the oven'},{id:'023',title:'Family gathering',knots:8,boards:1,state:'Packed'}],
 [{id:'026',title:'Office event',knots:24,boards:2,state:'New'},{id:'031',title:'Gifting order',knots:16,boards:0,state:'New'}],
 [{id:'044',title:'Market partner',knots:56,boards:0,state:'New'}]
];
const states=['New','In the oven','Packed','Handed off'];
function renderDemo(){
 const r=demoOrders[demoDay];
 document.querySelector('#demo-body').innerHTML=`<div class="demo-controls">${demoOrders.map((_,i)=>`<button data-demo-day="${i}" aria-pressed="${demoDay===i}">${short(saturdays[i])}</button>`).join('')}</div><div class="demo-metrics"><div><b>${r.reduce((a,o)=>a+o.knots,0)}</b><span>Knots to shape</span></div><div><b>${r.reduce((a,o)=>a+o.boards,0)}</b><span>Boards to pack</span></div><div><b id="demo-open">${r.filter(o=>o.state!=='Handed off').length}</b><span>Open pickups</span></div></div><h3>Sample pickup queue</h3><ul class="demo-orders">${r.map(o=>`<li><div><strong>${o.title}</strong><p class="mono">#${o.id} · ${o.knots} knots${o.boards?' · '+o.boards+(o.boards===1?' board':' boards'):''}</p></div><select data-demo-order="${o.id}" aria-label="Status for ${o.title}">${states.map(s=>`<option${o.state===s?' selected':''}>${s}</option>`).join('')}</select></li>`).join('')}</ul>`;
}
demo.addEventListener('change',e=>{
 const s=e.target.closest('select[data-demo-order]');
 if(!s||!states.includes(s.value))return;
 const r=demoOrders[demoDay];r.find(o=>o.id===s.dataset.demoOrder).state=s.value;
 document.querySelector('#demo-open').textContent=r.filter(o=>o.state!=='Handed off').length;
});
render();
fetch('/api/menu').then(r=>r.ok?r.json():null).then(d=>{if(applyLiveMenu(d)){liveMenu=true;renderDates();renderProducts()}}).catch(()=>{});
try{if(!sessionStorage.getItem('nordic-knot-intro-seen')){intro.showModal();sessionStorage.setItem('nordic-knot-intro-seen','1')}}catch{intro.showModal()}
