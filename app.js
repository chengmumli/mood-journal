/* สมุดใจ — mood journal PWA. All data stays on this device (IndexedDB). */
'use strict';
{
const VER='1.4.0';
const NEWS={'1.4.0':'บันทึกผลตรวจสุขภาพ: จดค่าเลือด เช่น eGFR น้ำตาล ไต LDL ดูว่าขึ้นหรือลงจากครั้งก่อน ตั้งเกณฑ์เตือนเองได้ และใส่ชื่อได้ว่าเป็นผลของใคร (อยู่ในเมนู อื่นๆ)','1.3.0':'เลือกหน้าจอ สว่าง หรือ มืด ได้เอง หรือให้ตามเครื่อง (อยู่ในเมนู อื่นๆ)','1.2.0':'รายการเป้าหมายที่อยากทำให้สำเร็จ: แบ่งขั้นตอนย่อยแล้วติ๊กไปทีละขั้น ตั้งวันที่อยากทำให้ได้ ผูกบันทึกความรู้สึกกับเป้า และสรุปเป้าหมายในหน้าสรุป (อยู่ในเมนู อื่นๆ)','1.1.1':'แก้ข้อความในหน้าเป้าหมายอาหาร ให้แชร์แอปให้คนอื่นใช้ได้','1.1.0':'เมนูอาหารใหม่: จดมื้ออาหาร นับแคลและโปรตีนจากตารางอาหารไทยในแอป จดน้ำและน้ำหนัก ตั้งเป้าตามคู่มือ บอกความรู้สึกหลังกิน และสรุปการกินในหน้าสรุป','1.0.5':'เตือนสำรองไฟล์สัปดาห์ละครั้ง ทุกวันศุกร์ 18:00','1.0.4':'ไฟล์สำรองเล็กลงมาก ย่อรูปตอนสำรอง เลือกขนาดรูปได้ เล็ก กลาง เต็ม','1.0.3':'เตือนสำรองไฟล์ทุกวันตอน 18:00 และปุ่มสำรองเฉพาะเรื่องใหม่ ไม่สำรองซ้ำ','1.0.2':'ครอปรูปได้ตอนเพิ่มรูป และแตะรูปในหน้าจดเพื่อครอปใหม่','1.0.1':'หลังอัปเดตจะขึ้นบอกว่าเป็นเวอร์ชันล่าสุดแล้ว และมีปุ่มตรวจหาเวอร์ชันใหม่ในเมนู อื่นๆ','1.0.0':'เวอร์ชันแรก: จดความรู้สึก แนบรูป สรุปสัปดาห์/เดือน/ปี และสำรองไฟล์'};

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
  open(){return new Promise((res,rej)=>{const r=indexedDB.open('samudjai',4);r.onupgradeneeded=()=>{const db=r.result,has=n=>db.objectStoreNames.contains(n);
    if(!has('entries'))db.createObjectStore('entries',{keyPath:'id'});if(!has('meta'))db.createObjectStore('meta');
    if(!has('meals'))db.createObjectStore('meals',{keyPath:'id'});if(!has('days'))db.createObjectStore('days',{keyPath:'k'});if(!has('aims'))db.createObjectStore('aims',{keyPath:'id'});if(!has('labs'))db.createObjectStore('labs',{keyPath:'id'})};r.onsuccess=()=>{this.db=r.result;res()};r.onerror=()=>rej(r.error)})},
  tx(store,mode,fn){return new Promise((res,rej)=>{const t=this.db.transaction(store,mode),s=t.objectStore(store);const out=fn(s);t.oncomplete=()=>res(out&&out.result);t.onerror=()=>rej(t.error)})},
  all(){return this.tx('entries','readonly',s=>s.getAll())},
  put(e){return this.tx('entries','readwrite',s=>{s.put(e)})},
  putMany(a){return this.tx('entries','readwrite',s=>{a.forEach(e=>s.put(e))})},
  del(id){return this.tx('entries','readwrite',s=>{s.delete(id)})},
  allOf(st){return this.tx(st,'readonly',s=>s.getAll())},
  putIn(st,a){return this.tx(st,'readwrite',s=>{a.forEach(e=>s.put(e))})},
  delIn(st,id){return this.tx(st,'readwrite',s=>{s.delete(id)})},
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
  const fm=mealsOn(sel),fk=fm.length?`<div class="flink" data-fday="${sel}"><span>อาหาร ${fm.length} มื้อ</span><b>${fmt(dayTot(sel).k)} kcal ›</b></div>`:'';
  $('list').innerHTML=aimLink()+`<div class="day"><span><b>${dn}</b> ${thd(sd)}</span><span>${list.length?list.length+' เรื่อง':''}</span></div>`+fk+
    (list.length?list.map(entHTML).join(''):`<div class="empty">${E.length?'ยังไม่มีบันทึกวันนี้':'ยังไม่มีบันทึกเลย'} กด + เพื่อจดได้เลย</div>`);
}

/* ---------- entry form ---------- */
let cur={id:null,m:null,p:[],g:null},curScr='list',draft=null,delArmed=false;
$('moods').innerHTML=[-2,-1,0,1,2].map(m=>`<button class="mood" data-m="${m}">${face(m)}${ML[m+2]}</button>`).join('');
$('when').innerHTML=[['ตอนนี้',0],['เมื่อวาน',1],['สัปดาห์ก่อน',7]].map(q=>`<button class="chip" data-back="${q[1]}">${q[0]}</button>`).join('');
const phArr=()=>curScr==='meal'?mcur.p:cur.p;
function renderPhotos(){$(curScr==='meal'?'mPhotos':'fPhotos').innerHTML=phArr().map((src,i)=>`<div class="ph"><img src="${esc(src)}" data-crop="${i}" alt=""><button data-rmph="${i}" aria-label="ลบรูป">×</button></div>`).join('')+`<button class="addph" id="addph"><b>+</b>เพิ่มรูป</button>`}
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
  for(const f of fs){const src=await loadScaled(f,2400);if(!src){toast('เปิดรูปนี้ไม่ได้');continue}const d=await cropImage(src);if(d){phArr().push(d);renderPhotos();saveDraftSoon()}}});
function setMood(m){cur.m=m;document.querySelectorAll('.mood').forEach(b=>b.classList.toggle('on',+b.dataset.m===m))}
function clearChips(){document.querySelectorAll('#when .chip').forEach(c=>c.classList.remove('on'))}
function setBack(n){const d=new Date();d.setDate(d.getDate()-n);$('f-date').value=ymd(d);if(n===0)$('f-time').value=hm(new Date());
  document.querySelectorAll('#when .chip').forEach(c=>c.classList.toggle('on',+c.dataset.back===n))}
function formState(){return{id:cur.id,m:cur.m,g:cur.g,t:$('f-title').value,s:$('f-story').value,p:cur.p.slice(),dt:$('f-date').value,tm:$('f-time').value}}
function formEmpty(){return cur.m===null&&!$('f-title').value.trim()&&!$('f-story').value.trim()&&!cur.p.length}
let dTimer;
function saveDraftSoon(){clearTimeout(dTimer);dTimer=setTimeout(flushDraft,400)}
function flushDraft(){clearTimeout(dTimer);
  if(curScr==='lab'){ldraft=lEmpty()&&!lcur.id||(lcur.id&&JSON.stringify(lState())===lOrig)?null:lState();DB.setMeta('ldraft',ldraft).catch(()=>{});return}
  if(curScr==='aim'){adraft=aEmpty()&&!acur.id||(acur.id&&JSON.stringify(aState())===aOrig)?null:aState();DB.setMeta('adraft',adraft).catch(()=>{});return}
  if(curScr==='meal'){mdraft=mEmpty()||(mcur.id&&JSON.stringify(mState())===mOrig)?null:mState();DB.setMeta('mdraft',mdraft).catch(()=>{});return}
  if(curScr!=='new')return;if(formEmpty()&&cur.id===null){draft=null}else draft=formState();DB.setMeta('draft',draft).catch(()=>{})}
function fillForm(st,isEdit){cur.id=st.id;cur.p=(st.p||[]).slice();cur.g=st.g||null;renderFormAims();setMood(st.m);$('f-title').value=st.t||'';$('f-story').value=st.s||'';
  $('f-date').value=st.dt;$('f-time').value=st.tm;clearChips();$('formTitle').textContent=isEdit?'แก้บันทึก':'บันทึกใหม่';$('del').hidden=!isEdit;armDel(false)}
