// Product desk: isolated store, same application and legacy batch bridge.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const root = $('productDesk');
const modal = $('productEdit');
const clone = item => JSON.parse(JSON.stringify(item));
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const blankTest = () => ({status:'Pending',evidence:''});
const currencies = ['USD','IDR','SGD','MYR','EUR','GBP','AUD','CAD'];
const quote = (vendor='',unit='',min='',extra='',days='') => ({vendor,unit,min,extra,days,until:'',spec:'',ref:'',test:blankTest()});
const product = () => ({name:'',currency:'USD',goal:'',requirement:'',need:'',budget:'',price:'',fee:0,deadline:30,quotes:[],pick:0,log:[],closed:false});
const example = {...product(),name:'Lay-flat sketchbook',goal:'Artists can draw with both hands free.',requirement:'Stays open on a desk without support for 60 seconds.',need:200,budget:1000,price:12,fee:2,
  quotes:[{...quote('Studio Paper',4,200,60,18),spec:'Thread sewn · 120 gsm',ref:'Sample A'},
          {...quote('North Press',3.6,300,90,24),spec:'Glue bound · 120 gsm',ref:'Sample B'}]};
let sample = clone(example);
let book = {version:1,current:-1,items:[]};

let blocked = false;
let preview = true;
let tab = 'Overview';
let current = () => preview ? sample : book.items[book.current];
const cents = n=>Math.round(n*100);
const num = (n,min=0,max=999999999) => Number.isFinite(n)&&n>=min&&n<=max&&Math.round(n*100)/100===n;
const whole = (v,max=99999) => Number.isInteger(v)&&v>0&&v<=max;
const txt = (v,n=800) => typeof v==='string'&&v.length<=n;
const filled = (v,n=800) => txt(v,n)&&v.trim().length>0;
const dateOK = v => txt(v,10)&&(!v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v));

function foreign(q,p){
  return q.fx && q.fx.code!==p.currency;
}
function converted(centsValue,q,p){
  if(!foreign(q,p))return centsValue;
  const scaled=BigInt(Math.round(q.fx.rate*1e8));
  const convertedValue=(BigInt(centsValue)*scaled+50000000n)/100000000n;
  return Number(convertedValue);
}
function validFx(q,p){
  if(!q.fx)return true;
  const {code,rate,date}=q.fx;
  if(!currencies.includes(code)||code===p.currency||!Number.isFinite(rate)||rate<=0||rate>1000000)return false;
  if(!date||!dateOK(date)||date>today()||Math.round(rate*1e8)/1e8!==rate)return false;
  const gross=cents(q.unit)*Math.max(p.need,q.min)+cents(q.extra);
  const cost=converted(gross,q,p);
  return Number.isSafeInteger(cost)&&cost>0;
}
function originalMoney(value,q,p){
  if(!foreign(q,p))return cash(cents(value),p);
  return q.fx.code+' '+value.toLocaleString('en-US',{minimumFractionDigits:Number.isInteger(value)?0:2,maximumFractionDigits:2});
}
function rateSummary(q,p){
  if(!foreign(q,p))return '';
  return `<p>1 ${esc(q.fx.code)} = ${esc(q.fx.rate)} ${esc(p.currency)} · ${q.fx.provider==='Frankfurter'?'Frankfurter':'Manual'} rate dated ${esc(q.fx.date)}</p>`;
}
function currencyFields(q,p,reorder){
  const code=q.fx?.code||p.currency;
  return field('Supplier currency','quoteCode',code,{type:currencies})+
    `<div id="rateBox">${field('Rate','manualRate',reorder?'':q.fx?.rate??'',{type:'number',min:.00000001,max:1000000,step:.00000001,optional:true})}</div>`+
    `<div id="rateDate">${field('Rate date','asOf',reorder?'':q.fx?.date??today(),{type:'date',optional:true})}</div>`+
    `<small class="zpWide" id="rateTip"></small>`;
}

function wireRateFeed(){const tip=document.getElementById('rateTip');if(tip)tip.textContent='Enter your bank’s rate manually. No quote is sent to a rate service.';}
function setupRate(p){
  const form=modal.querySelector('form');
  const {quoteCode,manualRate,asOf}=form.elements;
  asOf.max=today();
  function refresh(){
    const code=quoteCode.value;
    const show=code!==p.currency;
    $('rateBox').hidden=!show;
    $('rateDate').hidden=!show;
    manualRate.disabled=asOf.disabled=!show;
    manualRate.required=asOf.required=show;
    manualRate.parentNode.firstChild.nodeValue=`${p.currency} per 1 ${code}`;
    $('rateTip').textContent=show?
      `Enter both price and extras in ${code}. Use a dated rate from your bank. Total is converted to ${p.currency}.`:
      `All quote amounts in ${code}.`;
  }
  quoteCode.onchange=()=>{
    manualRate.value='';
    asOf.value=today();
    refresh();
  };
  refresh();
  wireRateFeed(form,p);
  if(!manualRate.value)return;
  const active=p.quotes.find(v=>v.fx?.code===quoteCode.value&&v.fx.date===asOf.value&&v.fx.rate===manualRate.valueAsNumber);
  if(active?.fx?.provider==='Frankfurter')manualRate.dataset.provider='Frankfurter';
}
function isPhoto(value){
  return typeof value==='string' && value.length<=135000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value);
}
function showPhoto(value){
  return isPhoto(value)?`<details><summary>View sample photo</summary><img class="zpPhoto" src="${value}" alt="Sample observation"></details>`:'';
}
async function reducePhoto(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12000000)throw Error('Use a JPEG, PNG or WebP under 12 MB.');
  const src=URL.createObjectURL(file);
  try{
    const img=new Image();
    img.src=src;
    await img.decode();
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    for(const dimension of [900,680,480,320]){
      const factor=Math.min(1,dimension/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*factor));
      canvas.height=Math.max(1,Math.round(img.height*factor));
      ctx.fillStyle='white';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const result=canvas.toDataURL('image/jpeg',.75);
      if(isPhoto(result))return result;
    }
    throw Error('Please use a smaller photo.');
  }finally{
    URL.revokeObjectURL(src);
  }
}
function photoControl(){
  return `<label class="zpWide">Sample photo (optional)<input id="testImage" type="file" accept="image/jpeg,image/png,image/webp"></label>
    <small class="zpWide">${preview||rehearsal?'Practice only. Use a fictional photo.':'One compressed copy per observation, included in backups. Keep your original.'}</small>
    <div id="imageNote" class="zpWide" aria-live="polite"></div>`;
}
function wirePhoto(setPhoto){
  const picker=$('testImage');
  const status=$('imageNote');
  const submit=modal.querySelector('[type=submit]');
  picker.onchange=async()=>{
    setPhoto(null);
    const file=picker.files[0];
    status.textContent='';
    if(!file)return;
    picker.disabled=true;
    submit.disabled=true;
    status.textContent='Preparing local copy…';
    try{
      const image=await reducePhoto(file);
      setPhoto(image);
      status.innerHTML=showPhoto(image);
      status.firstChild.open=true;
    }catch(error){
      status.textContent=error.message;
      picker.value='';
    }finally{
      picker.disabled=false;
      submit.disabled=false;
    }
  };
}

function savePacket(packet){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(packet)],{type:'application/json'}));
  link.download=`Zigkite-${packet.type}-${today()}.json`;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
function reviewStatus(r){
  if(!r)return '';
  return `<p class="zpDelta"><b>Review · ${esc(r.status)}</b> ${esc(r.reviewer)}<br>${esc(r.comment||'Awaiting a response file.')}</p>`;
}
function validReview(r){
  return !r||(filled(r.id,80)&&filled(r.reviewer,80)&&['Pending','Approved','Changes requested'].includes(r.status)&&txt(r.comment));
}
function snapshot(p){
  const q=p.quotes[p.pick];
  const a=assess(p,q);
  return [p.name,`Supplier: ${q.vendor} · ${q.ref}`,`Specification: ${q.spec}`,
    `Quantity: ${a.count} · Lead time: ${q.days} days`,
    `Total: ${p.currency} ${a.cost/100} · Budget: ${p.currency} ${p.budget}`,
    `Unit price: ${q.fx?.code||p.currency} ${q.unit} · extras: ${q.extra}`,
    q.fx?`${q.fx.provider==='Frankfurter'?'Frankfurter':'Manual'} rate ${q.fx.rate} on ${q.fx.date}`:'',
    `Test: ${p.requirement}`,`Result: ${q.test.status} · ${q.test.evidence}`
  ].filter(Boolean).join('\n');
}
function reviewPanel(){
  const p=current();
  const q=p.quotes[p.pick];
  const eligible=!preview&&!p.closed&&q&&assess(p,q).ready;
  const request=eligible?`<p>Manually send only the selected quote, totals and test text shown below. Photos and other products stay private.</p>
    <details><summary>Preview request</summary><p>${esc(snapshot(p))}</p></details>
    ${field('Reviewer name','reviewer',p.review?.reviewer||'',{wide:true})}
    <p>Exporting starts a new review and replaces any prior response. Recording this decision will require an approval.</p>`:
    '<p>To request review, select a saved product and a passing, eligible quote first.</p>';
  dialog('Team review',`${reviewStatus(p.review)}
    <p>Exchange files with another Zigkite user. Review files are advisory, not authenticated signatures. Confirm the sender yourself.</p>
    <label>Open request or response<input id="reviewFile" type="file" accept=".json"></label>${request}`,
    eligible?'Export request':'',data=>{
      const review={id:crypto.randomUUID(),reviewer:data.reviewer,status:'Pending',comment:''};
      if(!change(draft=>draft.review=review))return false;
      savePacket({type:'request',id:review.id,reviewer:review.reviewer,summary:snapshot(p)});
      return true;
    });
  $('reviewFile').onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    try{
      const packet=JSON.parse(await file.text());
      if(current()!==p||!filled(packet.id,80)||!filled(packet.reviewer,80))throw Error();
      if(packet.type==='request'&&filled(packet.summary,6000)){
        dialog('Respond to request',`<p>Requested from ${esc(packet.reviewer)}</p><p>${esc(packet.summary)}</p>
          <div class="zpFields">${field('Response','status','Changes requested',{type:['Changes requested','Approved'],wide:true})}${field('Review note','comment','',memo)}</div>`,
          'Download response',reply=>{
            savePacket({type:'response',id:packet.id,reviewer:packet.reviewer,...reply});
            return true;
          });
        return;
      }
      if(packet.type!=='response'||p.closed||p.review?.status!=='Pending'||p.review.id!==packet.id||
          p.review.reviewer!==packet.reviewer||!['Approved','Changes requested'].includes(packet.status)||!filled(packet.comment))throw Error();
      if(!confirm(`${packet.reviewer}: ${packet.status}\n${packet.comment}\nApply this unverified response?`))return;
      if(change(draft=>{
        draft.review.status=packet.status;
        draft.review.comment=packet.comment;
      },'Overview'))modal.close();
    }catch{
      alert('This is not a current review file for this product. Nothing changed.');
    }
  };
}
function validQ(q){
  return q && filled(q.vendor,80)&&num(q.unit,.01,99999999)&&whole(q.min)&&num(q.extra)&&whole(q.days,3650)&&dateOK(q.until)&&txt(q.ref)&&txt(q.spec)&&
    q.test && (!q.test.photo||isPhoto(q.test.photo)) && ['Pending','Pass','Fail'].includes(q.test.status)&&txt(q.test.evidence)&&(q.test.status==='Pending'||filled(q.test.evidence));
}
function validPlan(p){
  return p && (p.demand==null||ZigkiteDemand.valid(p.demand)) && filled(p.name,80)&&currencies.includes(p.currency)&&txt(p.goal)&&filled(p.requirement)&&whole(p.need)&&num(p.budget,0,999999999999)&&num(p.price,.01)&&num(p.fee)&&whole(p.deadline,3650)&&
    Array.isArray(p.quotes)&&validReview(p.review)&&p.quotes.every(q=>validQ(q)&&validFx(q,p))&&Number.isInteger(p.pick)&&p.pick>=0&&p.pick<Math.max(1,p.quotes.length);
}
function validBook(b){
  return b?.version===1&&Array.isArray(b.items)&&Number.isInteger(b.current)&&b.current>=0&&b.current<b.items.length&&b.items.every(p=>validPlan(p)&&(!p.previous||(Array.isArray(p.previous)&&p.previous.every(a=>a&&dateOK(a.date)&&txt(a.vendor)&&txt(a.reason)&&txt(a.evidence)&&txt(a.result)&&txt(a.requirement)&&txt(a.spec))))&&typeof p.closed==='boolean'&&Array.isArray(p.log)&&p.log.every(a=>validPlan(a)&&a.currency===p.currency&&a.quotes[a.pick]?.test.status==='Pass'&&dateOK(a.date)&&a.date&&txt(a.note))&&(!p.closed||p.log.length>0));
}

