/* สมุดใจ — mood journal PWA. All data stays on this device (IndexedDB). */
'use strict';
{
const VER='1.0.5';
const NEWS={'1.0.5':'เตือนสำรองไฟล์สัปดาห์ละครั้ง ทุกวันศุกร์ 18:00','1.0.4':'ไฟล์สำรองเล็กลงมาก ย่อรูปตอนสำรอง เลือกขนาดรูปได้ เล็ก กลาง เต็ม','1.0.3':'เตือนสำรองไฟล์ทุกวันตอน 18:00 และปุ่มสำรองเฉพาะเรื่องใหม่ ไม่สำรองซ้ำ','1.0.2':'ครอปรูปได้ตอนเพิ่มรูป และแตะรูปในหน้าจดเพื่อครอปใหม่','1.0.1':'หลังอัปเดตจะขึ้นบอกว่าเป็นเวอร์ชันล่าสุดแล้ว และมีปุ่มตรวจหาเวอร์ชันใหม่ในเมนู อื่นๆ','1.0.0':'เวอร์ชันแรก: จดความรู้สึก แนบรูป สรุปสัปดาห์/เดือน/ปี และสำรองไฟล์'};

const ML=['เศร้ามาก','เศร้า','เฉยๆ','ดี','สุขมาก'];
const col=m=>`var(--m${m})`;
const TM=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const TMF=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const TD=['อา.','จ.','อ.','พ.','พฤ.','ศ.','ส.'];
const TDF=['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse=s=>{const[a,b='12:00']=s.split('T');const[y,m,d]=a.split('-').map(Number);const[h,mi]=b.split(':').map(Number);return new Date(y,m-1,d,h||0,mi||0)};
const thd=d=>`${d.getDate()} ${TM[d.getMonth()]} ${d.getFullYear()+543}`;
const hm=d=>`${pad(d.getHours())}:${pad(d.getMinutes())}`;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const face=m=>`<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="${col(m)}"/><circle cx="8.5" cy="10" r="1.3" fill="#2f2236"/><circle cx="15.5" cy="10" r="1.3" fill="#2f2236"/><path d="M7.5 15.5Q12 ${15.5+m*1.8} 16.5 15.5" stroke="#2f2236" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>`;
const clampM=v=>Math.max(-2,Math.min(2,Math.round(v)));
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const $=id=>document.getElementById(id);
const lsGet=k=>{try{return localStorage.getItem(k)}catch(_){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}};

/* ---------- storage (IndexedDB) ---------- */
const DB={
  db:null,
  open(){return new Promise((res,rej)=>{const r=indexedDB.open('samudjai',1);r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore('entries',{keyPath:'id'});db.createObjectStore('meta')};r.onsuccess=()=>{this.db=r.result;res()};r.onerror=()=>rej(r.error)})},
  tx(store,mode,fn){return new Promise((res,rej)=>{const t=this.db.transaction(store,mode),s=t.objectStore(store);const out=fn(s);t.oncomplete=()=>res(out&&out.result);t.onerror=()=>rej(t.error)})},
  all(){return this.tx('entries','readonly',s=>s.getAll())},
  put(e){return this.tx('entries','readwrite',s=>{s.put(e)})},
  putMany(a){return this.tx('entries','readwrite',s=>{a.forEach(e=>s.put(e))})},
  del(id){return this.tx('entries','readwrite',s=>{s.delete(id)})},
  getMeta(k){return this.tx('meta','readonly',s=>s.get(k))},
  setMeta(k,v){return this.tx('meta','readwrite',s=>{v==null?s.delete(k):s.put(v,k)})}
};

let E=[];
let TODAY=new Date();
const sorted=()=>E.slice().sort((a,b)=>a.d<b.d?1:-1);
const inRange=(a,b)=>E.filter(e=>{const d=parse(e.d);return d>=a&&d<b}).sort((x,y)=>x.d<y.d?-1:1);
const avg=a=>a.reduce((s,e)=>s+e.m,0)/a.length;
const keyEv=(a,n=4)=>a.slice().sort((x,y)=>Math.abs(y.m)-Math.abs(x.m)||(x.d<y.d?1:-1)).slice(0,n);
const byDay=()=>{const m={};for(const e of E){const k=e.d.slice(0,10);(m[k]||(m[k]=[])).push(e)}return m};

/* ---------- home: calendar ---------- */
let hOff=0,sel=ymd(TODAY),yearMode=false;
const monthOf=off=>new Date(TODAY.getFullYear(),TODAY.getMonth()+off,1);
const offOf=d=>(d.getFullYear()-TODAY.getFullYear())*12+d.getMonth()-TODAY.getMonth();
const thumbs=e=>e.p&&e.p.length?`<div class="thumbs">${e.p.slice(0,3).map((src,i)=>`<img src="${esc(src)}" data-ph="${esc(e.id)}:${i}" alt="">`).join('')}${e.p.length>3?`<span>+${e.p.length-3}</span>`:''}</div>`:'';
const entHTML=e=>`<div class="ent" data-id="${esc(e.id)}"><div class="time">${hm(parse(e.d))}</div>${face(e.m)}<div><h3>${esc(e.t)}</h3>${e.s?`<p>${esc(e.s)}</p>`:''}${thumbs(e)}</div></div>`;

function renderYear(BD){
  const y=monthOf(hOff).getFullYear();
  $('hLbl').textContent=`ปี ${y+543}`;
  let h='';
  for(let i=0;i<12;i++){const a=new Date(y,i,1),n=new Date(y,i+1,0).getDate();
    let cells='<i class="x"></i>'.repeat((a.getDay()+6)%7);
    for(let d=1;d<=n;d++){const day=BD[ymd(new Date(y,i,d))];cells+=day?`<i style="background:${col(clampM(avg(day)))}"></i>`:'<i></i>'}
    h+=`<button class="ym ${y===TODAY.getFullYear()&&i===TODAY.getMonth()?'cur':''}" data-ym="${i}" data-yy="${y}"><b>${TM[i]}</b><div class="mini">${cells}</div></button>`}
  $('ycal').innerHTML=h;tally('hTally','hCount',inRange(new Date(y,0,1),new Date(y+1,0,1)));
}
function renderList(){
  $('todayLbl').textContent=`วัน${TDF[TODAY.getDay()]} ${thd(TODAY)}`;
  $('hcal').hidden=yearMode;$('ycal').hidden=!yearMode;$('list').hidden=yearMode;
  document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',(b.dataset.mode==='y')===yearMode));
  const BD=byDay();
  if(yearMode){renderYear(BD);return}
  const a=monthOf(hOff),b=new Date(a.getFullYear(),a.getMonth()+1,1);
  $('hLbl').textContent=`${TMF[a.getMonth()]} ${a.getFullYear()+543}`;
  let c=['จ','อ','พ','พฤ','ศ','ส','อา'].map(d=>`<span class="w">${d}</span>`).join('')+'<span class="hd blank"></span>'.repeat((a.getDay()+6)%7);
  const tk=ymd(TODAY);
  for(let d=1;d<=new Date(b-1).getDate();d++){const k=ymd(new Date(a.getFullYear(),a.getMonth(),d)),day=BD[k]||[];
    const cc=day.length?col(clampM(avg(day))):'';
    c+=`<button class="hd ${day.length?'has':''} ${k===tk?'today':''} ${k===sel?'sel':''}" data-day="${k}" ${cc?`style="--c:${cc}"`:''}><b>${d}</b><span class="dots">${day.slice(0,6).map(e=>`<i style="background:${col(e.m)}"></i>`).join('')}</span></button>`}
  $('hcal').innerHTML=c;tally('hTally','hCount',inRange(a,b));
  const list=(BD[sel]||[]).slice().sort((x,y)=>x.d<y.d?1:-1),sd=parse(sel);
  const diff=Math.round((new Date(TODAY.getFullYear(),TODAY.getMonth(),TODAY.getDate())-sd)/864e5);
  const dn=diff===0?'วันนี้':diff===1?'เมื่อวาน':'วัน'+TDF[sd.getDay()];
  $('list').innerHTML=`<div class="day"><span><b>${dn}</b> ${thd(sd)}</span><span>${list.length?list.length+' เรื่อง':''}</span></div>`+
    (list.length?list.map(entHTML).join(''):`<div class="empty">${E.length?'ยังไม่มีบันทึกวันนี้':'ยังไม่มีบันทึกเลย'} กด + เพื่อจดได้เลย</div>`);
}

/* ---------- entry form ---------- */
let cur={id:null,m:null,p:[]},curScr='list',draft=null,delArmed=false;
$('moods').innerHTML=[-2,-1,0,1,2].map(m=>`<button class="mood" data-m="${m}">${face(m)}${ML[m+2]}</button>`).join('');
$('when').innerHTML=[['ตอนนี้',0],['เมื่อวาน',1],['สัปดาห์ก่อน',7]].map(q=>`<button class="chip" data-back="${q[1]}">${q[0]}</button>`).join('');
function renderPhotos(){$('fPhotos').innerHTML=cur.p.map((src,i)=>`<div class="ph"><img src="${esc(src)}" data-crop="${i}" alt=""><button data-rmph="${i}" aria-label="ลบรูป">×</button></div>`).join('')+`<button class="addph" id="addph"><b>+</b>เพิ่มรูป</button>`}
/* photos: load scaled, crop, store as ~1280px JPEG */
function loadScaled(srcOrFile,max){return new Promise(res=>{const isFile=typeof srcOrFile!=='string',url=isFile?URL.createObjectURL(srcOrFile):srcOrFile,im=new Image();
  im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);if(isFile)URL.revokeObjectURL(url);res(c.toDataURL('image/jpeg',.88))};
  im.onerror=()=>{if(isFile)URL.revokeObjectURL(url);res(null)};im.src=url})}
