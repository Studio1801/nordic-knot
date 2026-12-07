'use strict';
// Ordering flow: menu, smarter Saturday picker, in-house cart and checkout.
// Menu data and date rules live in catalog.js (window.NK), shared with /api/checkout.
const {RULES,PRODUCTS:products,byId,canMake,leadOf,pickupDays,earliestFor,cutoff,validate,fmtDay,fmtMoney}=NK;
const STORE='https://www.nordic-knot.com/s/order';
const categories={all:'All bakes',knots:'Knots & pastry',boards:'Braids & boards',gifts:'Boxes & gifts',dips:'Dips'};
const $=s=>document.querySelector(s);
const dates=$('#dates'),filters=$('#filters'),items=$('#products'),countText=$('#menu-count'),dateNote=$('#date-note'),countdown=$('#countdown'),orderDialog=$('#order-dialog'),orderBody=$('#order-body'),demo=$('#demo-dialog'),policy=$('#policy-dialog'),intro=$('#intro-dialog'),toast=$('#toast');
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now=()=>Date.now();
const longDay=d=>fmtDay(d,{weekday:'long',month:'long',day:'numeric'});
const cutoffText=d=>new Date(d).toLocaleString('en-US',{timeZone:RULES.timezone,weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const cutoffDay=d=>new Date(d).toLocaleDateString('en-US',{timeZone:RULES.timezone,weekday:'short',month:'short',day:'numeric'});
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function write(key,val){try{localStorage.setItem(key,JSON.stringify(val))}catch{}}
const sample='<span class="sample-tag" title="Not yet confirmed with the bakery">sample</span>';

// ---------- state ----------
let category='knots',liveMenu=false,step='cart',details={name:'',email:'',phone:'',note:''},lastOrder=null;
const sizeChoice=Object.create(null);
let cart=Object.create(null); // "id:sizeIndex" -> qty
for(const [k,n] of Object.entries(read('nordic-knot-order-v2',{})??{})){
 const [id,s]=k.split(':');const p=byId(id);
 if(p&&p.sizes[+s]&&Number.isInteger(n)&&n>0)cart[k]=Math.min(n,49);
}
let chosen=read('nordic-knot-pickup-v2',null);

// ---------- motion helpers ----------
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
// Restart a one-shot CSS animation class on an element.
function replay(el,cls){if(!el||reduceMotion())return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls)}
// A highlight that glides from the last selected item to the new one, even after a re-render.
function glide(container,cls,target,underline=false){
 if(!container)return;
 let ink=container.querySelector(':scope>.'+cls);
 if(!ink){ink=document.createElement('span');ink.className=cls;ink.setAttribute('aria-hidden','true');container.prepend(ink)}
 if(!target){ink.style.opacity=0;return}
 const r={x:target.offsetLeft,y:target.offsetTop+(underline?target.offsetHeight-2:0),w:target.offsetWidth,h:target.offsetHeight};
 const put=q=>{ink.style.transform=`translate(${q.x}px,${q.y}px)`;ink.style.width=q.w+'px';if(!underline)ink.style.height=q.h+'px';ink.style.opacity=1};
 const prev=container._ink;
 if(!prev||reduceMotion()){ink.classList.add('no-anim');put(r);void ink.offsetWidth;ink.classList.remove('no-anim')}
 else{ink.classList.add('no-anim');put(prev);void ink.offsetWidth;ink.classList.remove('no-anim');put(r)}
 container._ink=r;
}
function placeInks(){
 glide(filters,'filter-ink',filters.querySelector('[aria-pressed="true"]'),true);
 glide(dates,'date-ink',dates.querySelector('[aria-pressed="true"]'));
}
addEventListener('resize',()=>{filters._ink=null;dates._ink=null;placeInks()});
// Dialogs animate out before they close.
function closeDialog(d){
 if(!d?.open||d._closing)return;
 if(reduceMotion()){d.close();return}
 d._closing=true;d.classList.add('closing');
 const done=()=>{if(!d._closing)return;d._closing=false;d.classList.remove('closing');d.close()};
 d.addEventListener('animationend',function h(e){if(e.target===d){d.removeEventListener('animationend',h);done()}});
 setTimeout(done,450);
}
const visible=()=>products.filter(p=>!p.hidden);
const lines=()=>Object.entries(cart).map(([k,qty])=>{const [id,s]=k.split(':');return {key:k,id,size:+s,qty,p:byId(id)}});
const cartProducts=()=>lines().map(l=>l.p);
const itemCount=()=>Object.values(cart).reduce((a,b)=>a+b,0);
const subtotal=()=>lines().reduce((a,l)=>a+l.p.sizes[l.size].cents*l.qty,0);
const earliest=()=>earliestFor(cartProducts(),now());
const cartLead=()=>leadOf(cartProducts());
function save(){write('nordic-knot-order-v2',cart);write('nordic-knot-pickup-v2',chosen)}

// Keep the pickup date valid for everything in the order. Returns a message if it moved.
function settleDate(){
 const first=earliest(),days=pickupDays(now());
 const valid=chosen!=null&&chosen>=first&&cartProducts().every(p=>canMake(p,chosen,now()))&&now()<=cutoff(chosen,RULES.defaultLeadDays);
 if(valid)return '';
 const had=chosen!=null;chosen=first??days[0];save();
 return had?`Pickup moved to ${fmtDay(chosen)}.`:'';
}
function shownDays(){
 const days=pickupDays(now());
 if(chosen!=null&&!days.includes(chosen)){days.push(chosen);days.sort((a,b)=>a-b);}
 return days.slice(0,Math.max(RULES.saturdaysShown,days.indexOf(chosen)+1));
}
function timeLeft(ms){
 if(ms<=0)return 'cutoff passed';
 const m=Math.floor(ms/60000),d=Math.floor(m/1440),h=Math.floor(m%1440/60),min=m%60;
 if(d)return `${d} day${d>1?'s':''} ${h} hr${h!==1?'s':''} left`;
 if(h)return `${h} hr${h>1?'s':''} ${min} min left`;
 return `${min} min left`;
}

// ---------- Saturday picker ----------
function renderDates(){
 const shown=visible(),firstOk=earliest();
 dates.innerHTML=shownDays().map(d=>{
  const blocked=firstOk!=null&&d<firstOk;
  const ready=shown.filter(p=>canMake(p,d,now())).length;
  const label=`${longDay(d)}${blocked?', too soon for your order':`, ${ready} of ${shown.length} items can be ready`}`;
  return `<button class="date" data-date="${d}" aria-pressed="${d===chosen}" aria-label="${label}"${blocked?' disabled':''}><span>${fmtDay(d,{month:'short'})}</span><b>${new Date(d).getUTCDate()}</b><small>${blocked?'too soon':ready===shown.length?'all ready':`${ready} ready`}</small></button>`;
 }).join('');
 const shownReady=shown.filter(p=>canMake(p,chosen,now())).length;
 const first=earliest(),boardFirst=earliestFor(products.filter(p=>p.lead>RULES.defaultLeadDays&&!p.hidden),now());
 const head=itemCount()?`Earliest pickup for your order: ${fmtDay(first)}`:`Earliest pickup: ${fmtDay(first)}`;
 const warn=!itemCount()&&shownReady<shown.length?`Boards need a week, so they’re ready from ${fmtDay(boardFirst)}.`:'';
 dateNote.innerHTML=`${head}${warn?`<span>${warn}</span>`:''}`;
 renderCountdown();
 placeInks();
 if(renderDates.last!==undefined&&renderDates.last!==chosen){replay(dateNote,'swap');replay(countdown,'swap')}
 renderDates.last=chosen;
}
function renderCountdown(){
 const c=cutoff(chosen,cartLead());
 const html=`<span class="cd-label">Order by ${sample}</span><b class="cd-date">${cutoffText(c)}</b><span class="countdown-left">${timeLeft(c-now())}</span>`;
 countdown.innerHTML=html;
 document.querySelectorAll('[data-countdown]').forEach(el=>el.innerHTML=html);
}

// ---------- menu ----------
function renderFilters(){
 if(!filters.querySelector('[data-filter]'))filters.innerHTML=Object.entries(categories).map(([k,t])=>`<button data-filter="${k}" aria-pressed="false">${t}</button>`).join('');
 filters.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===category)));
 placeInks();
}
function priceLabel(p){
 const c=p.sizes.map(s=>s.cents);const lo=Math.min(...c),hi=Math.max(...c);
 return lo===hi?fmtMoney(lo):`${fmtMoney(lo)}–${fmtMoney(hi)}`;
}
function renderProducts({enter=false}={}){
 const listed=visible().filter(p=>category==='all'||p.cat===category);
 countText.innerHTML=`${listed.length} items · ${liveMenu?'live menu from Square':'live store prices'}${listed.some(p=>p.sizes.length>1&&!p.sizesConfirmed)?` · some pack sizes are samples`:''}`;
 items.innerHTML=listed.map(p=>{
  const ready=canMake(p,chosen,now()),first=earliestFor([p],now());
  const sel=sizeChoice[p.id]??0,size=p.sizes[sel];
  const inOrder=lines().filter(l=>l.id===p.id).reduce((a,l)=>a+l.qty,0);
  const img=p.img?`<img class="product-image" src="assets/${p.img}.webp" loading="lazy" decoding="async" alt="" width="240" height="104">`:`<div class="no-image" aria-hidden="true"><img src="assets/knot.svg" alt="" width="40" height="30"></div>`;
  const sizes=p.sizes.length>1?`<label class="size-pick"><span class="sr-only">Size for ${esc(p.name)}</span><select data-size-for="${p.id}">${p.sizes.map((s,i)=>`<option value="${i}"${i===sel?' selected':''}>${esc(s.label)} · ${fmtMoney(s.cents)}</option>`).join('')}</select></label>`:'';
  const when=ready?'':`<span class="product-meta later">Needs ${p.lead} days’ notice · earliest ${fmtDay(first)}</span>`;
  return `<article class="product ${p.img?'has-photo':'text-product'}" style="--i:${listed.indexOf(p)}">${img}<div class="product-copy"><h3>${esc(p.name)}</h3><p>${esc(p.desc)}</p>${sizes}${when}</div><div class="product-actions"><small>${p.sizes.length>1?fmtMoney(size.cents):priceLabel(p)}</small><button class="add" data-add="${p.id}" aria-label="Add ${esc(p.name)}${p.sizes.length>1?', '+esc(size.label):''} to your order">Add</button>${inOrder?`<span class="in-order">${inOrder} in order</span>`:''}</div></article>`;
 }).join('');
 if(typeof markLoaded==='function')markLoaded();
 if(enter&&!reduceMotion()){items.classList.add('entering');clearTimeout(renderProducts.t);renderProducts.t=setTimeout(()=>items.classList.remove('entering'),1200)}
}
function renderCounts(){const n=itemCount();document.querySelectorAll('[data-count]').forEach(s=>{if(s.textContent!==String(n)){s.textContent=n;if(renderCounts.ready&&!renderCounts.hold)replay(s,'bump')}});renderCounts.ready=true;if(typeof updateBar==='function')updateBar()}
function renderAll(){renderDates();renderFilters();renderProducts();renderCounts();if(orderDialog.open)renderOrder()}
function setCategory(next){
 if(next===category){renderFilters();return}
 category=next;renderFilters();
 if(reduceMotion()){renderProducts();return}
 clearTimeout(setCategory.t);
 items.style.minHeight=items.offsetHeight+'px';items.classList.add('leaving');
 setCategory.t=setTimeout(()=>{items.classList.remove('leaving');renderProducts({enter:true});requestAnimationFrame(()=>{items.style.minHeight=''})},150);
}
function flash(msg){toast.textContent=msg;toast.classList.add('show');replay(toast,'timer');clearTimeout(flash.t);flash.t=setTimeout(()=>toast.classList.remove('show'),3200)}