const storage = window.ZigkiteStorage;
const notice = $('cloudNotice');
const message = $('cloudMessage');
let serverVersion = -1;
let busy = false;
let pendingCopy = null;
let loading = false;
let role = root.dataset.role;
function status(text,problem=false,revision=null){
  message.textContent=text;
  if(revision!==null)message.dataset.revision=revision;
  notice.classList.toggle('issue',problem);
  $('recover').hidden=!pendingCopy;
  $('reload').hidden=!problem;
}
function transferFile(value){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'}));
  a.download=`Zigkite-draft-r${value.draftFromRevision}-${today()}.json`;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
$('recover').onclick=()=>{if(pendingCopy)transferFile(pendingCopy);};
$('reload').onclick=()=>{
  if(pendingCopy&&!confirm('Reload the saved version? You’ll lose this draft unless you downloaded it.'))return;
  pendingCopy=null;
  location.reload();
};
window.addEventListener('beforeunload',e=>{
  if(busy||pendingCopy||sketchChanged){e.preventDefault();e.returnValue='';}
});
function recoveryDraft(before,after,revision){
  // Keep only changed or newly appended products, including their local history.
  const items=[];
  let current=0;
  after.items.forEach((product,index)=>{
    if(index<before.items.length && JSON.stringify(product)===JSON.stringify(before.items[index]))return;
    if(index===after.current)current=items.length;
    items.push(product);
  });
  // A form may have been saved without changing a field.
  if(!items.length)items.push(after.items[after.current]);
  return {version:1,current,items,draftFromRevision:revision};
}
function store(b){
  if(busy||pendingCopy||role==='read'||serverVersion<0){
    alert('Changes cannot be saved right now. Check workspace status.');
    return false;
  }
  if(!validBook(b)){
    alert('Check the quantities, currencies and amounts.');
    return false;
  }
  if(book.items===b.items){
    book=b;
    preview=false;
    return true;
  }
  busy=true;
  root.inert=true;
  status('Saving…');
  const before=book;
  const revision=serverVersion;
  book=b;
  preview=false;
  storage.write(revision,b.items).then(async res=>{
    if(res.type==='opaqueredirect')throw Error('Your session ended. Sign in again in another tab.');
    if(!res.ok){
      if(res.status===403)throw Error('Your session ended or this account cannot edit here. Sign in again in another tab.');
      if(res.status===409)throw Error('A newer change was saved in another tab.');
      if(res.status===422)throw Error('Check the supplied figures and decision records.');
      if(res.status===413)throw Error('Workspace storage limit reached. Download your unsaved copy; reduce photos or restore fewer products.');
      throw Error('Check access, storage and connection.');
    }
    const data=await res.json();
    serverVersion=data.version;
    status(storage.cloud?'Saved to your private Google trial':'Saved in this browser',false,serverVersion);
  }).catch(error=>{
    pendingCopy=recoveryDraft(before,b,revision);
    status(`${error instanceof TypeError?'Could not reach Zigkite.':error.message} Nothing was saved. Download your unsaved copy before reloading.`,true,revision);
  }).finally(()=>{
    busy=false;
    root.inert=!!pendingCopy;
  });
  return true;
}
async function loadShared(){
  // The first load always renders, even in a background tab; later refreshes wait until the page is visible.
  if(busy||loading||modal.open||pendingCopy||(document.hidden&&serverVersion!==-1))return;
  const seen=serverVersion;
  loading=true;
  try{
    let data;
    const embedded=seen===-1?$('initialState'):null;
    if(embedded){
      data=JSON.parse(embedded.textContent);
      embedded.remove();
    }else{
      const response=await storage.read(seen);
      if(busy||modal.open||pendingCopy||seen!==serverVersion)return;
      if(response.type==='opaqueredirect'){
        status('Your session ended. Sign in again to see the latest changes.',true);
        return;
      }
      if(response.status===204){
        if(notice.classList.contains('issue'))status('Up to date',false,seen);
        return;
      }
      if(!response.ok)throw Error();
      data=await response.json();
    }
    if(busy||modal.open||pendingCopy||seen!==serverVersion)return;
    const previousCount=book.items.length;
    const selected=Math.max(0,Math.min(book.current,data.items.length-1));
    const next={version:1,current:data.items.length?selected:-1,items:data.items};
    if(data.items.length&&!validBook(next))throw Error();
    book=next;
    serverVersion=data.version;
    role=data.role;
    if(seen===-1||!previousCount)preview=!book.items.length;
    draw();
    status(role==='read'?'Read only · Export your backup':storage.cloud?'Private trial · Saved':'Saved in this browser',false,serverVersion);
  }catch{
    if(!busy&&!pendingCopy)status('Could not open the saved workspace. Check storage or sign-in; do not clear your data.',true);
  }finally{loading=false;}
}
function change(fn,next=tab){
  const p=clone(current());
  const oldVersion=JSON.stringify([p.name,p.goal,p.requirement,p.need,p.budget,p.price,p.fee,p.deadline,p.pick,p.quotes]);
  fn(p);
  const newVersion=JSON.stringify([p.name,p.goal,p.requirement,p.need,p.budget,p.price,p.fee,p.deadline,p.pick,p.quotes]);
  if(oldVersion!==newVersion && !p.closed && p.review){
    if(current().closed)delete p.review;
    else p.review={...p.review,id:crypto.randomUUID(),status:'Pending',comment:'The offer changed. Export a fresh request.'};
  }
  if(preview) sample=p;
  else {
    const b=clone(book);
    b.items[b.current]=p;
    if(!store(b)) return false;
  }
  tab=next;
  draw();
  return true;
}
function addProduct(p){
  const b=clone(book);
  b.current=b.items.push(p)-1;
  if(!store(b))return false;
  tab='Overview';
  if(sketchOpen){sketch=null;sketchOpen=false;sketchChanged=false;}
  draw();
  return true;
}
function cash(value, plan=current()){
  const rounded=Math.round(value);
  return new Intl.NumberFormat('en-US',{
    style:'currency', currency:plan.currency,
    minimumFractionDigits:rounded%100?2:0, maximumFractionDigits:2
  }).format(rounded/100);
}

function assess(p,q){
  const count=Math.max(p.need,q.min);
  const cost=converted(cents(q.unit)*count+cents(q.extra),q,p);
  const net=cents(p.price)-cents(p.fee);
  const recover=net>0?Math.ceil(cost/net):Infinity;
  const room=cents(p.budget)-cost;
  const margin=(net-cost/count)/cents(p.price)*100;
  // Each check owns its reasons. Never infer a gate by searching the displayed text.
  const terms=[];
  const limits=[];
  if(q.estimate)terms.push('Confirm the supplier, minimum and lead time');
  if(q.until&&q.until<today())terms.push('Quote expired · request an updated price');
  if(room<0)limits.push(`${cash(-room,p)} over budget`);
  if(!q.estimate&&q.days>p.deadline){
    const late=q.days-p.deadline;
    limits.push(`${late} ${late===1?'day':'days'} beyond your lead time limit`);
  }
  if(net<=0)limits.push('Fees use up the selling price. Check your price and fees');
  else if(recover>count)limits.push('Even selling every unit would not cover this order');
  else if(net*count===cost)limits.push('Selling every unit would only break even');
  else if(net*p.need===cost)limits.push('Planned sales only break even. You need to sell more units for a return');
  else if(recover>p.need)limits.push(`Recovering the cost needs ${recover} sales. You planned ${p.need}`);
  const issues=[...terms,...limits];
  if(q.test.status==='Fail')issues.push('Sample failed · retest required');
  return {count,cost,net,room,margin,recover,terms,limits,issues,ready:!issues.length&&q.test.status==='Pass'};
}
function best(p){
  return p.quotes.map((q,i)=>({q,i,...assess(p,q)})).filter(x=>!x.issues.length)
    .sort((a,b)=>Number(b.ready)-Number(a.ready)||a.cost-b.cost||a.q.days-b.q.days)[0];
}
const button = (label,action,style='',index='')=>`<button type="button" class="zpBtn ${style}" data-do="${action}" data-i="${index}">${esc(label)}</button>`;
const metric = (label,value,detail='',tone='')=>`<div${tone?' class="'+tone+'"':''}><span>${esc(label)}</span><strong>${esc(value)}</strong>${detail?`<small>${esc(detail)}</small>`:''}</div>`;
function report(p){
  const q=p.quotes[p.pick];
  if(!q)return '<p>No quote yet.</p>';
  const a=assess(p,q);
  const last=p.log[p.log.length-(p.closed?2:1)];
  let delta='';
  if(last){
    const before=assess(last,last.quotes[last.pick]);
    const changeIn=(diff,name)=>diff===0?`Same ${name}`:
      `${cash(Math.abs(diff),p)} ${diff<0?'less':'more'} ${name}`;
    const count=a.count-before.count;
    const unit=Math.round(a.cost/a.count)-Math.round(before.cost/before.count);
    delta=`<p class="zpDelta"><b>Compared with your last decision</b><br>
      ${changeIn(a.cost-before.cost,'upfront')} · ${changeIn(unit,'per unit')} ·
      ${count===0?'Same quantity':`${Math.abs(count)} ${count>0?'more':'fewer'} units`}</p>`;
  }
  const possible=a.recover<=a.count;
  const budget=a.room<0?'Over budget':'Budget left';
  return `<div class="zpStats" role="group" aria-label="Order economics">
    ${metric('Upfront cash',cash(a.cost,p),`${a.count} units · ${cash(a.cost/a.count,p)} each`)}
    ${metric(budget,cash(Math.abs(a.room),p),`Budget ${cash(cents(p.budget),p)}`,a.room<0?'risk':'')}
    ${metric('Break-even',possible?`${a.recover} ${a.recover===1?'sale':'sales'}`:'Not possible',`Plan: ${p.need} sales`,!possible||a.recover>p.need?'risk':'')}
    ${metric('Margin at sellout',a.margin.toFixed(1)+'%',`${cash(a.net*a.count-a.cost,p)} after fees`,a.margin<=0?'risk':'')}
  </div>${delta}`;
}

function cashStress(p){
  const q=p.quotes[p.pick];
  if(!q)return '';
  const a=assess(p,q);
  const units=Math.floor(p.need*.8);
  const left=units*a.net-a.cost;
  const balance=left<0?`${cash(-left,p)} of the order cost is still uncovered`:
    left===0?'you break even':`${cash(left,p)} remains after covering the order`;
  const budgetAfterExtras=cents(p.budget)-converted(cents(q.extra),q,p);
  const cap=Math.floor(budgetAfterExtras/a.count);
  const ceiling=cap>0?`At this quantity, your budget allows ${cash(cap,p)} per unit in ${p.currency} after extras.`:
    budgetAfterExtras<=0?'Extras alone use the available budget.':'After extras, the budget allows less than 0.01 per unit.';
  return `<section class="stress ${left<0?'shortfall':''}">
    <div><h3>${p.need%5?'If sales fall short':'If sales fall 20%'}</h3>
      <p>At ${units} sales, ${balance}. ${a.count-units} units remain.</p></div>
    <details><summary>Show the calculation</summary>
      <p>Upfront: ${a.count} units at ${originalMoney(q.unit,q,p)}, plus ${originalMoney(q.extra,q,p)} in extras. ${q.fx?'Converted using the saved rate.':''}</p>
      <p>${units} sales at ${cash(a.net,p)} after fees bring in ${cash(a.net*units,p)} against ${cash(a.cost,p)} spent. This is cash flow, not net profit. Unsold stock is not written off.</p>
      <p>${ceiling}</p>
    </details>
  </section>`;
}
function productBrief(p){
  return `<article class="zpPanel"><h2>Product brief</h2><p>${esc(p.goal||'No customer note yet.')}</p><h3>Acceptance test</h3><p>${esc(p.requirement)}</p><h3>Sales assumptions</h3><p>${p.need} units at ${cash(cents(p.price))} · ${cash(cents(p.fee))} fees per sale · up to ${p.deadline} days lead time.</p>${p.closed?button('View history','History'):button('Edit brief','plan')}</article>`;
}
function actionHero(p,next,deciding=false){
  const q=p.quotes[p.pick];
  const pending=next.act==='test'&&q.test.status==='Pending';
  const label=p.closed?'Saved decision':deciding?'In your plan':'Next step';
  const context=q?`${q.vendor}${deciding?' · '+cash(assess(p,q).cost,p)+' upfront':''}`:pageNames[next.key];
  const heading=deciding&&pending?'Decision on hold':next.title;
  const hint=deciding&&pending?`Pass required: ${p.requirement}`:next.hint;
  const notice=role==='read'?'View only · A team editor can make changes.':
    deciding||next.act==='approve'?'No order will be placed.':'';
  const primary=button(deciding&&pending?'Record pass or fail':next.label,next.act,'hot');
  return `<article class="zpHero actionHero">
    <div><small>${label} · ${esc(context)}</small><h2>${esc(heading)}</h2><p>${esc(hint)}</p></div>
    <div class="actionChoice">${primary}${notice?`<small>${notice}</small>`:''}</div>
  </article>`;
}
function overview(p){
  const q=p.quotes[p.pick];
  const next=nextStep(p);
  const hero=actionHero(p,next);
  if(!q){
    if(next.key!=='Validate')return hero+productBrief(p);
    return `${hero}<div class="zpColumns planOptions">${productBrief(p)}
      <article class="zpPanel"><h2>Already sourcing?</h2><p>Compare quotes without closing your price test.</p>
        ${button('Add supplier quote','quote')}</article></div>`;
  }
  const a=assess(p,q);
  const pick=best(p);
  const prices=p.quotes.map(v=>assess(p,v));
  const maxCost=Math.max(1,cents(p.budget),...prices.map(m=>m.cost));
  let rationale;
  if(p.closed)rationale=`${q.vendor} was selected for this round. These are the quotes you reviewed.`;
  else if(pick&&pick.i!==p.pick){
    rationale=`Compare ${pick.q.vendor}: ${cash(pick.cost,p)} for ${pick.count} units. ${pick.ready?'Sample passed.':'Sample test pending.'}`;
  }else if(!pick){
    rationale=next.act==='test'?'A passing sample is still required.':'No quote fits all limits yet. Review the terms before choosing.';
  }else{
    const otherIndex=prices.findIndex((row,i)=>i!==p.pick&&row.cost>a.cost&&row.cost/row.count<a.cost/a.count&&row.count>a.count);
    rationale=otherIndex>=0?`${q.vendor} needs ${cash(prices[otherIndex].cost-a.cost,p)} less upfront. ${p.quotes[otherIndex].vendor} costs less per unit but requires ${prices[otherIndex].count-a.count} more.`:
      `${q.vendor} needs ${cash(a.cost,p)} upfront. ${a.count>p.need?`The minimum adds ${a.count-p.need} extra units.`:'The minimum fits your planned quantity.'}`;
  }
  const bars=p.quotes.map((v,i)=>{
    const m=prices[i];
    const concern=!p.closed&&m.issues.length;
    const note=concern?m.issues[0]:sampleLabel(v);
    return `<div class="zpBar"><div class="zpFlex"><b>${esc(v.vendor)}${i===p.pick?' · in plan':''}</b><strong>${cash(m.cost,p)}</strong></div>
      <div class="zpTrack" aria-hidden="true"><div style="width:${m.cost/maxCost*100}%" class="${concern?'risk':''}"></div></div>
      <small>${m.count} units · ${v.estimate?'Confirm timing':v.days+' days'} · ${esc(note)}</small></div>`;
  }).join('');
  return `${hero}${report(p)}<div class="zpColumns">
    <article class="zpPanel"><h2>Supplier comparison</h2><p>${esc(rationale)}</p>${bars}${button('Compare quotes','Quotes')}</article>
    ${productBrief(p)}</div>${cashStress(p)}`;
}
function sampleLabel(q){
  if(q.estimate)return 'Quote not confirmed';
  if(q.test.status==='Pass')return 'Sample passed';
  if(q.test.status==='Fail')return 'Sample failed';
  return 'Test pending';
}
function sampleButton(q){
  return q.test.status==='Pass'?'Update result':q.test.status==='Fail'?'Record retest':'Record sample result';
}
function quoteCard(p,q,i,suggested){
  const a=assess(p,q);
  const selected=i===p.pick;
  const status=selected?(p.closed?'Chosen':'In your plan'):!p.closed&&suggested===i?'Suggested':'';
  const needsTerms=a.terms.length||a.limits.length;
  const select=!selected?button('Apply quote to plan','pick',suggested===i?'hot':'',i):'';
  const edit=button(q.estimate?'Confirm quote':'Edit quote','quote',selected&&suggested===undefined&&needsTerms?'hot':'quietEdit',i);
  const primary=selected&&!needsTerms&&!a.ready&&(suggested===i||suggested===undefined);
  const testLabel=q.test.status==='Pending'?'Test this sample':sampleButton(q);
  const test=selected&&!q.estimate?button(testLabel,'test',primary?'hot':'',i):'';
  const difference=a.count-p.need;
  const terms=[q.ref,q.spec,q.until?'Valid through '+q.until:''].filter(Boolean);
  const summary=a.issues.length?'Hold · '+a.issues.join(' · '):a.room===0?'Uses the full budget':cash(a.room,p)+' left in budget';
  return `<article class="zpPanel quoteCard ${selected?'currentQuote':''}" aria-labelledby="supplier-${i}">
    <div class="quoteHeader">
      <div><h3 id="supplier-${i}">${esc(q.vendor)}</h3>${status?`<span class="quoteStatus">${status}</span>`:''}</div>
      <div class="quoteTotal"><span>Upfront</span><strong>${cash(a.cost,p)}</strong></div>
    </div>
    <p class="quoteTerms">${a.count} units at ${originalMoney(q.unit,q,p)} each · ${originalMoney(q.extra,q,p)} extras</p>
    <div class="quoteFacts">
      ${metric('Minimum',q.min)}${metric('All-in each',cash(a.cost/a.count,p))}
      ${metric('Lead time',q.estimate?'Unknown':q.days+' days')}${metric('Sample',q.estimate?'Not tested':q.test.status==='Pending'?'Pending':q.test.status==='Fail'?'Failed':'Passed')}
    </div>
    <p class="quoteVerdict ${a.issues.length?'warning':''}">${esc(summary)}${difference?` · ${difference} extra ${difference===1?'unit':'units'}`:''}</p>
    <p class="quoteSpec">${esc(terms.join(' · '))}</p>${rateSummary(q,p)}
    ${p.closed?'':`<div class="zpFlex left quoteControls">${select}${needsTerms?edit+test:test+edit}</div>`}
  </article>`;
}
function quotesPage(p){
  const suggested=best(p)?.i;
  const intro=p.closed?'These quotes belong to the saved decision.':p.quotes.length?
    'Applying a quote only updates your plan. It never sends an order. Passing samples rank first, then upfront cost and lead time.':
    'Ask for the unit price, minimum, extra costs and lead time. Add the quote to see how it fits your budget.';
  return `<div class="zpFlex sectionTitle sourcingTitle"><div><h2>Supplier quotes</h2>
    <p class="quotePlan">${p.need} units · ${cash(cents(p.budget),p)} budget · ${p.deadline} days</p></div>
    ${!p.closed?button('Add quote','quote',p.quotes.length?'':'hot'):''}</div>
    <div class="quoteGrid">${p.quotes.map((q,i)=>quoteCard(p,q,i,suggested)).join('')}</div>
    <div class="quoteNotes"><p>${intro} ${p.closed?'':'Check pack sizes and expiry with the supplier.'}</p>
      ${button('Find suppliers','suppliers')}</div>`;
}
function archiveResult(p,q,reason){
  if (!q.test.evidence && q.test.status==='Pending') return;
  if (!p.previous) p.previous=[];
  p.previous.unshift({
    date:today(), vendor:q.vendor, requirement:p.requirement, spec:q.spec,
    result:q.test.status, evidence:q.test.evidence, photo:q.test.photo, reason
  });
}
function pastEvidence(p){
  if (!p.previous?.length) return '';
  return `<article class="zpPanel"><h2>Earlier results · not current</h2>`+
    p.previous.map(a=>`<p><strong>${esc(a.vendor)} · ${esc(a.result)}</strong> · ${esc(a.date)} · ${esc(a.reason)}<br>${esc(a.spec)} · ${esc(a.requirement)}<br>${esc(a.evidence)}</p>${showPhoto(a.photo)}`).join('')+'</article>';
}
function checksPage(p){
  const next=nextStep(p);
  const showNext=!p.closed&&(['approve','review'].includes(next.act)||(next.act==='Quotes'&&!p.quotes[p.pick]?.estimate));
  const entries=p.quotes.map((q,i)=>({q,i})).sort((a,b)=>Number(b.i===p.pick)-Number(a.i===p.pick)).map(({q,i})=>{
    const selected=i===p.pick;
    const primary=selected&&!showNext;
    const action=q.estimate?button('Confirm quote','quote',primary?'hot':'',i):
      button(!selected&&q.test.status==='Pending'?'Test this alternative':sampleButton(q),'test',primary?'hot':'',i);
    const note=q.estimate?'Confirm the quote before recording a sample result.':
      selected?'Test this sample first. Record a pass or fail.':'Not in your plan. Test this supplier separately if needed.';
    return `<article class="zpPanel sampleCard ${selected?'currentQuote':''}" aria-labelledby="sample-${i}">
      <div class="zpFlex"><h3 id="sample-${i}">${esc(q.vendor)}</h3>
        <b class="resultState" data-result="${q.estimate?'Pending':q.test.status}">${sampleLabel(q)}</b></div>
      <p>${selected?'In your plan · ':''}${esc([q.ref,q.spec].filter(Boolean).join(' · ')||'Specification not noted')}</p>
      <p class="sampleEvidence">${esc(q.test.evidence||note)}</p>${showPhoto(q.test.photo)}
      ${p.closed?'':action}</article>`;
  }).join('');
  return `<div class="zpFlex sectionTitle"><h2>Sample check</h2>
    ${showNext?button(next.label,next.act,'hot'):''}</div>
    <p class="testCriteria"><b>Pass requirement:</b> ${esc(p.requirement)}</p>
    ${entries?`<div class="quoteGrid">${entries}</div>`:`<p>Add a supplier quote before testing a sample.</p>${button('Add quote','quote','hot')}`}
    ${pastEvidence(p)}`;
}
function historyPage(p){
  return `<h2>Decision history</h2><p>${preview?'Practice decisions disappear on reload.':'Past choices and sample evidence.'} No orders sent.</p>`+(p.log.length?p.log.slice().reverse().map((a,i)=>{
    const q=a.quotes[a.pick];
    const m=assess(a,q);
    return `<article class="zpPanel"><div class="zpFlex"><h2>#${p.log.length-i} · ${esc(q.vendor)}</h2><strong>${esc(a.date)}</strong></div><p>${m.count} units · ${cash(m.cost)} upfront · ${cash(m.cost/m.count)} each · ${q.days} days</p><p><b>Why:</b> ${esc(a.note)}</p><p><b>Requirement:</b> ${esc(a.requirement)}</p><p><b>Pass:</b> ${esc(q.test.evidence)}</p>${showPhoto(q.test.photo)}${reviewStatus(a.review)}${rateSummary(q,a)}<details><summary>Saved quotes (${a.quotes.length})</summary>${a.quotes.map(v=>`<p>${esc(v.vendor)} · ${esc(v.spec)} · ${esc(v.ref)} · ${originalMoney(v.unit,v,a)} per unit · minimum ${v.min} · extras ${originalMoney(v.extra,v,a)} · ${v.days} days · ${v.test.status}</p>${rateSummary(v,a)}`).join('')}</details></article>`;
  }).join(''):'<div class="zpPanel">Your saved supplier choice and sample evidence will appear here.</div>');
}

const D=ZigkiteDemand;
const rehearsal=root.dataset.rehearsal==='true';
let sketch=null;
let sketchOpen=false;
let sketchChanged=false;
const studies=()=>sketchOpen?sketch:current().demand;
const practiceStudy=()=>rehearsal || (!sketchOpen && preview);
const studyMutable=()=>role!=='read' && (sketchOpen || (!current().closed && (!current().demand || D.samePrice(current(),current().demand))));
const selectPairs=(name,label,map,value)=>`<label>${esc(label)}<select name="${name}">${Object.entries(map).map(([key,desc])=>
  `<option value="${key}" ${key===value?'selected':''}>${esc(desc)}</option>`).join('')}</select></label>`;
function downloadStudy(name,body,type='application/json'){
  const url=URL.createObjectURL(new Blob([body],{type}));
  const a=document.createElement('a');
  a.href=url;
  a.download=name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),20000);
}
function updateStudy(d){
  if(role==='read'||!D.valid(d))return false;
  if(sketchOpen){
    sketch=d;
    sketchChanged=true;
    draw();
    return true;
  }
  if(current().closed || !D.samePrice(current(),d))return false;
  return change(p=>{p.demand=d;},'Validate');
}
function studyError(message){
  const target=$('studyError');
  if(!target){alert(message);return;}
  target.textContent=message;
  target.scrollIntoView({block:'nearest'});
}
const errorLine='<p role="alert" id="studyError" class="studyError"></p>';
function openSketch(d,dirty){
  sketch=d;
  sketchChanged=dirty;
  sketchOpen=true;
  draw();
  window.scrollTo(0,0);
}
function conceptForm(detached){
  if(role==='read')return;
  if(detached && sketch){openSketch(sketch,sketchChanged);return;}
  const p=detached?(ideaText.trim()?ideaPrefill(ideaText.trim()):product()):current();
  if(p.closed)return;
  const previous=!detached && p.demand;
  const input=detached?field('Product or feature','label',p.name,{wide:true})+
    field('Currency','currency',p.currency,{type:currencies})+field('Price per unit','price',p.price||'',{...amt,min:.01}):
    `<p class="zpWide"><b>${esc(p.name)} · ${esc(D.money(p))} each</b><br>Use the price from your product brief.</p>`;
  dialog(detached?'Validate an idea':previous?'Start a fresh price test':'Set up a price test',`
    <p>${previous?'This replaces the current buyer replies. Export the test first to keep a copy. Saved decisions stay unchanged.':
      'Ask one question at a single price. Use anonymous sample data only.'}</p>
    <div class="zpFields">${input}
    <label class="zpWide">What benefit would the buyer get?<textarea name="benefit" maxlength="400" rows="3" required>${esc((p.goal||'').slice(0,400))}</textarea></label>
    ${field('Yes replies needed','target',3,{...qty,max:100,wide:true})}</div>
    <small>A “yes” means the buyer would consider buying at this exact price. It is not an order or payment.</small>${errorLine}`,
    previous?'Replace test':'Start test',fields=>{
      try{
        const d=D.create(detached?fields:{...fields,label:p.name,currency:p.currency,price:p.price});
        if(detached){openSketch(d,true);return true;}
        return updateStudy(d);
      }catch(error){studyError(error.message);return false;}
    });
}