function cropImage(src){return new Promise(done=>{
  const R=[['อิสระ',0],['1:1',1],['4:3',4/3],['3:4',3/4]];
  const ov=document.createElement('div');ov.className='crop';
  ov.innerHTML=`<div class="cbar"><button class="ghost" data-c="cancel">ยกเลิก</button><b>ครอปรูป</b><button class="cok" data-c="ok">ใช้รูปนี้</button></div>
    <div class="stage"><img alt=""><div class="cbox"><span class="g1"></span><span class="g2"></span><i data-k="nw"></i><i data-k="ne"></i><i data-k="sw"></i><i data-k="se"></i></div></div>
    <div class="ctools">${R.map((x,i)=>`<button class="chip ${i?'':'on'}" data-r="${i}">${x[0]}</button>`).join('')}<button class="chip" data-c="rot">หมุน ↻</button><button class="chip" data-c="full">ไม่ครอป</button></div>`;
  $('app').appendChild(ov);
  const stage=ov.querySelector('.stage'),img=ov.querySelector('img'),box=ov.querySelector('.cbox');
  let ratio=0,k=1,dw=0,dh=0,ox=0,oy=0,rect={x:0,y:0,w:0,h:0},drag=null;
  const draw=()=>{box.style.left=ox+rect.x+'px';box.style.top=oy+rect.y+'px';box.style.width=rect.w+'px';box.style.height=rect.h+'px'};
  const setRatio=r=>{ratio=r;if(!r){rect={x:0,y:0,w:dw,h:dh}}else{let w=dw,h=w/r;if(h>dh){h=dh;w=h*r}rect={x:(dw-w)/2,y:(dh-h)/2,w,h}}draw()};
  const layout=()=>{const sw=stage.clientWidth,sh=stage.clientHeight;k=Math.min(sw/img.naturalWidth,sh/img.naturalHeight);dw=img.naturalWidth*k;dh=img.naturalHeight*k;ox=(sw-dw)/2;oy=(sh-dh)/2;
    Object.assign(img.style,{left:ox+'px',top:oy+'px',width:dw+'px',height:dh+'px'});setRatio(ratio)};
  img.onload=layout;img.src=src;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  box.addEventListener('pointerdown',e=>{e.preventDefault();drag={k:e.target.dataset.k||'move',px:e.clientX,py:e.clientY,r:Object.assign({},rect)};box.setPointerCapture(e.pointerId)});
  box.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.px,dy=e.clientY-drag.py,r=drag.r,K=drag.k;
    if(K==='move'){rect.x=clamp(r.x+dx,0,dw-r.w);rect.y=clamp(r.y+dy,0,dh-r.h);draw();return}
    const ax=K.includes('w')?r.x+r.w:r.x,ay=K.includes('n')?r.y+r.h:r.y;
    const px=clamp((K.includes('w')?r.x:r.x+r.w)+dx,0,dw),py=clamp((K.includes('n')?r.y:r.y+r.h)+dy,0,dh);
    let w=Math.max(40,Math.abs(px-ax)),h=Math.max(40,Math.abs(py-ay));
    if(ratio){if(w/h>ratio)w=h*ratio;else h=w/ratio}
    const W=K.includes('w')?ax:dw-ax,H=K.includes('n')?ay:dh-ay;if(w>W){w=W;if(ratio)h=w/ratio}if(h>H){h=H;if(ratio)w=h*ratio}
    rect={x:K.includes('w')?ax-w:ax,y:K.includes('n')?ay-h:ay,w,h};draw()});
  const end=()=>{drag=null};box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);
  const out=(sx,sy,sw,sh)=>{const s=Math.min(1,1280/Math.max(sw,sh)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(sw*s));c.height=Math.max(1,Math.round(sh*s));c.getContext('2d').drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.8)};
  const finish=v=>{ro.disconnect();ov.remove();done(v)};
  const ro=new ResizeObserver(()=>{if(img.naturalWidth)layout()});ro.observe(stage);
  ov.addEventListener('click',e=>{const t=e.target.closest('[data-c],[data-r]');if(!t)return;e.stopPropagation();
    if(t.dataset.r!==undefined){ov.querySelectorAll('[data-r]').forEach(b=>b.classList.toggle('on',b===t));setRatio(R[+t.dataset.r][1]);return}
    const c=t.dataset.c;
    if(c==='cancel')finish(null);
    else if(c==='full')finish(out(0,0,img.naturalWidth,img.naturalHeight));
    else if(c==='ok')finish(out(rect.x/k,rect.y/k,rect.w/k,rect.h/k));
    else if(c==='rot'){const cv=document.createElement('canvas');cv.width=img.naturalHeight;cv.height=img.naturalWidth;const g=cv.getContext('2d');g.translate(cv.width,0);g.rotate(Math.PI/2);g.drawImage(img,0,0);img.src=cv.toDataURL('image/jpeg',.9)}
  });
})}
$('f-file').addEventListener('change',async ev=>{const fs=[...ev.target.files];ev.target.value='';if(!fs.length)return;
  for(const f of fs){const src=await loadScaled(f,2400);if(!src){toast('เปิดรูปนี้ไม่ได้');continue}const d=await cropImage(src);if(d){cur.p.push(d);renderPhotos();saveDraftSoon()}}});