function openForm(e){
  const id=e?e.id:null;
  if(draft&&draft.id===id){fillForm(draft,!!id);show('new');renderPhotos();return}
  if(e){const[a,b]=e.d.split('T');fillForm({id:e.id,m:e.m,t:e.t,s:e.s,p:e.p,g:e.g,dt:a,tm:b},true)}
  else{fillForm({id:null,m:null,t:'',s:'',p:[],dt:'',tm:''},false);setBack(0)}
  show('new');renderPhotos();
}
['f-title','f-story'].forEach(id=>$(id).addEventListener('input',saveDraftSoon));
['f-date','f-time'].forEach(id=>$(id).addEventListener('input',()=>{clearChips();saveDraftSoon()}));
async function save(){
  if(cur.m===null){toast('เลือกหน้าความรู้สึกก่อนนะ');return}
  if(!$('f-date').value){toast('ใส่วันที่ก่อนนะ');return}
  const t=$('f-title').value.trim()||ML[cur.m+2],d=`${$('f-date').value}T${$('f-time').value||'12:00'}`,now=Date.now();
  let e;
  if(cur.id){e=E.find(x=>x.id===cur.id);if(!e){e={id:cur.id,c:now};E.push(e)}Object.assign(e,{t,d,m:cur.m,s:$('f-story').value,p:cur.p.slice(),u:now});if(cur.g)e.g=cur.g;else delete e.g}
  else{e={id:newId(),t,d,m:cur.m,s:$('f-story').value,p:cur.p.slice(),c:now,u:now};if(cur.g)e.g=cur.g;E.push(e)}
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

/* ---------- food: meals, water, weight, goals (all on this device) ---------- */
const FD=(window.FOODS||[]).map(r=>({n:r[0],u:r[1],k:r[2],p:r[3],c:r[4],f:r[5],na:r[6],sg:r[7],tg:r[8]||'',al:r[9]||''}));
const TIPS=window.FOOD_TIPS||{};
const NK=['k','p','c','f','na','sg'];
const MK=[['b','เช้า'],['l','กลางวัน'],['d','เย็น'],['s','ของว่าง'],['k','เครื่องดื่ม']];
const MKL=Object.fromEntries(MK);
const AFX=['อิ่มพอดี','อิ่มมาก','ยังหิว','หิวเร็ว','ท้องอืด','ง่วง','มีแรง','รู้สึกผิด'];
const ACT=[['แทบไม่ออกกำลัง',1.2],['ออกกำลัง 2–4 วัน/สัปดาห์',1.4],['ออกกำลัง 5 วันขึ้นไป',1.55]];
let M=[],DAYS={},GIN=null,GOAL=null,MYF=[],mdraft=null,mOrig='',fSel=ymd(TODAY);
const fmt=n=>Math.round(n).toLocaleString('en-US');
const fmt1=n=>(Math.round(n*10)/10).toString();
const L1=ml=>(ml/1000).toFixed(1);
const qtxt=q=>{const w=Math.floor(q),h=q-w>=.5;return w?`${w}${h?'½':''}`:'½'};
const tot=items=>{const t={k:0,p:0,c:0,f:0,na:0,sg:0};for(const i of items||[])for(const x of NK)t[x]+=(+i[x]||0)*(+i.q||1);return t};
const mealsOn=k=>M.filter(m=>m.d.startsWith(k)).sort((a,b)=>a.d<b.d?-1:1);
const dayTot=k=>tot(mealsOn(k).flatMap(m=>m.it));
const moodLbl=v=>ML[clampM(v)+2];
const num=v=>{const n=parseFloat(String(v).replace(',','.'));return isFinite(n)&&n>0?n:null};

function calcGoal(g){
  if(!g||!g.w||!g.h||!g.age)return null;
  const bmr=10*g.w+6.25*g.h-5*g.age+(g.sex==='f'?-161:5),tdee=bmr*(g.act||1.4);
  const lose=g.t&&g.t<g.w,def=lose?450:0,floor=g.sex==='f'?1200:1500;
  let k=Math.round((tdee-def)/25)*25;const low=k<floor;k=Math.max(k,floor);if(g.k)k=g.k;
  const p=g.p||Math.round(1.75*g.w/5)*5,f=Math.round(k*.27/9),c=Math.max(0,Math.round((k-p*4-f*9)/4));
  const wt=Math.max(1500,Math.round(g.w*30/250)*250),wtHi=Math.round(g.w*35/50)*50;
  const weeks=lose?(g.w-g.t)*7700/(def*7):0;
  return{bmr,tdee,k,p,f,c,fib:Math.round(14*k/1000),sg:24,na:2000,wt,wtHi,low,lose,weeks,t:g.t};
}
const tgt=k=>{if(!GOAL)return null;const r=DAYS[k]&&DAYS[k].run;return Object.assign({},GOAL,r?{k:GOAL.k+100,c:GOAL.c+25,wt:GOAL.wt+500}:{})};
const goodDay=(t,g)=>g&&t.k<=g.k+100&&t.p>=g.p*.9;
function saveDay(k,patch){lsSet('daysDirty','1');const d=Object.assign({k},DAYS[k],patch,{u:Date.now()});DAYS[k]=d;DB.putIn('days',[d]).catch(()=>toast('บันทึกไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม'))}

/* food day screen */
function bar(v,max,limit){const pc=max?Math.min(100,v/max*100):0;return`<div class="bar"><i class="${limit&&v>max?'over':''}" style="width:${pc}%"></i></div>`}
function nutCell(lbl,v,max,unit,limit){return`<div>${lbl} <b>${fmt(v)}</b>${max?` <small>/ ${fmt(max)} ${unit}</small>`:` <small>${unit}</small>`}${max?bar(v,max,limit):''}</div>`}
function mealHTML(m){
  const t=tot(m.it),d=parse(m.d);
  const items=m.it.map(i=>`<li><span>${esc(i.n)} ${i.q!==1?'×'+qtxt(i.q):''}</span><span>${fmt(i.k*i.q)}</span></li>`).join('');
  const af=m.m!==null&&m.m!==undefined||m.fx&&m.fx.length?`<div class="after">${m.m!==null&&m.m!==undefined?face(m.m):''}<span>หลังกิน: ${esc([m.m!==null&&m.m!==undefined?ML[m.m+2]:'',...(m.fx||[])].filter(Boolean).join(' · '))}</span></div>`:`<div class="after ask">+ หลังกินรู้สึกยังไง</div>`;
  return`<div class="meal" data-meal="${esc(m.id)}"><div class="mh"><b>${hm(d)} · ${MKL[m.k]||'มื้อ'}</b><span>${fmt(t.k)} kcal</span></div><ul>${items}</ul>${m.s?`<p class="sub" style="margin:4px 0 0;white-space:pre-wrap">${esc(m.s)}</p>`:''}${thumbs(m)}${af}</div>`;
}
function renderFood(){
  const k=fSel,sd=parse(k),g=tgt(k),t=dayTot(k),day=DAYS[k]||{},ms=mealsOn(k);
  const diff=Math.round((new Date(TODAY.getFullYear(),TODAY.getMonth(),TODAY.getDate())-sd)/864e5);
  $('fdLbl').textContent=`${diff===0?'วันนี้':diff===1?'เมื่อวาน':'วัน'+TDF[sd.getDay()]} ${thd(sd)}`;
  $('fGoalLbl').textContent=GOAL?`เป้า ${fmt(GOAL.k)} kcal · โปรตีน ${GOAL.p} g`:'ยังไม่ได้ตั้งเป้า';
  $('runDay').classList.toggle('on',!!day.run);
  let h;
  if(g){const left=g.k-t.k;
    h=`<div class="big"><b>${fmt(t.k)}</b><span>/ ${fmt(g.k)} kcal · ${left>=0?`เหลือ ${fmt(left)}`:`เกิน ${fmt(-left)}`}</span></div>${bar(t.k,g.k,true)}
    <div class="nut">${nutCell('โปรตีน',t.p,g.p,'g')}${nutCell('คาร์บ',t.c,g.c,'g',true)}${nutCell('ไขมัน',t.f,g.f,'g',true)}${nutCell('น้ำตาลที่เติม',t.sg,g.sg,'g',true)}${nutCell('โซเดียม',t.na,g.na,'mg',true)}</div>`;
    const warn=[];if(t.na>g.na)warn.push('โซเดียมเกินวันนี้ พรุ่งนี้เช้าหน้าอาจบวมและน้ำหนักขึ้นได้ ไม่ใช่ไขมัน ดื่มน้ำให้ถึงเป้าช่วยได้');
    if(t.sg>g.sg)warn.push('น้ำตาลที่เติมเกิน 6 ช้อนชาแล้ว');
    if(ms.length&&diff>0&&t.k<1200)warn.push('แคลวันนี้น้อยมาก ถ้าจดครบแล้ว อย่ากินต่ำกว่า 1,500 kcal นะ');
    h+=warn.map(w=>`<div class="tip">${w}</div>`).join('');
  }else h=`<div class="big"><b>${fmt(t.k)}</b><span>kcal · โปรตีน ${fmt(t.p)} g</span></div><button class="btn light" data-go="goal">ตั้งเป้าหมายตามคู่มือ</button>`;
  $('fTotals').innerHTML=h;
  const wt=day.wt||0,goalWt=g?g.wt:2000,n=Math.min(20,Math.max(Math.ceil(goalWt/250),wt/250+1));
  $('wtrLbl').textContent=`${L1(wt)} / ${L1(goalWt)} L`;
  $('cups').innerHTML=Array.from({length:n},(_,i)=>`<button data-cup="${i}" class="${i<wt/250?'on':''}" aria-label="แก้วที่ ${i+1}"></button>`).join('');
  if(document.activeElement!==$('wIn'))$('wIn').value=day.w?fmt1(day.w):'';
  const ws=[];for(let i=0;i<7;i++){const d=parse(k);d.setDate(d.getDate()-i);const x=DAYS[ymd(d)];if(x&&x.w)ws.push(x.w)}
  const yd=parse(k);yd.setDate(yd.getDate()-1);const yt=dayTot(ymd(yd));
  $('wAvg').textContent=(ws.length?`เฉลี่ย 7 วัน ${fmt1(ws.reduce((a,b)=>a+b,0)/ws.length)} กก. (ชั่ง ${ws.length} วัน) ดูค่าเฉลี่ยรายสัปดาห์ ไม่ดูเลขวันเดียว`:'ชั่งตอนเช้าหลังเข้าห้องน้ำ ก่อนกินดื่ม')+(yt.na>2000?' · เมื่อวานกินเค็ม น้ำหนักขึ้นวันนี้เป็นเรื่องปกติ':'');
  $('fCount').textContent=ms.length?`${ms.length} มื้อ`:'';
  $('meals').innerHTML=ms.length?ms.map(mealHTML).join(''):`<div class="empty">ยังไม่ได้จดมื้อของวันนี้ กด + เพื่อจดได้เลย</div>`;
  const moods=(byDay()[k]||[]).slice().sort((x,y)=>x.d<y.d?-1:1);
  $('fMoods').innerHTML=moods.length?`<div class="day"><span><b>ความรู้สึกวันนี้</b></span><span>${moods.length} เรื่อง</span></div>`+moods.map(entHTML).join(''):'';
}
$('wIn').addEventListener('change',()=>{const v=$('wIn').value.trim(),n=num(v);if(v&&(!n||n<20||n>300)){toast('ใส่น้ำหนักเป็นตัวเลข เช่น 68.5');return}saveDay(fSel,{w:n});renderFood();if(n)toast('จดน้ำหนักแล้ว')});
$('runDay').onclick=()=>{const on=!(DAYS[fSel]&&DAYS[fSel].run);saveDay(fSel,{run:on});renderFood();toast(on?'วันวิ่ง: เพิ่มคาร์บ 25 g และน้ำ 0.5 L':'ยกเลิกวันวิ่ง')};

/* meal form */
let mcur={id:null,k:'b',it:[],m:null,fx:[],p:[]},mDelArmed=false;
$('mealKind').innerHTML=MK.map(x=>`<button class="chip" data-mk="${x[0]}">${x[1]}</button>`).join('');
$('amoods').innerHTML=[-2,-1,0,1,2].map(m=>`<button class="mood" data-am="${m}">${face(m)}${ML[m+2]}</button>`).join('');
$('afx').innerHTML=AFX.map(x=>`<button class="chip" data-fx="${esc(x)}">${x}</button>`).join('');
$('mwhen').innerHTML=[['ตอนนี้',0],['เมื่อวาน',1]].map(q=>`<button class="chip" data-mback="${q[1]}">${q[0]}</button>`).join('');
const kindFor=h=>h<10.5?'b':h<15.5?'l':'d';
function mState(){return{id:mcur.id,k:mcur.k,it:mcur.it.map(i=>Object.assign({},i)),m:mcur.m,fx:mcur.fx.slice(),p:mcur.p.slice(),s:$('m-note').value,dt:$('m-date').value,tm:$('m-time').value}}
function mEmpty(){return!mcur.it.length&&mcur.m===null&&!mcur.fx.length&&!mcur.p.length&&!$('m-note').value.trim()}
function renderMeal(){
  document.querySelectorAll('[data-mk]').forEach(b=>b.classList.toggle('on',b.dataset.mk===mcur.k));
  document.querySelectorAll('[data-am]').forEach(b=>b.classList.toggle('on',+b.dataset.am===mcur.m));
  document.querySelectorAll('[data-fx]').forEach(b=>b.classList.toggle('on',mcur.fx.includes(b.dataset.fx)));
  $('fItems').innerHTML=mcur.it.map((i,n)=>`<div class="fit"><div><h3>${esc(i.n)}</h3><small>${esc(i.u||'ส่วน')} · ${fmt(i.k*i.q)} kcal · โปรตีน ${fmt1(i.p*i.q)} g</small></div>
    <div class="qty"><button data-qd="${n}" aria-label="ลด">−</button><b>${qtxt(i.q)}</b><button data-qu="${n}" aria-label="เพิ่ม">+</button></div><button class="x" data-rmit="${n}" aria-label="เอาออก">×</button>${i.tg&&TIPS[i.tg]?`<div class="tip">${TIPS[i.tg]}</div>`:''}</div>`).join('');
  const t=tot(mcur.it);
  $('mTot').textContent=mcur.it.length?`รวม ${fmt(t.k)} kcal · โปรตีน ${fmt(t.p)} g · คาร์บ ${fmt(t.c)} g · ไขมัน ${fmt(t.f)} g`:'';
  renderPhotos();
}
function recentFoods(){const c={},last={};for(const m of M)for(const i of m.it){c[i.n]=(c[i.n]||0)+1;if(!last[i.n]||m.d>last[i.n].d)last[i.n]={d:m.d,i}}
  return Object.keys(c).sort((a,b)=>c[b]-c[a]).slice(0,10).map(n=>last[n].i)}
let FR=[];
function renderSearch(){
  const q=$('fq').value.trim().toLowerCase();
  if(!q){FR=recentFoods();$('fRes').innerHTML=FR.length?`<div class="recent">${FR.map((f,i)=>`<button class="chip" data-fadd="${i}">${esc(f.n)}</button>`).join('')}</div>`:'';return}
  const rank=f=>{const n=f.n.toLowerCase();return n.startsWith(q)?0:n.includes(q)?1:(f.al||'').toLowerCase().includes(q)?2:9};
  const seen=new Set();FR=[...MYF,...FD].map((f,i)=>[rank(f),i,f]).filter(x=>x[0]<9).sort((x,y)=>x[0]-y[0]||x[1]-y[1]).map(x=>x[2]).filter(f=>!seen.has(f.n)&&seen.add(f.n)).slice(0,8);
  $('fRes').innerHTML=`<div class="fres">${FR.map((f,i)=>`<button data-fadd="${i}"><span>${esc(f.n)}</span><small>${esc(f.u||'ส่วน')} · ${fmt(f.k)} kcal</small></button>`).join('')}<button class="manual" data-fman="1">+ พิมพ์เอง "${esc($('fq').value.trim())}"</button></div>`;
}
function addItem(f){const it={n:f.n,u:f.u||'ส่วน',q:1};for(const x of NK)it[x]=+f[x]||0;it.tg=f.tg||'';mcur.it.push(it);$('fq').value='';$('fMan').hidden=true;renderSearch();renderMeal();saveDraftSoon();
  if(f.tg&&TIPS[f.tg])toast('มีคำแนะนำจากคู่มือใต้รายการนี้')}
function manualItem(){const n=$('mn').value.trim(),k=num($('mk').value),p=num($('mp').value)||0;
  if(!n||k===null)return null;
  const f={n,u:'ส่วน',k,p,c:0,f:0,na:0,sg:0,tg:'',my:1};MYF=[f,...MYF.filter(x=>x.n!==n)].slice(0,200);DB.setMeta('myfoods',MYF).catch(()=>{});return f}
$('manAdd').onclick=()=>{const f=manualItem();if(!f){toast('ใส่ชื่อและแคลก่อนนะ');return}addItem(f);['mn','mk','mp'].forEach(i=>$(i).value='');toast('เพิ่มแล้ว แอปจำไว้ใช้ครั้งหน้า')};
$('fq').addEventListener('input',renderSearch);
$('m-note').addEventListener('input',saveDraftSoon);
['m-date','m-time'].forEach(id=>$(id).addEventListener('input',()=>{document.querySelectorAll('[data-mback]').forEach(c=>c.classList.remove('on'));saveDraftSoon()}));
function mBack(n){const d=new Date();d.setDate(d.getDate()-n);$('m-date').value=ymd(d);if(n===0)$('m-time').value=hm(new Date());document.querySelectorAll('[data-mback]').forEach(c=>c.classList.toggle('on',+c.dataset.mback===n))}
function fillMeal(st,isEdit){mcur={id:st.id,k:st.k||'b',it:(st.it||[]).map(i=>Object.assign({},i)),m:st.m===undefined?null:st.m,fx:(st.fx||[]).slice(),p:(st.p||[]).slice()};
  $('m-note').value=st.s||'';$('m-date').value=st.dt;$('m-time').value=st.tm;$('fq').value='';$('fMan').hidden=true;['mn','mk','mp'].forEach(i=>$(i).value='');
  document.querySelectorAll('[data-mback]').forEach(c=>c.classList.remove('on'));
  $('mealTitle').textContent=isEdit?'แก้มื้อนี้':'มื้อใหม่';$('mdel').hidden=!isEdit;armMDel(false)}
function openMeal(m){
  const id=m?m.id:null;
  if(m){const[a,b]=m.d.split('T');fillMeal({id:m.id,k:m.k,it:m.it,m:m.m,fx:m.fx,p:m.p,s:m.s,dt:a,tm:b},true)}
  else{const now=new Date(),back=fSel!==ymd(TODAY);fillMeal({id:null,k:kindFor(now.getHours()+now.getMinutes()/60),dt:back?fSel:ymd(now),tm:back?'12:00':hm(now)},false);if(!back)mBack(0)}
  mOrig=JSON.stringify(mState());
  if(mdraft&&mdraft.id===id)fillMeal(mdraft,!!id);
  show('meal');renderMeal();renderSearch();
}
async function saveMeal(){
  if(!$('fMan').hidden){const f=manualItem();if(f){mcur.it.push(Object.assign({q:1},f,{my:undefined}))}}
  if(!mcur.it.length){toast('เพิ่มอาหารอย่างน้อย 1 อย่างนะ');return}
  if(!$('m-date').value){toast('ใส่วันที่ก่อนนะ');return}
  const d=`${$('m-date').value}T${$('m-time').value||'12:00'}`,now=Date.now();
  const it=mcur.it.map(i=>{const o={n:i.n,u:i.u,q:i.q,tg:i.tg||''};for(const x of NK)o[x]=+i[x]||0;return o});
  const data={d,k:mcur.k,it,m:mcur.m,fx:mcur.fx.slice(),p:mcur.p.slice(),s:$('m-note').value,u:now};
  let m=mcur.id&&M.find(x=>x.id===mcur.id);
  if(m)Object.assign(m,data);else{m=Object.assign({id:mcur.id||newId(),c:now},data);M.push(m)}
  try{await DB.putIn('meals',[m])}catch(_){toast('บันทึกไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม');return}
  const wasEdit=!!mcur.id;mdraft=null;DB.setMeta('mdraft',null).catch(()=>{});curScr='saved';
  fSel=d.slice(0,10);renderAll();show('food');toast(wasEdit?'แก้แล้ว':`บันทึกแล้ว ${fmt(tot(it).k)} kcal`);
}
function armMDel(on){mDelArmed=on;const b=$('mdel');b.classList.toggle('sure',on);b.textContent=on?'แตะอีกครั้งเพื่อยืนยันลบ':'ลบมื้อนี้'}
async function delMeal(){if(!mDelArmed){armMDel(true);return}
  const id=mcur.id;M=M.filter(x=>x.id!==id);await DB.delIn('meals',id).catch(()=>{});
  mdraft=null;DB.setMeta('mdraft',null).catch(()=>{});curScr='saved';renderAll();show('food');toast('ลบแล้ว')}

/* goal screen */
let gEdit={};
$('gAct').innerHTML=ACT.map(a=>`<button class="chip" data-act="${a[1]}">${a[0]}</button>`).join('');
function goalRows(g,full){return`<table class="gt">
  <tr><td>พลังงาน</td><td>${fmt(g.k)} kcal</td></tr><tr><td>โปรตีน</td><td>${g.p} g</td></tr><tr><td>ไขมัน</td><td>${g.f} g</td></tr><tr><td>คาร์บ</td><td>${g.c} g</td></tr>
  ${full?`<tr><td>ไฟเบอร์</td><td>${g.fib}–30 g</td></tr>`:''}<tr><td>น้ำตาลที่เติม</td><td>ไม่เกิน 24 g</td></tr><tr><td>โซเดียม</td><td>ไม่เกิน 2,000 mg</td></tr><tr><td>น้ำเปล่า</td><td>${L1(g.wt)}–${L1(g.wtHi)} L</td></tr></table>`}
function readGoal(){return{sex:gEdit.sex||'m',act:gEdit.act||1.4,age:num($('gAge').value),h:num($('gH').value),w:num($('gW').value),t:num($('gT').value),k:num($('gK').value),p:num($('gP').value)}}
function renderGoalForm(){
  document.querySelectorAll('[data-sex]').forEach(b=>b.classList.toggle('on',b.dataset.sex===(gEdit.sex||'m')));
  document.querySelectorAll('[data-act]').forEach(b=>b.classList.toggle('on',+b.dataset.act===(gEdit.act||1.4)));
  const g=calcGoal(readGoal());
  $('gOut').innerHTML=g?`<h2>เป้าต่อวัน</h2><p class="sub">ใช้พลังงานพื้นฐาน ${fmt(g.bmr)} · ทั้งวัน ${fmt(g.tdee)} kcal${g.lose?` · กินน้อยกว่า 450 kcal ลดได้ราว 0.4–0.5 กก./สัปดาห์ ถึงเป้าในราว ${Math.max(1,Math.round(g.weeks))} สัปดาห์`:''}</p>${goalRows(g,true)}${g.low?'<div class="tip">ไม่ควรกินต่ำกว่านี้ ร่างกายจะดึงกล้ามเนื้อมาใช้</div>':''}`:'<p class="sub">กรอก อายุ ส่วนสูง และน้ำหนัก เพื่อดูเป้า</p>';
}
function openGoal(){const g=GIN||{};gEdit={sex:g.sex||'m',act:g.act||1.4};
  [['gAge','age'],['gH','h'],['gW','w'],['gT','t'],['gK','k'],['gP','p']].forEach(([id,k])=>$(id).value=g[k]||'');
  renderGoalForm()}
['gAge','gH','gW','gT','gK','gP'].forEach(id=>$(id).addEventListener('input',renderGoalForm));
async function saveGoal(){const g=readGoal();if(!calcGoal(g)){toast('กรอก อายุ ส่วนสูง และน้ำหนักก่อนนะ');return}
  GIN=Object.assign(g,{u:Date.now()});GOAL=calcGoal(GIN);await DB.setMeta('goal',GIN).catch(()=>{});
  curScr='saved';renderAll();show('food');toast('ตั้งเป้าแล้ว')}
function goalCard(){$('goalCard').innerHTML=GOAL?`<h2>เป้าหมายอาหาร</h2>${goalRows(GOAL)}<button class="btn light" data-go="goal">แก้เป้าหมาย</button>`:
  `<h2>เป้าหมายอาหาร</h2><p class="sub">ยังไม่ได้ตั้งเป้า กรอกอายุ ส่วนสูง น้ำหนัก แล้วแอปคำนวณให้ตามคู่มือ</p><button class="btn light" data-go="goal">ตั้งเป้าหมาย</button>`}

/* food summaries */
function daysIn(a,b){const out=[],end=new Date(Math.min(+b,+new Date(TODAY.getFullYear(),TODAY.getMonth(),TODAY.getDate()+1)));for(let d=new Date(a);d<end;d.setDate(d.getDate()+1))out.push(ymd(d));return out}
function avgW(a,b){const v=daysIn(a,b).map(k=>DAYS[k]&&DAYS[k].w).filter(Boolean);return v.length?v.reduce((x,y)=>x+y,0)/v.length:null}
function weightAdvice(end){
  if(!GOAL||!GOAL.lose)return'';
  const wk=i=>{const b=new Date(end);b.setDate(b.getDate()-7*i);const a=new Date(b);a.setDate(a.getDate()-7);return avgW(a,b)};
  const w0=wk(0),w1=wk(1),w2=wk(2);if(w0===null)return'';
  if(GOAL.t&&w0<=GOAL.t)return`<div class="advice">น้ำหนักเฉลี่ยถึงเป้า ${fmt1(GOAL.t)} กก. แล้ว ลองปรับเป้าเป็นแบบรักษาน้ำหนัก</div>`;
  let r,two=w2!==null;if(two)r=(w2-w0)/2;else if(w1!==null)r=w1-w0;else return'';
  const s=r>=0?`ลดเฉลี่ย ${fmt1(r)} กก./สัปดาห์`:`เพิ่มเฉลี่ย ${fmt1(-r)} กก./สัปดาห์`;
  const a=r<.2?'ลดแคล 100–150 kcal (ลดจากคาร์บหรือไขมัน ไม่ลดโปรตีน)':r<.3?'ใกล้ช่วงที่ดีแล้ว ทำต่อแล้วดูอีกสัปดาห์':r<=.6?'ดีแล้ว ทำต่อ':r<=.8?'ลดเร็วนิดหน่อย ดูอีกสัปดาห์':'ลดเร็วเกินไป เพิ่มแคล 100–150 kcal เพื่อไม่เสียกล้ามเนื้อ';
  return`<div class="advice">${s}${two?' (2 สัปดาห์)':''}: ${a}${two?'':'<br><small class="sub">กฎในคู่มือให้ดูค่าเฉลี่ย 2 สัปดาห์ติดก่อนปรับ</small>'}</div>`;
}
function foodStats(a,b){
  const ks=daysIn(a,b),logged=ks.filter(k=>mealsOn(k).length);
  const T=logged.map(k=>({k,t:dayTot(k),g:tgt(k)}));
  const av=x=>T.length?T.reduce((s,d)=>s+d.t[x],0)/T.length:0;
  const good=T.filter(d=>goodDay(d.t,d.g)).map(d=>d.k),other=T.filter(d=>!goodDay(d.t,d.g)).map(d=>d.k);
  const ms=M.filter(m=>{const d=parse(m.d);return d>=a&&d<b});
  const fx={};ms.forEach(m=>(m.fx||[]).forEach(x=>fx[x]=(fx[x]||0)+1));
  const am=(f)=>{const v=ms.filter(f).filter(m=>m.m!==null&&m.m!==undefined).map(m=>m.m);return v.length?v.reduce((x,y)=>x+y,0)/v.length:null};
  const moodOf=keys=>{const e=E.filter(x=>keys.includes(x.d.slice(0,10)));return e.length?avg(e):null};
  const wts=ks.map(k=>DAYS[k]&&DAYS[k].wt).filter(Boolean);
  return{ks,logged,T,av,good,other,ms,fx,
    kOver:T.filter(d=>d.g&&d.t.k>d.g.k+100).length,pOk:T.filter(d=>d.g&&d.t.p>=d.g.p*.9).length,
    naOver:T.filter(d=>d.t.na>2000).length,sgOver:T.filter(d=>d.t.sg>24).length,
    water:wts.length?wts.reduce((x,y)=>x+y,0)/wts.length:null,w:avgW(a,b),
    moodGood:moodOf(good),moodOther:moodOf(other),
    afterAvoid:am(m=>m.it.some(i=>i.tg)),afterOk:am(m=>!m.it.some(i=>i.tg))};
}
function kbars(vals,goal,lbls){const mx=Math.max(goal||0,...vals.map(v=>v||0))*1.1||1;
  return`<div class="kbars">${goal?`<div class="goal" style="bottom:${goal/mx*100}%"></div>`:''}${vals.map(v=>v?`<i class="${goal&&v>goal+100?'over':''}" style="height:${v/mx*100}%"></i>`:'<i class="none"></i>').join('')}</div>${lbls?`<div class="klbl">${lbls.map(x=>`<span>${x}</span>`).join('')}</div>`:''}`}
function foodCard(id,a,b,kind){
  const S=foodStats(a,b),el=$(id),prevA=new Date(a),prevB=new Date(a);
  if(kind==='w')prevA.setDate(prevA.getDate()-7);else if(kind==='m')prevA.setMonth(prevA.getMonth()-1);else prevA.setFullYear(prevA.getFullYear()-1);
  if(!S.logged.length&&S.w===null){el.innerHTML=`<h2>การกิน</h2><p class="sub">ยังไม่มีบันทึกอาหารในช่วงนี้ จดได้ที่แท็บ อาหาร</p>`;return}
  let vals;
  if(kind==='y'){vals=TM.map((_,i)=>{const s=foodStats(new Date(a.getFullYear(),i,1),new Date(a.getFullYear(),i+1,1));return s.logged.length?s.av('k'):0})}
  else{vals=[];for(let d=new Date(a);d<b;d.setDate(d.getDate()+1)){const k=ymd(d);vals.push(mealsOn(k).length?dayTot(k).k:0)}}
  const pw=avgW(prevA,a),L=[];
  if(S.logged.length){
    L.push(['แคลเฉลี่ยต่อวัน',`${fmt(S.av('k'))} kcal`],['โปรตีนเฉลี่ย',`${fmt(S.av('p'))} g`]);
    if(GOAL)L.push(['วันที่กินได้ตามเป้า',`${S.good.length} จาก ${S.logged.length} วัน`],['โปรตีนถึงเป้า',`${S.pOk} วัน`],['แคลเกินเป้า',`${S.kOver} วัน`]);
    L.push(['โซเดียมเกิน 2,000 mg',`${S.naOver} วัน`],['น้ำตาลที่เติมเกิน 24 g',`${S.sgOver} วัน`]);
  }
  if(S.water)L.push(['น้ำเปล่าเฉลี่ย',`${L1(S.water)} L`]);
  if(S.w!==null)L.push(['น้ำหนักเฉลี่ย',`${fmt1(S.w)} กก.${pw!==null?` (${S.w<=pw?'ลด':'เพิ่ม'} ${fmt1(Math.abs(S.w-pw))})`:''}`]);
  const ins=[];
  if(S.moodGood!==null&&S.moodOther!==null)ins.push(`วันที่กินตามเป้า ใจเฉลี่ย "${moodLbl(S.moodGood)}" · วันอื่น "${moodLbl(S.moodOther)}"`);
  if(S.afterAvoid!==null&&S.afterOk!==null)ins.push(`หลังกินของที่คู่มือให้เลี่ยง รู้สึก "${moodLbl(S.afterAvoid)}" · มื้ออื่น "${moodLbl(S.afterOk)}"`);
  const top=Object.entries(S.fx).sort((x,y)=>y[1]-x[1]).slice(0,4);
  if(top.length)ins.push('หลังกินรู้สึกบ่อย: '+top.map(([x,n])=>`${x} ${n}`).join(' · '));
  el.innerHTML=`<h2>การกิน</h2><div class="sub">${kind==='y'?'แคลเฉลี่ยต่อวัน รายเดือน':`แคลแต่ละวัน${GOAL?' เส้นประคือเป้า':''}`}</div>${kbars(vals,GOAL&&GOAL.k,kind==='w'?['จ','อ','พ','พฤ','ศ','ส','อา']:kind==='y'?TM.map(x=>x.replace(/\./g,'')):null)}
    ${L.map(([x,y])=>`<div class="fl"><span>${x}</span><b>${y}</b></div>`).join('')}
    ${ins.map(x=>`<div class="tip">${esc(x)}</div>`).join('')}${kind!=='y'?weightAdvice(b>new Date()?new Date(TODAY.getFullYear(),TODAY.getMonth(),TODAY.getDate()+1):b):''}`;
}
function foodText(a,b,kind){
  const S=foodStats(a,b);if(!S.logged.length&&S.w===null)return'';
  let t=`\n--- การกิน ---\n`;
  if(GOAL)t+=`เป้าต่อวัน: ${fmt(GOAL.k)} kcal · โปรตีน ${GOAL.p} g · ไขมัน ${GOAL.f} g · คาร์บ ${GOAL.c} g · น้ำตาลที่เติมไม่เกิน 24 g · โซเดียมไม่เกิน 2,000 mg · น้ำ ${L1(GOAL.wt)} L${GOAL.t?` · น้ำหนักเป้าหมาย ${fmt1(GOAL.t)} กก.`:''}\n`;
  if(S.logged.length)t+=`เฉลี่ยต่อวัน (จด ${S.logged.length} วัน): ${fmt(S.av('k'))} kcal · โปรตีน ${fmt(S.av('p'))} g · คาร์บ ${fmt(S.av('c'))} g · ไขมัน ${fmt(S.av('f'))} g · โซเดียม ${fmt(S.av('na'))} mg · น้ำตาลที่เติม ${fmt(S.av('sg'))} g\n`;
  if(S.w!==null)t+=`น้ำหนักเฉลี่ย ${fmt1(S.w)} กก.\n`;
  if(kind==='y'){for(let i=0;i<12;i++){const s=foodStats(new Date(a.getFullYear(),i,1),new Date(a.getFullYear(),i+1,1));if(s.logged.length||s.w!==null)t+=`${TMF[i]}: ${s.logged.length?`${fmt(s.av('k'))} kcal/วัน โปรตีน ${fmt(s.av('p'))} g (จด ${s.logged.length} วัน)`:'ไม่ได้จดอาหาร'}${s.w!==null?` · น้ำหนักเฉลี่ย ${fmt1(s.w)} กก.`:''}\n`}return t}
  for(const k of S.ks){const ms=mealsOn(k),d=DAYS[k]||{};if(!ms.length&&!d.w&&!d.wt)continue;const dd=parse(k),x=dayTot(k);
    t+=`\n[วัน${TDF[dd.getDay()]} ${thd(dd)}] ${fmt(x.k)} kcal · โปรตีน ${fmt(x.p)} g · คาร์บ ${fmt(x.c)} g · ไขมัน ${fmt(x.f)} g · โซเดียม ${fmt(x.na)} mg · น้ำตาล ${fmt(x.sg)} g${d.wt?` · น้ำ ${L1(d.wt)} L`:''}${d.w?` · น้ำหนักเช้า ${fmt1(d.w)} กก.`:''}${d.run?' · วันวิ่ง':''}\n`;
    for(const m of ms){const af=[m.m!==null&&m.m!==undefined?ML[m.m+2]:'',...(m.fx||[])].filter(Boolean).join(', ');
      t+=`- ${hm(parse(m.d))} ${MKL[m.k]||''}: ${m.it.map(i=>`${i.n}${i.q!==1?' ×'+qtxt(i.q):''}`).join(', ')} (${fmt(tot(m.it).k)} kcal)${af?` · หลังกิน: ${af}`:''}${m.s?` · ${m.s.replace(/\n/g,' ')}`:''}\n`}}
  return t;
}

/* ---------- goals I want to achieve (all on this device) ---------- */
let A=[],aimF='a',acur={id:null,st:[],done:0,due:''},adraft=null,aOrig='',aDelArmed=false;
const aimById=id=>id&&A.find(x=>x.id===id);
const activeAims=()=>A.filter(a=>!a.done).sort((x,y)=>(x.due||'9999')<(y.due||'9999')?-1:(x.due||'9999')>(y.due||'9999')?1:(x.c||0)-(y.c||0));
const doneAims=()=>A.filter(a=>a.done).sort((x,y)=>y.done-x.done);
const stepsDone=a=>(a.st||[]).filter(s=>s.d).length;
const aimPct=a=>a.done?100:a.st&&a.st.length?Math.round(stepsDone(a)/a.st.length*100):0;
const daysTo=k=>Math.round((parse(k)-new Date(TODAY.getFullYear(),TODAY.getMonth(),TODAY.getDate(),12))/864e5);
function dueTxt(a){if(!a.due)return'';const n=daysTo(a.due),d=parse(a.due);
  return`ภายใน ${thd(d)}${a.done?'':n>1?` · อีก ${n} วัน`:n===1?' · พรุ่งนี้':n===0?' · วันนี้':` · เลยมา ${-n} วัน`}`}
const linkedTo=id=>E.filter(e=>e.g===id).sort((x,y)=>x.d<y.d?1:-1);
function aimHTML(a){
  const n=(a.st||[]).length,lk=linkedTo(a.id).length,late=!a.done&&a.due&&daysTo(a.due)<0;
  const info=[a.done?`สำเร็จ ${thd(new Date(a.done))}`:'',dueTxt(a),n?`ขั้นตอน ${stepsDone(a)}/${n}`:'',lk?`${lk} บันทึก`:''].filter(Boolean).join(' · ');
  return`<div class="aim ${a.done?'is-done':''}" data-aim="${esc(a.id)}"><button class="tick" data-atick="${esc(a.id)}" aria-label="${a.done?'ยังไม่สำเร็จ':'ทำสำเร็จแล้ว'}"></button><div><h3>${esc(a.t)}</h3>${info?`<small class="${late?'late':''}">${esc(info)}</small>`:''}${n&&!a.done?bar(stepsDone(a),n):''}</div></div>`;
}
function renderAims(){
  const act=activeAims(),dn=doneAims(),list=aimF==='a'?act:dn;
  document.querySelectorAll('[data-af]').forEach(b=>b.classList.toggle('on',b.dataset.af===aimF));
  $('aSub').textContent=A.length?`กำลังทำ ${act.length} · สำเร็จแล้ว ${dn.length}`:'สิ่งที่อยากทำให้สำเร็จ';
  $('aims').innerHTML=list.length?list.map(aimHTML).join(''):`<div class="empty">${aimF==='a'?(A.length?'ทำสำเร็จครบทุกเป้าแล้ว เก่งมาก<br>':'ยังไม่มีเป้าหมาย<br>')+'กด + เพื่อเพิ่มเป้าหมาย':'ยังไม่มีเป้าที่ทำสำเร็จ แตะวงกลมหน้าเป้าเมื่อทำได้แล้ว'}</div>`;
}
function aimCard(){const act=activeAims();
  $('aimCard').innerHTML=`<h2>เป้าหมาย</h2><p class="sub">${A.length?`กำลังทำ ${act.length} · สำเร็จแล้ว ${A.length-act.length}`:'จดสิ่งที่อยากทำให้สำเร็จ แบ่งเป็นขั้นตอนเล็กๆ แล้วติ๊กไปทีละขั้น'}</p>${act.slice(0,3).map(a=>`<div class="fl"><span>${esc(a.t)}</span><b>${a.st&&a.st.length?aimPct(a)+'%':''}</b></div>`).join('')}<button class="btn light" data-go="aims">${A.length?'ดูเป้าหมายทั้งหมด':'เพิ่มเป้าหมายแรก'}</button>`}
function aimLink(){const act=activeAims();if(!act.length)return'';const a=act[0];
  return`<div class="flink alink" data-go="aims"><span>เป้าหมาย ${act.length} อย่าง · ${esc(a.t)}</span><b>${a.due?(daysTo(a.due)>=0?`อีก ${daysTo(a.due)} วัน`:'เลยกำหนด'):a.st&&a.st.length?aimPct(a)+'%':''} ›</b></div>`}
async function putAim(a){a.u=Date.now();try{await DB.putIn('aims',[a]);return true}catch(_){toast('บันทึกไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม');return false}}
async function tickAim(id){const a=aimById(id);if(!a)return;a.done=a.done?0:Date.now();if(!await putAim(a))return;renderAll();if(curScr==='aims')renderAims();toast(a.done?'ยินดีด้วย ทำสำเร็จแล้ว':'ย้ายกลับไปกำลังทำ')}

/* goal form */
const DUEQ=[['ไม่กำหนด',''],['1 เดือน','1m'],['3 เดือน','3m'],['6 เดือน','6m'],['สิ้นปี','y']];
$('aDue').innerHTML=DUEQ.map(q=>`<button class="chip" data-adue="${q[1]}">${q[0]}</button>`).join('');
function dueFor(q){if(!q)return'';const d=new Date(TODAY.getFullYear(),TODAY.getMonth(),TODAY.getDate());if(q==='y')return`${d.getFullYear()}-12-31`;d.setMonth(d.getMonth()+parseInt(q));return ymd(d)}
function aState(){return{id:acur.id,t:$('a-title').value,w:$('a-why').value,due:$('a-date').value,st:acur.st.map(s=>Object.assign({},s)),done:acur.done}}
function aEmpty(){return!$('a-title').value.trim()&&!$('a-why').value.trim()&&!$('a-date').value&&!acur.st.length}
function renderAimForm(){
  const dv=$('a-date').value;document.querySelectorAll('[data-adue]').forEach(b=>b.classList.toggle('on',b.dataset.adue===''?!dv:dueFor(b.dataset.adue)===dv));
  $('aSteps').innerHTML=acur.st.map((s,i)=>`<div class="step ${s.d?'on':''}"><button class="tick" data-astep="${i}" aria-label="ติ๊ก"></button><span>${esc(s.t)}</span><button class="x" data-arm="${i}" aria-label="ลบขั้นตอน">×</button></div>`).join('');
  const b=$('aDone');b.classList.toggle('on',!!acur.done);b.textContent=acur.done?`ทำสำเร็จแล้ว ${thd(new Date(acur.done))} · แตะเพื่อยกเลิก`:'แตะเมื่อทำเป้านี้สำเร็จแล้ว';
  const lk=acur.id?linkedTo(acur.id):[];
  $('aLinked').innerHTML=acur.id?`<div class="day"><span><b>บันทึกที่เกี่ยวข้อง</b></span><span>${lk.length?lk.length+' เรื่อง':''}</span></div>${lk.map(e=>{const d=parse(e.d);return`<div class="sub" style="margin:8px 0 2px">วัน${TDF[d.getDay()]} ${thd(d)}</div>`+entHTML(e)}).join('')}<button class="btn light" id="aNewEnt">+ จดความรู้สึกเรื่องเป้านี้</button>`:'';
}
function fillAim(st,isEdit){acur={id:st.id,st:(st.st||[]).map(s=>Object.assign({},s)),done:st.done||0};$('a-title').value=st.t||'';$('a-why').value=st.w||'';$('a-date').value=st.due||'';$('a-step').value='';
  $('aimTitle').textContent=isEdit?'แก้เป้าหมาย':'เป้าหมายใหม่';$('adel').hidden=!isEdit;armADel(false)}
function openAim(a){
  if(a)fillAim(a,true);else fillAim({id:null},false);
  aOrig=JSON.stringify(aState());
  if(adraft&&adraft.id===(a?a.id:null))fillAim(adraft,!!a);
  show('aim');renderAimForm();
}
function addStep(){const v=$('a-step').value.trim();if(!v)return false;acur.st.push({t:v,d:0});$('a-step').value='';renderAimForm();saveDraftSoon();return true}
$('a-step').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addStep()}});
['a-title','a-why','a-step'].forEach(id=>$(id).addEventListener('input',saveDraftSoon));
$('a-date').addEventListener('input',()=>{renderAimForm();saveDraftSoon()});
async function saveAim(){
  addStep();
  const t=$('a-title').value.trim();if(!t){toast('ใส่ชื่อเป้าหมายก่อนนะ');return}
  const now=Date.now(),data={t,w:$('a-why').value,due:$('a-date').value,st:acur.st.map(s=>({t:s.t,d:s.d||0})),done:acur.done||0};
  let a=aimById(acur.id);const wasEdit=!!a,wasDone=a&&a.done;
  if(a)Object.assign(a,data);else{a=Object.assign({id:acur.id||newId(),c:now},data);A.push(a)}
  if(!await putAim(a))return;
  adraft=null;DB.setMeta('adraft',null).catch(()=>{});curScr='saved';
  aimF=a.done?'d':'a';renderAll();show('aims');toast(a.done&&!wasDone?'ยินดีด้วย ทำสำเร็จแล้ว':wasEdit?'แก้แล้ว':'เพิ่มเป้าหมายแล้ว');
}
function armADel(on){aDelArmed=on;const b=$('adel');b.classList.toggle('sure',on);b.textContent=on?'แตะอีกครั้งเพื่อยืนยันลบ':'ลบเป้าหมายนี้'}
async function delAim(){if(!aDelArmed){armADel(true);return}
  const id=acur.id;A=A.filter(x=>x.id!==id);await DB.delIn('aims',id).catch(()=>{});
  adraft=null;DB.setMeta('adraft',null).catch(()=>{});curScr='saved';renderAll();show('aims');toast('ลบแล้ว')}