function add(id,size=sizeChoice[id]??0,{quiet=false}={}){
 const p=byId(id);if(!p||p.hidden)return '';
 const key=`${id}:${size}`;cart[key]=Math.min(49,(cart[key]||0)+1);
 const moved=settleDate();save();renderAll();
 const msg=moved?`Added ${p.name}. ${moved.replace('.','')}: it needs ${p.lead} days’ notice.`:`Added ${p.name}${p.sizes.length>1?`, ${p.sizes[size].label}`:''}.`;
 if(!quiet)flash(msg);
 return msg;
}
function change(key,delta){
 const n=Math.max(0,Math.min(49,(cart[key]||0)+delta));
 if(n)cart[key]=n;else delete cart[key];
 settleDate();save();renderAll();
}

// ---------- order drawer ----------
function pickupCard(){
 return `<section class="pickup-card" aria-label="Pickup details">
  <p class="mono kicker">PICKUP</p>
  <p class="pickup-when">${longDay(chosen)}</p>
  <p>${esc(RULES.location.spot)}, ${esc(RULES.location.name)}<br>${esc(RULES.location.address)}</p>
  <p class="pickup-hours">There’s no walk-in counter. Your order waits for you in the cabinet.</p>
  <p class="pickup-hours">Cabinet hours: to be confirmed ${sample}</p>
  <p class="pickup-hours">The cabinet isn’t heated or chilled, so pick up promptly during your window.</p>
  <p class="pickup-cutoff" data-countdown></p>
  ${step==='cart'?'<button class="text-button" data-change-date>Change date</button>':''}
 </section>`;
}
const stepNames={cart:'1. Order',details:'2. Your details',review:'3. Review'};
function stepper(){return `<ol class="steps">${Object.entries(stepNames).map(([k,t])=>`<li${k===step?' aria-current="step"':''}>${t}</li>`).join('')}</ol>`}
function lineList(editable){
 return `<ul class="cart-items">${lines().map(l=>{const s=l.p.sizes[l.size];return `<li><div><strong>${esc(l.p.name)}</strong><p>${l.p.sizes.length>1?esc(s.label)+' · ':''}${fmtMoney(s.cents)} each</p></div>${editable?`<div class="quantity"><button data-qty="${l.key}" data-delta="-1" aria-label="Remove one ${esc(l.p.name)}">−</button><b aria-label="Quantity ${l.qty}">${l.qty}</b><button data-qty="${l.key}" data-delta="1" aria-label="Add one ${esc(l.p.name)}"${l.qty>=49?' disabled':''}>+</button></div>`:`<b class="line-qty">× ${l.qty}</b>`}<span class="line-total">${fmtMoney(s.cents*l.qty)}</span></li>`}).join('')}</ul>
 <p class="subtotal"><span>Subtotal</span><b>${fmtMoney(subtotal())}</b></p><p class="fine">Any tax is added at payment.</p>`;
}
const stepOrder=['cart','details','review','done'];
function renderOrder(){
 const title=$('#order-title');
 const prevStep=renderOrder.last,moved=prevStep&&prevStep!==step;
 renderOrder.last=step;
 if(moved)replay(orderBody,stepOrder.indexOf(step)>stepOrder.indexOf(prevStep)?'step-in-forward':'step-in-back');
 if(!moved&&!orderDialog.open)orderBody.classList.remove('step-in-forward','step-in-back');
 const pct=k=>({cart:33.3,details:66.6,review:100}[k]||100);
 requestAnimationFrame(()=>{const st=orderBody.querySelector('.steps');if(st){st.style.setProperty('--progress',pct(prevStep&&prevStep!=='done'?prevStep:step)+'%');void st.offsetWidth;requestAnimationFrame(()=>st.style.setProperty('--progress',pct(step)+'%'))}});
 if(step==='done'&&lastOrder){
  title.textContent='Order preview sent.';
  orderBody.innerHTML=`<svg class="done-mark" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="26"/><path d="M17 29l7 7 15-16"/></svg><p class="done-id mono">PREVIEW ${esc(lastOrder.ref)}</p>
   <p>Thanks, ${esc(lastOrder.first)}. This is what the customer would see after paying.</p>
   <div class="notice"><b>Nothing was charged.</b> This preview isn’t connected to Square yet. Once it is, this step takes the customer to Square to pay, and the order lands in the bakery’s Square dashboard.</div>
   <section class="pickup-card"><p class="mono kicker">PICKUP</p><p class="pickup-when">${longDay(lastOrder.day)}</p><p>${esc(RULES.location.spot)}, ${esc(RULES.location.name)}<br>${esc(RULES.location.address)}</p></section>
   <ul class="cart-items">${lastOrder.lines.map(l=>`<li><div><strong>${esc(l.name)}</strong><p>${l.size==='Each'?'':esc(l.size)}</p></div><b class="line-qty">× ${l.qty}</b><span class="line-total">${fmtMoney(l.total)}</span></li>`).join('')}</ul>
   <p class="subtotal"><span>Subtotal</span><b>${fmtMoney(lastOrder.subtotal)}</b></p>
   <div class="order-actions"><button class="button primary" data-open-demo>See it on the bake sheet</button><button class="button secondary" data-new-order>Start a new order</button></div>`;
  return;
 }
 title.textContent={cart:'Your order.',details:'Your details.',review:'Check and place.'}[step];
 if(!itemCount()&&step!=='cart')step='cart';
 if(step==='cart'){
  orderBody.innerHTML=stepper()+(itemCount()?pickupCard()+lineList(true)+`<div class="order-actions"><button class="button primary" data-step="details">Continue</button></div>`:`<p class="empty">Your order is empty. Add something from the menu and the pickup date sorts itself out.</p><button class="button secondary" data-close>Back to the menu</button>`);
 }else if(step==='details'){
  orderBody.innerHTML=stepper()+`<form class="details-form" id="details-form" novalidate>
   <label>Name<input name="name" autocomplete="name" required value="${esc(details.name)}"></label>
   <label>Email<input name="email" type="email" autocomplete="email" required value="${esc(details.email)}"><small>For the order confirmation.</small></label>
   <label><span>Phone <span class="optional">optional</span></span><input name="phone" type="tel" autocomplete="tel" value="${esc(details.phone)}"></label>
   <label><span>Anything the bakery should know? <span class="optional">optional</span></span><textarea name="note" rows="3" maxlength="300">${esc(details.note)}</textarea></label>
   <p class="form-error" id="form-error" role="alert"></p>
   <div class="order-actions"><button class="button primary" type="submit">Review order</button><button class="button secondary" type="button" data-step="cart">Back</button></div>
  </form>`;
 }else{
  orderBody.innerHTML=stepper()+pickupCard()+lineList(false)+`
   <ul class="reminders">
    <li>Your order waits in the cabinet on <b>${longDay(chosen)}</b>.</li>
    <li>Orders can’t be refunded or cancelled. To ask about rescheduling, email <a href="mailto:${RULES.email}">${RULES.email}</a>.</li>
   </ul>
   <label class="confirm"><input type="checkbox" id="confirm-date"> I’ve checked my pickup date.</label>
   <p class="form-error" id="place-error" role="alert"></p>
   <div class="order-actions"><button class="button primary" data-place>Place order · ${fmtMoney(subtotal())}</button><button class="button secondary" data-step="details">Back</button></div>
   <p class="fine">Preview: nothing is charged or sent. Payment will run through Square.</p>`;
 }
 renderCountdown();
}
let notesShown=false,notesNext=null;
function openOrder(at='cart'){if(!notesShown){notesNext=at;$('#notes-dialog').showModal();return}step=at;renderOrder();if(!orderDialog.open){orderDialog.showModal();replay(orderBody,'step-in-forward');updateBar()}}

