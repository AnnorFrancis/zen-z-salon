import {services,money,today,addBooking,escapeHTML,load,save} from './data.js';
import {SALON,add,uid} from './extras.js';
const $=s=>document.querySelector(s);const booking=$('#booking-dialog');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const intro=$('#intro-curtain'),root=document.documentElement;
function closeIntro(){if(!intro||intro.classList.contains('open'))return;intro.classList.add('open');root.classList.add('ready');setTimeout(()=>intro.remove(),1200);try{sessionStorage.setItem('zenz-intro-seen','1');}catch{}}
let introSeen=false;try{introSeen=sessionStorage.getItem('zenz-intro-seen')==='1';}catch{}
if(!intro)root.classList.add('ready');else if(reducedMotion||introSeen){intro.remove();root.classList.add('ready');}else{intro.classList.add('playing');$('#skip-intro')?.addEventListener('click',closeIntro);setTimeout(closeIntro,2100);}
let scrollQueued=false;
function updateNavigation(){ $('.nav-shell').classList.toggle('compact',scrollY>65);scrollQueued=false;}
addEventListener('scroll',()=>{if(!scrollQueued){scrollQueued=true;requestAnimationFrame(updateNavigation);}},{passive:true});updateNavigation();
function showServices(category){$('#service-list').innerHTML=services.filter(s=>s.category===category).map(s=>`<div class="service-row"><div><h3>${s.name}</h3><small>${s.description}</small></div><span>${s.price?'From '+money(s.price):'On consultation'}</span><button data-service="${s.id}" aria-label="Book ${s.name}">↗</button></div>`).join('');document.querySelectorAll('[data-filter]').forEach(b=>{b.classList.toggle('active',b.dataset.filter===category);b.setAttribute('aria-pressed',String(b.dataset.filter===category));});}
if($('#service-list'))showServices('Hair');
const findService=id=>services.find(s=>s.id===id);
const serviceOptions=services.map(s=>`<option value="${s.id}">${escapeHTML(s.name)}${s.price?' · from '+money(s.price):' · enquire'}</option>`).join('');
$('#booking-service').innerHTML=serviceOptions;
// Him & Her: an optional second guest at the same date and time, with the beauty therapist.
const duo=$('#booking-duo'),duoFields=$('#booking-duo-fields'),service2=$('#booking-service2'),guest2=duoFields?.querySelector('[name="guest2"]');
if(service2)service2.innerHTML=serviceOptions;
const date=$('[name="date"]'),time=$('[name="time"]');date.min=today();date.value=today();
function updateTimes(minutes){const closed=new Date(date.value+'T12:00:00Z').getUTCDay()===1;time.options[0].textContent=closed?'Monday closed · choose another day':'Choose a time';Array.from(time.options).slice(1).forEach(option=>{const [h,m]=option.value.split(':').map(Number),start=h*60+m;option.disabled=closed||start<570||start+minutes>1200;});if(time.selectedOptions[0]?.disabled)time.value='';}
const guide=s=>s.price?'Guide price '+money(s.price):'Price on consultation';
function estimate(){let s=findService($('#booking-service').value);const two=duo?.checked?findService(service2?.value):null;updateTimes(two?Math.max(s.minutes,two.minutes):s.minutes);$('#booking-estimate').textContent=`${s.minutes} min · ${guide(s)}`+(two?` · Second guest: ${two.name}, ${two.minutes} min · ${guide(two)}`:'')+' · Your stylist confirms the final price';}
function syncDuo(){if(duo&&duoFields){duoFields.hidden=!duo.checked;if(guest2)guest2.required=duo.checked;}estimate();}
syncDuo();$('#booking-service').addEventListener('change',estimate);date.addEventListener('change',estimate);service2?.addEventListener('change',estimate);
duo?.addEventListener('change',()=>{syncDuo();if(duo.checked)guest2?.focus();});

// Deposit offer shown after a successful booking. Sample checkout: nothing leaves this browser.
const rate=Number(SALON.depositRate)||0.2;
const successTitle=$('#booking-success h3'),successText=successTitle?.textContent||'';
const dep=document.createElement('div');dep.className='zx-deposit';dep.id='booking-deposit';dep.hidden=true;$('#booking-summary')?.after(dep);
let depState=null;
function resetDeposit(){depState=null;dep.hidden=true;dep.innerHTML='';}
function renderDeposit(list){const shares=list.map(b=>Math.round((Number(b.price)||0)*rate)),total=shares.reduce((a,b)=>a+b,0);
  if(!total){resetDeposit();return;}
  depState={list,shares,total,method:null,busy:false,done:false};dep.hidden=false;
  dep.innerHTML=`<p class="zx-dep-lead">Secure your visit with a ${Math.round(rate*100)}% deposit (<b>${money(total)}</b>).</p><div class="zx-dep-actions"><button type="button" class="button" data-dep="momo">Pay with Mobile Money</button><button type="button" class="button zx-dep-alt" data-dep="card">Pay by card</button></div><button type="button" class="text-link zx-dep-later" data-dep="later">Pay at the salon instead</button><div class="zx-pay" data-dep-sheet hidden></div><p class="zx-dep-status" role="status" tabindex="-1"></p>`;}