function setMood(m){cur.m=m;document.querySelectorAll('.mood').forEach(b=>b.classList.toggle('on',+b.dataset.m===m))}
function clearChips(){document.querySelectorAll('#when .chip').forEach(c=>c.classList.remove('on'))}
function setBack(n){const d=new Date();d.setDate(d.getDate()-n);$('f-date').value=ymd(d);if(n===0)$('f-time').value=hm(new Date());
  document.querySelectorAll('#when .chip').forEach(c=>c.classList.toggle('on',+c.dataset.back===n))}
function formState(){return{id:cur.id,m:cur.m,t:$('f-title').value,s:$('f-story').value,p:cur.p.slice(),dt:$('f-date').value,tm:$('f-time').value}}
function formEmpty(){return cur.m===null&&!$('f-title').value.trim()&&!$('f-story').value.trim()&&!cur.p.length}
let dTimer;
function saveDraftSoon(){clearTimeout(dTimer);dTimer=setTimeout(flushDraft,400)}
function flushDraft(){clearTimeout(dTimer);if(curScr!=='new')return;if(formEmpty()&&cur.id===null){draft=null}else draft=formState();DB.setMeta('draft',draft).catch(()=>{})}
function fillForm(st,isEdit){cur.id=st.id;cur.p=(st.p||[]).slice();renderPhotos();setMood(st.m);$('f-title').value=st.t||'';$('f-story').value=st.s||'';
  $('f-date').value=st.dt;$('f-time').value=st.tm;clearChips();$('formTitle').textContent=isEdit?'แก้บันทึก':'บันทึกใหม่';$('del').hidden=!isEdit;armDel(false)}
