'use strict';
const occasionPresets={
 dip:{
  title:'Something to dip.',
  detail:'Start with the original salted knots and a tub of whole-grain house mustard.',
  ids:['salt','mustard'],photo:'salted',alt:'Glossy salted Nordic-Knot pretzels piled together'
 },
 party:{
  title:'Feed the whole room.',
  detail:'A decorative braid and an assortment of knots for up to 20, with cheddar mustard for dipping.',
  ids:['party','sauce'],photo:'party',alt:'A party-sized board piled with assorted Nordic-Knot pretzels'
 },
 board:{
  title:'Set out the good stuff.',
  detail:'A seeded pretzel braid, cured meats, fruit, cheese and dips. Give the bakery at least one week.',
  ids:['char'],photo:'charcuterie',alt:'A Nordic-Knot charcuterie board with pretzel braid, cured meats, grapes and cheese'
 }
};
const occasionArea=document.querySelector('#table-plan');
const occasionTabs=[...occasionArea.querySelectorAll('[data-occasion]')];
const occasionSave=occasionArea.querySelector('#occasion-save');
const occasionFeedback=occasionArea.querySelector('#occasion-feedback');
const occasionOpen=occasionArea.querySelector('#occasion-open');
let occasionKey='dip';

function occasionProducts(){return occasionPresets[occasionKey].ids.map(id=>products.find(p=>p.id===id))}

function paintOccasionDate(){
 const ready=occasionProducts().every(isReady);
 document.querySelector('#occasion-date').textContent='Planning for '+short(saturdays[chosen]);
 occasionSave.textContent=ready?'Add to pickup list':'Choose a later Saturday';
 occasionSave.dataset.wait=String(!ready);
 if(!ready&&occasionFeedback.textContent.startsWith('Added'))occasionFeedback.textContent='';
}

function paintOccasion(key){
 occasionKey=key;
 const preset=occasionPresets[key];
 occasionTabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.occasion===key)));
 document.querySelector('#occasion-title').textContent=preset.title;
 document.querySelector('#occasion-note').textContent=preset.detail;
 const itemList=document.querySelector('#occasion-items');
 itemList.replaceChildren(...occasionProducts().map(p=>{
  const li=document.createElement('li'),name=document.createElement('span'),price=document.createElement('strong');
  name.textContent=p.name;price.textContent=p.price;
  li.append(name,price);return li;
 }));
 const photo=document.querySelector('#occasion-photo'),source='assets/'+preset.photo+'.webp';
 if(photo.getAttribute('src')!==source){photo.src=source;photo.alt=preset.alt}
 occasionFeedback.textContent='';occasionOpen.hidden=true;
 paintOccasionDate();
}

function jumpToDates(event){
 event?.preventDefault();
 const current=dates.querySelector('[aria-pressed="true"]');
 current?.focus({preventScroll:true});
 document.querySelector('.pickup').scrollIntoView({block:'start'});
}

occasionTabs.forEach((button,i)=>{
 button.addEventListener('click',()=>paintOccasion(button.dataset.occasion));
 button.addEventListener('keydown',e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();
  const next=(i+(e.key==='ArrowLeft'?-1:1)+occasionTabs.length)%occasionTabs.length;
  occasionTabs[next].focus();paintOccasion(occasionTabs[next].dataset.occasion);
 });
});

occasionArea.querySelector('.occasion-date a').addEventListener('click',jumpToDates);
document.addEventListener('nordic:datechange',()=>{
 occasionFeedback.textContent='';occasionOpen.hidden=true;paintOccasionDate();
});

occasionSave.addEventListener('click',()=>{
 const rows=occasionProducts();
 if(!rows.every(isReady)){jumpToDates();return}
 if(rows.some(p=>(cart[p.id]||0)>=49)){
  occasionFeedback.textContent='One item is at the list limit. Open your pickup list to change quantities.';
  occasionOpen.hidden=false;return;
 }
 rows.forEach(p=>cart[p.id]=(cart[p.id]||0)+1);
 write('nordic-knot-pickup-v1',cart);renderProducts();renderCart();
 occasionFeedback.textContent=(rows.length>1?'Added both items':'Added the board')+' for '+short(saturdays[chosen])+'.';
 occasionOpen.hidden=false;
});

paintOccasion('dip');

const quickCounter=document.querySelector('.mobile-counter');
if('IntersectionObserver' in window){
 const observeHeader=new IntersectionObserver(entries=>{
  quickCounter.hidden=entries[0].isIntersecting;
 },{threshold:0});
 observeHeader.observe(document.querySelector('#top'));
}