function aimClick(T){
  const tk=T.closest('[data-atick]');if(tk){tickAim(tk.dataset.atick);return true}
  const am=T.closest('[data-aim]');if(am){const a=aimById(am.dataset.aim);if(a)openAim(a);return true}
  const af=T.closest('[data-af]');if(af){aimF=af.dataset.af;renderAims();return true}
  const du=T.closest('[data-adue]');if(du){$('a-date').value=dueFor(du.dataset.adue);renderAimForm();saveDraftSoon();return true}
  const sp=T.closest('[data-astep]');if(sp){const s=acur.st[+sp.dataset.astep];s.d=s.d?0:Date.now();renderAimForm();saveDraftSoon();return true}
  const rm=T.closest('[data-arm]');if(rm){acur.st.splice(+rm.dataset.arm,1);renderAimForm();saveDraftSoon();return true}
  if(T.closest('#aStepAdd')){if(!addStep())$('a-step').focus();return true}
  if(T.closest('#aDone')){acur.done=acur.done?0:Date.now();renderAimForm();saveDraftSoon();return true}
  if(T.closest('#adel')){delAim();return true}
  if(T.closest('#aNewEnt')){const g=acur.id;openForm(null);cur.g=g;renderFormAims();saveDraftSoon();return true}
  const fa=T.closest('[data-fg]');if(fa){cur.g=cur.g===fa.dataset.fg?null:fa.dataset.fg;renderFormAims();saveDraftSoon();return true}
  return false;
}
/* goal chips inside the feelings form */
function renderFormAims(){const list=activeAims(),x=aimById(cur.g);if(x&&x.done)list.push(x);
  $('fAimWrap').hidden=!list.length;$('fAims').innerHTML=list.map(a=>`<button class="chip ${cur.g===a.id?'on':''}" data-fg="${esc(a.id)}">${esc(a.t)}</button>`).join('')}