function openForm(e){
  const id=e?e.id:null;
  if(draft&&draft.id===id){fillForm(draft,!!id);show('new');return}
  if(e){const[a,b]=e.d.split('T');fillForm({id:e.id,m:e.m,t:e.t,s:e.s,p:e.p,dt:a,tm:b},true)}
  else{fillForm({id:null,m:null,t:'',s:'',p:[],dt:'',tm:''},false);setBack(0)}
  show('new');
}
['f-title','f-story'].forEach(id=>$(id).addEventListener('input',saveDraftSoon));
['f-date','f-time'].forEach(id=>$(id).addEventListener('input',()=>{clearChips();saveDraftSoon()}));
async function save(){
  if(cur.m===null){toast('เลือกหน้าความรู้สึกก่อนนะ');return}
  if(!$('f-date').value){toast('ใส่วันที่ก่อนนะ');return}
  const t=$('f-title').value.trim()||ML[cur.m+2],d=`${$('f-date').value}T${$('f-time').value||'12:00'}`,now=Date.now();
  let e;
  if(cur.id){e=E.find(x=>x.id===cur.id);if(!e){e={id:cur.id,c:now};E.push(e)}Object.assign(e,{t,d,m:cur.m,s:$('f-story').value,p:cur.p.slice(),u:now})}
  else{e={id:newId(),t,d,m:cur.m,s:$('f-story').value,p:cur.p.slice(),c:now,u:now};E.push(e)}
  try{await DB.put(e)}catch(err){toast('บันทึกไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม');return}
  const wasEdit=!!cur.id;
  draft=null;DB.setMeta('draft',null).catch(()=>{});curScr='saved';
  const nd=parse(d);sel=ymd(nd);hOff=offOf(nd);yearMode=false;
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  renderAll();show('list');toast(wasEdit?'แก้แล้ว':'บันทึกแล้ว');
}
function armDel(on){delArmed=on;const b=$('del');b.classList.toggle('sure',on);b.textContent=on?'แตะอีกครั้งเพื่อยืนยันลบ':'ลบบันทึกนี้'}
async function del(){
  if(!delArmed){armDel(true);return}
  const id=cur.id;E=E.filter(x=>x.id!==id);await DB.del(id).catch(()=>{});
  draft=null;DB.setMeta('draft',null).catch(()=>{});curScr='saved';renderAll();show('list');toast('ลบแล้ว');
}

