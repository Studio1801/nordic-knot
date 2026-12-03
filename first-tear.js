'use strict';
const tearControl=document.querySelector('#tear-control');
const tearPair=document.querySelector('#tear-pair');
const tearClosed=document.querySelector('#tear-closed-copy');
const tearStatus=document.querySelector('#tear-status');
const tearReview=document.querySelector('#tear-review');
const tearAdd=document.querySelector('#tear-add');
const tearChoices=['everything','mustard'].map(id=>products.find(p=>p.id===id));
const noTearMotion=matchMedia('(prefers-reduced-motion: reduce)');
let tearOpen=false,tearPointer=null,tearFrame=0,tearPull=0,ignoreTearClickUntil=0;
const captionTear=tearControl.querySelector('.tear-badge');
function setTearOpen(value){
 tearOpen=value;
 tearControl.setAttribute('aria-expanded',String(value));
 tearControl.setAttribute('aria-label',value?'Put the Everything pretzel braid back together':'Pull apart the Everything pretzel braid');
 captionTear.firstChild.textContent=value?'Put it back ':'Pull here ';
 captionTear.querySelector('span').textContent=value?'−':'+';
 tearPair.hidden=!value;tearClosed.hidden=value;tearStatus.dataset.visible='false';
 if(value){
  const prices=tearChoices.map(guidePrice);
  document.querySelector('#tear-price').textContent=prices.every(Boolean)?'Guide price: '+(prices.some(p=>p.from)?'from ':'')+usd.format(prices.reduce((sum,p)=>sum+p.cents,0)/100)+' together.':'Confirm prices in the Square store.';
  tearStatus.textContent='Pairing revealed: Everything Pretzel Braid with House Mustard.';
 }else tearStatus.textContent='';
}
tearControl.addEventListener('click',e=>{
 if(e.detail>0&&performance.now()<ignoreTearClickUntil)return;
 setTearOpen(!tearOpen);
});
tearControl.addEventListener('pointerdown',e=>{
 if(tearOpen||!e.isPrimary||e.button!==0)return;
 tearPointer={id:e.pointerId,x:e.clientX,y:e.clientY,moving:false};
 if(e.pointerType==='mouse')tearControl.setPointerCapture(e.pointerId);
});
tearControl.addEventListener('pointermove',e=>{
 if(!tearPointer||tearPointer.id!==e.pointerId||noTearMotion.matches)return;
 const dx=Math.abs(e.clientX-tearPointer.x),dy=Math.abs(e.clientY-tearPointer.y);
 if(dx>10&&dx>dy*1.2)tearPointer.moving=true;
 if(!tearPointer.moving)return;
 tearPull=Math.min(14,dx*.15);
 if(!tearFrame)tearFrame=requestAnimationFrame(()=>{
  tearFrame=0;
  if(!tearPointer)return;
  tearControl.classList.add('is-pulling');
  tearControl.style.setProperty('--tear-distance',tearPull+'%');
 });
});
function finishTear(e,commit){
 if(!tearPointer||tearPointer.id!==e.pointerId)return;
 const dx=Math.abs(e.clientX-tearPointer.x),dy=Math.abs(e.clientY-tearPointer.y);
 const torn=commit&&dx>=42&&dx>1.25*dy;
 tearPointer=null;
 if(tearFrame){cancelAnimationFrame(tearFrame);tearFrame=0}
 tearControl.classList.remove('is-pulling');
 if(torn){ignoreTearClickUntil=performance.now()+350;setTearOpen(true)}
 tearControl.style.removeProperty('--tear-distance');
}
tearControl.addEventListener('pointerup',e=>finishTear(e,true));
for(const event of ['pointercancel','lostpointercapture'])tearControl.addEventListener(event,e=>finishTear(e,false));
function refreshTearAvailability(){
 tearAdd.textContent=tearChoices.every(isReady)?'Add the pairing':'Choose a later Saturday';
}
document.addEventListener('nordic:datechange',()=>{refreshTearAvailability();tearStatus.textContent='';tearStatus.dataset.visible='false'});
refreshTearAvailability();
tearAdd.addEventListener('click',()=>{
 if(!tearChoices.every(isReady)){
  document.querySelector('.pickup').scrollIntoView({block:'start'});
  dates.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  return;
 }
 if(tearChoices.some(p=>(cart[p.id]||0)>=49)){
  tearStatus.dataset.visible='true';tearStatus.textContent='One item is at the list limit. Adjust it in the bake ticket.';
  tearReview.hidden=false;return;
 }
 for(const p of tearChoices)cart[p.id]=(cart[p.id]||0)+1;
 write('nordic-knot-pickup-v1',cart);renderProducts();renderCart();
 tearStatus.dataset.visible='true';tearStatus.textContent='Added one braid and one house mustard for '+short(saturdays[chosen])+'.';
 tearReview.hidden=false;
});
