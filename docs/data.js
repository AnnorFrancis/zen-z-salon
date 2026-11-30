import {resetExtras,slice} from './extras.js';
export const services = [];
const categoryGroups={'Haircuts & Styling':'Hair','Colour & Treatments':'Hair','Brows & Lashes':'Beauty','Nails':'Beauty','Make-up & Bridal':'Beauty','Threading & Waxing':'Wellness','Facials & Skin':'Wellness','Massage & Body':'Wellness'};
services.push(...[
  {"id":"Z101","name":"Basic Haircut (Him)","category":"Haircuts & Styling","price":120,"minutes":30},
  {"id":"Z102","name":"Curly Haircut","category":"Haircuts & Styling","price":250,"minutes":60},
  {"id":"Z103","name":"Kids' Haircut","category":"Haircuts & Styling","price":100,"minutes":30},
  {"id":"Z104","name":"Blow Dry","category":"Haircuts & Styling","price":150,"minutes":45},
  {"id":"Z105","name":"Blow Out","category":"Haircuts & Styling","price":200,"minutes":60},
  {"id":"Z106","name":"L'Oréal Shampoo & Blast Dry","category":"Haircuts & Styling","price":180,"minutes":45},
  {"id":"Z107","name":"Shampoo & Conditioning","category":"Haircuts & Styling","price":100,"minutes":30},
  {"id":"Z108","name":"Crimping & Ironing","category":"Haircuts & Styling","price":200,"minutes":60},
  {"id":"Z109","name":"Hair Styling","category":"Haircuts & Styling","price":250,"minutes":60},
  {"id":"Z201","name":"Balayage","category":"Colour & Treatments","price":1200,"minutes":180},
  {"id":"Z202","name":"Hair Treatments","category":"Colour & Treatments","price":350,"minutes":60},
  {"id":"Z203","name":"Perms","category":"Colour & Treatments","price":600,"minutes":120},
  {"id":"Z204","name":"Hair Extensions","category":"Colour & Treatments","price":800,"minutes":150},
  {"id":"Z205","name":"Hair Botox","category":"Colour & Treatments","price":700,"minutes":120},
  {"id":"Z206","name":"Clip-in Extensions (Fitting)","category":"Colour & Treatments","price":400,"minutes":45},
  {"id":"Z301","name":"Eyebrow Threading","category":"Brows & Lashes","price":60,"minutes":15},
  {"id":"Z302","name":"Eyebrow Shaping","category":"Brows & Lashes","price":80,"minutes":20},
  {"id":"Z303","name":"Eyebrow Beautification","category":"Brows & Lashes","price":150,"minutes":30},
  {"id":"Z304","name":"Brow Lamination","category":"Brows & Lashes","price":350,"minutes":45},
  {"id":"Z305","name":"Microblading","category":"Brows & Lashes","price":1500,"minutes":120},
  {"id":"Z306","name":"Eyelash Extensions","category":"Brows & Lashes","price":450,"minutes":90},
  {"id":"Z307","name":"Lash Lift","category":"Brows & Lashes","price":350,"minutes":60},
  {"id":"Z308","name":"Lash Perm","category":"Brows & Lashes","price":300,"minutes":60},
  {"id":"Z401","name":"Hair Threading (Face)","category":"Threading & Waxing","price":120,"minutes":20},
  {"id":"Z402","name":"Full Face","category":"Threading & Waxing","price":200,"minutes":30},
  {"id":"Z403","name":"Underarms Wax","category":"Threading & Waxing","price":100,"minutes":15},
  {"id":"Z404","name":"Full Hands","category":"Threading & Waxing","price":200,"minutes":30},
  {"id":"Z405","name":"Half Legs","category":"Threading & Waxing","price":200,"minutes":30},
  {"id":"Z406","name":"Body Waxing","category":"Threading & Waxing","price":600,"minutes":90},
  {"id":"Z407","name":"Brazilian Waxing","category":"Threading & Waxing","price":400,"minutes":45},
  {"id":"Z501","name":"Skin Care Facial","category":"Facials & Skin","price":400,"minutes":60},
  {"id":"Z502","name":"Lotus Facial","category":"Facials & Skin","price":350,"minutes":60},
  {"id":"Z503","name":"Acne Treatment","category":"Facials & Skin","price":450,"minutes":60},
  {"id":"Z504","name":"Tan Clear","category":"Facials & Skin","price":250,"minutes":45},
  {"id":"Z505","name":"Tanning","category":"Facials & Skin","price":400,"minutes":45},
  {"id":"Z601","name":"Manicure","category":"Nails","price":150,"minutes":45},
  {"id":"Z602","name":"Pedicure","category":"Nails","price":200,"minutes":60},
  {"id":"Z603","name":"Acrylic Nails","category":"Nails","price":300,"minutes":90},
  {"id":"Z701","name":"Body Massage","category":"Massage & Body","price":450,"minutes":60},
  {"id":"Z702","name":"Body Scrub","category":"Massage & Body","price":400,"minutes":60},
  {"id":"Z801","name":"Make-up Services","category":"Make-up & Bridal","price":500,"minutes":60},
  {"id":"Z802","name":"Make-up with Hair (3 Products)","category":"Make-up & Bridal","price":800,"minutes":120},
  {"id":"Z803","name":"Permanent Make-up","category":"Make-up & Bridal","price":1800,"minutes":150},
  {"id":"Z804","name":"Bridal Services","category":"Make-up & Bridal","price":1500,"minutes":180},
  {"id":"Z805","name":"Bridal Package","category":"Make-up & Bridal","price":3500,"minutes":240}
].map(s=>({...s,description:s.category,category:categoryGroups[s.category]})));
const BASE_MENU=services.map(s=>({...s}));
/** Rebuild the live menu from the original plus the studio's published changes (Services screen → Publish). */
export function applyMenu(){let m={prices:{},added:[]};try{m=slice('menu');}catch{}const prices=m.prices||{};services.length=0;services.push(...BASE_MENU.map(s=>Number.isFinite(prices[s.id])?{...s,price:prices[s.id]}:{...s}),...(m.added||[]).map(s=>({...s,description:s.category,category:categoryGroups[s.category]||'Beauty'})));}
applyMenu();
export const categoryOf=s=>s.description;
export const MENU_CATEGORIES=Object.keys(categoryGroups);
export const money=n=>'GH₵ '+Number(n).toLocaleString('en-GH',{maximumFractionDigits:0});
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Accra',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function validateTime(date,time,minutes){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!Number.isFinite(minutes)||minutes<=0)throw new Error('Choose a valid date and time.');
 const selected=new Date(date+'T12:00:00Z');
 if(!Number.isFinite(selected.getTime())||selected.toISOString().slice(0,10)!==date)throw new Error('Choose a valid date and time.');
 if(date<today())throw new Error('Please choose today or a future date.');
 if(selected.getUTCDay()===1)throw new Error('Zen-Z is closed on Mondays. Please choose Tuesday to Sunday.');
 const start=Number(time.slice(0,2))*60+Number(time.slice(3));
 if(start<570||start+minutes>1200)throw new Error('Choose a time between 9:30am and 8pm that allows the full service to finish by 8pm.');
}
const key='zenz-studio-demo-v1';
// A week of paid history and the days ahead, so the calendar, revenue chart and reports read like a working studio.
const PEOPLE=['Kwame Asante','Priya Nair','Kofi Mensah','Ama Boateng','Daniel Owusu','Sneha Patel','Yaw Darko','Efua Osei','Rohan Mehta','Akosua Danso','Michael Tetteh','Naa Adjeley'];
const MENU=[['Z101','Kajal'],['Z201','Kajal'],['Z601','Beauty therapist'],['Z307','Beauty therapist'],['Z501','Beauty therapist'],['Z109','Kajal'],['Z801','Beauty therapist'],['Z104','Kajal'],['Z603','Beauty therapist'],['Z202','Kajal'],['Z701','Beauty therapist'],['Z403','Beauty therapist']];
const PAY=['Mobile Money','Card','Mobile Money','Cash'];
function around(date){const out=[],base=new Date(date+'T12:00:00Z');let n=0;
 for(const off of [-6,-5,-4,-3,-2,-1,1,2,3,5,8]){const d=new Date(base);d.setUTCDate(d.getUTCDate()+off);if(d.getUTCDay()===1)continue;const iso=d.toISOString().slice(0,10);
  const times=['09:30','12:30','15:30','18:30'];const count=off<0?times.length-(Math.abs(off)%2):Math.min(times.length,off%3+1);
  for(let k=0;k<count;k++){const options=k===3?MENU.filter(([id])=>services.find(x=>x.id===id).minutes<=90):MENU;const [svc,staff]=options[(n*5+k)%options.length],s=services.find(x=>x.id===svc);const name=PEOPLE[n%PEOPLE.length];n++;
   out.push(off<0?{id:'ZZ-'+(2000+n),name,phone:'Demo contact',service:svc,staff,date:iso,time:times[k],status:'Completed',price:s.price,notes:'Demo client.',paid:true,payment:PAY[n%PAY.length]}
              :{id:'ZZ-'+(2000+n),name,phone:'Demo contact',service:svc,staff,date:iso,time:times[k],status:k===count-1&&off>2?'Requested':'Confirmed',price:s.price,notes:'Demo client.',paid:false});}}
 return out;}