function pasteNotes(){
  if(!studyMutable())return;
  const d=studies();
  dialog('Paste buyer feedback',`
    <p>One anonymous buyer code per line. Remove identifying details first. Pasted notes are not commitments.</p>
    <label>Buyer code | Feedback<textarea id="buyerNotes" name="notes" required maxlength="43000" rows="6" spellcheck="false" placeholder="B24 | Prefer a smaller size&#10;B25 | Above my budget"></textarea></label>
    <small>Use up to ${100-d.signals.length} new codes. Review each reply separately before counting a yes.</small>${errorLine}`,
    'Check notes',values=>{
      try{
        const next=D.importNotes(d,values.notes);
        const rows=next.signals.slice(d.signals.length);
        dialog('Confirm buyer notes',`<p>${rows.length} new ${rows.length===1?'note':'notes'} · Awaiting reply. No existing response will change.</p>
          <div class="studyImport">${rows.map(row=>`<p><b>${esc(row.alias)}</b> · ${esc(row.feedback)}<br><small>Suggested: ${esc(D.topics[D.tagFor(row)])}</small></p>`).join('')}</div>`,
          'Add notes',()=>studies()===d && updateStudy(next));
      }catch(error){studyError(error.message);}
      return false;
    });
}

function buyerForm(index){
  if(!studyMutable())return;
  const d=studies();
  const row=d.signals[index];
  let seq=1;
  while(d.signals.some(r=>r.alias.toUpperCase()===`B${String(seq).padStart(2,'0')}`))seq++;
  const code=`B${String(seq).padStart(2,'0')}`;
  const options=selectPairs('stage','Response',D.labels,row?.stage||'pending');
  dialog(row?'Review buyer '+row.alias:'Add buyer',`
    <p>${esc(d.label)} · ${esc(D.money(d))} per unit. Use one code per buyer, not a real name or contact details.</p>
    <div class="zpFields">
    <label>Anonymous code<input name="alias" value="${esc(row?.alias||code)}" maxlength="18" required ${row?'readonly':''}></label>${options}
    <label class="zpWide">Feedback, in their words (optional)<textarea id="validationFeedback" name="feedback" maxlength="400" rows="3">${esc(row?.feedback||'')}</textarea></label>
    ${selectPairs('tag','Feedback topic',D.topics,row?.tag||'auto')}
    </div><small>Topic suggestions are based on words. Only the selected response counts toward the target.</small>
    ${row?button('Remove entry','removeSignal','',index):''}${errorLine}`,
    'Save response',fields=>{
      if(studies()!==d)return false;
      try{return updateStudy(D.record(d,fields,row?.ref||null));}
      catch(error){studyError(error.message);return false;}
    });
}
function topicList(tally){
  const entries=Object.entries(tally.groups).sort((a,b)=>b[1]-a[1]);
  if(!entries.length)return '<p>When you add feedback, suggested topics will appear here. You can correct each one.</p>';
  return entries.map(([tag,count])=>`<div class="studyTopic"><div class="zpFlex"><span>${esc(D.topics[tag])}</span><b>${count}</b></div>
    <meter min="0" max="${entries[0][1]}" value="${count}" aria-label="${esc(D.topics[tag])}"></meter></div>`).join('');
}
function demandPage(p){
  const d=studies();
  const editable=studyMutable();
  const stale=d && !sketchOpen && !D.samePrice(p,d);
  const available=role!=='read' && !p.closed;
  if(!d)return `<section class="zpPanel studyEmpty"><h2>Would someone buy it at this price?</h2>
    <p>Try one offer, record buyer reactions and compare them with a target before committing to a supplier.</p>
    ${available?button('Set up price test','priceTest','hot'):'<small>No test for this round.</small>'}</section>`;
  const t=D.tally(d);
  const verdict=stale?'Previous offer':t.verdict==='met'?'Reply target met':t.answered?'Keep testing':'Waiting for replies';
  const hint=stale?'The product or price changed. Old responses do not count toward the new offer.':
    t.verdict==='met'?'Enough buyers would pay this price. Their replies are not orders.':
    `${t.left===1?'One more buyer needs':t.left+' more buyers need'} to say yes at this price. Interest alone does not count.`;
  const met=t.verdict==='met';
  const after=!sketchOpen&&met&&!stale?nextStep(p):null;
  const continueLabel=after?`Go to ${pageNames[after.key]}`:'';
  const primaryCall=stale?(available?button('Test new price','priceTest','hot'):''):
    met?(sketchOpen?button('Continue to Plan','makePlan','hot'):(available&&after?button(continueLabel,after.key,'hot'):'')):
    (editable&&d.signals.length<100?button('Add buyer','buyer','hot'):'');
  const plan=sketchOpen?(met?'':button('Continue to Plan','makePlan')):button('View plan','Overview');
  const cards=d.signals.map((s,i)=>`<article class="studyRow">
    <span class="studyAlias">${esc(s.alias)}</span>
    <div class="studyFeedback">${s.feedback?`<span>${esc(s.feedback)}</span><small>${s.tag==='auto'?'Suggested: ':''}${esc(D.topics[D.tagFor(s)])}</small>`:'<span class="noFeedback">No note</span>'}</div>
    <span class="studyTag ${s.stage}">${esc(D.labels[s.stage])}</span>
    ${editable?`<div class="zpFlex left studyActions">${s.stage==='pending'?button('Buyer card','buyerCard','',i):''}${button('Review','buyer','',i)}</div>`:''}
    </article>`).join('');
  return `<section class="study" aria-label="Demand validation">
    <div class="studyTop">
      <article class="studyMain">
        <div class="studyMeta"><span class="studyKicker">Price test</span><strong>${esc(D.money(d))} each</strong></div>
        <h2>${verdict}</h2><p>${esc(hint)}</p>
        <div class="studyProgress"><span><strong>${t.positive}</strong> of ${d.target} yes votes</span><span>${t.answered} of ${d.signals.length} replied</span></div>
        <progress value="${Math.min(t.positive,d.target)}" max="${d.target}" aria-label="Yes replies toward target"></progress>
        <div class="studyCounts"><span>Interested <b>${t.counts.interested}</b></span><span>Not now <b>${t.counts.declined}</b></span><span>Awaiting <b>${t.counts.pending}</b></span></div>
        ${primaryCall?`<div class="studyNext">${after?`<small>${esc(after.title)}</small>`:''}${primaryCall}</div>`:''}
      </article>
      <article class="zpPanel studyBenefits"><div class="studyKicker">The offer</div><h2>${esc(d.label)}</h2><p>${esc(d.benefit)}</p>
      ${plan?`<div class="zpFlex left">${plan}</div>`:''}
      <small>${sketchOpen?'Draft only · Export to keep a copy.':practiceStudy()?'Practice only · Fictional responses.':'Non-binding feedback · No orders or payments.'}</small></article>
    </div>
    <div class="studyWork">
      <section class="zpPanel studyResponses">
        <div class="zpFlex"><h2>Buyer responses</h2><div class="zpFlex left">
          ${editable?button('Load reply','replyFile')+(d.signals.length<100?button('Paste notes','pasteNotes')+(met?button('Add buyer','buyer'):''):''):''}</div></div>
        ${cards||'<p>Add a code for each buyer. Choose Awaiting reply to download a private concept card for that buyer.</p>'}
      </section>
      <aside class="zpPanel studyThemes"><h2>What buyers mention</h2>${topicList(t)}
        <small>Suggestions only. Review each note before deciding what to change.</small></aside>
    </div>
    ${role==='read'?'':`<div class="zpFlex left studyTools">${button('Export test','exportStudy')}${editable && !sketchOpen?button('New price test','priceTest'):''}
      ${sketchOpen?button('Discard draft','discardStudy'):''}</div>`}
  </section>`;
}
function draftView(){
  root.innerHTML=`<div class="zpFlex zpTitle"><div><small>Unsaved idea · In this tab only</small><h1>Validate</h1></div>
    ${button('Back to workspace','leaveStudy')}</div>
    ${demandPage({closed:false})}`;
}
function priceContext(p){
  if(!p.demand)return '';
  const d=p.demand;
  const t=D.tally(d);
  const note=D.samePrice(p,d)?`${t.positive} of ${d.target} yes at ${D.money(d)}. This is not a sales forecast.`:
    'Offer changed. Old replies are excluded from the current price test.';
  return `<div class="studyContext zpFlex"><span><b>Demand check</b> · ${esc(note)}</span>${button('View test','Validate')}</div>`;
}
function makePlan(){
  if(!sketchOpen||!sketch||role==='read')return;
  const d=sketch;
  planForm('fromTest',{...product(),name:d.label,currency:d.currency,goal:d.benefit,price:d.price,demand:clone(d)});
}
function saveStudy(){
  const d=studies();
  if(!d)return;
  const practice=practiceStudy();
  const body=JSON.stringify({type:'zigkite.study.v1',practice,study:d},null,2);
  downloadStudy(`Zigkite-${practice?'practice-':''}test-${today()}.json`,body);
  if(sketchOpen)sketchChanged=false;
}
function studyFile(reply){
  if(role==='read'||(reply&&!studyMutable()))return;
  const source=studies();
  const practice=practiceStudy();
  dialog(reply?'Check a reply':'Restore a draft',`
    <p>${reply?'Choose a buyer response for this offer. You will confirm the code and choice before recording it.':'Open an exported test as a local idea. No product is added until you finish the plan.'}</p>
    <label>JSON file<input type="file" id="studyFile" accept=".json,application/json"></label>${errorLine}`);
  const picker=$('studyFile');
  picker.onchange=async()=>{
    const file=picker.files[0];
    if(!file)return;
    try{
      if(file.size>(reply?4096:400000))throw Error('Unexpected file size.');
      const content=JSON.parse(await file.text());
      if(picker!==$('studyFile')||!modal.open)return;
      if(reply){
        if(studies()!==source)throw Error('The current test changed. Reopen the file.');
        const row=D.parseReply(source,content,practice);
        const label=D.labels[content.choice];
        dialog('Confirm buyer reply',`<p><b>${esc(row.alias)} · ${esc(label)}</b></p><p>${esc(source.label)} · ${esc(D.money(source))} each. Check the sender separately. A file is not a signed commitment.</p>`,
          'Record reply',()=>studies()===source && updateStudy(D.record(source,{...row,stage:content.choice},row.ref)));
      }else{
        if(content.type!=='zigkite.study.v1'||content.practice!==rehearsal||!D.valid(content.study)){
          throw Error('Choose a valid draft from this mode. Practice results stay separate from team work.');
        }
        const d=content.study;
        const stats=D.tally(d);
        dialog('Open this draft?',`<p>${esc(d.label)} · ${esc(D.money(d))} each · ${stats.answered} replies</p>
          ${sketch?'<p>This replaces the local idea draft. Existing projects will not change.</p>':''}`,
          'Open draft',()=>{openSketch(d,false);return true;});
      }
    }catch(error){
      if(picker===$('studyFile'))studyError(error instanceof SyntaxError?'Invalid JSON. Nothing changed.':error.message);
    }finally{picker.value='';}
  };
}
function buyerCard(index){
  if(!studyMutable())return;
  const d=studies();
  const row=d.signals[index];
  if(!row||row.stage!=='pending')return;
  dialog(`Buyer card · ${row.alias}`,`<p>Only the concept, price and invitation reference appear on the card. No notes, aliases or costs are included.</p>
    <p><b>${esc(d.label)} · ${esc(D.money(d))}</b></p><p>${esc(d.benefit)}</p>
    <small>Opens in a browser. Nothing is sent. A buyer can save a reply file and return it separately. Practice files only work in practice.</small>${errorLine}`,
    'Download card',()=>{
      try{
        const body=D.proposal(d,row,practiceStudy(),esc);
        downloadStudy(`Zigkite-${practiceStudy()?'practice-':''}concept-${row.ref.slice(0,6)}.html`,body,'text/html;charset=utf-8');
        return true;
      }catch(error){studyError(error.message);return false;}
    });
}
function decisionPage(p){
  const q=p.quotes[p.pick];
  const a=q&&assess(p,q);
  const test=p.demand;
  const done=p.closed;
  const next=nextStep(p);
  const review=p.review?.status;
  const qualified=test&&D.samePrice(p,test)&&D.tally(test).verdict==='met';
  const criteria=[
    ['Supplier',!q?'No quote':done?'Terms recorded':a.terms.length?a.terms.join(' · '):'Terms entered',!q?'waiting':!done&&a.terms.length?'hold':'ok'],
    ['Budget & timing',!q?'No quote':a.limits.length?a.limits.join(' · '):q.estimate?'Confirm timing':'Within plan',!q||q.estimate?'waiting':a.limits.length?'hold':'ok'],
    ['Sample',q?.test.status==='Pending'&&!q.estimate?'Pass required':q?sampleLabel(q):'Not tested',!q||q.estimate||q.test.status==='Pending'?'waiting':q.test.status==='Pass'?'ok':'hold'],
    ['Team review',review||'Not requested',!review?'info':review==='Approved'?'ok':review==='Pending'?'waiting':'hold'],
    ['Buyer feedback',!test?'Not tested':!D.samePrice(p,test)?'Offer changed':qualified?'Target met':'Below target','info']
  ];
  return `${actionHero(p,next,true)}
    <div class="zpColumns decisionColumns">
      <section class="zpPanel"><h2>${done?'Recorded checks':'Decision checks'}</h2>

        ${criteria.map(([rule,note,tone])=>`<div class="zpFlex studyRule" data-tone="${tone}"><b>${rule}</b><span>${esc(note)}</span></div>`).join('')}
        <p class="checkFootnote">Buyer feedback is advisory. It cannot replace a passing sample.</p>
        ${button('View plan','Overview')}
      </section>
      <section>${historyPage(p)}</section>
    </div>`;
}
function versionHistory(){
  const rows=JSON.parse($('releaseHistory').textContent).releases;
  dialog('Version history',rows.map((entry,index)=>`<details ${index?'':'open'}><summary>${esc(entry.version)} · ${esc(entry.title)} · ${esc(entry.date)} ${index?'':'· Running'}</summary><ul>${entry.changes.map(change=>`<li>${esc(change)}</li>`).join('')}</ul></details>`).join(''));
}