/* goals in summaries */
function aimsIn(a,b){const t0=+a,t1=+b;
  return{done:A.filter(x=>x.done>=t0&&x.done<t1),steps:A.flatMap(x=>(x.st||[]).filter(s=>s.d>=t0&&s.d<t1).map(s=>({a:x,s}))),
    lk:E.filter(e=>e.g&&aimById(e.g)&&parse(e.d)>=a&&parse(e.d)<b),act:activeAims()}}
function aimSumCard(id,a,b){const el=$(id),S=aimsIn(a,b);el.hidden=!A.length;if(!A.length)return;
  let h='<h2>เป้าหมาย</h2>';
  if(S.done.length)h+=`<div class="sub">ทำสำเร็จในช่วงนี้</div><ul class="key">${S.done.map(x=>`<li><span class="ok">✓</span><div>${esc(x.t)}<small>${thd(new Date(x.done))}</small></div></li>`).join('')}</ul>`;
  if(S.steps.length)h+=`<div class="fl"><span>ขั้นตอนที่ทำได้ในช่วงนี้</span><b>${S.steps.length} ขั้น</b></div>`;
  if(S.lk.length){const m=avg(S.lk);h+=`<div class="fl"><span>บันทึกเรื่องเป้าหมาย</span><b>${S.lk.length} เรื่อง · ${moodLbl(m)}</b></div>`}
  if(S.act.length)h+=`<div class="sub" style="margin-top:8px">กำลังทำ</div>${S.act.slice(0,5).map(x=>`<div class="fl"><span>${esc(x.t)}</span><b>${x.st&&x.st.length?aimPct(x)+'%':x.due?(daysTo(x.due)>=0?`อีก ${daysTo(x.due)} วัน`:'เลยกำหนด'):''}</b></div>`).join('')}`;
  el.innerHTML=h;
}
function aimText(a,b){if(!A.length)return'';const S=aimsIn(a,b);let t='\n--- เป้าหมาย ---\n';
  if(S.done.length)t+=`ทำสำเร็จในช่วงนี้: ${S.done.map(x=>`${x.t} (${thd(new Date(x.done))})`).join(', ')}\n`;
  for(const x of S.steps)t+=`- ทำขั้นตอน "${x.s.t}" ของเป้า "${x.a.t}" เมื่อ ${thd(new Date(x.s.d))}\n`;
  if(S.act.length){t+='กำลังทำ:\n';for(const x of S.act){const n=(x.st||[]).length;t+=`- ${x.t}${x.due?` · ${dueTxt(x)}`:''}${n?` · ขั้นตอน ${stepsDone(x)}/${n} (${(x.st||[]).map(s=>(s.d?'✓ ':'○ ')+s.t).join(', ')})`:''}${x.w?` · เหตุผล: ${x.w.replace(/\n/g,' ')}`:''}\n`}}
  return t;
}