export function seed(){const base=today(),next=new Date(base+'T12:00:00Z');if(next.getUTCDay()===1)next.setUTCDate(next.getUTCDate()+1);const date=next.toISOString().slice(0,10),sameDay=date===base;return {appointments:[
 {id:'ZZ-1001',name:'Kwame Asante',phone:'Demo contact',service:'Z101',staff:'Kajal',date,time:'09:30',status:sameDay?'Completed':'Confirmed',price:120,notes:'Fresh cut. Demo client.',paid:sameDay,...(sameDay?{payment:'Mobile Money'}:{})},
 {id:'ZZ-1002',name:'Priya Nair',phone:'Demo contact',service:'Z602',staff:'Beauty therapist',date,time:'10:00',status:sameDay?'In service':'Confirmed',price:200,notes:'Neutral palette. Demo client.',paid:false},
 {id:'ZZ-1003',name:'Kofi Mensah',phone:'Demo contact',service:'Z202',staff:'Kajal',date,time:'11:00',status:'Confirmed',price:350,notes:'Demo client.',paid:false},
 {id:'ZZ-1004',name:'Ama Boateng',phone:'Demo contact',service:'Z501',staff:'Beauty therapist',date,time:'13:30',status:'Confirmed',price:400,notes:'Demo client.',paid:false},
 {id:'ZZ-1005',name:'Sneha Patel',phone:'Demo contact',service:'Z104',staff:'Kajal',date,time:'15:00',status:'Requested',price:150,notes:'Demo client.',paid:false},
 {id:'ZZ-1006',name:'Efua Osei',phone:'Demo contact',service:'Z307',staff:'Beauty therapist',date,time:'16:30',status:'Confirmed',price:350,notes:'Demo client.',paid:false},...around(date)],
 clients:PEOPLE.map((name,i)=>({id:'C'+(i+1),name,phone:'Demo contact',note:['Prefers morning appointments.','Neutral nail colours.','Regular hair care.','Weekend preferences.','Short cut and tidy finish.','Occasion styling.'][i%6]})),
 inventory:[{id:'I1',name:"L'Oréal shampoo",category:'Hair care',stock:12,threshold:5,cost:85},{id:'I2',name:'Hair colour tubes',category:'Colour',stock:4,threshold:5,cost:120},{id:'I3',name:'Gel polish · Soft rose',category:'Nails',stock:8,threshold:3,cost:65},{id:'I4',name:'Wax beads & threading cotton',category:'Hair removal',stock:3,threshold:4,cost:150},{id:'I5',name:'Lotus facial kit',category:'Skin care',stock:9,threshold:3,cost:95}],settings:{salon:'Zen-Z Salon for Him & Her',currency:'GHS',reminders:false},activity:[]};}