const pages={Validate:demandPage,Overview:overview,Quotes:quotesPage,Quality:checksPage,History:decisionPage};
const pageNames={Validate:'Validate',Overview:'Plan',Quotes:'Source',Quality:'Check',History:'Decide'};
// The five steps of a product, derived from saved records. No new data is stored.
const JOURNEY=[['Validate','Would buyers pay your price?'],['Plan','Units, cash and margin'],['Source','Compare supplier quotes'],
  ['Check','Test the supplier sample'],['Decide','Review checks and record your choice']];
function demandState(p){
  const d=p.demand;
  if(!d||!D.valid(d))return {state:'todo',note:'Not tested'};
  if(!D.samePrice(p,d))return {state:'todo',note:'Offer changed'};
  const t=D.tally(d);
  return {state:t.verdict==='met'?'done':'active',note:`${t.positive} of ${d.target} yes`,left:t.left,money:D.money(d)};
}
function journey(p){
  const q=p.quotes[p.pick];
  const result=q&&assess(p,q);
  const sourceBlocked=result&&!p.closed&&(result.terms.length||result.limits.length);
  const steps={
    Validate:demandState(p),
    Overview:{state:'done',note:`${p.need} units`},
    Quotes:!q?{state:'todo',note:'No quotes yet'}:q.estimate?{state:'active',note:'Estimate only'}:
      sourceBlocked?{state:'blocked',note:result.terms.length?'Quote expired':'Outside plan'}:
      {state:'done',note:`${p.quotes.length} quote${p.quotes.length===1?'':'s'}`},
    Quality:!q||q.estimate?{state:'todo',note:'No sample yet'}:q.test.status==='Pass'?{state:'done',note:'Sample passed'}:
      q.test.status==='Fail'?{state:'blocked',note:'Retest needed'}:{state:'active',note:'Test pending'},
    History:p.closed?{state:'done',note:'Decision saved'}:
      result?.ready?{state:'active',note:p.review&&p.review.status!=='Approved'?p.review.status==='Pending'?'Awaiting review':'Changes requested':'Ready to decide'}:
      p.log.length?{state:'active',note:'Reorder open'}:{state:'todo',note:'No decision yet'}
  };
  return Object.keys(pages).map((key,i)=>({key,name:pageNames[key],line:JOURNEY[i][1],...steps[key]}));
}
// Use the same priority for navigation, the plan and the final decision.
function nextStep(p){
  const q=p.quotes[p.pick];
  const demand=demandState(p);
  if(p.closed)return {
    key:'History',label:'Start reorder',act:'reorder',note:'Decision saved',title:'Decision recorded',
    hint:preview||rehearsal?'Practice only. Nothing was ordered. This decision stays in this tab.':
      'Your choice and evidence are saved. A reorder keeps this decision and starts a new comparison.'
  };
  if(!q){
    if(demand.state==='active')return {key:'Validate',label:'Open price test',act:'Validate',note:demand.note,demand,
      title:'Price test in progress',hint:`${demand.left===1?'One more buyer needs':demand.left+' more buyers need'} to say yes at ${demand.money}. You can still compare quotes.`};
    if(p.demand&&demand.note==='Offer changed')return {key:'Validate',label:'Test new price',act:'priceTest',note:'Offer changed',
      title:'Retest the updated offer',hint:'The old replies belong to a different offer. Test the current one before relying on them.'};
    return {key:'Quotes',label:'Add supplier quote',act:'quote',note:'No quotes yet',title:'Get your first quote',
      hint:`Plan for ${p.need} units with a budget of ${cash(cents(p.budget),p)}. Ask for the unit price, minimum, extras and lead time.`};
  }
  const a=assess(p,q);
  if(a.terms.length||a.limits.length)return {
    key:'Quotes',label:'Review quotes',act:'Quotes',note:a.issues[0],
    title:a.terms.length?q.estimate?'Confirm this estimate':'Refresh the expired quote':a.room<0?'This quote is over budget':'This quote is outside your plan',
    hint:[...a.terms,...a.limits].join(' · ')+'. Compare another offer or update the terms.'
  };
  if(q.test.status==='Fail')return {
    key:'Quality',label:'Record retest',act:'test',note:'Sample failed',title:'The sample failed',
    hint:`Retest against this requirement: ${p.requirement}`
  };
  if(a.ready&&p.review&&p.review.status!=='Approved'){
    const changes=p.review.status==='Changes requested';
    return {key:'History',label:'Open review',act:'review',note:changes?'Changes requested':'Review pending',
      title:changes?'Your reviewer requested changes':'Team review pending',
      hint:p.review.comment||`Waiting for ${p.review.reviewer}. Open their response before recording a decision.`};
  }
  if(a.ready)return {key:'History',label:'Review decision',act:'approve',note:'Ready to decide',title:'Ready for your decision',
    hint:'The sample passed and the quote fits your plan. Review the numbers before saving your choice.'};
  return {key:'Quality',label:'Record sample result',act:'test',note:'Sample test pending',title:'Check the sample',hint:[q.ref,q.spec,'Test before committing cash.'].filter(Boolean).join(' · ')};
}
function focusStep(p){
  const next=nextStep(p);
  return {...journey(p).find(s=>s.key===next.key),note:next.note};
}
function stageLabel(p){
  const s=focusStep(p);
  return `${s.name}: ${s.note}`;
}
function stepper(p){
  return `<nav aria-label="Product steps" class="zpSteps">${journey(p).map((s,i)=>`<button type="button" class="zpBtn zpStep ${tab===s.key?'chosen':''}"
    data-do="${s.key}" data-i="" data-stage="${s.name}" data-stage-state="${s.state}" aria-label="${esc(`Step ${i+1}, ${s.name}: ${s.note}`)}">
    <span>${s.name}</span><small>${esc(s.note)}</small></button>`).join('')}</nav>`;
}