async function placeOrder(btn){
 const err=$('#place-error');
 if(!$('#confirm-date').checked){err.textContent='Please tick the box to confirm your pickup date.';$('#confirm-date').focus();return}
 const v=validate(lines().map(l=>({id:l.id,size:l.size,qty:l.qty})),chosen,now());
 if(!v.ok){err.textContent=v.problems.join(' ');settleDate();renderAll();return}
 btn.disabled=true;btn.classList.add('is-loading');btn.textContent='Placing order…';
 // Only checks whether checkout is live. No order details leave the browser until it is.
 let live=false;
 try{const r=await fetch('/api/checkout',{headers:{Accept:'application/json'}});live=r.ok&&(await r.json()).live===true}catch{}
 if(live){
  try{
   const r=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lines:v.lines.map(l=>({id:l.id,size:l.sizeIndex,qty:l.qty})),pickupDay:chosen,customer:details})});
   const out=await r.json();
   if(r.ok&&out.url){location.href=out.url;return}
   err.textContent=(out.problems||[]).join(' ')||'Checkout is unavailable right now. Please try again.';
  }catch{err.textContent='Checkout is unavailable right now. Please try again.'}
  btn.disabled=false;btn.classList.remove('is-loading');btn.textContent=`Place order · ${fmtMoney(subtotal())}`;return;
 }
 if(!reduceMotion())await new Promise(r=>setTimeout(r,700));
 const ref='NK-'+String(Math.floor(1000+Math.random()*9000));
 lastOrder={ref,first:details.name.trim().split(/\s+/)[0]||'friend',day:chosen,lines:v.lines,subtotal:v.subtotal};
 const previews=read('nordic-knot-preview-orders',[])||[];
 previews.push({ref,first:lastOrder.first,day:chosen,lines:v.lines.map(l=>({id:l.id,sizeIndex:l.sizeIndex,qty:l.qty}))});
 write('nordic-knot-preview-orders',previews.slice(-20));
 cart=Object.create(null);save();step='done';renderAll();renderOrder();
 $('#order-title').focus?.();
}