function openSheet(method){const sheet=dep.querySelector('[data-dep-sheet]');depState.method=method;const payLabel=`Pay ${money(depState.total)}`;
  sheet.innerHTML=(method==='momo'
    ?`<div class="zx-pay-head"><strong>Mobile Money</strong><button type="button" class="zx-pay-back" data-dep="back">Change</button></div><div class="zx-pay-grid"><label>Network<select data-dep-net><option>MTN</option><option>Telecel</option><option>AT</option></select></label><label>Mobile Money number<input data-dep-phone type="tel" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="024 123 4567" aria-describedby="dep-pay-error"></label></div>`
    :`<div class="zx-pay-head"><strong>Card</strong><button type="button" class="zx-pay-back" data-dep="back">Change</button></div>`)
    +`<button type="button" class="button wide" data-dep="pay">${payLabel}</button><p class="zx-pay-note">Sample checkout, no money moves.</p><p class="zx-pay-error" id="dep-pay-error" role="alert"></p>`;
  dep.querySelector('.zx-dep-actions').hidden=true;dep.querySelector('.zx-dep-later').hidden=true;sheet.hidden=false;
  const phone=sheet.querySelector('[data-dep-phone]');
  if(phone){const given=($('#booking-form [name="phone"]')?.value||'').replace(/[\s-]/g,'');if(/^0\d{9}$/.test(given))phone.value=given;phone.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();pay();}});phone.focus();}
  else sheet.querySelector('[data-dep="pay"]').focus();}
function closeSheet(){const sheet=dep.querySelector('[data-dep-sheet]');sheet.hidden=true;sheet.innerHTML='';depState.method=null;dep.querySelector('.zx-dep-actions').hidden=false;dep.querySelector('.zx-dep-later').hidden=false;dep.querySelector('[data-dep="momo"]').focus();}
function pay(){const state=depState;if(!state||state.busy||state.done)return;const sheet=dep.querySelector('[data-dep-sheet]'),error=sheet.querySelector('.zx-pay-error');let network='';
  if(state.method==='momo'){const input=sheet.querySelector('[data-dep-phone]'),digits=input.value.replace(/[\s-]/g,'');
    if(!/^0\d{9}$/.test(digits)){error.textContent='Enter a 10-digit Mobile Money number starting with 0, for example 024 123 4567.';input.setAttribute('aria-invalid','true');input.focus();return;}
    input.removeAttribute('aria-invalid');network=sheet.querySelector('[data-dep-net]').value;}
  error.textContent='';state.busy=true;const button=sheet.querySelector('[data-dep="pay"]');sheet.querySelectorAll('button,input,select').forEach(x=>x.disabled=true);button.textContent='Processing…';button.setAttribute('aria-busy','true');
  setTimeout(()=>{const id=uid('DP'),{list,shares,total}=state,method=state.method==='momo'?'Mobile Money':'Card';
    try{add('deposits',{id,client:list[0].name,service:list.map(b=>findService(b.service)?.name||b.service).join(' + '),date:list[0].date,amount:total,method,...(network?{network}:{}),status:'Held',paidAt:new Date().toISOString()});}catch{}
    try{const d=load();list.forEach((b,i)=>{const a=d.appointments.find(x=>x.id===b.id&&x.name===b.name);if(a)a.deposit={id,amount:shares[i]};});save(d);}catch{}
    state.busy=false;state.done=true;if(depState!==state)return;
    sheet.hidden=true;sheet.innerHTML='';const status=dep.querySelector('.zx-dep-status');status.innerHTML=`<span aria-hidden="true">✓</span> Deposit received · ${escapeHTML(id)}<small>${money(total)} by ${method}${network?' ('+escapeHTML(network)+')':''}, held against your visit.</small>`;status.classList.add('paid');status.focus();},1200);}
dep.addEventListener('click',e=>{const b=e.target.closest('[data-dep]');if(!b||!depState||depState.busy||depState.done)return;const kind=b.dataset.dep;
  if(kind==='momo'||kind==='card')openSheet(kind);else if(kind==='back')closeSheet();else if(kind==='pay')pay();
  else if(kind==='later'){depState.done=true;dep.querySelector('.zx-dep-actions').hidden=true;b.hidden=true;const status=dep.querySelector('.zx-dep-status');status.textContent='No problem. You can pay at the salon on the day.';status.focus();}});