// An empty workspace can try a concrete decision without a write or an account preference.
let practiceOpened=false;
let smallerMinimum=false;
function practiceScenario(){
  const item=clone(example);
  if(smallerMinimum){
    item.quotes[1].min=item.need;
    item.quotes[1].ref='Practice: revised minimum';
  }
  item.pick=best(item).i;
  return item;
}
function firstComparison(){
  const plan=practiceScenario();
  const rows=plan.quotes.map(q=>({q,...assess(plan,q)}));
  const selected=rows[plan.pick];
  const alternative=rows[1-plan.pick];
  const gap=cash(alternative.cost-selected.cost);
  const extra=alternative.count-plan.need;
  const reason=extra>0
    ? `${alternative.q.vendor} charges less per book, but its minimum adds ${extra} books.`
    : `At the same quantity, ${selected.q.vendor} costs less even after extras.`;
  return `<section class="firstOrder" aria-label="Practice comparison">
    <div class="firstCase">
      <div class="scenarioTitle">
        <small>Worked example · ${plan.need} sketchbooks · ${cash(cents(plan.budget))} budget</small>
        <h2>${esc(selected.q.vendor)} needs <span>${gap} less</span> upfront.</h2>
        <p>${esc(reason)}</p>
      </div>
      <div class="firstOffers">${rows.map((row,i)=>`
        <div class="firstOffer ${i===plan.pick?'preferred':''}">
          <div><b>${esc(row.q.vendor)}</b><strong>${cash(row.cost)}</strong></div>
          <small>${row.count} at ${cash(cents(row.q.unit))} each · ${cash(cents(row.q.extra))} extras</small>
          <span>${row.room<0?cash(-row.room)+' over budget':cash(row.room)+' left'}</span>
        </div>`).join('')}
        <label class="tryMinimum"><input id="tryMinimum" type="checkbox" ${smallerMinimum?'checked':''}>
          <span>What if North Press accepts ${plan.need} books?</span>
        </label>
      </div>
    </div>
    <div class="firstActions">
      <div><b>Next: check the binding</b><small>Practice only. Nothing is saved or ordered.</small></div>
      <div class="zpFlex left">${button('Try a price test','tryDemand')}${button('View quotes','explore')}${button('Try sample check','tryTest')}</div>
    </div>
  </section>`;
}
function showFirstOrder(){
  const back=book.items.length?button('Back to '+book.items[book.current].name,'backToWork'):'';
  root.innerHTML=`${back}<section class="welcome" aria-labelledby="welcomeTitle">
      <div class="welcomeCopy"><small>Zigkite · personal workspace</small>
        <h1 id="welcomeTitle">Test a price. Plan your order.</h1>
        <p>See what buyers would pay, how much cash each supplier needs and whether the sample passes before you commit.</p></div>
      <ol class="welcomeSteps">${JOURNEY.map(([name,line],i)=>`<li><b><i>${i+1} · </i>${name}</b><span>${line}</span></li>`).join('')}</ol>
    </section>
    <section class="startPaths" aria-label="Where are you starting?">
      <form id="ideaForm" class="startPath">
        <h2>I have an idea</h2>
        <p>Test a price with a few buyers before paying for samples.</p>
        <div class="startLine"><input aria-label="Describe your idea" id="ideaLine" maxlength="500" value="${esc(ideaText)}" placeholder="Bamboo phone stand at $15">
        <button class="zpBtn hot" type="submit">${sketch?'Resume my test':'Test my idea'}</button></div>
      </form>
      <div class="startPath">
        <h2>I have a product</h2>
        <p>Set your budget and quantity, then compare supplier quotes.</p>
        ${button('Add my product','new')}
      </div>
    </section>
    <div id="practiceCase" aria-live="polite">${firstComparison()}</div>
    <footer class="zpFlex"><small>Fictional examples are for practice. Add your own product to save it.</small><div class="zpFlex left">${button('Open saved test','openStudy')}${button('Version history','versions')}${button('Backup & restore','backup')}</div></footer>`;
  const holder=$('practiceCase');
  holder.onchange=event=>{
    if(event.target.id!=='tryMinimum')return;
    smallerMinimum=event.target.checked;
    holder.innerHTML=firstComparison();
    $('tryMinimum').focus({preventScroll:true});
  };
  wireIdea();
}
function openPractice(action){
  if(!preview || practiceOpened || role==='read')return;
  sample=practiceScenario();
  practiceOpened=true;
  if(action==='tryDemand')sample.demand=D.demo(sample);
  tab=action==='tryDemand'?'Validate':action==='explore'?'Quotes':'Overview';
  draw();
  window.scrollTo(0,0);
  if(action==='tryTest')testForm(sample.pick);
}
function productHeading(p){
  const kind=preview||rehearsal?'Practice · ':'';
  const round=p.closed?'Decision saved':p.log.length?'Reorder':'First order';
  return `<div class="zpTitle productHeading">
    <small>${kind}${p.currency} · ${round}</small><h1>${esc(p.name)}</h1>
    <label class="productPicker" ${book.items.length?'':'hidden'}>
      <span aria-hidden="true">Switch product</span>
      <select aria-label="Switch product" id="zpSwitch">
        ${book.items.map((item,i)=>`<option value="${i}" ${!preview&&i===book.current?'selected':''}>${esc(item.name)} — ${esc(stageLabel(item))}</option>`).join('')}
        <option value="-1" ${preview?'selected':''}>Practice product</option>
      </select>
    </label>
  </div>`;
}
function productFooter(){
  const saved=preview||rehearsal?'Practice only · Not saved':(storage.cloud?'Private trial · No orders placed':'This browser only · No orders placed');
  const planning=role!=='read'?`<div class="toolGroup"><b>Other products</b>
    <div class="zpFlex left">${button('New product','new')}${button(sketch?'Resume test':'Test an idea','startStudy')}
    ${!preview?button('Plan from an idea','startIdea'):''}${button('Open saved test','openStudy')}</div></div>`:'';
  return `<footer class="productFooter">${planning}
    <div class="toolGroup"><small>${saved}</small><div class="zpFlex left">
      ${preview?button('Reset practice','reset'):''}${button('Backup & restore','backup')}${button('Print view','print')}${button('Version history','versions')}
    </div></div></footer>`;
}
function draw(){
  if(sketchOpen&&role!=='read')return draftView();
  if(role==='read')sketchOpen=false;
  if(preview && !practiceOpened && role!=='read')return showFirstOrder();
  const p=current();
  const showDemand=tab==='Overview'&&nextStep(p).act!=='Validate';
  const showReview=['Overview','Quality','History'].includes(tab);
  root.innerHTML=`${blocked?'<p role="alert">Saved data could not be loaded. Storage is protected. Try another browser or recover from a backup.</p>':''}
    ${productHeading(p)}${stepper(p)}
    <div class="zpContent">${pages[tab](p)}</div>
    ${showDemand?priceContext(p):''}
    ${showReview?reviewStatus(p.review):''}
    ${showReview&&role!=='read'?`<div class="zpFlex left teamActions">${nextStep(p).act==='review'?'':button('Review decision','review')}${tab==='Overview'?button('Find suppliers','suppliers'):''}</div>`:''}
    ${productFooter()}`;
  root.querySelector('nav .chosen')?.setAttribute('aria-current','page');
  if(role==='read'){
    for(const button of root.querySelectorAll('[data-do]')){
      if(!['Validate','versions','Overview','Quality','Quotes','History','print','suppliers','request'].includes(button.dataset.do))button.hidden=true;
    }
    root.querySelector('.zpIntro')?.remove();
  }
  wireIdea();
  $('zpSwitch').onchange=e=>{
    const n=Number(e.target.value);
    if(n===-1)preview=true;
    else {book.current=n;preview=false;}
    tab='Overview';
    draw();
    const heading=root.querySelector('h1');
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
  };
}