// ---------- hero counter ----------
const counterScenes={
 salt:{image:'salt-fall',alt:'Coarse salt falling over a stack of glossy Nordic-Knot pretzels',w:980,h:1470,words:['Malt.','Salt.','Gone.'],note:'A glossy crust, coarse salt and that first soft pull. Hand-shaped in Northern Virginia.',caption:'THE TRADITIONAL KNOT',ask:'Shop the knots',filter:'knots',announce:'The Salted, traditional Nordic-Knot pretzels'},
 variety:{image:'variety-heap',alt:'A tray piled high with salted, Everything and cheese-topped Nordic-Knot pretzels',w:1800,h:1350,words:['Salted.','Seeded.','Cheesy.'],note:'Salted, Everything and Cheese-topped knots, piled high. Baker’s choice, every time.',caption:'THE VARIETY PACK',ask:'Shop the variety pack',filter:'knots',announce:'The Mixed, the Nordic-Knot variety pack'},
 table:{image:'charcuterie',alt:'A seeded pretzel braid surrounded by cured meats, fruit, cheese and dips',w:1400,h:1399,words:['Tear.','Dip.','Pass.'],note:'A handmade pretzel braid and a board full of good things to eat with it.',caption:'THE CHARCUTERIE PRETZEL BRAID',ask:'Shop braids and boards',filter:'boards',announce:'The Loaded, braids and grazing boards'}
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
 [...head.children].forEach(x=>replay(x,'word-in'));replay(document.querySelector('#hero-note'),'word-in');
 document.querySelector('#stage-caption').textContent=s.caption;
 const shopLink=document.querySelector('#stage-shop');shopLink.dataset.stageCategory=s.filter;shopLink.textContent=s.ask;
 document.querySelector('#stage-announcement').textContent=s.announce;
 document.querySelector('#stage-table-link').hidden=next!=='table';
 counterImage.classList.remove('fresh-crop');void counterImage.offsetWidth;counterImage.classList.add('fresh-crop');
}
counterTabs.forEach((button,i)=>{
 button.addEventListener('click',()=>{stopAuto();chooseScene(button)});
 button.addEventListener('keydown',event=>{
  const n=counterTabs.length,keys={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1};
  if(!(event.key in keys))return;
  event.preventDefault();stopAuto();counterTabs[keys[event.key]].focus({preventScroll:true});chooseScene(counterTabs[keys[event.key]]);
 });
});
const stage=document.querySelector('.salt-stage');let pointer=null;
stage.addEventListener('pointerdown',event=>{
 if(event.pointerType==='mouse'||!event.isPrimary||event.button!==0||event.target.closest('a,button'))return;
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
 stopAuto();chooseScene(counterTabs[(i+(dx<0?1:-1)+counterTabs.length)%counterTabs.length]);
}
stage.addEventListener('pointerup',e=>releaseCounter(e,true));
stage.addEventListener('pointercancel',e=>releaseCounter(e,false));
stage.addEventListener('lostpointercapture',e=>releaseCounter(e,false));
// Hero plays through the three bakes on its own; hover pauses it, any choice stops it.
const counterBar=document.querySelector('.counter'),AUTO_MS=6000;
let autoOn=!reduceMotion(),autoTimer=null,autoHover=false,heroSeen=true;
function autoFill(){counterTabs.forEach(b=>b.classList.remove('is-filling'));if(!autoOn||autoHover||!heroSeen)return;const a=counterTabs.find(b=>b.dataset.counter===sceneKey);if(a){void a.offsetWidth;a.classList.add('is-filling')}}
function autoSchedule(){clearTimeout(autoTimer);autoFill();if(!autoOn||autoHover||!heroSeen||document.hidden)return;autoTimer=setTimeout(()=>{const i=counterTabs.findIndex(b=>b.dataset.counter===sceneKey);chooseScene(counterTabs[(i+1)%counterTabs.length]);autoSchedule()},AUTO_MS)}
function stopAuto(){autoOn=false;clearTimeout(autoTimer);counterBar.classList.remove('is-auto');autoFill()}
if(autoOn)counterBar.classList.add('is-auto');
[stage,counterBar].forEach(el=>{el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){autoHover=true;autoSchedule()}});el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){autoHover=false;autoSchedule()}})});
new IntersectionObserver(([en])=>{heroSeen=en.isIntersecting;autoSchedule()},{threshold:.35}).observe(stage);
document.addEventListener('visibilitychange',autoSchedule);
autoSchedule();
document.querySelector('#stage-shop').addEventListener('click',()=>setCategory(document.querySelector('#stage-shop').dataset.stageCategory));