/* ---------- health checkups (ผลตรวจสุขภาพ) ---------- */
/* preset lab items: key, name, Thai hint, unit, default high limit, default low limit (general adult values, editable in-app) */
const LABP=[['egfr','eGFR','การทำงานของไต','mL/min',null,60],['cr','Creatinine','ค่าไต','mg/dL',1.2,null],['bun','BUN','ของเสียในเลือด','mg/dL',20,null],
  ['a1c','HbA1c','น้ำตาลสะสม','%',6.5,null],['fbs','FBS','น้ำตาลอดอาหาร','mg/dL',100,null],
  ['ldl','LDL','ไขมันเลว','mg/dL',100,null],['hdl','HDL','ไขมันดี','mg/dL',null,40],['tg','Triglyceride','ไตรกลีเซอไรด์','mg/dL',150,null],['chol','Cholesterol','คอเลสเตอรอลรวม','mg/dL',200,null],
  ['ua','Uric acid','กรดยูริก','mg/dL',7,null],['sbp','ความดันตัวบน','','mmHg',140,null],['dbp','ความดันตัวล่าง','','mmHg',90,null]];
let L=[],LDEF={cu:[],th:{}},ldraft=null,lOrig='',lDelArmed=false,labWho=null,labItem=null,lcur={id:null,v:{}};
const fv=x=>String(Math.round(x*100)/100);
function labDefs(){return[...LABP.map(p=>({k:p[0],n:p[1],h:p[2],u:p[3],hi:p[4],lo:p[5]})),...(LDEF.cu||[]).map(c=>({k:c.k,n:c.n,h:'',u:c.u||'',hi:null,lo:null,my:1}))]}
const labDef=k=>labDefs().find(d=>d.k===k);
function thr(k){const o=(LDEF.th||{})[k];if(o)return{hi:o.hi==null?null:+o.hi,lo:o.lo==null?null:+o.lo};const d=labDef(k)||{};return{hi:d.hi==null?null:d.hi,lo:d.lo==null?null:d.lo}}
function flagOf(k,x){const t=thr(k);return t.hi!=null&&x>t.hi?'hi':t.lo!=null&&x<t.lo?'lo':''}
const flagTxt=(k,f,long)=>{const t=thr(k);return f==='hi'?`${long?'เกินเกณฑ์ที่ตั้งไว้':'เกิน'} ${fv(t.hi)}`:f==='lo'?`${long?'ต่ำกว่าเกณฑ์ที่ตั้งไว้':'ต่ำกว่า'} ${fv(t.lo)}`:''};
const thrTxt=k=>{const t=thr(k);return[t.lo!=null?`ไม่ต่ำกว่า ${fv(t.lo)}`:'',t.hi!=null?`ไม่เกิน ${fv(t.hi)}`:''].filter(Boolean).join(' · ')};
const labSort=(a,b)=>a.d<b.d?-1:a.d>b.d?1:(a.c||0)-(b.c||0);
const labWhos=()=>{const c={};for(const r of L)c[r.w||'']=(c[r.w||'']||0)+1;return Object.keys(c).sort((a,b)=>c[b]-c[a]||(a<b?-1:1))};
const whoLbl=w=>w||'ไม่ระบุชื่อ';
function labsOf(w){return L.filter(r=>(r.w||'')===(w||'')).sort(labSort)}
/* value of item k before record r (same person) */
function prevOf(r,k){const list=labsOf(r.w).filter(x=>x.id!==r.id&&labSort(x,r)<0&&x.v[k]!=null);return list.length?list[list.length-1]:null}
const diffTxt=(x,p)=>{const d=Math.round((x-p)*100)/100;return d>0?`↑ ${fv(d)}`:d<0?`↓ ${fv(-d)}`:'เท่าเดิม'};
function fixWho(){const ws=labWhos();if(!ws.includes(labWho||''))labWho=ws.length?(L.slice().sort(labSort).pop().w||''):null;return ws}
/* list screen */
function renderLabs(){
  const ws=fixWho(),rs=labWho===null?[]:labsOf(labWho),last=rs[rs.length-1];
  $('lSub').textContent=L.length?`ตรวจ ${rs.length} ครั้ง${last?` · ล่าสุด ${thd(parse(last.d))}`:''}`:'จดผลเลือดและค่าตรวจ เทียบกับครั้งก่อน';
  $('lWho').hidden=ws.length<2;$('lWho').innerHTML=ws.map(w=>`<button class="chip ${w===labWho?'on':''}" data-lwho="${esc(w)}">${esc(whoLbl(w))}</button>`).join('');
  if(!rs.length){$('labs').innerHTML=`<div class="empty">ยังไม่มีผลตรวจ<br>กด + เพื่อจดผลตรวจครั้งแรก</div>`;return}
  const rows=labDefs().map(d=>{const has=rs.filter(r=>r.v[d.k]!=null);if(!has.length)return'';const r=has[has.length-1],x=r.v[d.k],p=has.length>1?has[has.length-2].v[d.k]:null,f=flagOf(d.k,x);
    return`<div class="lr" data-li="${esc(d.k)}"><div><b>${esc(d.n)}</b>${d.h?` <small>${esc(d.h)}</small>`:''}<small class="ln">${thd(parse(r.d))}${p!=null?` · ครั้งก่อน ${fv(p)} · ${diffTxt(x,p)}`:''}${f?` · <em class="lf">${flagTxt(d.k,f)}</em>`:''}</small></div><span class="lv ${f?'lf':''}">${fv(x)} <small>${esc(d.u)}</small></span></div>`}).join('');
  $('labs').innerHTML=`<div class="card"><h2>ค่าล่าสุด</h2><p class="sub">แตะรายการเพื่อดูแนวโน้มและตั้งเกณฑ์เตือน</p>${rows}</div><div class="day"><span><b>ครั้งที่ตรวจ</b></span><span>${rs.length} ครั้ง</span></div>`+rs.slice().reverse().map(labHTML).join('');
}
function labHTML(r){const defs=labDefs().filter(d=>r.v[d.k]!=null),nf=defs.filter(d=>flagOf(d.k,r.v[d.k])).length;
  return`<div class="lab" data-lab="${esc(r.id)}"><div class="mh"><b>${thd(parse(r.d))}</b><span>${nf?`<em class="lf">นอกเกณฑ์ ${nf}</em>`:''}</span></div><p>${defs.map(d=>{const f=flagOf(d.k,r.v[d.k]);return`<span class="${f?'lf':''}">${esc(d.n)} ${fv(r.v[d.k])}</span>`}).join(' · ')}</p>${r.s?`<p class="sub" style="margin:4px 0 0;white-space:pre-wrap">${esc(r.s)}</p>`:''}</div>`}