function field(label,k,v,options={}){
  const {type='text',min=0,max=999999999,step=.01,optional=false,wide=false}=options;
  const attrs=`name="${k}" ${optional?'':'required'} `;
  let control;
  if(Array.isArray(type)){
    control=`<select ${attrs}>${type.map(c=>`<option ${c===v?'selected':''}>${esc(c)}</option>`).join('')}</select>`;
  }else if(type==='textarea'){
    control=`<textarea ${attrs} maxlength="800" rows="2">${esc(v)}</textarea>`;
  }else{
    control=`<input ${attrs} type="${type}" value="${esc(v)}" maxlength="80" ${type==='number'?`min="${min}" max="${max}" step="${step}"`:''}>`;
  }
  return `<label class="${wide?'zpWide':''}">${esc(label)}${control}</label>`;
}
const qty={type:'number',min:1,max:99999,step:1};
const amt={type:'number'};
const days={...qty,max:3650};
const memo={type:'textarea',wide:true};
function settleFocus(){
  requestAnimationFrame(()=>{
    const active=document.activeElement;
    if(modal.open||(active&&active!==document.body&&active.isConnected&&!modal.contains(active)))return;
    const next=[...root.querySelectorAll('.hot')].find(b=>{const r=b.getBoundingClientRect();return !b.closest('[hidden]')&&r.height>0&&r.top>=0&&r.bottom<=innerHeight;});
    const heading=root.querySelector('h1');
    const target=next||heading;
    if(!target)return;
    if(target===heading)heading.setAttribute('tabindex','-1');
    target.focus({preventScroll:true});
  });
}
function dialog(title,html,submit,action){
  modal.innerHTML=`<form><div class="zpFlex"><h2 id="zpTitle">${esc(title)}</h2><button class="zpBtn" type="button" data-cancel>Close</button></div>${html}${submit?`<button class="zpBtn hot" type="submit">${esc(submit)}</button>`:''}</form>`;
  modal.querySelector('[data-cancel]').onclick=()=>modal.close();
  modal.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    if(!action)return;
    const data={};
    for(const input of e.target.elements){
      if(!input.name||input.disabled)continue;
      if(input.required&&!input.value.trim()){
        input.setCustomValidity('Enter a value, not just spaces.');
        input.addEventListener('input',()=>input.setCustomValidity(''),{once:true});
        input.reportValidity();
        input.focus();
        return;
      }
      data[input.name]=input.type==='number'?input.valueAsNumber:input.value.trim();
    }
    if(action(data)){
      modal.close();
      settleFocus();
    }
  };
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}