// ---------- grazing board ----------
// Two clear ways to buy: the whole board ready to serve, or the braid and
// mustard to build your own. Numbered spots on the photo explain each part.
const gb=$('#gathering'),gbPhoto=gb.querySelector('.gb-photo'),gbPins=$('#gb-pins'),gbCard=$('#gb-card'),gbPanel=$('#gb-panel'),gbAdd=$('#gb-add'),gbFeedback=$('#gb-feedback'),gbList=gb.querySelector('.tasting-list-link'),gbHint=$('#gb-hint');
const gbParts=[
 {k:'braid',x:57,y:20,name:'Large pretzel braid',line:'Hand-shaped, glossy and salted. The centerpiece you tear and pass around.',item:'braid',diy:true},
 {k:'dip',x:25,y:19,name:'House mustard',line:'Nordic-Knot’s whole grain and yellow mustard. A half pint.',item:'mustard',diy:true},
 {k:'meat',x:52,y:44,name:'Cured meats',line:'Rolled and stacked in the middle of the braid.'},
 {k:'cheese',x:74,y:52,name:'Cheeses',line:'Cubed and ready to pick up between bites.'},
 {k:'fruit',x:41,y:72,name:'Fruit, olives and more',line:'Grapes, olives and extras fill in the rest.'}
];
const gbPart=k=>gbParts.find(p=>p.k===k);
let gbMode='ready',gbSel=null,gbPicks={braid:true,dip:true},gbTouched=false;
const gbCents=id=>byId(id).sizes[0].cents;
function gbDiyTotal(){return gbParts.filter(p=>p.diy&&gbPicks[p.k]&&!byId(p.item).hidden).reduce((a,p)=>a+gbCents(p.item),0)}
function gbSpot(){
 const dim='rgba(6,12,22,.62)',sel=gbSel&&gbPart(gbSel);
 const spot=sel?`radial-gradient(circle at ${sel.x}% ${sel.y}%,transparent 0 7%,${dim} 17%)`:gbMode==='diy'?`radial-gradient(ellipse 27% 15% at 41% 20%,transparent 55%,${dim} 100%)`:'none';
 gbPhoto.querySelector('.board-zoom').style.setProperty('--spot',spot);
 const pts=spot==='none'?[]:[1];
 const p=gbSel&&gbPart(gbSel);
 gbPhoto.style.setProperty('--point-x',(p?p.x:50)+'%');gbPhoto.style.setProperty('--point-y',(p?p.y:50)+'%');
 gbPhoto.classList.toggle('is-zoomed',!!p);gbPhoto.classList.toggle('is-spot',pts.length>0);
}
function gbRenderPins(){
 if(!gbPins.children.length)gbPins.innerHTML=gbParts.map((p,i)=>`<button class="gb-pin${p.x>62?' is-left':''}" type="button" data-gb-part="${p.k}" style="--x:${p.x}%;--y:${p.y}%;--i:${i}" aria-pressed="false" aria-label="${i+1}. ${esc(p.name)}"><span class="gb-dot">${i+1}</span><span class="gb-word">${esc(p.name)}</span></button>`).join('');
 gbPins.querySelectorAll('.gb-pin').forEach(b=>{const p=gbPart(b.dataset.gbPart),off=gbMode==='diy'&&!p.diy;b.classList.toggle('is-off',off);b.tabIndex=off?-1:0;b.setAttribute('aria-pressed',String(b.dataset.gbPart===gbSel))});
}
function gbRenderCard(){
 const p=gbSel&&gbPart(gbSel);
 if(!p){gbCard.hidden=true;return}
 const i=gbParts.indexOf(p),prod=p.item&&byId(p.item);
 const act=prod?(prod.hidden?`<span class="gb-card-note">Not on the menu right now</span>`:`<button class="gb-card-add" type="button" data-gb-add-one="${p.item}">Add · ${fmtMoney(gbCents(p.item))}</button>`):`<span class="gb-card-note">Comes on the ready-to-serve board</span>`;
 gbCard.innerHTML=`<span class="gb-card-n">${String(i+1).padStart(2,'0')}</span><div><b>${esc(p.name)}</b><p>${esc(p.line)}</p>${act}</div><button class="gb-card-x" type="button" data-gb-close aria-label="Close">&times;</button>`;
 gbCard.hidden=false;replay(gbCard,'swap');
}
function gbRenderPanel(){
 const board=byId('char');
 $('#gb-ready-price').textContent=board.hidden?'Not available':fmtMoney(gbCents('char'));
 $('#gb-diy-price').textContent='from '+fmtMoney(Math.min(...gbParts.filter(p=>p.diy).map(p=>gbCents(p.item))));
 gb.querySelectorAll('[data-gb-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gbMode===gbMode)));
 gb.querySelector('.gb-switch').dataset.on=gbMode;
 if(gbMode==='ready'){
  gbPanel.innerHTML=`<div class="gb-price"><b>${fmtMoney(gbCents('char'))}</b><span>Serves 3 to 8<br>Order a week ahead</span></div>
   <p class="gb-label mono">WHAT’S ON IT</p>
   <ol class="gb-list">${gbParts.map((p,i)=>`<li><button type="button" data-gb-part="${p.k}" aria-pressed="${p.k===gbSel}"><span class="gb-n">${String(i+1).padStart(2,'0')}</span><span>${esc(p.name)}</span><span class="gb-eye" aria-hidden="true">See it</span></button></li>`).join('')}</ol>
   <p class="gb-fine">As pictured. Contents can vary with the season. ${sample}</p>`;
  gbAdd.disabled=!!board.hidden;
  gbAdd.textContent=board.hidden?'Not on the menu right now':`Add the board · ${fmtMoney(gbCents('char'))}`;
 }else{
  const t=gbDiyTotal(),n=gbParts.filter(p=>p.diy&&gbPicks[p.k]&&!byId(p.item).hidden).length;
  gbPanel.innerHTML=`<div class="gb-price"><b id="gb-total">${fmtMoney(t)}</b><span>We bring the bread and mustard.<br>You bring the rest.</span></div>
   <p class="gb-label mono">PICK YOUR PIECES</p>
   <ul class="gb-picks">${gbParts.filter(p=>p.diy).map(p=>{const prod=byId(p.item),i=gbParts.indexOf(p);return `<li><label class="gb-pick${prod.hidden?' is-off':''}"><input type="checkbox" data-gb-pick="${p.k}"${gbPicks[p.k]&&!prod.hidden?' checked':''}${prod.hidden?' disabled':''}><span class="gb-box" aria-hidden="true"></span><span class="gb-n">${String(i+1).padStart(2,'0')}</span><span class="gb-pick-name">${esc(p.name)}<small>${prod.hidden?'Not on the menu right now':p.k==='dip'?'Half pint':'Serves a table'}</small></span><b>${fmtMoney(gbCents(p.item))}</b></label></li>`}).join('')}</ul>
   <p class="gb-fine">Ready in three days. Add cheese and charcuterie from your own fridge.</p>`;
  gbAdd.disabled=!n;
  gbAdd.textContent=n?`Add ${n===1?'1 item':n+' items'} · ${fmtMoney(t)}`:'Pick at least one';
 }
}
function gbPaint({panel=true}={}){gbPhoto.dataset.mode=gbMode;gbSpot();gbRenderPins();gbRenderCard();if(panel)gbRenderPanel();else gbPanel.querySelectorAll('[data-gb-part]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gbPart===gbSel)))}
function gbTouch(){if(!gbTouched){gbTouched=true;gbHint.classList.add('is-gone')}}
function gbAddItems(ids,from){
 renderCounts.hold=!reduceMotion();let msg='';
 for(const id of ids)msg=add(id,0,{quiet:true})||msg;
 const box=from.getBoundingClientRect(),p=byId(ids[0]);
 if(!flyToOrder({getBoundingClientRect:()=>box},p.img?`assets/${p.img}.webp`:'assets/table-feast.webp'))renderCounts.hold=false;
 gbFeedback.textContent=String(msg).includes('moved')?`Added. Pickup moved to ${fmtDay(chosen)} so it can be ready.`:`Added to your order for ${fmtDay(chosen)}.`;
 gbList.hidden=false;replay(gbFeedback,'swap');
}
gb.addEventListener('click',e=>{
 const m=e.target.closest('[data-gb-mode]');
 if(m){if(gbMode!==m.dataset.gbMode){gbMode=m.dataset.gbMode;if(gbSel&&gbMode==='diy'&&!gbPart(gbSel).diy)gbSel=null;gbFeedback.textContent='';gbList.hidden=true;gbPaint();replay(gbPanel,'swap')}return}
 const part=e.target.closest('[data-gb-part]');
 if(part){gbTouch();const k=part.dataset.gbPart;gbSel=gbSel===k?null:k;gbPaint({panel:false});return}
 if(e.target.closest('[data-gb-close]')){gbSel=null;gbPaint({panel:false});return}
 const one=e.target.closest('[data-gb-add-one]');
 if(one){gbAddItems([one.dataset.gbAddOne],one);return}
});
gb.addEventListener('change',e=>{const c=e.target.closest('[data-gb-pick]');if(!c)return;gbPicks[c.dataset.gbPick]=c.checked;const t=$('#gb-total');const before=t?.textContent;gbRenderPanel();const nt=$('#gb-total');if(nt&&before!==nt.textContent)replay(nt,'tick');gb.querySelector(`[data-gb-pick="${c.dataset.gbPick}"]`)?.focus()});
gb.addEventListener('pointerover',e=>{const p=e.target.closest('.gb-list [data-gb-part],.gb-pick');const k=p?.dataset.gbPart||p?.querySelector('[data-gb-pick]')?.dataset.gbPick;gbPins.querySelectorAll('.gb-pin').forEach(b=>b.classList.toggle('is-hot',b.dataset.gbPart===k))});
gb.addEventListener('pointerout',e=>{if(!e.relatedTarget||!e.relatedTarget.closest?.('.gb-list,.gb-picks'))gbPins.querySelectorAll('.is-hot').forEach(b=>b.classList.remove('is-hot'))});
gbAdd.addEventListener('click',()=>{
 if(gbMode==='ready'){if(!byId('char').hidden)gbAddItems(['char'],gbAdd)}
 else{const ids=gbParts.filter(p=>p.diy&&gbPicks[p.k]&&!byId(p.item).hidden).map(p=>p.item);if(ids.length)gbAddItems(ids,gbAdd)}
});
function paintBiteList(){}function paintBite(){gbPaint()}
// ---------- bake sheet demo ----------
let demoDay=0;
const demoOrders=[
 [{id:'018',title:'Café assortment',knots:32,boards:0,state:'New'},{id:'021',title:'Weekend pickup',knots:12,boards:0,state:'In the oven'},{id:'023',title:'Family gathering',knots:8,boards:1,state:'Packed'}],
 [{id:'026',title:'Office event',knots:24,boards:2,state:'New'},{id:'031',title:'Gifting order',knots:16,boards:0,state:'New'}],
 [{id:'044',title:'Market partner',knots:56,boards:0,state:'New'}]
];
const states=['New','In the oven','Packed','Handed off'];
const previewStates=read('nordic-knot-preview-states',{})||{};
function previewOrdersFor(day){
 return (read('nordic-knot-preview-orders',[])||[]).filter(o=>o.day===day).map(o=>{
  let knots=0,boards=0;
  for(const l of o.lines){const p=byId(l.id),s=p?.sizes[l.sizeIndex];if(!p||!s)continue;if(p.cat==='knots')knots+=s.count*l.qty;else if(p.cat!=='dips')boards+=l.qty}
  return {id:o.ref,title:`${o.first}’s order`,knots,boards,state:previewStates[o.ref]||'New',preview:true};
 });
}
const demoRows=()=>{const d=pickupDays(now(),3)[demoDay];return [...(demoOrders[demoDay]||[]),...previewOrdersFor(d)]};
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
function renderDemo(){
 const r=demoRows(),days=pickupDays(now(),3);
 $('#demo-body').innerHTML=`<div class="demo-controls">${days.map((d,i)=>`<button data-demo-day="${i}" aria-pressed="${demoDay===i}">${fmtDay(d,{month:'short',day:'numeric'})}</button>`).join('')}</div><div class="demo-metrics"><div><b>${r.reduce((a,o)=>a+o.knots,0)}</b><span>Knots to shape</span></div><div><b>${r.reduce((a,o)=>a+o.boards,0)}</b><span>Boards to pack</span></div><div><b id="demo-open">${r.filter(o=>o.state!=='Handed off').length}</b><span>Open pickups</span></div></div><h3>Sample pickup queue</h3><ul class="demo-orders">${r.map(o=>`<li${o.preview?' class="from-site"':''}><div><strong>${esc(o.title)}${o.preview?' <span class="sample-tag">from the website</span>':''}</strong><p class="mono">#${esc(o.id)} · ${plural(o.knots,'knot')}${o.boards?' · '+plural(o.boards,'board'):''}</p></div><select data-demo-order="${esc(o.id)}" aria-label="Status for ${esc(o.title)}">${states.map(s=>`<option${o.state===s?' selected':''}>${s}</option>`).join('')}</select></li>`).join('')}</ul>`;
}
demo.addEventListener('change',e=>{
 const s=e.target.closest('select[data-demo-order]');
 if(!s||!states.includes(s.value))return;
 const fixed=(demoOrders[demoDay]||[]).find(o=>o.id===s.dataset.demoOrder);
 if(fixed)fixed.state=s.value;else{previewStates[s.dataset.demoOrder]=s.value;write('nordic-knot-preview-states',previewStates)}
 $('#demo-open').textContent=demoRows().filter(o=>o.state!=='Handed off').length;replay($('#demo-open'),'tick');
});

// ---------- events ----------
document.addEventListener('change',e=>{
 const sel=e.target.closest('select[data-size-for]');
 if(sel){sizeChoice[sel.dataset.sizeFor]=+sel.value;renderProducts();const ns=items.querySelector(`select[data-size-for="${sel.dataset.sizeFor}"]`);ns?.focus({preventScroll:true});replay(ns?.closest('.product')?.querySelector('.product-actions small'),'tick')}
});
document.addEventListener('submit',e=>{
 if(e.target.id!=='details-form')return;
 e.preventDefault();
 const f=new FormData(e.target),d=Object.fromEntries([...f].map(([k,v])=>[k,String(v).trim()]));
 const err=$('#form-error');
 if(!d.name){err.textContent='Please add your name.';e.target.name.focus();return}
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)){err.textContent='Please add a valid email.';e.target.email.focus();return}
 details=d;step='review';renderOrder();
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');
 if(!b)return;
 if(b.hasAttribute('data-open-order')){openOrder('cart');return}
 if(b.hasAttribute('data-open-demo')){if(orderDialog.open)closeDialog(orderDialog);demoDay=Math.max(0,pickupDays(now(),3).indexOf(lastOrder?.day));renderDemo();demo.showModal();return}
 if(b.hasAttribute('data-open-policy')){policy.showModal();return}
 if(b.hasAttribute('data-close')){closeDialog(b.closest('dialog'));return}
 if(b.hasAttribute('data-date')){chosen=+b.dataset.date;save();renderAll();dates.querySelector(`[data-date="${chosen}"]`)?.focus({preventScroll:true});return}
 if(b.hasAttribute('data-filter')){setCategory(b.dataset.filter);filters.querySelector(`[data-filter="${category}"]`).focus({preventScroll:true});return}
 if(b.hasAttribute('data-add')){
  const card=b.closest('.product'),photo=card?.querySelector('img.product-image');
  renderCounts.hold=!reduceMotion();
  const rect=(photo||b);
  const box=rect.getBoundingClientRect();
  add(b.dataset.add);
  if(!flyToOrder({getBoundingClientRect:()=>box},photo?.currentSrc||photo?.src||''))renderCounts.hold=false;
  try{navigator.vibrate?.(8)}catch{}
  const nb=items.querySelector(`[data-add="${b.dataset.add}"]`);
  if(nb){nb.focus({preventScroll:true});nb.classList.add('is-added');nb.textContent='Added';setTimeout(()=>{if(nb.isConnected){nb.classList.remove('is-added');nb.textContent='Add'}},1400)}
  return}
 if(b.hasAttribute('data-qty')){change(b.dataset.qty,+b.dataset.delta);const q=orderBody.querySelector(`[data-qty="${b.dataset.qty}"][data-delta="${b.dataset.delta}"]`);q?.focus();replay(q?.closest('li')?.querySelector('.line-total'),'tick');const sb=orderBody.querySelector('.subtotal b');if(sb){sb._v=subtotal()-(+b.dataset.delta)*(byId(b.dataset.qty.split(':')[0]).sizes[+b.dataset.qty.split(':')[1]].cents);countTo(sb,subtotal())}return}
 if(b.hasAttribute('data-step')&&b.dataset.step==='details'&&step==='cart'&&!notesShown){notesNext='details';notes.showModal();return}
 if(b.hasAttribute('data-notes-ok')){notesShown=true;closeDialog(notes);const go=notesNext||'cart';notesNext=null;if(orderDialog.open){step=go;renderOrder();orderBody.querySelector('input,button')?.focus()}else setTimeout(()=>openOrder(go),220);return}
 if(b.hasAttribute('data-step')){step=b.dataset.step;renderOrder();orderBody.querySelector('input,button')?.focus();return}
 if(b.hasAttribute('data-change-date')){closeDialog(orderDialog);$('#menu').scrollIntoView();dates.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});return}
 if(b.hasAttribute('data-place')){placeOrder(b);return}
 if(b.hasAttribute('data-new-order')){step='cart';lastOrder=null;closeDialog(orderDialog);$('#menu').scrollIntoView();return}
 if(b.hasAttribute('data-demo-day')){demoDay=+b.dataset.demoDay;renderDemo();demo.querySelector(`[data-demo-day="${demoDay}"]`).focus({preventScroll:true})}
});
const notes=$('#notes-dialog');
function notesSeen(){try{return sessionStorage.getItem('nordic-knot-notes-seen')==='1'}catch{return false}}
for(const d of [orderDialog,demo,policy,intro,notes]){
 d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog(d)}});
 d.addEventListener('cancel',e=>{e.preventDefault();closeDialog(d)});
}
orderDialog.addEventListener('close',()=>{if(step==='done'){step='cart';lastOrder=null}renderOrder.last=undefined});