/* one item: trend + limits */
function renderLabItem(){const d=labDef(labItem);if(!d){show('labs');return}
  const rs=labsOf(labWho).filter(r=>r.v[d.k]!=null),t=thr(d.k);
  $('liTitle').textContent=d.n;$('liSub').textContent=[d.h,d.u,labWhos().length>1?whoLbl(labWho):''].filter(Boolean).join(' · ');
  $('liHi').value=t.hi!=null?fv(t.hi):'';$('liLo').value=t.lo!=null?fv(t.lo):'';$('liUnit').textContent=d.u;
  $('liFig').innerHTML=rs.length?labChart(rs,d.k,t):'<p class="sub">ยังไม่มีค่านี้</p>';
  $('liList').innerHTML=rs.slice().reverse().map((r,i,a)=>{const x=r.v[d.k],p=a[i+1]?a[i+1].v[d.k]:null,f=flagOf(d.k,x);
    return`<div class="fl"><span>${thd(parse(r.d))}${p!=null?` <small class="sub">${diffTxt(x,p)}</small>`:''}</span><b class="${f?'lf':''}">${fv(x)}${f?' !':''}</b></div>`}).join('');
}
function labChart(rs,k,t){const W=320,H=150,P=[28,14,22,12];const vs=rs.map(r=>r.v[k]),lines=[t.hi,t.lo].filter(v=>v!=null);
  let mn=Math.min(...vs,...lines),mx=Math.max(...vs,...lines);if(mn===mx){mn-=1;mx+=1}const pd=(mx-mn)*.15;mn-=pd;mx+=pd;
  const X=i=>rs.length<2?(P[0]+W-P[1])/2:P[0]+i*(W-P[0]-P[1])/(rs.length-1),Y=v=>P[3]+(mx-v)/(mx-mn)*(H-P[2]-P[3]);
  let s=lines.map(v=>`<line x1="${P[0]}" x2="${W-P[1]}" y1="${Y(v)}" y2="${Y(v)}" stroke="#d9603b" stroke-dasharray="4 4" stroke-width="1.2" opacity=".7"/><text x="2" y="${Y(v)+4}" font-size="10" fill="#d9603b">${fv(v)}</text>`).join('');
  if(rs.length>1)s+=`<polyline fill="none" stroke="var(--plum)" stroke-width="2" points="${vs.map((v,i)=>`${X(i)},${Y(v)}`).join(' ')}"/>`;
  s+=vs.map((v,i)=>{const f=flagOf(k,v);return`<circle cx="${X(i)}" cy="${Y(v)}" r="4" fill="${f?'#d9603b':'var(--plum)'}"/>${rs.length<=8||i===rs.length-1||i===0?`<text x="${X(i)}" y="${Y(v)-8}" font-size="11" text-anchor="middle" fill="var(--ink)">${fv(v)}</text>`:''}`}).join('');
  const dl=i=>{const d=parse(rs[i].d);return`${d.getDate()} ${TM[d.getMonth()]} ${String(d.getFullYear()+543).slice(2)}`};
  s+=`<text x="${X(0)}" y="${H-4}" font-size="10" fill="var(--soft)" text-anchor="${rs.length<2?'middle':'start'}">${dl(0)}</text>`+(rs.length>1?`<text x="${X(rs.length-1)}" y="${H-4}" font-size="10" fill="var(--soft)" text-anchor="end">${dl(rs.length-1)}</text>`:'');
  return`<svg viewBox="0 0 ${W} ${H}" class="lchart">${s}</svg>`}
function saveThr(){const k=labItem;if(!k)return;const rd=id=>{const v=$(id).value.trim();return v?num(v):null};
  const hi=rd('liHi'),lo=rd('liLo');if($('liHi').value.trim()&&hi==null||$('liLo').value.trim()&&lo==null){toast('ใส่เป็นตัวเลขนะ');return}
  LDEF.th=Object.assign({},LDEF.th,{[k]:{hi,lo}});LDEF.u=Date.now();DB.setMeta('labdef',LDEF).catch(()=>{});renderLabItem();renderLabs();labCard();toast('ตั้งเกณฑ์แล้ว')}
$('liHi').addEventListener('change',saveThr);$('liLo').addEventListener('change',saveThr);
/* checkup form */
function lState(){return{id:lcur.id,d:$('l-date').value,w:$('l-who').value,v:Object.assign({},lcur.v),s:$('l-note').value}}
function lEmpty(){return!Object.keys(lcur.v).length&&!$('l-note').value.trim()}
function renderLabForm(){
  const w=$('l-who').value.trim(),dv=$('l-date').value,ws=labWhos().filter(Boolean);
  $('lNames').innerHTML=ws.map(n=>`<button class="chip ${n===w?'on':''}" data-lname="${esc(n)}">${esc(n)}</button>`).join('');
  $('lToday').classList.toggle('on',dv===ymd(new Date()));
  const ex=L.find(x=>x.id===lcur.id),me={id:lcur.id||'~',w,d:dv||'9999',c:ex&&ex.d===dv?ex.c||0:Infinity};
  $('lRows').innerHTML=labDefs().map(d=>{const x=lcur.v[d.k],p=prevOf(me,d.k),f=x!=null?flagOf(d.k,x):'';
    return`<div class="lrow"><label for="lv-${esc(d.k)}"><b>${esc(d.n)}</b>${d.h?` <small>${esc(d.h)}</small>`:''}<small class="ln">${p?`ครั้งก่อน ${fv(p.v[d.k])} (${thd(parse(p.d))})`:''}${p&&thrTxt(d.k)?' · ':''}${thrTxt(d.k)?'เกณฑ์ '+thrTxt(d.k):''}</small></label><input id="lv-${esc(d.k)}" data-lv="${esc(d.k)}" class="${f?'lf':''}" inputmode="decimal" autocomplete="off" value="${x!=null?fv(x):''}" placeholder="—"><span>${esc(d.u)}</span></div>`}).join('');
}
function fillLab(st,isEdit){lcur={id:st.id,v:Object.assign({},st.v||{})};$('l-date').value=st.d||ymd(new Date());$('l-who').value=st.w||'';$('l-note').value=st.s||'';$('lcn').value='';$('lcu').value='';
  $('labTitle').textContent=isEdit?'แก้ผลตรวจ':'ผลตรวจใหม่';$('ldel').hidden=!isEdit;armLDel(false)}
function openLab(r){
  if(r)fillLab(r,true);else fillLab({id:null,w:labWho||''},false);
  lOrig=JSON.stringify(lState());
  if(ldraft&&ldraft.id===(r?r.id:null))fillLab(ldraft,!!r);
  show('lab');renderLabForm();
}
$('lRows').addEventListener('input',e=>{const i=e.target.closest('[data-lv]');if(!i)return;const k=i.dataset.lv,v=i.value.trim(),n=v?parseFloat(v.replace(',','.')):null;
  if(n!=null&&isFinite(n)&&n>=0)lcur.v[k]=n;else delete lcur.v[k];i.classList.toggle('lf',lcur.v[k]!=null&&!!flagOf(k,lcur.v[k]));saveDraftSoon()});
$('l-who').addEventListener('input',()=>{renderLabForm();saveDraftSoon()});
$('l-date').addEventListener('input',()=>{renderLabForm();saveDraftSoon()});
$('l-note').addEventListener('input',saveDraftSoon);
function addLabItem(){const n=$('lcn').value.trim();if(!n){$('lcn').focus();return}
  if(labDefs().some(d=>d.n.toLowerCase()===n.toLowerCase())){toast('มีรายการนี้แล้ว');return}
  LDEF.cu=[...(LDEF.cu||[]),{k:'c'+newId(),n,u:$('lcu').value.trim()}];LDEF.u=Date.now();DB.setMeta('labdef',LDEF).catch(()=>{});
  $('lcn').value='';$('lcu').value='';renderLabForm();toast(`เพิ่ม ${n} แล้ว ครั้งหน้าจะมีให้กรอกเลย`)}
async function saveLab(){
  const d=$('l-date').value;if(!d){toast('ใส่วันที่ตรวจก่อนนะ');return}
  const bad=[...document.querySelectorAll('[data-lv]')].find(i=>i.value.trim()&&lcur.v[i.dataset.lv]==null);if(bad){toast('ใส่ค่าเป็นตัวเลขนะ');bad.focus();return}
  if(!Object.keys(lcur.v).length){toast('ใส่ค่าที่ตรวจอย่างน้อย 1 ค่านะ');return}
  const now=Date.now(),data={d,w:$('l-who').value.trim(),v:Object.assign({},lcur.v),s:$('l-note').value,u:now};
  let r=L.find(x=>x.id===lcur.id);const wasEdit=!!r;
  if(r)Object.assign(r,data);else{r=Object.assign({id:lcur.id||newId(),c:now},data);L.push(r)}
  try{await DB.putIn('labs',[r])}catch(_){toast('บันทึกไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม');return}
  ldraft=null;DB.setMeta('ldraft',null).catch(()=>{});curScr='saved';labWho=r.w;
  const nf=Object.keys(r.v).filter(k=>flagOf(k,r.v[k])).length;
  renderAll();show('labs');toast(`${wasEdit?'แก้แล้ว':'บันทึกผลตรวจแล้ว'}${nf?` · นอกเกณฑ์ ${nf} ค่า`:''}`);
}
function armLDel(on){lDelArmed=on;const b=$('ldel');b.classList.toggle('sure',on);b.textContent=on?'แตะอีกครั้งเพื่อยืนยันลบ':'ลบผลตรวจนี้'}
async function delLab(){if(!lDelArmed){armLDel(true);return}
  const id=lcur.id;L=L.filter(x=>x.id!==id);await DB.delIn('labs',id).catch(()=>{});
  ldraft=null;DB.setMeta('ldraft',null).catch(()=>{});curScr='saved';renderAll();show('labs');toast('ลบแล้ว')}
function labClick(T){
  const lw=T.closest('[data-lwho]');if(lw){labWho=lw.dataset.lwho;renderLabs();return true}
  const li=T.closest('[data-li]');if(li){labItem=li.dataset.li;show('labi');return true}
  const lb=T.closest('[data-lab]');if(lb){const r=L.find(x=>x.id===lb.dataset.lab);if(r)openLab(r);return true}
  const ln=T.closest('[data-lname]');if(ln){$('l-who').value=$('l-who').value.trim()===ln.dataset.lname?'':ln.dataset.lname;renderLabForm();saveDraftSoon();return true}
  if(T.closest('#lToday')){$('l-date').value=ymd(new Date());renderLabForm();saveDraftSoon();return true}
  if(T.closest('#lAdd')){addLabItem();return true}
  if(T.closest('#ldel')){delLab();return true}
  return false;
}
function labCard(){const ws=fixWho(),rs=labWho===null?[]:labsOf(labWho),last=rs[rs.length-1];
  const fl=last?labDefs().filter(d=>last.v[d.k]!=null&&flagOf(d.k,last.v[d.k])):[];
  $('labCard').innerHTML=`<h2>ผลตรวจสุขภาพ</h2><p class="sub">${last?`ตรวจ ${L.length} ครั้ง · ล่าสุด ${thd(parse(last.d))}${ws.length>1?` (${esc(whoLbl(labWho))})`:''}`:'จดค่าเลือด เช่น eGFR น้ำตาล ไต LDL แล้วดูว่าขึ้นหรือลงจากครั้งก่อน'}</p>${fl.map(d=>`<div class="fl"><span>${esc(d.n)}</span><b class="lf">${fv(last.v[d.k])} ${esc(d.u)}</b></div>`).join('')}<button class="btn light" data-go="labs">${L.length?'ดูผลตรวจ':'จดผลตรวจครั้งแรก'}</button>`}
/* checkups in summaries */
const labsIn=(a,b)=>L.filter(r=>{const d=parse(r.d);return d>=a&&d<b}).sort(labSort);
function labSumCard(id,a,b){const el=$(id),rs=labsIn(a,b);el.hidden=!rs.length;if(!rs.length)return;const many=labWhos().length>1;
  el.innerHTML='<h2>ผลตรวจสุขภาพ</h2>'+rs.map(r=>`<div class="sub" style="margin-top:6px">${thd(parse(r.d))}${many?` · ${esc(whoLbl(r.w))}`:''}</div>`+labDefs().filter(d=>r.v[d.k]!=null).map(d=>{const x=r.v[d.k],p=prevOf(r,d.k),f=flagOf(d.k,x);
    return`<div class="fl"><span>${esc(d.n)}${p?` <small class="sub">${diffTxt(x,p.v[d.k])}</small>`:''}</span><b class="${f?'lf':''}">${fv(x)} ${esc(d.u)}</b></div>`}).join('')).join('')}
function labText(a,b){const rs=labsIn(a,b);if(!rs.length)return'';let t='\n--- ผลตรวจสุขภาพ ---\n';
  for(const r of rs){t+=`[ตรวจวันที่ ${thd(parse(r.d))}]${r.w?` ผลของ: ${r.w}`:''}\n`;
    for(const d of labDefs())if(r.v[d.k]!=null){const x=r.v[d.k],p=prevOf(r,d.k),f=flagOf(d.k,x);
      t+=`- ${d.n}${d.h?` (${d.h})`:''}: ${fv(x)} ${d.u}${p?` · ครั้งก่อน ${fv(p.v[d.k])} เมื่อ ${thd(parse(p.d))}`:''}${f?` · ${flagTxt(d.k,f,1)}`:''}\n`}
    if(r.s)t+=`โน้ต: ${r.s.replace(/\n/g,' ')}\n`}
  return t}