/* ---------- summaries ---------- */
let wOff=0,mOff=0,sumYear=false,wData=[],mData=[];
const weekStart=o=>{const d=new Date(TODAY.getFullYear(),TODAY.getMonth(),TODAY.getDate());d.setDate(d.getDate()-((d.getDay()+6)%7)+o*7);return d};
function tally(id,cid,a){
  const n=[-2,-1,0,1,2].map(m=>a.filter(e=>e.m===m).length);
  $(id).innerHTML=a.length?n.map((c,i)=>c?`<span style="flex:${c};background:${col(i-2)}"></span>`:'').join(''):'<span style="flex:1;background:var(--line)"></span>';
  $(cid).textContent=a.length?`${a.length} บันทึก · สุข ${n[3]+n[4]} · เฉยๆ ${n[2]} · เศร้า ${n[0]+n[1]}`:'ยังไม่มีบันทึก';
}
function keyList(id,a,n=4){$(id).innerHTML=keyEv(a,n).map(e=>{const d=parse(e.d);return`<li>${face(e.m)}<div>${esc(e.t)}<small>วัน${TDF[d.getDay()]} ${thd(d)} · ${hm(d)}</small></div></li>`}).join('')||'<li><span></span><div class="sub">ยังไม่มีบันทึก</div></li>'}
function headline(a){if(!a.length)return'ยังไม่มีบันทึก';const v=avg(a);return v>=0.8?'ส่วนใหญ่สุขใจ':v>=0.2?'ค่อนข้างดี':v>-0.2?'ขึ้นๆ ลงๆ':v>-0.8?'ค่อนข้างหนัก':'ช่วงที่เศร้า'}
function renderWeek(){
  const a=weekStart(wOff),b=new Date(a);b.setDate(b.getDate()+7);const e2=new Date(b);e2.setDate(e2.getDate()-1);
  $('wLbl').textContent=`${a.getDate()} ${TM[a.getMonth()]} – ${e2.getDate()} ${TM[e2.getMonth()]} ${e2.getFullYear()+543}`;
  wData=inRange(a,b);$('wHead').textContent=headline(wData);
  tally('wTally','wCount',wData);keyList('wKey',wData);drawWeek();$('out-week').hidden=true;
}
const wfig=$('wfig');
function drawWeek(){
  const W=wfig.clientWidth,H=wfig.clientHeight;if(!W)return;
  const L=8,R=8,T=14,B=26,cw=(W-L-R)/7,y=m=>T+(2-m)/4*(H-T-B);
  const a=weekStart(wOff);let s='',dots='';const pts=[];
  for(let m=-2;m<=2;m++)s+=`<line x1="${L}" x2="${W-R}" y1="${y(m)}" y2="${y(m)}" stroke="var(--line)" ${m?'stroke-dasharray="2 4"':''}/>`;
  for(let i=0;i<7;i++){const d=new Date(a);d.setDate(d.getDate()+i);const k=ymd(d),x=L+cw*(i+.5);
    const day=wData.filter(e=>e.d.startsWith(k));
    s+=`<text x="${x}" y="${H-6}" text-anchor="middle" font-size="13" fill="var(--soft)" font-family="Mitr,sans-serif">${TD[d.getDay()]}</text>`;
    if(day.length)pts.push([x,y(avg(day))]);
    const step=Math.min(12,(cw-14)/Math.max(1,day.length-1));
    day.forEach((e,j)=>{dots+=`<circle cx="${x+(j-(day.length-1)/2)*step}" cy="${y(e.m)}" r="7" fill="${col(e.m)}" stroke="var(--card)" stroke-width="2"/>`});
  }
  if(pts.length>1)s+=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="var(--plum)" stroke-width="2.5" stroke-linejoin="round" opacity=".8"/>`;
  wfig.innerHTML=`<svg>${s}${dots}</svg>`;
}
const wro=new ResizeObserver(drawWeek);wro.observe(wfig);

function renderSumYear(){
  const y=monthOf(mOff).getFullYear();
  $('mLbl').textContent=`ปี ${y+543}`;
  mData=inRange(new Date(y,0,1),new Date(y+1,0,1));$('mHead').textContent=headline(mData);
  const ms=TM.map((_,i)=>{const a=mData.filter(e=>parse(e.d).getMonth()===i);return a.length?avg(a):null});
  const has=ms.map((v,i)=>[v,i]).filter(x=>x[0]!==null);
  if(has.length){const best=has.reduce((p,c)=>c[0]>p[0]?c:p),worst=has.reduce((p,c)=>c[0]<p[0]?c:p);$('yBest').textContent=`สุขที่สุด ${TMF[best[1]]} · หนักที่สุด ${TMF[worst[1]]}`}else $('yBest').textContent='ยังไม่มีบันทึก';
  const mx=Math.max(.5,...has.map(x=>Math.abs(x[0])));
  $('ybars').innerHTML=ms.map((v,i)=>{const h=v===null?0:Math.max(6,Math.abs(v)/mx*95),c=v===null?'':col(clampM(v*1.5));
    return`<div class="yb" data-yb="${i}"><div class="up">${v>0?`<i style="height:${h}%;background:${c}"></i>`:''}</div><div class="dn">${v!==null&&v<=0?`<i style="height:${h}%;background:${c}"></i>`:''}</div><small>${TM[i].replace(/\./g,'')}</small></div>`}).join('');
  tally('mTally','mCount',mData);keyList('mKey',mData,6);$('out-month').hidden=true;
}
function renderMonth(){
  $('ycard').hidden=!sumYear;$('mcard').hidden=sumYear;
  $('sumTitle').textContent=sumYear?'สรุปปี':'สรุปเดือน';$('mKeyH').textContent=sumYear?'เรื่องสำคัญของปี':'เรื่องสำคัญของเดือน';
  $('mCopy').textContent=sumYear?'คัดลอกปีนี้ ไปให้ AI สรุป':'คัดลอกเดือนนี้ ไปให้ AI สรุป';
  document.querySelectorAll('[data-sum]').forEach(b=>b.classList.toggle('on',(b.dataset.sum==='y')===sumYear));
  if(sumYear){renderSumYear();return}
  const a=monthOf(mOff),b=new Date(a.getFullYear(),a.getMonth()+1,1);
  $('mLbl').textContent=`${TMF[a.getMonth()]} ${a.getFullYear()+543}`;
  mData=inRange(a,b);$('mHead').textContent=headline(mData);
  const BD={};for(const e of mData)(BD[e.d.slice(0,10)]||(BD[e.d.slice(0,10)]=[])).push(e);
  let h=['จ','อ','พ','พฤ','ศ','ส','อา'].map(d=>`<i>${d}</i>`).join('')+'<span style="visibility:hidden"></span>'.repeat((a.getDay()+6)%7);
  for(let d=1;d<=new Date(b-1).getDate();d++){const k=ymd(new Date(a.getFullYear(),a.getMonth(),d)),day=BD[k];
    h+=`<span class="${day?'has':''} ${k===ymd(TODAY)?'today':''}" ${day?`style="--c:${col(clampM(avg(day)))}"`:''}>${d}</span>`}
  $('cal').innerHTML=h;tally('mTally','mCount',mData);keyList('mKey',mData);$('out-month').hidden=true;
}
$('lg').innerHTML=[-2,-1,0,1,2].map(m=>`<em style="background:${col(m)}"></em>`).join('');

function asText(kind){
  const a=kind==='week'?wData:mData,lbl=kind==='week'?$('wLbl').textContent:$('mLbl').textContent;
  let t=`บันทึกความรู้สึก ${lbl} (${a.length} บันทึก)\nช่วยสรุปว่าช่วงนี้อารมณ์เป็นอย่างไร มีเรื่องอะไรสำคัญ และมีอะไรที่ควรสังเกต\n`;
  for(const e of a){const d=parse(e.d);t+=`\n[วัน${TDF[d.getDay()]} ${thd(d)} ${hm(d)}] ${e.t} · รู้สึก: ${ML[e.m+2]}${e.s?'\n'+e.s:''}${e.p&&e.p.length?`\n(แนบรูป ${e.p.length} รูป)`:''}\n`}
  return t;
}
async function copyText(t){
  try{await navigator.clipboard.writeText(t);return true}catch(_){}
  try{const ta=document.createElement('textarea');ta.value=t;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.focus();ta.select();const ok=document.execCommand('copy');ta.remove();return ok}catch(_){return false}
}
document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{
  const k=b.dataset.copy,t=asText(k),o=$('out-'+k);o.textContent=t;o.hidden=false;
  toast(await copyText(t)?'คัดลอกแล้ว ไปวางในแอป AI ได้เลย':'คัดลอกไม่ได้ กดค้างที่ข้อความด้านล่างเพื่อคัดลอกเอง');
});

/* ---------- backup / import ---------- */
let bkMap={};
const pending=()=>E.filter(e=>bkMap[e.id]===undefined||(e.u||0)>bkMap[e.id]);
function markBacked(list){for(const e of list)bkMap[e.id]=e.u||0;DB.setMeta('bkmap',bkMap).catch(()=>{});lsSet('lastBackup',new Date().toISOString());bkInfo();remindCheck()}
function bkInfo(){
  const pn=pending().length,nb=$('bkNew');nb.disabled=!pn;nb.textContent=pn?`สำรองเรื่องใหม่ (${pn} เรื่อง)`:'สำรองครบแล้ว ไม่มีเรื่องใหม่';nb.style.opacity=pn?1:.5;
  const n=E.reduce((s,e)=>s+(e.p?e.p.length:0),0),last=lsGet('lastBackup');
  const days=last?Math.floor((Date.now()-new Date(last))/864e5):null;
  $('bkInfo').textContent=`${E.length} บันทึก · รูป ${n} รูป · สำรองล่าสุด: ${last?thd(new Date(last))+(days>0?` (${days} วันก่อน)`:' (วันนี้)'):'ยังไม่เคยสำรอง'}`;
  $('bkCard').classList.toggle('warn',pn>0);
  $('verLbl').textContent=`สมุดใจ เวอร์ชัน ${VER}`;
}
async function saveFile(blob,name,type){
  const file=new File([blob],name,{type});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file]});return true}catch(err){if(err&&err.name==='AbortError')return false}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);return true;
}
const stamp=()=>{const d=new Date();return`${ymd(d)}-${pad(d.getHours())}${pad(d.getMinutes())}`};
/* photo size inside backup files: re-encode smaller so files stay light */
const SZ={s:{max:800,q:.6,lbl:'เล็ก: ด้านยาว 800 จุด ไฟล์เล็กที่สุด ดูในมือถือยังชัด'},m:{max:1080,q:.7,lbl:'กลาง: ด้านยาว 1,080 จุด'},f:{max:0,q:0,lbl:'เต็ม: เท่ารูปในแอป ไฟล์ใหญ่ที่สุด'}};
let bkSz=SZ[lsGet('bkSize')]?lsGet('bkSize'):'s';
function renderSz(){document.querySelectorAll('[data-sz]').forEach(b=>b.classList.toggle('on',b.dataset.sz===bkSz));$('bkSzInfo').textContent=SZ[bkSz].lbl}
$('bkSize').addEventListener('click',e=>{const b=e.target.closest('[data-sz]');if(!b)return;e.stopPropagation();bkSz=b.dataset.sz;lsSet('bkSize',bkSz);renderSz()});
renderSz();
function smallPhoto(d){const o=SZ[bkSz];if(!o.max)return Promise.resolve(d);return new Promise(res=>{const im=new Image();
  im.onload=()=>{const k=Math.min(1,o.max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);const n=c.toDataURL('image/jpeg',o.q);res(n.length<d.length?n:d)};
  im.onerror=()=>res(d);im.src=d})}
async function smallList(list){const out=[];for(const e of list){const c=Object.assign({},e);c.p=[];for(const d of e.p||[])c.p.push(await smallPhoto(d));out.push(c)}return out}
const kb=b=>b>=1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB';
async function exportZip(onlyNew){
  if(typeof JSZip==='undefined'){toast('สำรองแบบ .zip ไม่ได้ ลองแบบ .json แทน');return}
  const list=onlyNew?pending():E.slice();
  if(!list.length){toast('สำรองครบแล้ว ไม่มีเรื่องใหม่');return}
  toast('กำลังเตรียมไฟล์…');
  const zip=new JSZip(),small=await smallList(list);
  const out=small.map(e=>{const c=Object.assign({},e);c.p=(e.p||[]).map((d,i)=>{const name=`photos/${e.id}-${i+1}.jpg`;zip.file(name,d.slice(d.indexOf(',')+1),{base64:true});return name});return c});
  zip.file('data.json',JSON.stringify({app:'samudjai',version:VER,exported:new Date().toISOString(),kind:onlyNew?'new':'all',entries:out}));
  const blob=await zip.generateAsync({type:'blob',compression:'STORE'});
  if(await saveFile(blob,`samudjai-${onlyNew?'new':'all'}-${stamp()}.zip`,'application/zip')){markBacked(list);toast(`สำรองแล้ว ${list.length} เรื่อง · ไฟล์ ${kb(blob.size)}`)}
}
async function exportJson(){
  toast('กำลังเตรียมไฟล์…');
  const blob=new Blob([JSON.stringify({app:'samudjai',version:VER,exported:new Date().toISOString(),entries:await smallList(E)})],{type:'application/json'});
  if(await saveFile(blob,`samudjai-all-${stamp()}.json`,'application/json')){markBacked(E.slice());toast(`สำรองแล้ว ${E.length} เรื่อง · ไฟล์ ${kb(blob.size)}`)}
}
const validEntry=e=>e&&typeof e.id==='string'&&typeof e.d==='string'&&/^\d{4}-\d{2}-\d{2}/.test(e.d)&&Number.isInteger(e.m)&&e.m>=-2&&e.m<=2;
async function importFile(file){
  toast('กำลังนำเข้า…');
  let data;
  try{
    if(/\.zip$/i.test(file.name)||file.type.includes('zip')){
      const zip=await JSZip.loadAsync(file),j=zip.file('data.json');if(!j)throw 0;
      data=JSON.parse(await j.async('string'));
      for(const e of data.entries||[])e.p=await Promise.all((e.p||[]).map(async p=>{if(String(p).startsWith('data:'))return p;const f=zip.file(p);return f?'data:image/jpeg;base64,'+await f.async('base64'):null})).then(a=>a.filter(Boolean));
    }else data=JSON.parse(await file.text());
  }catch(_){toast('ไฟล์นี้เปิดไม่ได้ ใช้ไฟล์สำรองจากสมุดใจนะ');return}
  const inc=(data&&Array.isArray(data.entries)?data.entries:[]).filter(validEntry);
  if(!inc.length){toast('ไม่พบบันทึกในไฟล์นี้');return}
  const map=new Map(E.map(e=>[e.id,e]));const put=[];let added=0,updated=0;
  for(const e of inc){const x={id:e.id,d:e.d,t:String(e.t||ML[e.m+2]),m:e.m,s:String(e.s||''),p:Array.isArray(e.p)?e.p.filter(p=>typeof p==='string'&&p.startsWith('data:image/')):[],c:e.c||0,u:e.u||0};
    const old=map.get(e.id);
    if(!old){map.set(x.id,x);put.push(x);added++}
    else if((x.u||0)>(old.u||0)){map.set(x.id,x);put.push(x);updated++}}
  try{await DB.putMany(put)}catch(_){toast('นำเข้าไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม');return}
  E=[...map.values()];for(const x of put)bkMap[x.id]=x.u||0;DB.setMeta('bkmap',bkMap).catch(()=>{});renderAll();bkInfo();
  toast(added||updated?`นำเข้าแล้ว เพิ่มใหม่ ${added} เรื่อง${updated?` อัปเดต ${updated} เรื่อง`:''}`:'ทุกเรื่องในไฟล์มีอยู่แล้ว ไม่มีอะไรซ้ำ');
}
$('bkNew').onclick=()=>exportZip(true).catch(()=>toast('สำรองไม่สำเร็จ ลองอีกครั้ง'));
$('bkZip').onclick=()=>exportZip(false).catch(()=>toast('สำรองไม่สำเร็จ ลองอีกครั้ง'));
$('bkJson').onclick=()=>exportJson().catch(()=>toast('สำรองไม่สำเร็จ ลองอีกครั้ง'));
$('imBtn').onclick=()=>$('imFile').click();
$('imFile').addEventListener('change',ev=>{const f=ev.target.files[0];ev.target.value='';if(f)importFile(f)});

/* ---------- navigation ---------- */
const SCR=['list','new','week','month','more'];
function show(v){
  if(curScr==='new'&&v!=='new'){flushDraft();if(draft)toast('เก็บที่พิมพ์ไว้ให้แล้ว กด + เพื่อพิมพ์ต่อ')}
  curScr=v;
  const fab=$('fab');fab.textContent=v==='new'?'บันทึก':'+';fab.classList.toggle('fsave',v==='new');fab.setAttribute('aria-label',v==='new'?'บันทึก':'บันทึกใหม่');
  SCR.forEach(s=>$('s-'+s).hidden=s!==v);
  document.querySelectorAll('.nav [data-go]').forEach(b=>b.classList.toggle('on',b.dataset.go===v));
  if(v==='week')drawWeek();
  if(v==='more')bkInfo();
  $('s-'+v).scrollTop=0;
}
document.addEventListener('click',ev=>{
  const T=ev.target;
  if(T.closest('#fab')){curScr==='new'?save():openForm(null);return}
  const g=T.closest('[data-go]');if(g){show(g.dataset.go);return}
  const pi=T.closest('[data-ph]');if(pi){const lb=document.createElement('div');lb.className='lb';lb.innerHTML=`<img src="${esc(pi.src)}" alt="">`;lb.onclick=()=>lb.remove();$('app').appendChild(lb);return}
  const cp=T.closest('[data-crop]');if(cp){const i=+cp.dataset.crop;cropImage(cur.p[i]).then(d=>{if(d){cur.p[i]=d;renderPhotos();saveDraftSoon()}});return}
  const rp=T.closest('[data-rmph]');if(rp){cur.p.splice(+rp.dataset.rmph,1);renderPhotos();saveDraftSoon();return}
  if(T.closest('#addph')){$('f-file').click();return}
  if(T.closest('#del')){del();return}
  const en=T.closest('.ent');if(en){const e=E.find(x=>x.id===en.dataset.id);if(e)openForm(e);return}
  const md=T.closest('.mood');if(md){setMood(+md.dataset.m);saveDraftSoon();return}
  const bk=T.closest('[data-back]');if(bk){setBack(+bk.dataset.back);saveDraftSoon();return}
  const w=T.closest('[data-w]');if(w){wOff+=+w.dataset.w;renderWeek();return}
  const dy=T.closest('[data-day]');if(dy){sel=dy.dataset.day;renderList();return}
  const hh=T.closest('[data-h]');if(hh){hOff+=(yearMode?12:1)*hh.dataset.h;renderList();return}
  const sg=T.closest('[data-mode]');if(sg){yearMode=sg.dataset.mode==='y';renderList();return}
  const ym=T.closest('[data-ym]');if(ym){hOff=offOf(new Date(+ym.dataset.yy,+ym.dataset.ym,1));yearMode=false;renderList();return}
  const mo=T.closest('[data-mo]');if(mo){mOff+=(sumYear?12:1)*mo.dataset.mo;renderMonth();return}
  const su=T.closest('[data-sum]');if(su){sumYear=su.dataset.sum==='y';renderMonth();return}
  const yb=T.closest('[data-yb]');if(yb){mOff=offOf(new Date(monthOf(mOff).getFullYear(),+yb.dataset.yb,1));sumYear=false;renderMonth();return}
});
let tt;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),2600)}
function renderAll(){TODAY=new Date();renderList();renderWeek();renderMonth()}
document.addEventListener('visibilitychange',()=>{if(document.hidden){flushDraft();return}
  const was=ymd(TODAY);TODAY=new Date();if(ymd(TODAY)!==was){if(sel===was)sel=ymd(TODAY);renderAll()}});

/* ---------- app lock: no pinch/double-tap zoom, no long-press menu or selection ---------- */
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
let lastTap=0;document.addEventListener('touchend',e=>{const n=Date.now();if(n-lastTap<350&&!e.target.closest('input,textarea,pre'))e.preventDefault();lastTap=n},{passive:false});
document.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea,pre'))e.preventDefault()});
document.addEventListener('selectstart',e=>{if(!e.target.closest('input,textarea,pre'))e.preventDefault()});

/* ---------- version banners ---------- */
function banner(html,btn,onBtn){const b=$('banner');b.innerHTML=`<div>${html}</div>${btn?`<button id="bnBtn">${btn}</button>`:''}<button class="x" id="bnX" aria-label="ปิด">✕</button>`;b.hidden=false;
  $('bnX').onclick=()=>{b.hidden=true};if(btn)$('bnBtn').onclick=onBtn}
let swReg=null,offerUpdate=null;
$('chkUpd').onclick=async()=>{
  const b=$('chkUpd');b.disabled=true;b.textContent='กำลังตรวจ…';
  try{if(swReg){await swReg.update();await new Promise(r=>setTimeout(r,1500))}}catch(_){}
  b.disabled=false;b.textContent='ตรวจหาเวอร์ชันใหม่';
  const w=swReg&&(swReg.waiting||swReg.installing);
  if(w&&offerUpdate)offerUpdate(w);
  else banner(`เป็นเวอร์ชันล่าสุดแล้ว (เวอร์ชัน ${VER})`);
};
const lastVer=lsGet('ver');
if(lastVer&&lastVer!==VER)banner(`อัปเดตเป็นเวอร์ชันล่าสุดแล้ว (เวอร์ชัน ${VER})<small>${esc(NEWS[VER]||'')}</small>`);
lsSet('ver',VER);
if('serviceWorker' in navigator&&location.protocol!=='file:'){
  let reloading=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloading)return;reloading=true;location.reload()});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>{
    swReg=reg;
    const offer=w=>banner('มีเวอร์ชันใหม่<small>กดอัปเดตได้เลย ข้อมูลไม่หาย</small>','อัปเดต',()=>{flushDraft();w.postMessage('skip')});
    offerUpdate=offer;
    if(reg.waiting&&navigator.serviceWorker.controller)offer(reg.waiting);
    reg.addEventListener('updatefound',()=>{const w=reg.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)})});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)reg.update().catch(()=>{})});
  }).catch(()=>{});
}

/* ---------- weekly backup reminder: Friday 18:00 (shown inside the app) ---------- */
const REMIND_DAY=5,REMIND_H=18;let remindTimer;
function lastDue(now){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate(),REMIND_H,0,0);d.setDate(d.getDate()-((d.getDay()-REMIND_DAY+7)%7));if(d>now)d.setDate(d.getDate()-7);return d}
function remindCheck(){
  clearTimeout(remindTimer);
  const now=new Date(),due=lastDue(now),next=new Date(due);next.setDate(next.getDate()+7);
  remindTimer=setTimeout(remindCheck,Math.min(next-now+1000,2**31-1));
  const key=ymd(due),pl=pending(),pn=pl.length;
  if(!pl.some(e=>(e.u||0)<=due.getTime())||lsGet('remindOff')===key||!$('banner').hidden)return;
  banner(`ได้เวลาสำรองไฟล์ประจำสัปดาห์<small>มีเรื่องใหม่ ${pn} เรื่องที่ยังไม่ได้สำรอง</small>`,'สำรองเลย',()=>{$('banner').hidden=true;lsSet('remindOff',key);exportZip(true).catch(()=>toast('สำรองไม่สำเร็จ ลองอีกครั้ง'))});
  $('bnX').addEventListener('click',()=>lsSet('remindOff',key));
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)remindCheck()});

/* ---------- start ---------- */
(async()=>{
  try{await DB.open();E=(await DB.all())||[];draft=(await DB.getMeta('draft'))||null;bkMap=(await DB.getMeta('bkmap'))||{}}
  catch(_){toast('เปิดที่เก็บข้อมูลไม่ได้ ถ้าใช้โหมดส่วนตัวอยู่ ให้ปิดก่อน')}
  renderAll();setTimeout(remindCheck,1500);
})();
}