// ---------- live menu from Square (hides items that aren't for sale) ----------
const squish=t=>String(t).toLowerCase().replace(/[^a-z0-9]/g,'');
function applyLiveMenu(data){
 if(!Array.isArray(data?.items)||!data.items.length)return false;
 const names=new Set(data.items.map(i=>squish(i.name)));
 for(const p of products)p.hidden=!names.has(squish(p.squareName));
 let dropped=0;for(const l of lines())if(l.p.hidden){delete cart[l.key];dropped++}
 if(dropped){save();flash('Some items in your order are no longer on the menu and were removed.')}
 return true;
}


// ---------- premium layer ----------
// Count numbers up or down instead of swapping them.
function countTo(el,to,fmt=fmtMoney){
 if(!el)return;const from=el._v??to;el._v=to;
 if(reduceMotion()||from===to){el.textContent=fmt(to);return}
 const t0=performance.now(),dur=520;cancelAnimationFrame(el._raf);
 const step=t=>{const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,4);const v=from+(to-from)*e;el.textContent=fmt(from%100===0&&to%100===0?Math.round(v/100)*100:Math.round(v));if(k<1)el._raf=requestAnimationFrame(step)};
 el._raf=requestAnimationFrame(step);
}
// A small photo of the item arcs from the card into the order count.
function flyToOrder(fromEl,src){
 if(reduceMotion()||!fromEl)return false;
 const target=[...document.querySelectorAll('[data-count]')].find(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.top>=0&&r.bottom<=innerHeight});
 if(!target)return false;
 const a=fromEl.getBoundingClientRect(),b=target.getBoundingClientRect(),S=46;
 const outer=document.createElement('div'),inner=document.createElement('div');
 outer.className='fly';inner.className='fly-dot'+(src?'':' no-photo');if(src)inner.style.backgroundImage=`url("${src}")`;
 outer.append(inner);document.body.append(outer);
 const x0=a.left+a.width/2-S/2,y0=a.top+a.height/2-S/2,dx=b.left+b.width/2-S/2-x0,dy=b.top+b.height/2-S/2-y0;
 outer.style.left=x0+'px';outer.style.top=y0+'px';
 const dur=820;
 outer.animate([{transform:'translateX(0)'},{transform:`translateX(${dx}px)`}],{duration:dur,easing:'cubic-bezier(.3,.1,.3,1)',fill:'forwards'});
 const lift=dy<0?'cubic-bezier(.55,0,.75,.35)':'cubic-bezier(.25,.65,.45,1)';
 inner.animate([{transform:'translateY(0) scale(.6)',opacity:0},{transform:`translateY(${dy*.08}px) scale(1.15)`,opacity:1,offset:.18},{transform:`translateY(${dy}px) scale(.38)`,opacity:.85}],{duration:dur,easing:lift,fill:'forwards'})
  .finished.then(()=>{outer.remove();renderCounts.hold=false;document.querySelectorAll('[data-count]').forEach(el=>replay(el,'bump'))});
 return true;
}
// Main calls to action lean gently toward the cursor.
if(matchMedia('(pointer:fine)').matches&&!reduceMotion()){
 document.addEventListener('pointermove',e=>{
  const el=e.target.closest?.('.stage-shop,.table-copy .button,.trade .button,.order-bar.show');
  if(magnet.el&&magnet.el!==el){magnet.el.style.removeProperty('--mx');magnet.el.style.removeProperty('--my')}
  magnet.el=el;if(!el)return;
  const r=el.getBoundingClientRect(),mx=(e.clientX-r.left-r.width/2)/r.width,my=(e.clientY-r.top-r.height/2)/r.height;
  el.style.setProperty('--mx',(mx*10).toFixed(1)+'px');el.style.setProperty('--my',(my*8).toFixed(1)+'px');
 },{passive:true});
}
function magnet(){}
// Sections rise in as they scroll into view.
if('IntersectionObserver' in window&&document.documentElement.classList.contains('motion-ready')){
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px',threshold:.12});
 document.querySelectorAll('[data-reveal]').forEach(el=>io.observe(el));
}else document.querySelectorAll('[data-reveal]').forEach(el=>el.classList.add('in'));
// Product photos fade in once, then stay put on re-renders.
const loadedImgs=new Set();
document.addEventListener('load',e=>{const i=e.target;if(i.classList?.contains('product-image')){loadedImgs.add(i.getAttribute('src'));i.classList.add('loaded')}},true);
function markLoaded(){items.querySelectorAll('img.product-image').forEach(i=>{if(loadedImgs.has(i.getAttribute('src'))||(i.complete&&i.naturalWidth)){i.classList.add('loaded');loadedImgs.add(i.getAttribute('src'))}})}
// Floating order bar: appears once the top bar scrolls away and the order has something in it.
const orderBar=$('#order-bar');let navGone=false;
function updateBar(){
 const n=itemCount(),show=n>0&&navGone&&!orderDialog.open;
 orderBar.classList.toggle('show',show);orderBar.tabIndex=show?0:-1;orderBar.setAttribute('aria-hidden',String(!show));
 document.body.classList.toggle('bar-on',show);
 $('#ob-when').textContent=`${n} item${n===1?'':'s'} · pickup ${fmtDay(chosen)}`;
 countTo($('#ob-total'),subtotal());
}
if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{navGone=!e.isIntersecting;updateBar()}).observe($('.nav'));
orderDialog.addEventListener('close',updateBar);