/* ---------- summaries ---------- */
let wOff=0,mOff=0,sumYear=false,wData=[],mData=[],wRange=null,mRange=null,sumView='week';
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
  tally('wTally','wCount',wData);keyList('wKey',wData);drawWeek();$('out-week').hidden=true;wRange=[a,b];aimSumCard('wAims',a,b);labSumCard('wLabs',a,b);foodCard('wFood',a,b,'w');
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
  tally('mTally','mCount',mData);keyList('mKey',mData,6);$('out-month').hidden=true;mRange=[new Date(y,0,1),new Date(y+1,0,1)];aimSumCard('mAims',mRange[0],mRange[1]);labSumCard('mLabs',mRange[0],mRange[1]);foodCard('mFood',mRange[0],mRange[1],'y');
}
function renderMonth(){
  $('ycard').hidden=!sumYear;$('mcard').hidden=sumYear;
  $('sumTitle').textContent=sumYear?'สรุปปี':'สรุปเดือน';$('mKeyH').textContent=sumYear?'เรื่องสำคัญของปี':'เรื่องสำคัญของเดือน';
  $('mCopy').textContent=sumYear?'คัดลอกปีนี้ ไปให้ AI สรุป':'คัดลอกเดือนนี้ ไปให้ AI สรุป';
  document.querySelectorAll('#s-month [data-sum]').forEach(b=>b.classList.toggle('on',b.dataset.sum===(sumYear?'y':'m')));
  if(sumYear){renderSumYear();return}
  const a=monthOf(mOff),b=new Date(a.getFullYear(),a.getMonth()+1,1);
  $('mLbl').textContent=`${TMF[a.getMonth()]} ${a.getFullYear()+543}`;
  mData=inRange(a,b);$('mHead').textContent=headline(mData);
  const BD={};for(const e of mData)(BD[e.d.slice(0,10)]||(BD[e.d.slice(0,10)]=[])).push(e);
  let h=['จ','อ','พ','พฤ','ศ','ส','อา'].map(d=>`<i>${d}</i>`).join('')+'<span style="visibility:hidden"></span>'.repeat((a.getDay()+6)%7);
  for(let d=1;d<=new Date(b-1).getDate();d++){const k=ymd(new Date(a.getFullYear(),a.getMonth(),d)),day=BD[k];
    h+=`<span class="${day?'has':''} ${k===ymd(TODAY)?'today':''}" ${day?`style="--c:${col(clampM(avg(day)))}"`:''}>${d}</span>`}
  $('cal').innerHTML=h;tally('mTally','mCount',mData);keyList('mKey',mData);$('out-month').hidden=true;mRange=[a,b];aimSumCard('mAims',a,b);labSumCard('mLabs',a,b);foodCard('mFood',a,b,'m');
}
$('lg').innerHTML=[-2,-1,0,1,2].map(m=>`<em style="background:${col(m)}"></em>`).join('');

function asText(kind){
  const a=kind==='week'?wData:mData,lbl=kind==='week'?$('wLbl').textContent:$('mLbl').textContent;
  const r=kind==='week'?wRange:mRange,ft=r?foodText(r[0],r[1],kind==='week'?'w':sumYear?'y':'m'):'',at=r?aimText(r[0],r[1]):'',lt=r?labText(r[0],r[1]):'';
  let t=`บันทึกความรู้สึก${ft?'และการกิน':''} ${lbl} (${a.length} บันทึก)\nช่วยสรุปว่าช่วงนี้อารมณ์เป็นอย่างไร มีเรื่องอะไรสำคัญ${at?' เป้าหมายคืบหน้าแค่ไหน':''}${lt?' ผลตรวจสุขภาพเปลี่ยนไปจากครั้งก่อนอย่างไร':''}${ft?' การกินเป็นอย่างไรเทียบกับเป้า อาหารกับความรู้สึกสัมพันธ์กันไหม':''} และมีอะไรที่ควรสังเกต\n`;
  for(const e of a){const d=parse(e.d);t+=`\n[วัน${TDF[d.getDay()]} ${thd(d)} ${hm(d)}] ${e.t} · รู้สึก: ${ML[e.m+2]}${aimById(e.g)?` · เป้าหมาย: ${aimById(e.g).t}`:''}${e.s?'\n'+e.s:''}${e.p&&e.p.length?`\n(แนบรูป ${e.p.length} รูป)`:''}\n`}
  return t+at+lt+ft;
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
const pending=()=>[...E,...M,...A,...L].filter(e=>bkMap[e.id]===undefined||(e.u||0)>bkMap[e.id]);
const isMeal=x=>Array.isArray(x.it);
const isAim=x=>Array.isArray(x.st);
const isLab=x=>!!x.v&&typeof x.v==='object'&&!Array.isArray(x.v);
const foodExtra=()=>({days:Object.values(DAYS),goal:GIN,myfoods:MYF,labdef:LDEF});
function markBacked(list){for(const e of list)bkMap[e.id]=e.u||0;DB.setMeta('bkmap',bkMap).catch(()=>{});lsSet('lastBackup',new Date().toISOString());bkInfo();remindCheck()}
function bkInfo(){
  const pn=pending().length,dd=!!lsGet('daysDirty'),nb=$('bkNew');nb.disabled=!pn&&!dd;nb.textContent=pn?`สำรองเรื่องใหม่ (${pn} เรื่อง)`:dd?'สำรองเรื่องใหม่ (น้ำและน้ำหนัก)':'สำรองครบแล้ว ไม่มีเรื่องใหม่';nb.style.opacity=pn||dd?1:.5;
  const n=[...E,...M].reduce((s,e)=>s+(e.p?e.p.length:0),0),last=lsGet('lastBackup');
  const days=last?Math.floor((Date.now()-new Date(last))/864e5):null;
  $('bkInfo').textContent=`${E.length} บันทึก · ${M.length} มื้อ · ${A.length} เป้าหมาย · ${L.length} ผลตรวจ · รูป ${n} รูป · สำรองล่าสุด: ${last?thd(new Date(last))+(days>0?` (${days} วันก่อน)`:' (วันนี้)'):'ยังไม่เคยสำรอง'}`;
  $('bkCard').classList.toggle('warn',pn>0);
  $('verLbl').textContent=`สมุดใจ เวอร์ชัน ${VER}`;goalCard();aimCard();labCard();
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
/* theme: light / dark / follow the phone */
const TH={light:{c:'#fffdfa',i:'ใช้หน้าจอสว่างตลอด'},dark:{c:'#26202c',i:'ใช้หน้าจอมืดตลอด สบายตาตอนกลางคืน'},auto:{i:'สว่างหรือมืดตามที่ตั้งไว้ในมือถือ'}};
let theme=TH[lsGet('theme')]?lsGet('theme'):'auto';
function applyTheme(){
  const r=document.documentElement,f=theme!=='auto';
  if(f)r.dataset.theme=theme;else delete r.dataset.theme;
  $('tcL').content=f?TH[theme].c:'#fffdfa';$('tcD').content=f?TH[theme].c:'#26202c';
  document.querySelectorAll('[data-th]').forEach(b=>b.classList.toggle('on',b.dataset.th===theme));$('thmInfo').textContent=TH[theme].i;
}
$('thmSeg').addEventListener('click',e=>{const b=e.target.closest('[data-th]');if(!b)return;e.stopPropagation();theme=b.dataset.th;lsSet('theme',theme);applyTheme()});
applyTheme();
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
  const list=onlyNew?pending():[...E,...M,...A,...L];
  if(!list.length&&!(onlyNew&&lsGet('daysDirty'))){toast('สำรองครบแล้ว ไม่มีเรื่องใหม่');return}
  toast('กำลังเตรียมไฟล์…');
  const zip=new JSZip(),small=await smallList(list.filter(x=>!isAim(x)&&!isLab(x)));
  const out=small.map(e=>{const c=Object.assign({},e);c.p=(e.p||[]).map((d,i)=>{const name=`photos/${e.id}-${i+1}.jpg`;zip.file(name,d.slice(d.indexOf(',')+1),{base64:true});return name});return c});
  zip.file('data.json',JSON.stringify(Object.assign({app:'samudjai',version:VER,exported:new Date().toISOString(),kind:onlyNew?'new':'all',entries:out.filter(x=>!isMeal(x)),meals:out.filter(isMeal),aims:list.filter(isAim),labs:list.filter(isLab)},foodExtra())));
  const blob=await zip.generateAsync({type:'blob',compression:'STORE'});
  if(await saveFile(blob,`samudjai-${onlyNew?'new':'all'}-${stamp()}.zip`,'application/zip')){markBacked(list);lsSet('daysDirty','');toast(`สำรองแล้ว ${list.length} เรื่อง · ไฟล์ ${kb(blob.size)}`)}
}
async function exportJson(){
  toast('กำลังเตรียมไฟล์…');
  const blob=new Blob([JSON.stringify(Object.assign({app:'samudjai',version:VER,exported:new Date().toISOString(),entries:await smallList(E),meals:await smallList(M),aims:A,labs:L},foodExtra()))],{type:'application/json'});
  if(await saveFile(blob,`samudjai-all-${stamp()}.json`,'application/json')){markBacked([...E,...M,...A,...L]);lsSet('daysDirty','');toast(`สำรองแล้ว ${E.length+M.length+A.length+L.length} เรื่อง · ไฟล์ ${kb(blob.size)}`)}
}
const validEntry=e=>e&&typeof e.id==='string'&&typeof e.d==='string'&&/^\d{4}-\d{2}-\d{2}/.test(e.d)&&Number.isInteger(e.m)&&e.m>=-2&&e.m<=2;
const validAim=a=>a&&typeof a.id==='string'&&typeof a.t==='string'&&a.t.trim();
const cleanAim=a=>({id:a.id,t:a.t,w:String(a.w||''),due:/^\d{4}-\d{2}-\d{2}$/.test(a.due)?a.due:'',st:(Array.isArray(a.st)?a.st:[]).filter(s=>s&&typeof s.t==='string').map(s=>({t:s.t,d:+s.d||0})),done:+a.done||0,c:+a.c||0,u:+a.u||0});
const validLab=r=>r&&typeof r.id==='string'&&typeof r.d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.d)&&r.v&&typeof r.v==='object'&&!Array.isArray(r.v);
const cleanLab=r=>{const v={};for(const k in r.v){const n=+r.v[k];if(typeof k==='string'&&k.length<40&&isFinite(n)&&n>=0)v[k]=n}return{id:r.id,d:r.d,w:String(r.w||''),v,s:String(r.s||''),c:+r.c||0,u:+r.u||0}};
const validMeal=m=>m&&typeof m.id==='string'&&typeof m.d==='string'&&/^\d{4}-\d{2}-\d{2}/.test(m.d)&&Array.isArray(m.it);
function cleanMeal(m){const fx=Array.isArray(m.fx)?m.fx.filter(x=>typeof x==='string'):[];
  const it=m.it.filter(i=>i&&typeof i.n==='string').map(i=>{const o={n:i.n,u:String(i.u||'ส่วน'),q:+i.q>0?+i.q:1,tg:TIPS[i.tg]?i.tg:''};for(const x of NK)o[x]=+i[x]||0;return o});
  return{id:m.id,d:m.d,k:MKL[m.k]?m.k:'s',it,m:Number.isInteger(m.m)&&m.m>=-2&&m.m<=2?m.m:null,fx,s:String(m.s||''),p:Array.isArray(m.p)?m.p.filter(p=>typeof p==='string'&&p.startsWith('data:image/')):[],c:m.c||0,u:m.u||0}}