export function load(){try{let d=JSON.parse(localStorage.getItem(key));if(d&&Array.isArray(d.appointments)&&Array.isArray(d.clients)&&Array.isArray(d.inventory))return d;}catch{}return seed();}
export function save(d){try{localStorage.setItem(key,JSON.stringify(d));window.dispatchEvent(new Event('zenz-update'));return true;}catch{throw new Error('Browser storage is unavailable. Enable local storage to save this demo.');}}
export function reset(){save(seed());resetExtras();}
const digits=v=>String(v||'').replace(/\D/g,'');
const missing=v=>!v||/^(not provided|demo contact)$/i.test(String(v).trim());
/** Add a client to the book, or update the matching one. Matches phone first, then email, then name. Mutates d. */
export function upsertClient(d,{name,phone='',email='',note=''}){name=String(name||'').trim();if(!name)return null;const p=digits(phone),e=String(email||'').trim().toLowerCase();let c=(p.length>=9&&d.clients.find(x=>digits(x.phone).endsWith(p.slice(-9))))||(e&&d.clients.find(x=>String(x.email||'').toLowerCase()===e))||d.clients.find(x=>x.name.toLowerCase()===name.toLowerCase());if(c){if(p&&missing(c.phone))c.phone=String(phone).trim();if(e&&!c.email)c.email=e;if(note&&!c.note)c.note=note;return c;}c={id:'C'+Date.now()+Math.floor(Math.random()*100),name,phone:p?String(phone).trim():'Not provided',email:e,note};d.clients.push(c);return c;}
export function addBooking(a){const d=load();const s=services.find(x=>x.id===a.service);if(!s)throw new Error('Please select a service.');validateTime(a.date,a.time,s.minutes);const start=t=>Number(t.slice(0,2))*60+Number(t.slice(3));let staff=a.staff||'Kajal';if(d.appointments.some(x=>x.date===a.date&&x.staff===staff&&x.status!=='Cancelled'&&start(a.time)<start(x.time)+(services.find(s=>s.id===x.service)?.minutes||60)&&start(a.time)+s.minutes>start(x.time)))throw new Error('That time is already booked. Please choose another time or artist.');const entry={...a,staff,id:'ZZ-'+Date.now().toString().slice(-7),status:'Requested',price:s.price,paid:false};d.appointments.push(entry);upsertClient(d,{name:a.name,phone:a.phone,email:a.email,note:a.notes||''});save(d);return entry;}