function openBook(id){$('#booking-form').hidden=false;$('#booking-success').hidden=true;$('#booking-error').textContent='';if(id&&findService(id))$('#booking-service').value=id;resetDeposit();if(successTitle)successTitle.textContent=successText;syncDuo();if(!booking.open)booking.showModal();}
document.addEventListener('click',e=>{let b=e.target.closest('[data-book],[data-service],[data-close],[data-filter],[data-category],[data-image]');if(!b)return;if(b.hasAttribute('data-book')||b.dataset.service)openBook(b.dataset.service);if(b.hasAttribute('data-close'))b.closest('dialog').close();if(b.dataset.filter)showServices(b.dataset.filter);if(b.dataset.category){showServices(b.dataset.category);$('.service-menu').scrollIntoView({behavior:'smooth',block:'center'});}if(b.dataset.image){$('#lightbox-image').src=b.dataset.image;$('#lightbox-image').alt=b.querySelector('img')?.alt||'Salon photograph';$('#lightbox').showModal();}});
function freeId(d,from){let n=Number(String(from).slice(3))||0,id;do{n=(n+1)%1e7;id='ZZ-'+String(n).padStart(7,'0');}while(d.appointments.some(a=>a.id===id));return id;}
function showSuccess(list){const line=b=>`${list.length>1?b.name+': ':''}${b.id} · ${findService(b.service)?.name||b.service} · ${b.date} at ${b.time} GMT`;
  $('#booking-summary').innerHTML=list.map(b=>escapeHTML(line(b))).join('<br>');
  if(successTitle)successTitle.textContent=list.length>1?successText.replace('visit is','visits are'):successText;
  $('#booking-form').hidden=true;$('#booking-success').hidden=false;renderDeposit(list);
  document.dispatchEvent(new CustomEvent('zenz:booked',{detail:{bookings:list.map(b=>({id:b.id,name:b.name,service:findService(b.service)?.name||b.service,date:b.date,time:b.time}))}}));}
$('#booking-form').addEventListener('submit',e=>{e.preventDefault();const error=$('#booking-error');error.textContent='';const data=Object.fromEntries(new FormData(e.target)),text=v=>String(v??'').trim();
  const first={service:data.service,date:data.date,time:data.time,name:text(data.name),phone:text(data.phone),email:text(data.email),notes:text(data.notes),staff:'Kajal'};
  if(!first.name){error.textContent='Please enter a name.';return;}
  const second=duo?.checked?{service:data.service2,date:data.date,time:data.time,name:text(data.guest2),phone:first.phone,notes:`Him & Her visit with ${first.name}.`,staff:'Beauty therapist'}:null;
  if(second&&!second.name){error.textContent='Please enter the second guest’s name.';guest2?.focus();return;}
  let before=null;try{before=load();}catch{}
  let b1;try{b1=addBooking(first);}catch(err){error.textContent=err.message;return;}
  if(!second){showSuccess([b1]);return;}
  let b2;try{b2=addBooking(second);}catch(err){
    // Never keep half of a Him & Her booking: put the calendar back as it was.
    try{if(before)save(before);else{const d=load();d.appointments=d.appointments.filter(a=>a.id!==b1.id);save(d);}}catch{}
    error.textContent='Second guest: '+err.message;return;}
  try{const d=load(),a1=d.appointments.find(a=>a.id===b1.id&&a.name===b1.name),a2=d.appointments.filter(a=>a.id===b2.id).pop();
    if(a1&&a2&&a2.id===a1.id){a2.id=freeId(d,a1.id);b2={...b2,id:a2.id};}
    if(a1&&a2){a1.pair=a2.id;a2.pair=a1.id;save(d);}}catch{}
  showSuccess([b1,b2]);});
$('.menu-toggle').addEventListener('click',e=>{const open=$('#nav').classList.toggle('open');e.currentTarget.setAttribute('aria-expanded',String(open));e.currentTarget.setAttribute('aria-label',open?'Close navigation':'Open navigation');});$('#nav').addEventListener('click',()=>{$('#nav').classList.remove('open');$('.menu-toggle').setAttribute('aria-expanded','false');});
$('#credits-open').addEventListener('click',()=>$('#credits').showModal());
if(!reducedMotion){const revealObserver=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');revealObserver.unobserve(e.target);}}),{threshold:.08});document.querySelectorAll('.service-card,.service-menu,.salon-images,.visit>div:first-child,.faq details').forEach((el,i)=>{el.classList.add('reveal');el.style.transitionDelay=`${i%3*70}ms`;revealObserver.observe(el);});if(matchMedia('(hover:hover) and (pointer:fine)').matches){document.querySelectorAll('.service-card,.gallery-grid button,.glass-sculpture').forEach(el=>{el.addEventListener('pointermove',e=>{const r=el.getBoundingClientRect();const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;el.style.transform=`perspective(1000px) rotateX(${-y*7}deg) rotateY(${x*8}deg) translateY(-5px)`;});el.addEventListener('pointerleave',()=>el.style.transform='');});}}
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