async function importFile(file){
  toast('กำลังนำเข้า…');
  let data;
  try{
    if(/\.zip$/i.test(file.name)||file.type.includes('zip')){
      const zip=await JSZip.loadAsync(file),j=zip.file('data.json');if(!j)throw 0;
      data=JSON.parse(await j.async('string'));
      for(const e of [...(data.entries||[]),...(Array.isArray(data.meals)?data.meals:[])])e.p=await Promise.all((e.p||[]).map(async p=>{if(String(p).startsWith('data:'))return p;const f=zip.file(p);return f?'data:image/jpeg;base64,'+await f.async('base64'):null})).then(a=>a.filter(Boolean));
    }else data=JSON.parse(await file.text());
  }catch(_){toast('ไฟล์นี้เปิดไม่ได้ ใช้ไฟล์สำรองจากสมุดใจนะ');return}
  const inc=(data&&Array.isArray(data.entries)?data.entries:[]).filter(validEntry);
  const incM=(data&&Array.isArray(data.meals)?data.meals:[]).filter(validMeal),incD=(data&&Array.isArray(data.days)?data.days:[]).filter(d=>d&&/^\d{4}-\d{2}-\d{2}$/.test(d.k));
  const incA=(data&&Array.isArray(data.aims)?data.aims:[]).filter(validAim),incL=(data&&Array.isArray(data.labs)?data.labs:[]).filter(validLab);
  if(!inc.length&&!incM.length&&!incD.length&&!incA.length&&!incL.length){toast('ไม่พบบันทึกในไฟล์นี้');return}
  const map=new Map(E.map(e=>[e.id,e]));const put=[];let added=0,updated=0;
  for(const e of inc){const x={id:e.id,d:e.d,t:String(e.t||ML[e.m+2]),m:e.m,s:String(e.s||''),p:Array.isArray(e.p)?e.p.filter(p=>typeof p==='string'&&p.startsWith('data:image/')):[],c:e.c||0,u:e.u||0};if(typeof e.g==='string'&&e.g)x.g=e.g;
    const old=map.get(e.id);
    if(!old){map.set(x.id,x);put.push(x);added++}
    else if((x.u||0)>(old.u||0)){map.set(x.id,x);put.push(x);updated++}}
  const mm=new Map(M.map(m=>[m.id,m])),putM=[];
  for(const m of incM){const x=cleanMeal(m),old=mm.get(x.id);if(!old){mm.set(x.id,x);putM.push(x);added++}else if(x.u>(old.u||0)){mm.set(x.id,x);putM.push(x);updated++}}
  const am=new Map(A.map(a=>[a.id,a])),putA=[];
  for(const a of incA){const x=cleanAim(a),old=am.get(x.id);if(!old){am.set(x.id,x);putA.push(x);added++}else if(x.u>(old.u||0)){am.set(x.id,x);putA.push(x);updated++}}
  const lm=new Map(L.map(r=>[r.id,r])),putL=[];
  for(const r of incL){const x=cleanLab(r),old=lm.get(x.id);if(!old){lm.set(x.id,x);putL.push(x);added++}else if(x.u>(old.u||0)){lm.set(x.id,x);putL.push(x);updated++}}
  const ld=data.labdef;if(ld&&typeof ld==='object'){const ks=new Set((LDEF.cu||[]).map(c=>c.k));LDEF.cu=[...(LDEF.cu||[]),...(Array.isArray(ld.cu)?ld.cu:[]).filter(c=>c&&typeof c.k==='string'&&typeof c.n==='string'&&!ks.has(c.k)).map(c=>({k:c.k,n:c.n,u:String(c.u||'')}))];
    if(ld.th&&typeof ld.th==='object'&&(+ld.u||0)>(LDEF.u||0)){const th={};for(const k in ld.th){const o=ld.th[k];if(o&&typeof o==='object')th[k]={hi:o.hi==null||!isFinite(+o.hi)?null:+o.hi,lo:o.lo==null||!isFinite(+o.lo)?null:+o.lo}}LDEF.th=Object.assign({},LDEF.th,th);LDEF.u=+ld.u}
    DB.setMeta('labdef',LDEF).catch(()=>{})}
  const putD=[];for(const d of incD){const old=DAYS[d.k];if(!old||(d.u||0)>(old.u||0)){const x={k:d.k,w:num(d.w),wt:Math.max(0,+d.wt||0),run:!!d.run,u:d.u||0};DAYS[d.k]=x;putD.push(x)}}
  if(data.goal&&calcGoal(data.goal)&&(!GIN||(data.goal.u||0)>(GIN.u||0))){const g=data.goal;GIN={sex:g.sex==='f'?'f':'m',act:+g.act||1.4,age:num(g.age),h:num(g.h),w:num(g.w),t:num(g.t),k:num(g.k),p:num(g.p),u:g.u||0};GOAL=calcGoal(GIN);DB.setMeta('goal',GIN).catch(()=>{})}
  if(Array.isArray(data.myfoods)){const names=new Set(MYF.map(f=>f.n));for(const f of data.myfoods)if(f&&typeof f.n==='string'&&!names.has(f.n)&&isFinite(+f.k)){MYF.push({n:f.n,u:'ส่วน',k:+f.k,p:+f.p||0,c:0,f:0,na:0,sg:0,tg:'',my:1});names.add(f.n)}DB.setMeta('myfoods',MYF).catch(()=>{})}
  try{await DB.putMany(put);await DB.putIn('meals',putM);await DB.putIn('days',putD);await DB.putIn('aims',putA);await DB.putIn('labs',putL)}catch(_){toast('นำเข้าไม่สำเร็จ พื้นที่ในเครื่องอาจเต็ม');return}
  E=[...map.values()];M=[...mm.values()];A=[...am.values()];L=[...lm.values()];for(const x of [...put,...putM,...putA,...putL])bkMap[x.id]=x.u||0;DB.setMeta('bkmap',bkMap).catch(()=>{});renderAll();bkInfo();
  if(!added&&!updated&&putD.length){toast(`นำเข้าแล้ว ข้อมูลน้ำและน้ำหนัก ${putD.length} วัน`);return}
  toast(added||updated?`นำเข้าแล้ว เพิ่มใหม่ ${added} เรื่อง${updated?` อัปเดต ${updated} เรื่อง`:''}`:'ทุกเรื่องในไฟล์มีอยู่แล้ว ไม่มีอะไรซ้ำ');
}
$('bkNew').onclick=()=>exportZip(true).catch(()=>toast('สำรองไม่สำเร็จ ลองอีกครั้ง'));
$('bkZip').onclick=()=>exportZip(false).catch(()=>toast('สำรองไม่สำเร็จ ลองอีกครั้ง'));
$('bkJson').onclick=()=>exportJson().catch(()=>toast('สำรองไม่สำเร็จ ลองอีกครั้ง'));
$('imBtn').onclick=()=>$('imFile').click();
$('imFile').addEventListener('change',ev=>{const f=ev.target.files[0];ev.target.value='';if(f)importFile(f)});

/* ---------- navigation ---------- */
const SCR=['list','new','week','month','more','food','meal','goal','aims','aim','labs','labi','lab'];
const NAVOF={week:'sum',month:'sum',goal:'more',aims:'more',aim:'more',labs:'more',labi:'more',lab:'more'};
function show(v){
  if(v==='sum')v=sumView;
  if(v==='week'||v==='month')sumView=v;
  if(curScr==='new'&&v!=='new'){flushDraft();if(draft)toast('เก็บที่พิมพ์ไว้ให้แล้ว กด + เพื่อพิมพ์ต่อ')}
  if(curScr==='aim'&&v!=='aim'){flushDraft();if(adraft)toast('เก็บที่พิมพ์ไว้ให้แล้ว แตะเป้าเดิมหรือกด + เพื่อพิมพ์ต่อ')}
  if(curScr==='lab'&&v!=='lab'){flushDraft();if(ldraft)toast('เก็บที่จดไว้ให้แล้ว แตะผลตรวจเดิมหรือกด + เพื่อจดต่อ')}
  if(curScr==='meal'&&v!=='meal'){flushDraft();if(mdraft)toast('เก็บที่จดไว้ให้แล้ว กด + ในหน้าอาหารเพื่อจดต่อ')}
  if(v==='goal'&&curScr!=='goal')openGoal();
  curScr=v;
  const sv=v==='new'||v==='meal'||v==='goal'||v==='aim'||v==='lab',fab=$('fab');fab.textContent=sv?'บันทึก':'+';fab.classList.toggle('fsave',sv);fab.setAttribute('aria-label',sv?'บันทึก':v==='food'?'จดมื้อใหม่':v==='aims'?'เพิ่มเป้าหมาย':v==='labs'||v==='labi'?'จดผลตรวจใหม่':'บันทึกใหม่');
  SCR.forEach(s=>$('s-'+s).hidden=s!==v);
  document.querySelectorAll('.nav [data-go]').forEach(b=>b.classList.toggle('on',b.dataset.go===(NAVOF[v]||v)));
  if(v==='week')drawWeek();
  if(v==='food')renderFood();
  if(v==='more')bkInfo();
  if(v==='aims')renderAims();
  if(v==='labs')renderLabs();
  if(v==='labi')renderLabItem();
  $('s-'+v).scrollTop=0;
}
document.addEventListener('click',ev=>{
  const T=ev.target;
  if(T.closest('#fab')){curScr==='new'?save():curScr==='meal'?saveMeal():curScr==='goal'?saveGoal():curScr==='aim'?saveAim():curScr==='lab'?saveLab():curScr==='labs'||curScr==='labi'?openLab(null):curScr==='food'?openMeal(null):curScr==='aims'?openAim(null):openForm(null);return}
  const g=T.closest('[data-go]');if(g){show(g.dataset.go);return}
  if(aimClick(T))return;
  if(labClick(T))return;
  const pi=T.closest('[data-ph]');if(pi){const lb=document.createElement('div');lb.className='lb';lb.innerHTML=`<img src="${esc(pi.src)}" alt="">`;lb.onclick=()=>lb.remove();$('app').appendChild(lb);return}
  const cp=T.closest('[data-crop]');if(cp){const i=+cp.dataset.crop,arr=phArr();cropImage(arr[i]).then(d=>{if(d){arr[i]=d;renderPhotos();saveDraftSoon()}});return}
  const rp=T.closest('[data-rmph]');if(rp){phArr().splice(+rp.dataset.rmph,1);renderPhotos();saveDraftSoon();return}
  if(T.closest('#addph')){$('f-file').click();return}
  if(T.closest('#del')){del();return}
  if(T.closest('#mdel')){delMeal();return}
  const ml=T.closest('[data-meal]');if(ml){const m=M.find(x=>x.id===ml.dataset.meal);if(m)openMeal(m);return}
  const fl=T.closest('[data-fday]');if(fl){fSel=fl.dataset.fday;show('food');return}
  const fd=T.closest('[data-fd]');if(fd){const d=parse(fSel);d.setDate(d.getDate()+(+fd.dataset.fd));fSel=ymd(d);renderFood();$('s-food').scrollTop=0;return}
  const cu=T.closest('[data-cup]');if(cu){const i=+cu.dataset.cup,have=((DAYS[fSel]||{}).wt||0)/250;saveDay(fSel,{wt:(i+1===have?i:i+1)*250});renderFood();return}
  const fa=T.closest('[data-fadd]');if(fa){const f=FR[+fa.dataset.fadd];if(f)addItem(f);return}
  if(T.closest('[data-fman]')){$('fMan').hidden=false;$('mn').value=$('fq').value.trim();$('fq').value='';renderSearch();$('mk').focus();return}
  const qu=T.closest('[data-qu]');if(qu){const i=mcur.it[+qu.dataset.qu];i.q=Math.min(10,i.q+.5);renderMeal();saveDraftSoon();return}
  const qd=T.closest('[data-qd]');if(qd){const i=mcur.it[+qd.dataset.qd];i.q=Math.max(.5,i.q-.5);renderMeal();saveDraftSoon();return}
  const ri=T.closest('[data-rmit]');if(ri){mcur.it.splice(+ri.dataset.rmit,1);renderMeal();saveDraftSoon();return}
  const mk=T.closest('[data-mk]');if(mk){mcur.k=mk.dataset.mk;renderMeal();saveDraftSoon();return}
  const am=T.closest('[data-am]');if(am){const v=+am.dataset.am;mcur.m=mcur.m===v?null:v;renderMeal();saveDraftSoon();return}
  const fx=T.closest('[data-fx]');if(fx){const v=fx.dataset.fx,i=mcur.fx.indexOf(v);i<0?mcur.fx.push(v):mcur.fx.splice(i,1);renderMeal();saveDraftSoon();return}
  const mb=T.closest('[data-mback]');if(mb){mBack(+mb.dataset.mback);saveDraftSoon();return}
  const sx=T.closest('[data-sex]');if(sx){gEdit.sex=sx.dataset.sex;renderGoalForm();return}
  const ac=T.closest('[data-act]');if(ac){gEdit.act=+ac.dataset.act;renderGoalForm();return}
  const en=T.closest('.ent');if(en){const e=E.find(x=>x.id===en.dataset.id);if(e)openForm(e);return}
  const md=T.closest('.mood');if(md){setMood(+md.dataset.m);saveDraftSoon();return}
  const bk=T.closest('[data-back]');if(bk){setBack(+bk.dataset.back);saveDraftSoon();return}
  const w=T.closest('[data-w]');if(w){wOff+=+w.dataset.w;renderWeek();return}
  const dy=T.closest('[data-day]');if(dy){sel=dy.dataset.day;renderList();return}
  const hh=T.closest('[data-h]');if(hh){hOff+=(yearMode?12:1)*hh.dataset.h;renderList();return}
  const sg=T.closest('[data-mode]');if(sg){yearMode=sg.dataset.mode==='y';renderList();return}
  const ym=T.closest('[data-ym]');if(ym){hOff=offOf(new Date(+ym.dataset.yy,+ym.dataset.ym,1));yearMode=false;renderList();return}
  const mo=T.closest('[data-mo]');if(mo){mOff+=(sumYear?12:1)*mo.dataset.mo;renderMonth();return}
  const su=T.closest('[data-sum]');if(su){const v=su.dataset.sum;if(v==='w'){show('week');return}sumYear=v==='y';renderMonth();show('month');return}
  const yb=T.closest('[data-yb]');if(yb){mOff=offOf(new Date(monthOf(mOff).getFullYear(),+yb.dataset.yb,1));sumYear=false;renderMonth();return}
});
let tt;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),2600)}
function renderAll(){TODAY=new Date();renderList();renderWeek();renderMonth();renderFood();renderAims();renderLabs();if(curScr==='labi')renderLabItem()}
document.addEventListener('visibilitychange',()=>{if(document.hidden){flushDraft();return}
  const was=ymd(TODAY);TODAY=new Date();if(ymd(TODAY)!==was){if(sel===was)sel=ymd(TODAY);if(fSel===was)fSel=ymd(TODAY);renderAll()}});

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
  try{await DB.open();E=(await DB.all())||[];draft=(await DB.getMeta('draft'))||null;bkMap=(await DB.getMeta('bkmap'))||{};
    M=(await DB.allOf('meals'))||[];for(const d of (await DB.allOf('days'))||[])DAYS[d.k]=d;
    GIN=(await DB.getMeta('goal'))||null;GOAL=calcGoal(GIN);MYF=(await DB.getMeta('myfoods'))||[];mdraft=(await DB.getMeta('mdraft'))||null;
    A=(await DB.allOf('aims'))||[];adraft=(await DB.getMeta('adraft'))||null;
    L=(await DB.allOf('labs'))||[];LDEF=Object.assign({cu:[],th:{}},(await DB.getMeta('labdef'))||{});ldraft=(await DB.getMeta('ldraft'))||null}
  catch(_){toast('เปิดที่เก็บข้อมูลไม่ได้ ถ้าใช้โหมดส่วนตัวอยู่ ให้ปิดก่อน')}
  renderAll();setTimeout(remindCheck,1500);
})();
}