const directory = [["Skincare", "Adev", "Skincare and cosmetics", "https://adev.co.id/"], ["Skincare", "COSMAX Indonesia", "Cosmetic manufacturing", "https://cosmax.co.id/"], ["Bags", "Surasio", "Custom tote bags and pouches", "https://surasio.com/"], ["Bags", "Crescenta Bags", "Custom bags", "https://crescentabags.com/"], ["Stationery", "Hibrkraft", "Custom journals", "https://hibrkraft.com/"], ["Stationery", "Pinesman", "Custom cover branding", "https://pinesman.com/custom-orders/"], ["Electronics", "Hongqing", "Electromechanical assembly", "https://www.dghongqing.com/en/box-build-assembly/"], ["Electronics", "Nakoshi", "PCB assembly", "https://nakoshigroup.com/oem-odm.php"], ["Furniture", "Tam Quang Minh", "Wooden furniture", "https://tamquangminh.com/en/services/"], ["Furniture", "Kordia", "Outdoor furniture", "https://kordiafurniture.com/"], ["Home goods", "IKEDA", "Private-label jar candles", "https://ikedacandle.com/"], ["Home goods", "Zhongyi", "Custom candles and gift boxes", "https://www.zhongyicandle.com/custom"]];
const groups = [
  ['Skincare',/skin.?care|serum|cream|lotion|kosmetik|moisturi|cleanser|makeup/i,'Confirm package compatibility and documented product requirements with a qualified reviewer.'],
  ['Bags',/tote|bag|tas |pouch/i,'Test the handles under the intended load and inspect the seams.'],
  ['Stationery',/journal|notebook|sketchbook|planner|buku/i,'Check paper bleed and verify the binding stays open for 60 seconds.'],
  ['Electronics',/lamp|electronic|headphone|pcb|charger|speaker/i,'Verify the controls and request applicable safety and compliance documents.'],
  ['Furniture',/chair|stool|furniture|sofa|kursi|table/i,'Check dimensions and stability against the drawing and required load specification.'],
  ['Home goods',/candle|lilin|wax|diffuser/i,'Confirm vessel dimensions and request documented compatibility and safety testing.']
];
function category(text){
  return groups.find(group=>group[1].test(text));
}
function parseIdea(text){
  const moneyMatch=text.match(/(?:\b(USD|EUR|GBP|IDR|SGD|MYR|AUD|CAD|Rp)\.?|([$€£]))\s*([\d.,]+)\s*(million|juta|jt|ribu|k|m\b)?/i);
  const code=moneyMatch?.[1]?.toUpperCase();
  const currency=code==='RP'?'IDR':code||({'€':'EUR','£':'GBP'}[moneyMatch?.[2]]||'USD');
  const units=text.match(/([\d.,]+)\s*(units?|pcs|pieces?|bottles?|buah|botol)\b/i);
  const decimal=s=>Number(s.replace(/[.,](?=\d{3}(?:\D|$))/g,'').replace(',','.'));
  const scale=moneyMatch?.[4]?.toLowerCase();
  const factor=scale?(['k','ribu'].includes(scale)?1000:1000000):1;
  const budget=moneyMatch?Math.round(decimal(moneyMatch[3])*factor*100)/100:'';
  const name=text.split(/\s+(?:with|for|budget|modal|dengan|seharga)\s+/i)[0]
    .replace(/^(?:i want to |i'd like to |saya mau |aku mau )?(?:launch|make|start|build|bikin|buat)\s+(?:a |an )?/i,'').trim();
  const group=category(text);
  return {name:name.slice(0,80),goal:text,need:units?decimal(units[1]):'',budget,currency,
    requirement:group?.[2]||'',deadline:30};
}
let ideaText='';
function starter(){
  return `<section class="zpIntro">
    <form id="ideaForm"><input aria-label="Product idea" id="ideaLine" maxlength="500" value="${esc(ideaText)}" placeholder="Skincare with Rp10 juta for 100 units" required>
    <button class="zpBtn hot" type="submit">Guide me</button></form>
    <small>Optional: enter an idea, budget and quantity. Review the brief before saving.</small></section>`;
}
function wireIdea(){
  if(!$('ideaForm'))return;
  $('ideaLine').oninput=e=>ideaText=e.target.value;
  $('ideaForm').onsubmit=e=>{
    e.preventDefault();
    ideaText=$('ideaLine').value.trim();
    conceptForm(true);
  };
}
function ideaPrefill(text){
  const found=parseIdea(text);
  const money=text.match(/(?:\b(?:at|for|seharga|harga)\s+)?(?:\b(?:USD|EUR|GBP|IDR|SGD|MYR|AUD|CAD|Rp)\.?|[$€£])\s*[\d.,]+\s*(?:million|juta|jt|ribu|k|m\b)?/i);
  const label=(money?text.replace(money[0],' '):text).replace(/\s+/g,' ').replace(/[\s,.;:-]+$/,'').trim();
  const price=money&&Number.isFinite(found.budget)&&found.budget>0?found.budget:'';
  return {...product(),name:label.slice(0,80),currency:found.currency,price,goal:''};
}
function guidedStart(text){
  const suggestion=parseIdea(text);
  dialog('Check your starting budget',`<p>Step 1 of 2 · Confirm these estimates. No supplier prices are assumed. Complete your brief to save.</p><div class="zpFields">`+
    field('Product name','name',suggestion.name,{wide:true})+
    field('Currency','currency',suggestion.currency,{type:currencies})+
    field('Total budget','budget',suggestion.budget,{...amt,min:.01,max:999999999999})+
    field('Units you expect to sell','need',suggestion.need,qty)+
    '</div><p class="zpDelta" id="ceiling" aria-live="polite"></p>',
    'Continue to brief',data=>{
      const draft={...product(),...suggestion,...data};
      planForm('guided',draft);
      return false;
    });
  const form=modal.querySelector('form');
  const update=()=>{
    const {budget,currency,need}=form.elements;
    const unitCap=Math.floor(cents(budget.valueAsNumber)/need.valueAsNumber)/100;
    const cost=unitCap.toLocaleString('en-US',{maximumFractionDigits:2});
    $('ceiling').textContent=form.checkValidity()?
      `At this quantity, spend at most ${currency.value} ${cost} per unit including freight and fees. A larger supplier minimum lowers this limit.`:
      'Enter your available cash and sales estimate to see a spending limit.';
  };
  form.oninput=update;
  update();
}
function supplierFinder(){
  const p=current();
  const match=category(p.name+' '+p.goal)?.[0]||'All categories';
  const options=['All categories',...groups.map(group=>group[0])];
  dialog('Find suppliers',`<p>12 starting points from manufacturers’ sites. Not vetted. Confirm samples, minimums, pricing and certifications independently.</p>
    <div class="zpFields">${field('Category','category',match,{type:options})}${field('Search','term','',{optional:true})}</div>
    <div id="leadResults"></div>`);
  const form=modal.querySelector('form');
  const update=()=>{
    const filter=form.elements.category.value;
    const term=form.elements.term.value.toLowerCase().trim();
    const list=directory.map(([group,name,note,url],index)=>{
      if(filter!=='All categories'&&filter!==group)return '';
      if(![group,name,note].join(' ').toLowerCase().includes(term))return '';
      return `<article class="zpPanel"><h3>${esc(name)}</h3><p>${esc(note)}</p><div class="zpFlex left">
        <a class="zpBtn" href="${esc(url)}" target="_blank" rel="noreferrer noopener">Source ↗</a>
        ${p.closed?'':button('Use for quote','lead','',index)}${button('Draft request','request','',index)}</div></article>`;
    }).join('');
    $('leadResults').innerHTML=list||'<p>No matches. Try All categories or add a supplier manually in Quotes.</p>';
  };
  form.oninput=update;
  form.onchange=update;
  update();
}
function draftRequest(i){
  const p=current();
  const text=`Hello ${directory[i][1]} team,\n\nCould you quote ${p.need} units of ${p.name}? Please include your minimum quantity, currency, unit price, setup and shipping charges, lead time, sample terms and quote expiry.\n\nSample requirement: ${p.requirement}\n\nThank you.`;
  dialog('Request draft',`<p>Review before copying. No message has been sent.</p><textarea rows="10" aria-label="Draft message" class="zpDraft">${esc(text)}</textarea>${button('Back to suppliers','suppliers')}`);
}

function planForm(source,initial=null){
  const editing=source==='plan';
  const validated=source==='fromTest';
  const p=editing?current():(initial||product());
  const intro=validated?'The tested price and benefit are prefilled. Choose your own sales quantity. Responses are not paid orders.':editing?'Changing the requirement archives the current sample results. Changing the name or price means old buyer replies no longer count.':`Enter expected sales, not the supplier minimum. Include platform and payment processing fees per sale. Add freight and duty with the quote. `;
  dialog(editing?'Edit product brief':validated?'Plan your tested idea':initial?'Step 2 · Confirm your brief':'New product',`<p>${intro}</p><div class="zpFields">`+
    field('Product name','name',p.name)+field('Currency','currency',p.currency,{type:editing?[p.currency]:currencies})+
    field('Customer need (optional)','goal',p.goal,{...memo,optional:true})+
    field('What must a sample prove?','requirement',p.requirement,memo)+
    field('Units you expect to sell','need',p.need,qty)+field('Cash budget','budget',p.budget,{...amt,max:999999999999})+
    field('Selling price per unit','price',p.price,{...amt,min:.01})+field('Fees per sale','fee',p.fee,amt)+
    field('Maximum lead time (days)','deadline',p.deadline,days)+'</div>',editing?'Save brief':'Create product',data=>{
      if(validated&&!D.samePrice(data,p.demand)){
        alert('Keep this product name, price and currency for the first plan. Use a separate test for a different offer.');
        return false;
      }
      if(!editing){
        return addProduct({...p,...data});
      }
      return change(draft=>{
        if(draft.requirement!==data.requirement)draft.quotes.forEach(v=>{
          archiveResult(draft,v,'Requirement changed');
          v.test=blankTest();
        });
        Object.assign(draft,data);
      });
    });
}
function quoteForm(index,reorder=false,vendor=''){
  const p=current();
  const existing=p.quotes[index];
  const q=existing||quote(vendor);
  const info=reorder?'Last order values are prefilled for reference. Confirm the new price, quantity and lead time. Your last decision stays in Decide. Confirm the sample again for this order.':`Use the supplier’s minimum, even if it exceeds your plan. Enter 0 if there are no extras.`;
  dialog(reorder?'Start reorder':existing?'Update quote':'Add supplier quote',`<p>${info} ${existing&&!reorder?'Changing the supplier, reference or specification archives the sample result.':''} Compare in ${p.currency}.</p><div class="zpFields">`+
    field('Supplier','vendor',q.vendor,{wide:true})+
    currencyFields(q,p,reorder)+field('Price per unit','unit',q.unit,{...amt,min:.01,max:99999999})+field('Minimum units','min',q.min,qty)+
    field('Freight, tax & extras (total)','extra',q.extra,amt)+field('Lead time (days)','days',q.estimate?'':q.days,days)+
    field('Valid through (optional)','until',reorder?'':q.until,{type:'date',optional:true})+
    field('Quote reference (optional)','ref',reorder?'':q.ref,{optional:true})+
    field('Sample material, finish or version','spec',q.spec,memo)+
    (reorder?field('New planned units','need',p.need,qty)+field('New cash budget','budget',p.budget,{...amt,max:999999999999}):'')+'</div>',
    reorder?'Compare reorder':'Save quote',data=>{
      const {need,budget,quoteCode,manualRate,asOf,...offer}=data;
      if(quoteCode!==p.currency){
        offer.fx={code:quoteCode,rate:manualRate,date:asOf};
        if(modal.querySelector('[name=manualRate]').dataset.provider==='Frankfurter')offer.fx.provider='Frankfurter';
        if(!validFx(offer,{...p,need:need||p.need})){
          alert('Confirm the exchange rate, date and total. Use up to 8 decimal places.');
          return false;
        }
      }
      return change(draft=>{
        const same=!reorder&&existing&&!q.estimate&&offer.vendor===q.vendor&&offer.spec===q.spec&&offer.ref===q.ref;
        if(existing&&!same&&!reorder)archiveResult(draft,q,'Offer changed');
        const result={...offer,test:same?q.test:blankTest()};
        if(reorder){
          Object.assign(draft,{need,budget,quotes:[result],pick:0,closed:false});
          delete draft.demand; // The previous test remains in the recorded decision.
        }else if(existing)draft.quotes[index]=result;
        else draft.quotes.push(result);
      },reorder||!existing&&p.quotes.length===0?'Overview':'Quotes');
    });
  setupRate(p);
}
function testForm(i){
  const p=current();
  const q=p.quotes[i];
  if(p.closed||!q||q.estimate)return;
  const prior=q.test;
  const retest=prior.status==='Fail';
  const lastResult=retest?`<p class="priorResult"><b>Previous test · Failed</b><br>${esc(prior.evidence)}</p>`:'';
  let photo=null;
  dialog(retest?'Record retest':'Record sample result',`
    <p><b>${esc(q.vendor)}</b>${q.spec?' · '+esc(q.spec):''}</p>
    <p class="sampleGoal"><b>Pass requirement</b><br>${esc(p.requirement)}</p>
    ${lastResult}
    <div class="zpFields">`+
    field('Result','status',retest?'Pending':prior.status,{type:['Pending','Pass','Fail'],wide:true})+
    field(retest?'New observation':'Observation or evidence reference','evidence',retest?'':prior.evidence,memo)+
    photoControl()+'</div><p class="decisionNote">Saving a result does not place an order.</p>',
    'Save result',data=>{
      if(!retest&&!photo&&prior.status===data.status&&prior.evidence===data.evidence)return true;
      if(prior.evidence&&data.evidence===prior.evidence.trim()&&(retest||data.status!==prior.status)){
        observation.setCustomValidity('Enter a fresh observation for this result, not the previous one.');
        observation.reportValidity();
        return false;
      }
      return change(draft=>{
        const offer=draft.quotes[i];
        archiveResult(draft,offer,'Earlier observation');
        offer.test=photo?{...data,photo}:data;
      },i===p.pick?'Overview':'Quality');
    });
  const observation=modal.querySelector('[name=evidence]');
  const status=modal.querySelector('[name=status]');
  observation.placeholder=retest?'What happened on the new test?':'What happened when you tested the sample?';
  observation.addEventListener('input',()=>observation.setCustomValidity(''));
  status.addEventListener('change',()=>{
    // Never carry an old observation into a different result. Keep fresh user input.
    observation.setCustomValidity('');
    if(status.value!==prior.status&&observation.value===prior.evidence)observation.value='';
  });
  if(prior.photo)$('imageNote').textContent='The previous photo stays with its observation. Attach a new photo if needed.';
  wirePhoto(value=>photo=value);
}
function approve(){
  const p=current();
  const q=p.quotes[p.pick];
  if(!q||!assess(p,q).ready||p.closed||(p.review&&p.review.status!=='Approved'))return draw();
  const terms=[q.ref,q.spec,q.days+(q.days===1?' day':' days')+' lead time',q.until?'Valid through '+q.until:''];
  dialog('Review decision',`<p class="decisionSupplier"><b>${esc(q.vendor)}</b> · ${esc(terms.filter(Boolean).join(' · '))}</p>
    ${report(p)}<div class="sampleGoal"><b>Sample passed</b>
      <p>${esc(p.requirement)}</p><p><b>Evidence:</b> ${esc(q.test.evidence)}</p></div>
    <div class="zpFields">${field('Why did you choose this offer?','note','',memo)}</div>
    <p class="decisionNote">${preview||rehearsal?'Practice only.':'This locks this round and saves your evidence.'} No order will be placed.</p>`,
    'Record decision',data=>{
      if(!assess(p,q).ready){
        alert('The quote no longer meets the requirements. Check the Plan tab before deciding.');
        return false;
      }
      return change(draft=>{
        const {log,closed,previous,...plan}=draft;
        log.push({...clone(plan),date:today(),note:data.note});
        draft.closed=true;
      },'Overview');
    });
}
const workspaceBytes=6*1024*1024;
async function fileDigest(value){
  const input=new TextEncoder().encode(JSON.stringify(value));
  const bytes=await crypto.subtle.digest('SHA-256',input);
  return Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
}
const expiredExport = $('expiredExport');
if(expiredExport){
  expiredExport.addEventListener('click',()=>downloadBackup(expiredExport,$('expiredNote')));
}
async function downloadBackup(control,noticeTarget=null){
  if(busy||pendingCopy||!book.items.length||control.disabled)return;
  control.disabled=true;
  const note=noticeTarget||$('zpCheckNote');
  try{
    const packet={...book,backup:{type:'Zigkite products',revision:serverVersion,savedAt:new Date().toISOString()}};
    const digest=await fileDigest(packet);
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify({...packet,digest})],{type:'application/json'}));
    link.download=`Zigkite-products-r${packet.backup.revision}-${today()}.json`;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),3000);
    note.textContent='Download requested. Check the saved file below before relying on it.';
  }catch{
    note.textContent='Could not prepare a checked backup. Use an up-to-date browser over HTTPS.';
  }finally{control.disabled=false;}
}
async function inspectProducts(file){
  if(file.size>workspaceBytes+1024)throw Error('Backup exceeds the workspace size limit.');
  let data;
  try{data=JSON.parse(await file.text());}catch{throw Error('This is not a readable product backup.');}
  if(!data||typeof data!=='object')throw Error('Not a valid product backup.');
  const {digest,...content}=data;
  const checked=Object.hasOwn(data,'backup')||Object.hasOwn(data,'digest');
  if(checked){
    if(!crypto.subtle)throw Error('Use a current browser over HTTPS to check this file.');
    if(data.backup?.type!=='Zigkite products'||!Number.isSafeInteger(data.backup.revision)||
        data.backup.revision<0||!Number.isFinite(Date.parse(data.backup.savedAt))||
        typeof digest!=='string'||digest!==await fileDigest(content)){
      throw Error('File check failed. Choose the original, unedited download.');
    }
  }
  if(!validBook(data)||data.items.length>100)throw Error('Not a valid product backup.');
  const draft=Number.isSafeInteger(data.draftFromRevision)&&data.draftFromRevision>=0;
  const decisions=data.items.reduce((n,p)=>n+p.log.length,0);
  const info=checked?`File check passed · revision ${data.backup.revision} · ${new Date(data.backup.savedAt).toLocaleString()}`:
    draft?`Draft from revision ${data.draftFromRevision}. Later team decisions may be missing. No checksum.`:
    'Older format. Structure checked only; no checksum.';
  const summary=`${data.items.length} product${data.items.length===1?'':'s'} · ${decisions} decision${decisions===1?'':'s'}`;
  return {data,info,summary};
}
function backup(){
  const copies=book.items.length;
  dialog('Product backups',`<p>Includes saved products, price tests, quotes, decisions and sample photos. Excludes practice, accounts and team access. Keep this file private.</p>
    ${copies?button('Download product backup','download','hot'):'<p>No saved products to download yet.</p>'}
    <section class="backupCheck"><h3>Check a backup</h3>
      <p>Read a file on this device without uploading or adding anything.</p>
      <input id="zpInspect" type="file" aria-label="Check backup only" accept=".json">
      <p id="zpCheckNote" role="status"></p>
    </section>
    <section class="backupCheck"><h3>Restore as copies</h3>
      <p>Choose a file and confirm to add copies to this workspace. Existing products stay unchanged.</p>
      <input id="zpFile" type="file" aria-label="Restore products" accept=".json">
    </section>`);
  const target=modal.querySelector('form');
  const note=$('zpCheckNote');
  for(const control of [$('zpInspect'),$('zpFile')]){
    control.onchange=async()=>{
      const file=control.files[0];
      if(!file)return;
      const importing=control.id==='zpFile';
      control.value='';
      control.disabled=true;
      note.textContent='Checking file…';
      try{
        const {data,info,summary}=await inspectProducts(file);
        if(!modal.open||!target.isConnected)return;
        note.textContent=`${info}\n${summary}. Nothing added.`;
        if(!importing)return;
        if(book.items.length+data.items.length>100){
          alert('This would exceed the 100-product workspace limit. No products were added.');
          return;
        }
        const items=book.items.concat(data.items);
        if(new Blob([JSON.stringify({version:serverVersion,items})]).size>workspaceBytes){
          alert('This exceeds the 6 MB workspace limit. No products were added.');
          return;
        }
        const count=data.items.length===1?'1 product as a separate copy':`${data.items.length} products as separate copies`;
        if(!confirm(`${info}\n${summary}\n\nAdd ${count}? Existing products won’t change.`))return;
        const next={version:1,current:book.items.length+data.current,items};
        if(store(next)){
          modal.close();
          tab='Overview';
          draw();
        }
      }catch(error){
        if(!modal.open||!target.isConnected)return;
        note.textContent=`${error.message} Nothing changed.`;
        if(importing)alert(note.textContent);
      }finally{control.disabled=false;}
    };
  }
}
function handle(e){
  const btn=e.target.closest('[data-do]');
  if(!btn)return;
  if(role==='read'&&!['Validate','versions','Overview','Quality','Quotes','History','print','suppliers','request'].includes(btn.dataset.do))return;
  const act=btn.dataset.do;
  const i=btn.dataset.i===''?-1:Number(btn.dataset.i);
  const p=current();
  if(Object.hasOwn(pages,act)){
    tab=act;
    draw();
    root.querySelector('nav .chosen')?.focus({preventScroll:true});
    window.scrollTo(0,0);
    return;
  }
  switch(act){
    case 'backToWork':
      if(book.items.length){
        preview=false;
        tab='Overview';
        draw();
      }
      break;
    case 'tryTest':case 'explore':case 'tryDemand':openPractice(act);break;
    case 'versions':versionHistory();break;
    case 'priceTest':conceptForm(false);break;
    case 'startStudy':conceptForm(true);break;
    case 'openStudy':studyFile(false);break;
    case 'buyer':buyerForm(i);break;
    case 'pasteNotes':pasteNotes();break;
    case 'buyerCard':buyerCard(i);break;
    case 'replyFile':studyFile(true);break;
    case 'exportStudy':saveStudy();break;
    case 'makePlan':makePlan();break;
    case 'leaveStudy':sketchOpen=false;draw();break;
    case 'removeSignal':{
      const d=studies();
      if(studyMutable()&&d.signals[i]&&confirm('Remove this response and invalidate its invitation?')){
        if(updateStudy({...d,signals:d.signals.filter((_,index)=>i!==index)}))modal.close();
      }
      break;
    }
    case 'discardStudy':
      if(confirm('Discard this draft and all responses in it?')){
        sketchOpen=false;sketch=null;sketchChanged=false;draw();
      }
      break;
    case 'startIdea':
      dialog('What would you like to build?',field('Describe your idea and budget','idea','',memo),'Guide me',data=>{
        guidedStart(data.idea);
        return false;
      });
      break;
    case 'suppliers':supplierFinder();break;
    case 'request':draftRequest(i);break;
    case 'lead':quoteForm(-1,false,directory[i][1]);break;
    case 'review':reviewPanel();break;
    case 'new':case 'importBatch':case 'plan':planForm(act);break;
    case 'quote':quoteForm(i);break;
    case 'reorder':quoteForm(p.pick,true);break;
    case 'pick':change(d=>d.pick=i,'Overview');break;
    case 'test':testForm(i<0?p.pick:i);break;
    case 'approve':approve();break;
    case 'reset':
      smallerMinimum=false;
      practiceOpened=false;
      sample=clone(example);
      tab='Overview';
      draw();
      window.scrollTo(0,0);
      break;
    case 'backup':backup();break;
    case 'download':downloadBackup(btn);break;
    case 'print':window.print();break;
  }
}
root.addEventListener('click',handle);
modal.addEventListener('click',handle);
loadShared();
let lastAction=Date.now();
function onActivity(){
  const resume=Date.now()-lastAction>120000;
  lastAction=Date.now();
  if(resume)loadShared();
}
for(const event of ['pointerdown','keydown','focus','wheel']){
  window.addEventListener(event,onActivity,{passive:true});
}
setInterval(()=>{
  if(Date.now()-lastAction<120000)loadShared();
},15000);
window.addEventListener('focus',loadShared);
document.addEventListener('visibilitychange',loadShared);
})();