// ---------- start ----------
settleDate();save();
renderAll();paintBiteList();paintBite();
// Keep the countdown honest; move the date if a cutoff passes while the page is open.
setInterval(()=>{const moved=settleDate();if(moved){renderAll();flash(`The cutoff passed. ${moved}`)}else renderCountdown()},30000);
fetch('/api/menu').then(r=>r.ok?r.json():null).then(d=>{if(applyLiveMenu(d)){liveMenu=true;settleDate();renderAll();paintBiteList();paintBite()}}).catch(()=>{});
try{if(!sessionStorage.getItem('nordic-knot-intro-seen')){intro.showModal();sessionStorage.setItem('nordic-knot-intro-seen','1')}}catch{intro.showModal()}

// ---------- where we bake: swap the map between pickup and bakery ----------
document.querySelectorAll('[data-map]').forEach(b=>b.addEventListener('click',()=>{
 const f=document.querySelector('#visit-frame'),q=b.dataset.map;
 document.querySelectorAll('[data-map]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
 f.classList.add('is-swapping');
 setTimeout(()=>{f.src=`https://www.google.com/maps?q=${q}&z=15&output=embed`;f.title='Map of '+b.dataset.mapTitle},200);
 f.addEventListener('load',()=>f.classList.remove('is-swapping'),{once:true});setTimeout(()=>f.classList.remove('is-swapping'),2500);
 document.querySelector('#visit-dir').href=`https://www.google.com/maps/dir/?api=1&destination=${q}`;
}));
