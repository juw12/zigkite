// Product desk: isolated store, same application and legacy batch bridge.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const root = $('productDesk');
const modal = $('productEdit');
const Q = ZigkiteQuotes;
const clone = item => JSON.parse(JSON.stringify(item));
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const blankTest = () => ({status:'Pending',evidence:''});
const currencies = ['USD','IDR','SGD','MYR','EUR','GBP','AUD','CAD'];
const quote = (vendor='',unit='',min='',extra='',days='') => ({vendor,unit,min,extra,days,until:'',spec:'',ref:'',test:blankTest()});
const product = () => ({name:'',currency:'USD',goal:'',requirement:'',need:'',budget:'',price:'',fee:0,deadline:30,quotes:[],pick:0,log:[],closed:false});
const example = {...product(),name:'Canvas tote bag',goal:'A week of groceries fits in one bag.',details:'38 x 42 cm, 12 oz canvas, sewn handles, one-colour logo',requirement:'Carries 10 kg for 60 seconds without a loose seam.',need:200,budget:1000,price:12,fee:2,
  quotes:[{...quote('Harbor Goods',4,200,60,18),breaks:[{min:500,unit:3.2}],spec:'Double-sewn handles, 12 oz',ref:'Sample A'},
          {...quote('North Works',3.6,300,90,24),breaks:[{min:500,unit:3}],spec:'Single-sewn handles, 12 oz',ref:'Sample B'}]};
let sample = clone(example);
let book = {version:1,current:-1,items:[]};

// What you do not know yet can wait. The plan names the open fields and holds a harmless value there, so an older Zigkite still opens the file.
const canWait = {budget:0,price:.01,requirement:'Not written down yet.'};
const known = (p,name)=>!p.blank?.includes(name);
const typed = (p,name)=>known(p,name)?p[name]:'';
function settled(data,before={}){
  const open=new Set(before.blank);
  const plan={...data};
  for(const [name,harmless] of Object.entries(canWait)){
    if(!(name in data))continue;
    if(data[name]===''||Number.isNaN(data[name])){
      plan[name]=harmless;
      open.add(name);
    }else open.delete(name);
  }
  return {...plan,blank:open.size?[...open]:undefined};
}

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
  return ordersFor(p,q).every(({cost})=>Number.isSafeInteger(cost)&&cost>0);
}
// Every order that covers the plan, with its full cost in the plan's currency.
function ordersFor(p,q){
  return Q.orders(p.need,q).map(row=>({...row,cost:converted(row.goods+cents(q.extra),q,p)}));
}
function originalMoney(value,q,p){
  if(!foreign(q,p))return cash(cents(value),p);
  return q.fx.code+'\u00a0'+value.toLocaleString('en-US',{minimumFractionDigits:Number.isInteger(value)?0:2,maximumFractionDigits:2});
}
// A price each always shows its cents, so prices under each other line up. It can be smaller than a cent.
function eachMoney(value,q,p){
  const code=foreign(q,p)?q.fx.code:p.currency;
  const digits={minimumFractionDigits:code==='IDR'&&Number.isInteger(value)?0:2,maximumFractionDigits:4};
  return foreign(q,p)?code+'\u00a0'+value.toLocaleString('en-US',digits):
    new Intl.NumberFormat('en-US',{style:'currency',currency:code,...digits}).format(value);
}
const eachCash = (value,p)=>eachMoney(Math.round(value)/100,{},p);
// The supplier's prices in one line, the way they gave them.
function priceText(q,p){
  const all=Q.list(q);
  if(q.runs)return all.map(({min,unit})=>`${many(min)} for ${originalMoney(Q.goods(unit,min)/100,q,p)}`).join(', ');
  if(all.length===1)return `${eachMoney(q.unit,q,p)} each, minimum ${many(q.min)}`;
  return all.map(({min,unit})=>`${eachMoney(unit,q,p)} each from ${many(min)}`).join(', ');
}
function rateSummary(q,p){
  if(!foreign(q,p))return '';
  return `<p>1 ${esc(q.fx.code)} = ${esc(q.fx.rate)} ${esc(p.currency)}, ${q.fx.provider==='Frankfurter'?'Frankfurter':'your own'} rate dated ${esc(dateText(q.fx.date))}</p>`;
}
function currencyFields(q,p,reorder){
  const code=q.fx?.code||p.currency;
  return field('Supplier currency','quoteCode',code,{type:currencies})+
    `<div id="rateBox">${field('Rate','manualRate',reorder?'':q.fx?.rate??'',{type:'number',min:.00000001,max:1000000,step:.00000001,optional:true})}</div>`+
    `<div id="rateDate">${field('Rate date','asOf',reorder?'':q.fx?.date??today(),{type:'date',optional:true})}</div>`+
    `<small class="zpWide" id="rateTip"></small>`;
}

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
    $('rateTip').hidden=!show;
    $('rateTip').textContent=`Enter the price and the extras in ${code}, with a dated rate from your bank. The total is converted to ${p.currency}.`;
  }
  quoteCode.onchange=()=>{
    manualRate.value='';
    asOf.value=today();
    refresh();
  };
  refresh();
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
    <small class="zpWide">${preview||rehearsal?'Practice only. Use a fictional photo.':storage.cloud?'A smaller copy is kept with this result, in your private Google workspace.':'A smaller copy is kept with this result, on this device only. Nothing is sent, and it is free.'}</small>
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
    status.textContent='Making a smaller copy of your photo…';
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
const reviewNote=r=>`${esc(r.reviewer)}. ${esc(r.comment||'Waiting for their response file.')}`;
const reviewStatus=r=>r?`<p><b>Team review: ${esc(r.status)}</b><br>${reviewNote(r)}</p>`:'';
// A second pair of eyes is one line of the ticket: its state, and the way in.
function reviewLine(p){
  const r=p.review;
  const open=role==='read'||nextStep(p).act==='review'?'':button('Open review','review');
  if(!r)return open?band('Team review',`<p>${p.closed?'Open a request someone else sent you.':
    'Optional. Ask someone else to check the numbers, or open a request they sent you.'}</p>`,open):'';
  const state=r.status==='Approved'?'on':r.status==='Pending'?'':'no';
  return band('Team review',`<p>${mark(state,r.status)}</p><p>${reviewNote(r)}</p>`,open);
}
function validReview(r){
  return !r||(filled(r.id,80)&&filled(r.reviewer,80)&&['Pending','Approved','Changes requested'].includes(r.status)&&txt(r.comment));
}
function snapshot(p){
  const q=p.quotes[p.pick];
  const a=assess(p,q);
  return [p.name,`Supplier: ${[q.vendor,q.ref].filter(Boolean).join(', ')}`,`Specification: ${q.spec}`,
    `Quantity: ${many(a.count)}. Lead time: ${dayCount(q.days)}`,
    `Total: ${p.currency} ${a.cost/100}.${known(p,'budget')?` Budget: ${p.currency} ${p.budget}`:' No budget set.'}`,
    `Unit price: ${q.fx?.code||p.currency} ${a.unit}. Extras: ${q.extra}`,
    q.breaks||q.runs?`Price list: ${priceText(q,p)}`:'',
    q.fx?`${q.fx.provider==='Frankfurter'?'Frankfurter':'Manual'} rate ${q.fx.rate} on ${q.fx.date}`:'',
    `Test: ${p.requirement}`,`Result: ${q.test.status}. ${q.test.evidence}`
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
    '<p>You can ask for a review once a saved product has a quote that fits your plan and a sample that passed.</p>';
  dialog('Team review',`${reviewStatus(p.review)}
    <p>Send a file to someone else who uses Zigkite, then open their answer here. It is advice, not a signature, so check who sent it.</p>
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
  return q && filled(q.vendor,80)&&Q.validPrices(q)&&num(q.extra)&&whole(q.days,3650)&&dateOK(q.until)&&txt(q.ref)&&txt(q.spec)&&
    q.test && (!q.test.photo||isPhoto(q.test.photo)) && ['Pending','Pass','Fail'].includes(q.test.status)&&txt(q.test.evidence)&&(q.test.status==='Pending'||filled(q.test.evidence));
}
function validPlan(p){
  return p && (p.demand==null||ZigkiteDemand.valid(p.demand)) && filled(p.name,80)&&currencies.includes(p.currency)&&txt(p.goal)&&(p.details==null||txt(p.details))&&filled(p.requirement)&&whole(p.need)&&num(p.budget,0,999999999999)&&num(p.price,.01)&&num(p.fee)&&whole(p.deadline,3650)&&
    (p.blank==null||Array.isArray(p.blank)&&p.blank.every(name=>Object.hasOwn(canWait,name)))&&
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
  notice.classList.toggle('long',text.length>40);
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
    status(storage.cloud?'Saved to your private Google trial':'Saved in this browser. Other devices do not show it: share the order or use a backup file to open it there.',false,serverVersion);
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
    status(role==='read'?book.items.length?'View only. You can download your products.':'View only. Nothing was saved.':storage.cloud?'Private trial, saved':book.items.length?'Saved in this browser. Other devices do not show it: share the order or use a backup file to open it there.':'Nothing saved yet',false,serverVersion);
  }catch{
    if(!busy&&!pendingCopy)status(storage.cloud?'Could not open your saved orders. Check that you are signed in to Google, then reload. Do not clear your data.':'This browser did not open your saved orders. A private window or blocked site data can cause this. Do not clear your data.',true);
  }finally{loading=false;}
}
function change(fn,next=tab){
  const p=clone(current());
  const terms=()=>JSON.stringify([p.name,p.goal,p.requirement,p.need,p.budget,p.price,p.fee,p.deadline,p.pick,p.quotes,p.blank]);
  const oldVersion=terms();
  fn(p);
  const newVersion=terms();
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

// What one unit costs with everything in it. A rounded price says so, because it does not add up to the total.
const eachWithExtras=(a,p)=>`${a.cost%a.count?'about ':''}${eachCash(a.cost/a.count,p)} each with extras`;
function assess(p,q){
  const choices=ordersFor(p,q);
  // Order what covers the plan for the least cash. A lower price can make a larger order the cheaper one.
  const {count,unit,cost,short}=choices.reduce((least,row)=>row.cost<least.cost?row:least);
  const priced=known(p,'price');
  const net=priced?cents(p.price)-cents(p.fee):NaN;
  const recover=net>0?Math.ceil(cost/net):Infinity;
  const room=budgetOf(p)-cost;
  const margin=(net-cost/count)/cents(p.price)*100;
  // Each check owns its reasons. Never infer a gate by searching the displayed text.
  const terms=[];
  const limits=[];
  if(q.estimate)terms.push('No lead time yet');
  if(q.until&&q.until<today())terms.push('Quote expired, request an updated price');
  if(short)terms.push(`Ask for a price at ${many(count)} units, this quote stops at ${many(Q.list(q).pop().min)}`);
  if(room<0)limits.push(`${cash(-room,p)} over budget`);
  if(!q.estimate&&q.days>p.deadline){
    const late=q.days-p.deadline;
    limits.push(`${dayCount(late)} beyond your lead time limit`);
  }
  if(priced){
    if(net<=0)limits.push('Fees use up the selling price. Check your price and fees');
    else if(recover>count)limits.push('Even selling every unit would not cover this order');
    else if(net*count===cost)limits.push('Selling every unit would only break even');
    else if(net*p.need===cost)limits.push('Planned sales only break even. You need to sell more units for a return');
    else if(recover>p.need)limits.push(`Recovering the cost needs ${many(recover)} sales. You planned ${many(p.need)}`);
  }
  const issues=[...terms,...limits];
  if(q.test.status==='Fail')issues.push('Sample failed, retest required');
  return {count,unit,cost,short,choices,priced,net,room,margin,recover,terms,limits,issues,ready:!issues.length&&q.test.status==='Pass'};
}
// Without a budget there is no limit.
function budgetOf(p){
  return known(p,'budget')?cents(p.budget):Infinity;
}
function best(p){
  return p.quotes.map((q,i)=>({q,i,...assess(p,q)})).filter(x=>!x.issues.length)
    .sort((a,b)=>Number(b.ready)-Number(a.ready)||a.cost-b.cost||a.q.days-b.q.days)[0];
}
const button = (label,action,style='',index='')=>`<button type="button" class="zpBtn ${style}" data-do="${action}" data-i="${index}">${esc(label)}</button>`;
// On a narrow phone the currency code may sit above its number. The number itself should not break.
// A long amount may break after its currency. A short one never does.
const loose = (words,most=10)=>String(words).length>most?String(words).replace(/\u00a0/g,' '):String(words).replace(/ /g,'\u00a0');
const metric = (label,value,detail='',tone='')=>`<div${tone?' class="'+tone+'"':''}><span>${esc(label)}</span><strong>${esc(loose(value))}</strong>${detail?`<small>${esc(detail)}</small>`:''}</div>`;
const dateText = iso=>new Date(iso+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const dayCount = n=>`${n} ${n===1?'day':'days'}`;
const many = n=>n.toLocaleString('en-US'); // 1,200 units
// The box on a paper form: 'on' is ticked, 'part' is half filled, 'no' is crossed, '' is still open.
const box = (state='')=>`<i class="box ${state}"></i>`;
const priceOf = offer=>cash(cents(offer.price),offer);
const mark = (state,label)=>`<span class="mark ${state}">${box(state)}${esc(label)}</span>`;
// One line of the job ticket: what it is, what it says, what you can do.
const band = (name,body,action='',style='')=>`<section class="band ${style}"><h2>${name}</h2><div class="say">${body}</div>${action?`<div class="act">${action}</div>`:''}</section>`;
const lead = (name,detail,title,text,action='',more='')=>`<section class="band next"><p class="tag"><b>${esc(name)}</b>${detail?`<span>${esc(detail)}</span>`:''}</p>
  <div class="say"><h2>${esc(title)}</h2><p>${esc(text)}</p>${more}</div>${action?`<div class="act">${action}</div>`:''}</section>`;
// Solid is cash inside the budget, hollow is cash over it. The line is the budget.
function cashBars(p,rows){
  const limited=known(p,'budget');
  const limit=budgetOf(p);
  const longest=Math.max(1,limited?limit:0,...rows.map(row=>row.cost));
  const share=value=>(value/longest*100).toFixed(2)+'%';
  return `<div class="bars${limited?'':' unlimited'}"${limited?` style="--at:${share(limit)}"`:''}>
    <div class="band scale"><p>Cash you need</p><p>${limited?`<span>Budget ${cash(limit,p)}</span>`:''}</p></div>
    ${rows.map(row=>`<div class="band bar">
      <div class="who"><h3>${esc(row.name)}</h3>${row.mark}</div>
      <div class="run" aria-hidden="true"><i style="width:${share(Math.min(row.cost,limit))}"></i>${row.cost>limit?`<i class="over" style="width:${share(row.cost-limit)}"></i>`:''}</div>
      <p class="sum"><strong>${cash(row.cost,p)}</strong><span>${esc(row.facts)}</span><span${row.bad?' class="bad"':''}>${esc(row.note)}</span></p>
    </div>`).join('')}
  </div>`;
}
function report(p,inDialog=false){
  const q=p.quotes[p.pick];
  if(!q)return '<p>No quote yet.</p>';
  const a=assess(p,q);
  const last=p.log[p.log.length-(p.closed?2:1)];
  let delta='';
  if(last){
    const before=assess(last,last.quotes[last.pick]);
    const changeIn=(diff,name,same)=>diff===0?same:
      `${cash(Math.abs(diff),p)} ${diff<0?'less':'more'} ${name}`;
    const count=a.count-before.count;
    const unit=Math.round(a.cost/a.count)-Math.round(before.cost/before.count);
    const changed=`${changeIn(a.cost-before.cost,'in total','Same total')}. ${changeIn(unit,'per unit','Same cost per unit')}. ${count===0?'Same quantity':`${many(Math.abs(count))} ${count>0?'more':'fewer'} units`}.`;
    delta=inDialog?`<p><b>Since your last decision</b><br>${changed}</p>`:band('Since your last decision',`<p>${changed}</p>`);
  }
  const possible=a.recover<=a.count;
  const budget=a.room<0?'Over budget':'Budget left';
  const gap=(label,missing)=>`<div class="gap"><span>${label}</span>${inDialog||p.closed||role==='read'?`<small>No ${missing} set</small>`:button('Add a '+missing,'plan')}</div>`;
  return `<div class="stats" role="group" aria-label="Order economics">
    ${metric('Cash you need',cash(a.cost,p),`${many(a.count)} units, ${loose(eachWithExtras(a,p),24)}`)}
    ${known(p,'budget')?metric(budget,cash(Math.abs(a.room),p),`Budget ${cash(cents(p.budget),p)}`,a.room<0?'risk':''):gap('Budget left','budget')}
    ${a.priced?metric('Paid back after',possible?`${many(a.recover)} ${a.recover===1?'sale':'sales'}`:'Never',`You plan ${many(p.need)}`,!possible||a.recover>p.need?'risk':'')+
      metric('Left over if all sell',cash(a.net*a.count-a.cost,p),`${a.margin.toFixed(1)}% of sales, after fees`,a.margin<=0?'risk':''):
      gap('Paid back after','selling price')+gap('Left over if all sell','selling price')}
  </div>${delta}`;
}

function cashStress(p){
  const q=p.quotes[p.pick];
  if(!q||!known(p,'price'))return '';
  const a=assess(p,q);
  const units=Math.floor(p.need*.8);
  const left=units*a.net-a.cost;
  const balance=left<0?`${cash(-left,p)} of the order cost is still uncovered`:
    left===0?'you break even':`${cash(left,p)} remains after covering the order`;
  const budgetAfterExtras=budgetOf(p)-converted(cents(q.extra),q,p);
  const cap=Math.floor(budgetAfterExtras/a.count);
  const ceiling=!known(p,'budget')?'':cap>0?`At this quantity, your budget allows ${cash(cap,p)} per unit in ${p.currency} after extras.`:
    budgetAfterExtras<=0?'Extras alone use the available budget.':'After extras, the budget allows less than 0.01 per unit.';
  return band(p.need%5?'If sales fall short':'If sales fall 20%',`<p${left<0?' class="bad"':''}>At ${many(units)} sales, ${balance}. ${many(a.count-units)} units remain.</p>
    <details><summary>Show the calculation</summary>
      <p>In total: ${many(a.count)} units at ${eachMoney(a.unit,q,p)}, plus ${originalMoney(q.extra,q,p)} in extras. ${q.fx?'Converted using the saved rate.':''}</p>
      <p>${many(units)} sales at ${cash(a.net,p)} after fees bring in ${cash(a.net*units,p)} against ${cash(a.cost,p)} spent. This is cash flow, not net profit. Unsold stock is not written off.</p>
      ${ceiling?`<p>${ceiling}</p>`:''}
    </details>`);
}
function productBrief(p){
  return band('Product brief',`<dl class="facts">
      <div><dt>Customer need</dt><dd>${esc(p.goal||'Not filled in.')}</dd></div>
      <div><dt>Size, material and finish</dt><dd>${esc(p.details||'Not filled in.')}</dd></div>
      <div><dt>The sample must prove</dt><dd>${esc(typed(p,'requirement')||'Not filled in.')}</dd></div>
      <div><dt>Sales plan</dt><dd>${many(p.need)} units${known(p,'price')?` at ${cash(cents(p.price))}, ${cash(cents(p.fee))} in fees per sale`:''}, up to ${dayCount(p.deadline)} lead time.</dd></div>
    </dl>`,p.closed?button('View history','History'):button('Edit brief','plan'));
}
// What you wrote down last, so you see that it is kept: why you chose, or how the sample did.
function yourWords(p){
  const q=p.quotes[p.pick];
  const words=p.closed?p.log[p.log.length-1].note:q&&!q.estimate&&q.test.status!=='Pending'&&q.test.evidence;
  if(!words)return '';
  const photo=!p.closed&&isPhoto(q.test.photo)?`<img class="zpPhoto" src="${q.test.photo}" alt="Your photo of the sample">`:'';
  return `<figure class="wrote"><figcaption>${p.closed?'Why you chose it':'What you wrote about the sample'}</figcaption><blockquote class="said">${esc(words)}</blockquote>${photo}</figure>`;
}
function actionHero(p,next,deciding=false){
  const q=p.quotes[p.pick];
  const pending=next.act==='test'&&q.test.status==='Pending';
  const label=p.closed?'Saved decision':deciding&&q?'In your plan':'Next step';
  const context=q?`${q.vendor}${deciding||p.closed?', '+cash(assess(p,q).cost,p)+' in total':''}`:pageNames[next.key];
  const heading=deciding&&pending?'Decision on hold':next.title;
  const hint=deciding&&pending?known(p,'requirement')?`Pass required: ${p.requirement}`:'A sample that passed is required.':next.hint;
  const notice=role==='read'?'View only. The 30 days are over.':
    deciding||next.act==='approve'?'No order will be placed.':'';
  const primary=button(deciding&&pending?'Record pass or fail':next.label,next.act,'hot',next.index);
  const ask=next.act==='quote'?button('Ask for a quote','request')+button('Find suppliers','suppliers'):'';
  return lead(label,context,heading,hint,primary+ask+(notice?`<small>${notice}</small>`:''),deciding?'':yourWords(p));
}
function overview(p){
  const q=p.quotes[p.pick];
  const next=nextStep(p);
  const hero=actionHero(p,next);
  if(!q){
    if(next.key!=='Validate')return hero+productBrief(p);
    return hero+productBrief(p)+band('Already sourcing?','<p>Compare quotes without closing your price test.</p>',button('Add supplier quote','quote')+button('Ask for a quote','request')+button('Find suppliers','suppliers'));
  }
  const a=assess(p,q);
  const pick=best(p);
  const prices=p.quotes.map(v=>assess(p,v));
  let rationale;
  const lacksDays=q.estimate&&a.issues.length===1; // everything else can be compared already
  if(p.closed)rationale=`${q.vendor} was selected for this round. These are the quotes you reviewed.`;
  else if(pick&&pick.i!==p.pick){
    rationale=`Compare ${pick.q.vendor}: ${cash(pick.cost,p)} for ${many(pick.count)} units. ${pick.ready?'Sample passed.':'Sample test pending.'}`;
  }else if(!pick&&!lacksDays){
    rationale=next.act==='test'?'A passing sample is still required.':`${p.quotes.length>1?'None of the quotes fits your plan yet':'This quote does not fit your plan yet'}. ${q.vendor}: ${a.limits[0]||a.issues[0]}.`;
  }else{
    const otherIndex=prices.findIndex((row,i)=>i!==p.pick&&row.cost>a.cost&&row.cost/row.count<a.cost/a.count&&row.count>a.count);
    rationale=otherIndex>=0?`${q.vendor} needs ${cash(prices[otherIndex].cost-a.cost,p)} less cash. ${p.quotes[otherIndex].vendor} costs less per unit but requires ${many(prices[otherIndex].count-a.count)} more.`:
      `${q.vendor} needs ${cash(a.cost,p)} in total. ${quantityReason(p,q,a)||'The minimum fits your planned quantity.'}`;
  }
  const rows=p.quotes.map((v,i)=>{
    const m=prices[i];
    const problem=p.closed?'':m.limits[0]||(v.estimate?'':m.issues[0])||'';
    return {name:v.vendor,cost:m.cost,bad:!!problem,note:problem||sampleLabel(v),
      facts:v.estimate?`${many(m.count)} units`:`${many(m.count)} units, ${dayCount(v.days)}`,
      mark:i===p.pick?mark('on',p.closed?'Chosen':'In your plan'):''};
  });
  return `${hero}${report(p)}${band('Supplier comparison',`<p>${esc(rationale)}</p>`,button('Compare quotes','Quotes'))}
    ${cashBars(p,rows)}${yourWords(p)}${productBrief(p)}${cashStress(p)}`;
}
// Why the order is larger than the plan, if it is.
function quantityReason(p,q,a){
  const extra=a.count-p.need;
  if(extra<=0)return '';
  const plain=a.choices[0];
  if(plain.cost>a.cost)return `${many(extra)} more than you plan to sell, but ${cash(plain.cost-a.cost,p)} cheaper than ordering ${many(plain.count)}.`;
  if(q.runs)return `${many(extra)} more than you plan to sell, because they only make set quantities.`;
  return `The minimum adds ${many(extra)} extra ${extra===1?'unit':'units'}.`;
}
// Larger orders on the same price list, and the sales at which each one starts to pay.
function largerOrders(p,q,a){
  const rows=p.closed?[]:a.choices.filter(row=>row.count>a.count);
  if(!rows.length)return '';
  return `<table class="larger"><caption>If you order more</caption>
    <thead><tr><th scope="col">Units</th><th scope="col">Each</th><th scope="col">Total</th>${a.priced?'<th scope="col">Pays off from</th>':''}</tr></thead>
    <tbody>${rows.map(row=>{
      const over=row.cost-budgetOf(p);
      const sales=a.net>0?a.count+Math.ceil((row.cost-a.cost)/a.net):Infinity;
      return `<tr><th scope="row">${many(row.count)}</th><td>${loose(eachMoney(row.unit,q,p))}</td>
        <td>${loose(cash(row.cost,p))}${over>0?`<small class="bad">${loose(cash(over,p))} over budget</small>`:''}</td>
        ${a.priced?`<td>${sales<=row.count?`${many(sales)} sales`:'Never'}</td>`:''}</tr>`;
    }).join('')}</tbody></table>`;
}
function sampleLabel(q){
  if(q.estimate)return 'No lead time yet';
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
  const status=selected?mark('on',p.closed?'Chosen':'In your plan'):p.closed?'':mark('',suggested===i?'Suggested':'Not in your plan');
  const needsTerms=a.terms.length||a.limits.length;
  const select=!selected?button('Use this quote','pick',suggested===i?'hot':'',i):'';
  const edit=(q.estimate?button('Add the lead time','leadTime',selected&&suggested===undefined?'hot':'',i):'')+
    button('Edit quote','quote',!q.estimate&&selected&&suggested===undefined&&needsTerms?'hot':'',i);
  const primary=selected&&!needsTerms&&!a.ready&&(suggested===i||suggested===undefined);
  const testLabel=q.test.status==='Pending'?'Test this sample':sampleButton(q);
  const test=selected&&!q.estimate?button(testLabel,'test',primary?'hot':'',i):'';
  const terms=[q.ref,q.spec].filter(Boolean);
  if(q.until)terms.push(`${terms.length?'valid':'Valid'} through ${dateText(q.until)}`);
  const results=a.issues.map(issue=>mark(q.estimate&&issue===a.terms[0]?'':'no',issue));
  if(a.room>=0&&known(p,'budget'))results.unshift(mark('on',a.room===0?'Uses the full budget':cash(a.room,p)+' left in budget'));
  return `<article class="quoteCard" aria-labelledby="supplier-${i}">
    <header><div class="who"><h3 id="supplier-${i}">${esc(q.vendor)}</h3>${status}</div>
      <p class="sum"><strong>${cash(a.cost,p)}</strong><span>in total</span></p></header>
    <p>${many(a.count)} units ${q.runs&&!a.short?`for ${originalMoney(Q.goods(a.unit,a.count)/100,q,p)}`:`at ${eachMoney(a.unit,q,p)} each`}, plus ${originalMoney(q.extra,q,p)} extras. ${quantityReason(p,q,a)}</p>
    <div class="stats">
      ${metric('Minimum',many(q.min))}${metric('All-in each',eachCash(a.cost/a.count,p))}
      ${metric('Lead time',q.estimate?'Unknown':dayCount(q.days))}${metric('Sample',q.estimate?'Not tested':q.test.status==='Pending'?'Pending':q.test.status==='Fail'?'Failed':'Passed')}
    </div>
    <div class="verdict">${results.join('')}${terms.length?`<p>${esc(terms.join(', '))}</p>`:''}${rateSummary(q,p)}${largerOrders(p,q,a)}</div>
    ${p.closed?'':`<div class="actions">${select}${needsTerms?edit+test:test+edit}</div>`}
  </article>`;
}
function quotesPage(p){
  const suggested=best(p)?.i;
  const larger=!p.closed&&p.quotes.some(q=>{const a=assess(p,q);return a.choices.some(row=>row.count>a.count);});
  const facts=[
    ['Using a quote','Puts its numbers into your plan. It never sends an order.'],
    ['Suggested first','A sample that passed, then less cash, then a shorter lead time.'],
    ['Ask the supplier','Pack sizes, and how long the quote is valid.'],
    ...(larger?[['A larger order','Pays off once you sell enough to beat selling out the smaller one. Extras are kept the same here, so ask for freight at that quantity.']]:[])
  ];
  const advice=p.closed?'<p>These quotes belong to the saved decision.</p>':p.quotes.length?
    `<dl class="facts">${facts.map(([name,note])=>`<div><dt>${name}</dt><dd>${note}</dd></div>`).join('')}</dl>`:
    `<p>Send every supplier the same request, then paste each answer into Add quote. You will see what each one costs in total and whether it fits your budget. Check pack sizes and expiry with the supplier.</p>`;
  return `${band('Supplier quotes',`<p>${many(p.need)} units, ${known(p,'budget')?cash(cents(p.budget),p)+' budget, ':''}${dayCount(p.deadline)} or less.</p>`,
      p.closed?'':button('Add quote','quote',p.quotes.length?'':'hot')+button('Ask for a quote','request'))}
    ${p.quotes.length?`<div class="pair">${p.quotes.map((q,i)=>quoteCard(p,q,i,suggested)).join('')}</div>`:''}
    ${band('Good to know',advice,button('Find suppliers','suppliers'))}`;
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
  return band('Earlier results',`<p>These no longer count.</p>`+p.previous.map(a=>`<article class="past"><h3>${esc(a.vendor)}</h3>
      <p>${mark(a.result==='Pass'?'on':a.result==='Fail'?'no':'',`${a.result==='Pass'?'Passed':a.result==='Fail'?'Failed':'Noted'} on ${dateText(a.date)}. ${a.reason}.`)}</p>
      <dl class="facts">${a.spec?`<div><dt>Sample</dt><dd>${esc(a.spec)}</dd></div>`:''}<div><dt>Had to prove</dt><dd>${esc(a.requirement)}</dd></div>
        <div><dt>What happened</dt><dd>${esc(a.evidence||'No note.')}</dd></div></dl>${showPhoto(a.photo)}</article>`).join(''));
}
function checksPage(p){
  const next=nextStep(p);
  const showNext=!p.closed&&(['approve','review'].includes(next.act)||(next.act==='Quotes'&&!p.quotes[p.pick]?.estimate));
  const entries=p.quotes.map((q,i)=>({q,i})).sort((a,b)=>Number(b.i===p.pick)-Number(a.i===p.pick)).map(({q,i})=>{
    const selected=i===p.pick;
    const primary=selected&&!showNext;
    const action=q.estimate?button('Add the lead time','leadTime',primary?'hot':'',i):
      button(!selected&&q.test.status==='Pending'?'Test this alternative':sampleButton(q),'test',primary?'hot':'',i);
    const note=q.estimate?'Add the lead time to the quote first. Then you can write down how the sample did.':
      p.closed?'Not tested.':selected?'Test this sample first. Record a pass or fail.':'Not in your plan. Test this supplier separately if needed.';
    const result=q.estimate||q.test.status==='Pending'?'':q.test.status==='Pass'?'on':'no';
    return `<article class="sampleCard" aria-labelledby="sample-${i}">
      <header><h3 id="sample-${i}">${esc(q.vendor)}</h3>${mark(result,sampleLabel(q))}</header>
      <p>${selected?'In your plan. ':''}${q.ref||q.spec?'The sample: '+esc([q.ref,q.spec].filter(Boolean).join(', ')):'Specification not noted'}</p>
      <div><p class="said">${esc(q.test.evidence||note)}</p>${showPhoto(q.test.photo)}</div>
      ${p.closed?'':`<div class="actions">${action}</div>`}</article>`;
  }).join('');
  return `${band('Sample check',known(p,'requirement')?`<p class="tag"><b>To pass, the sample must do this</b></p><p class="said">${esc(p.requirement)}</p>`:
      '<p>Decide what a sample has to do before you judge it. You write it down together with the first result.</p>',
      showNext?button(next.label,next.act,'hot'):entries?'':button('Add quote','quote','hot'))}
    ${entries?`<div class="pair">${entries}</div>`:band('No sample yet','<p>Add a supplier quote before testing a sample.</p>')}
    ${pastEvidence(p)}`;
}
function historyPage(p){
  if(!p.log.length)return '<p>Your supplier choice and the sample evidence will be kept here.</p>';
  return `<p>${preview?'Practice decisions disappear on reload.':'Past choices and their sample evidence.'} No orders sent.</p>`+p.log.slice().reverse().map((a,i)=>{
    const q=a.quotes[a.pick];
    const m=assess(a,q);
    return `<article class="past"><h3>${p.log.length-i}. ${esc(q.vendor)}</h3>
      <p>${esc(dateText(a.date))}. ${many(m.count)} units, ${cash(m.cost,a)} in total, ${eachWithExtras(m,a)}, ${dayCount(q.days)}.</p>
      <dl class="facts"><div><dt>Why</dt><dd>${esc(a.note)}</dd></div>
        <div><dt>Had to prove</dt><dd>${esc(a.requirement)}</dd></div>
        <div><dt>${mark('on','Passed')}</dt><dd>${esc(q.test.evidence)}</dd></div></dl>
      ${showPhoto(q.test.photo)}${reviewStatus(a.review)}${rateSummary(q,a)}
      <details><summary>Saved quotes (${a.quotes.length})</summary>${a.quotes.map(v=>`<p><b>${esc(v.vendor)}</b><br>${esc([v.spec,v.ref].filter(Boolean).join(', '))}<br>${priceText(v,a)}, extras ${originalMoney(v.extra,v,a)}, ${dayCount(v.days)}. Sample: ${v.test.status}.</p>${rateSummary(v,a)}`).join('')}</details></article>`;
  }).join('');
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
  const priceless=!detached && !known(p,'price');
  const input=priceless?`<p class="zpWide"><b>${esc(p.name)}</b></p>`+field(`Price per unit in ${p.currency}`,'price','',{...amt,min:.01,wide:true}):detached?field('Product or feature','label',p.name,{wide:true})+
    field('Currency','currency',p.currency,{type:currencies})+field('Price per unit','price',p.price||'',{...amt,min:.01}):
    `<p class="zpWide"><b>${esc(p.name)}, ${esc(priceOf(p))} each</b><br>This uses the price from your product brief.</p>`;
  dialog(detached?'Test an idea':previous?'Start a fresh price test':'Set up a price test',`
    <p>${previous?'This replaces the current buyer replies. Export the test first to keep a copy. Saved decisions stay unchanged.':
      'Ask one question at a single price. Give each buyer a code, never a name.'}</p>
    <div class="zpFields">${input}
    <label class="zpWide">What benefit would the buyer get?<textarea name="benefit" maxlength="400" rows="3" required>${esc((p.goal||'').slice(0,400))}</textarea></label>
    ${field('Yes replies needed','target',3,{...qty,max:100,wide:true})}</div>
    <small>A “yes” means the buyer would consider buying at this exact price. It is not an order or payment.</small>${errorLine}`,
    previous?'Replace test':'Start test',fields=>{
      try{
        const d=D.create(detached?fields:{...fields,label:p.name,currency:p.currency,price:priceless?fields.price:p.price});
        if(detached){openSketch(d,true);return true;}
        if(priceless)return change(draft=>{Object.assign(draft,settled({price:fields.price},draft),{demand:d});},'Validate');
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
        dialog('Confirm buyer notes',`<p>${rows.length} new ${rows.length===1?'note':'notes'}, saved as awaiting reply. Existing replies will not change.</p>
          <dl class="facts">${rows.map(row=>`<div><dt>${esc(row.alias)}</dt><dd>${esc(row.feedback)} <small>Suggested topic: ${esc(D.topics[D.tagFor(row)])}</small></dd></div>`).join('')}</dl>`,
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
    <p>${esc(d.label)}, ${esc(priceOf(d))} each. Use one code per buyer, not a real name or contact details.</p>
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
  if(!entries.length)return '<p>Topics appear here once you add what a buyer said. You can correct each one.</p>';
  return `<ul class="topics">${entries.map(([tag,count])=>`<li><span>${esc(D.topics[tag])}</span><b>${count}</b>
    <i style="width:${(count/entries[0][1]*100).toFixed(1)}%"></i></li>`).join('')}</ul>
    <small>Suggested from the words used. Read each note before you change anything.</small>`;
}
// One box per yes you asked for. A long row of boxes says less than a bar.
function yesBoxes(t,d){
  const count=`${t.positive} of ${d.target} said yes`;
  if(d.target>12)return `<p class="count"><progress value="${Math.min(t.positive,d.target)}" max="${d.target}" aria-label="Yes replies toward target"></progress><span>${count}</span></p>`;
  return `<p class="count"><span class="row" aria-hidden="true">${Array.from({length:d.target},(_,i)=>box(i<t.positive?'on':'')).join('')}</span><span>${count}</span></p>`;
}
function demandPage(p){
  const d=studies();
  const editable=studyMutable();
  const stale=d && !sketchOpen && !D.samePrice(p,d);
  const available=role!=='read' && !p.closed;
  if(!d)return lead('Price test','',available?'Would someone buy it at this price?':'No price test for this round',
    available?'Show one offer to a few buyers and count the ones who say yes, before you commit to a supplier.':'You recorded this decision without one.',
    available?button('Set up price test','priceTest','hot'):'');
  const t=D.tally(d);
  const verdict=stale?'This was for your previous offer':t.verdict==='met'?'Enough buyers said yes':t.answered?'Keep asking':'Waiting for replies';
  const hint=stale?'The product or price changed. Old replies do not count toward the new offer.':
    t.verdict==='met'?'You reached the number of yes replies you asked for. They are not orders.':
    `${t.left===1?'One more buyer needs':t.left+' more buyers need'} to say yes at this price. Interest alone does not count.`;
  const met=t.verdict==='met';
  const after=!sketchOpen&&met&&!stale?nextStep(p):null;
  const continueLabel=after?`Go to ${pageNames[after.key]}`:'';
  const primaryCall=stale?(available?button('Test new price','priceTest','hot'):''):
    met?(sketchOpen?button('Continue to Plan','makePlan','hot'):(available&&after?button(continueLabel,after.key,'hot'):'')):
    (editable&&d.signals.length<100?button('Add buyer','buyer','hot'):'');
  const plan=sketchOpen?(met?'':button('Continue to Plan','makePlan')):button('View plan','Overview');
  const collect=editable?button('Load reply','replyFile')+(d.signals.length<100?button('Paste notes','pasteNotes')+(met?button('Add buyer','buyer'):''):''):'';
  const answers={'at-price':'on',interested:'part',declined:'no',pending:''};
  const replies=d.signals.map((s,i)=>`<div class="band reply">
      <div class="who"><h3>${esc(s.alias)}</h3>${mark(answers[s.stage],D.labels[s.stage])}</div>
      <div class="say">${s.feedback?`<p>${esc(s.feedback)}</p><small>${s.tag==='auto'?'Suggested topic: ':'Topic: '}${esc(D.topics[D.tagFor(s)])}</small>`:'<small>No note</small>'}</div>
      ${editable?`<div class="act">${button('Review','buyer','',i)}${s.stage==='pending'?button('Buyer card','buyerCard','',i):''}</div>`:''}
    </div>`).join('');
  const keep=role==='read'?'':button('Export test','exportStudy')+(editable&&!sketchOpen?button('New price test','priceTest'):'')+(sketchOpen?button('Discard draft','discardStudy'):'');
  return `${lead('Price test',priceOf(d)+' each',verdict,hint,(after?`<small>${esc(after.title)}</small>`:'')+primaryCall,yesBoxes(t,d))}
    ${band('The offer',`<h3>${esc(d.label)}, ${esc(priceOf(d))}</h3><p>${esc(d.benefit)}</p>
      <small>${sketchOpen?'Draft only. Export it to keep a copy.':practiceStudy()?'Practice only. These replies are made up.':'Replies are opinions, not orders or payments.'}</small>`,plan)}
    ${band('Buyer replies',`<p>${d.signals.length?`${t.answered} of ${d.signals.length} replied.`:'Add a code for each buyer. Choose Awaiting reply to download a private card for that buyer.'}</p>`,collect)}
    ${replies}
    ${band('What buyers mention',topicList(t))}
    ${keep?band('This test','<p>Export it to keep a copy or open it in another browser.</p>',keep):''}`;
}
function draftView(){
  root.innerHTML=`<div class="heading"><div><h1>${esc(sketch.label)}</h1><p>An idea, not saved yet. It stays in this tab only.</p></div>
    ${button('Back to workspace','leaveStudy')}</div>
    <div class="ticket">${demandPage({closed:false})}</div>`;
}
function priceContext(p){
  if(!p.demand)return '';
  const d=p.demand;
  const t=D.tally(d);
  const note=D.samePrice(p,d)?`${t.positive} of ${d.target} buyers said yes at ${priceOf(d)}. This is not a sales forecast.`:
    'The offer changed. Old replies do not count toward the current price.';
  return band('Price test',`<p>${esc(note)}</p>`,button('View test','Validate'));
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
    <label>${reply?'Reply file':'Test file'}<input type="file" id="studyFile" accept=".json,application/json"></label>${errorLine}`);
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
        dialog('Confirm buyer reply',`<p><b>${esc(row.alias)}: ${esc(label)}</b></p><p>${esc(source.label)}, ${esc(priceOf(source))} each. Check who sent this. A file is not a signed commitment.</p>`,
          'Record reply',()=>studies()===source && updateStudy(D.record(source,{...row,stage:content.choice},row.ref)));
      }else{
        if(content.type!=='zigkite.study.v1'||content.practice!==rehearsal||!D.valid(content.study)){
          throw Error('Choose a valid draft from this mode. Practice results stay separate from your saved products.');
        }
        const d=content.study;
        const stats=D.tally(d);
        dialog('Open this draft?',`<p>${esc(d.label)}, ${esc(priceOf(d))} each, ${stats.answered} ${stats.answered===1?'reply':'replies'}.</p>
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
  dialog(`Buyer card for ${row.alias}`,`<p>The card shows only the concept, the price and an invitation reference. No notes, codes or costs are included.</p>
    <p><b>${esc(d.label)}, ${esc(priceOf(d))}</b></p><p>${esc(d.benefit)}</p>
    <small>Opens in a browser. Nothing is sent. A buyer can save a reply file and send it back to you.${practiceStudy()?' Practice files only work in practice.':''}</small>${errorLine}`,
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
    ['Supplier',!q?'No quote':done?'Terms recorded':a.terms.length?a.terms.join('. '):'Terms entered',!q?'':!done&&a.terms.length?(q.estimate?'part':'no'):'on'],
    ['Budget and timing',!q?'No quote':a.limits.length?a.limits.join('. '):q.estimate?'Timing not known':known(p,'budget')?'Within plan':'In time. No budget set',!q||q.estimate?'':a.limits.length?'no':'on'],
    ['Sample',!q||q.estimate?'Not tested':q.test.status==='Pending'?'Pass required':sampleLabel(q),!q||q.estimate||q.test.status==='Pending'?'':q.test.status==='Pass'?'on':'no'],
    ['Team review',review||'Not requested, optional',!review||review==='Pending'?'':review==='Approved'?'on':'no'],
    ['Buyer feedback',!test?'Not tested, optional':!D.samePrice(p,test)?'Offer changed':qualified?'Target met':'Below target',qualified?'on':test&&demandState(p).state==='active'?'part':'']
  ];
  return `${actionHero(p,next,true)}
    ${band(done?'Recorded checks':'Decision checks',`<ul class="checks">${criteria.map(([rule,note,state])=>`<li><b>${rule}</b>${mark(state,note)}</li>`).join('')}</ul>
      <small>Buyer feedback is advice. It cannot replace a passing sample.</small>`,button('View plan','Overview'))}
    ${band('Decision history',historyPage(p))}`;
}
function versionHistory(){
  const rows=JSON.parse($('releaseHistory').textContent).releases;
  dialog('What is new in Zigkite',rows.map((entry,index)=>`<details ${index?'':'open'}><summary>Version ${esc(entry.version)}, ${esc(entry.title)}</summary><p>${esc(dateText(entry.date))}${index?'':'. You are using this version.'}</p><ul>${entry.changes.map(change=>`<li>${esc(change)}</li>`).join('')}</ul></details>`).join(''));
}

const pages={Validate:demandPage,Overview:overview,Quotes:quotesPage,Quality:checksPage,History:decisionPage};
// Each step is called what is in it.
const pageNames={Validate:'Price test',Overview:'Plan',Quotes:'Quotes',Quality:'Sample',History:'Decision'};
// The five steps of a product, derived from saved records. No new data is stored.
const JOURNEY=[['Price test','Would buyers pay your price?'],['Plan','How many, and the cash you have'],['Quotes','What each supplier costs'],
  ['Sample','Does it pass your test?'],['Decision','Your choice, and why']];
function demandState(p){
  const d=p.demand;
  if(!d||!D.valid(d))return {state:'todo',note:'Optional'};
  if(!D.samePrice(p,d))return {state:'todo',note:'Offer changed'};
  const t=D.tally(d);
  return {state:t.verdict==='met'?'done':'active',note:`${t.positive} of ${d.target} yes`,left:t.left,money:priceOf(d)};
}
function journey(p){
  const q=p.quotes[p.pick];
  const result=q&&assess(p,q);
  const sourceBlocked=result&&!p.closed&&(result.terms.length||result.limits.length);
  const steps={
    Validate:demandState(p),
    Overview:{state:'done',note:`${many(p.need)} units`},
    Quotes:!q?{state:'todo',note:'None yet'}:q.estimate?{state:'active',note:'No lead time yet'}:
      sourceBlocked?{state:'blocked',note:result.short?`No price at ${many(result.count)}`:result.terms.length?'Expired':'Outside plan'}:
      {state:'done',note:`${p.quotes.length} saved`},
    Quality:!q||q.estimate?{state:'todo',note:'None yet'}:q.test.status==='Pass'?{state:'done',note:'Passed'}:
      q.test.status==='Fail'?{state:'blocked',note:'Retest needed'}:{state:'todo',note:'Not tested yet'},
    History:p.closed?{state:'done',note:'Saved'}:
      result?.ready?{state:'active',note:p.review&&p.review.status!=='Approved'?p.review.status==='Pending'?'Awaiting review':'Changes requested':'Ready to decide'}:
      p.log.length?{state:'active',note:'Reorder open'}:{state:'todo',note:'Not made yet'}
  };
  return Object.keys(pages).map((key,i)=>({key,name:pageNames[key],line:JOURNEY[i][1],...steps[key]}));
}
// Use the same priority for navigation, the plan and the final decision.
function nextStep(p){
  const q=p.quotes[p.pick];
  const demand=demandState(p);
  if(p.closed)return {
    key:'History',label:'Plan a reorder',act:'reorder',note:'Decision saved',title:'Decision recorded',
    hint:preview||rehearsal?'Practice only. Nothing was ordered. This decision stays in this tab.':
      'Saved with the quotes and the sample result, so you find it before the next order. Nothing was ordered. A reorder starts a new comparison and keeps this one.'
  };
  if(!q){
    if(demand.state==='active')return {key:'Validate',label:'Open price test',act:'Validate',note:demand.note,demand,
      title:'Price test in progress',hint:`${demand.left===1?'One more buyer needs':demand.left+' more buyers need'} to say yes at ${demand.money}. You can still compare quotes.`};
    if(p.demand&&demand.note==='Offer changed')return {key:'Validate',label:'Test new price',act:'priceTest',note:'Offer changed',
      title:'Retest the updated offer',hint:'The old replies belong to a different offer. Test the current one before relying on them.'};
    return {key:'Quotes',label:'Add supplier quote',act:'quote',note:'No quotes yet',title:'Get your first quote',
      hint:`Plan for ${many(p.need)} units${known(p,'budget')?` with a budget of ${cash(cents(p.budget),p)}`:''}. Ask for the unit price, minimum, extras and lead time.`};
  }
  const a=assess(p,q);
  if(q.estimate&&a.issues.length===1)return {
    key:'Quotes',label:'Add the lead time',act:'leadTime',index:p.pick,note:a.issues[0],
    title:`How long does ${q.vendor} need?`,hint:'This quote does not say how many days it takes. Ask them, then add the days here.'
  };
  if(a.terms.length||a.limits.length)return {
    key:'Quotes',label:'Review quotes',act:'Quotes',note:a.issues[0],
    title:a.short?`Ask for a price at ${many(a.count)} units`:q.until&&q.until<today()?'Refresh the expired quote':a.room<0?'This quote is over budget':'This quote is outside your plan',
    hint:[...a.terms,...a.limits].join('. ')+'. Compare another offer or update the terms.'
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
  if(a.ready)return {key:'History',label:'Record decision',act:'approve',note:'Record your decision',title:'Ready for your decision',
    hint:'The sample passed and the quote fits your plan. Check the numbers, then write down your choice and the reason for it.'};
  return {key:'Quality',label:'Record sample result',act:'test',note:'Sample test pending',title:'Check the sample',hint:`Test it before you pay for the order, then write down what you saw. The note is for you, nothing is sent to ${q.vendor}.`};
}
function focusStep(p){
  const next=nextStep(p);
  return {...journey(p).find(s=>s.key===next.key),note:next.note};
}
function stepper(p){
  const states={done:'on',active:'part',blocked:'no',todo:''};
  return `<nav aria-label="Product steps" class="zpSteps">${journey(p).map((s,i)=>`<button type="button" class="zpBtn zpStep ${tab===s.key?'chosen':''}"
    data-do="${s.key}" data-i="" data-stage="${s.name}" data-stage-state="${s.state}" aria-label="${esc(`Step ${i+1}, ${s.name}: ${s.note}`)}">
    ${box(states[s.state])}<span>${s.name}</span><small>${esc(s.note)}</small></button>`).join('')}</nav>`;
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
    ? `${alternative.q.vendor} charges less per unit, but its minimum adds ${extra} units you did not plan to sell.`
    : `At the same quantity, ${selected.q.vendor} costs less even after extras.`;
  const bars=rows.map((row,i)=>({name:row.q.vendor,cost:row.cost,bad:row.room<0,
    facts:`${many(row.count)} at ${eachCash(cents(row.unit),plan)}, plus ${cash(cents(row.q.extra))}`,
    note:row.room<0?`${cash(-row.room)} over budget`:`${cash(row.room)} left`,
    mark:i===plan.pick?mark('on','Needs less cash'):''}));
  return `<section class="ticket" aria-label="Practice comparison">
    <header class="strip"><h2>Try a made-up order first</h2><p>Practice only. Nothing is saved or ordered.</p></header>
    ${lead(plan.name,`${plan.need} units, ${cash(cents(plan.budget))} budget`,`${selected.q.vendor} needs ${gap} less cash.`,reason,
      button('View quotes','explore')+button('Try sample check','tryTest')+button('Try a price test','tryDemand'),
      `<label class="tick"><input id="tryMinimum" type="checkbox" ${smallerMinimum?'checked':''}><span>What if North Press accepts ${plan.need} units?</span></label>`)}
    ${cashBars(plan,bars)}
  </section>`;
}
// Only the edition on our own site stands next to the page that reads a message.
const onSite=document.documentElement.dataset.edition==='device';
function showFirstOrder(){
  const back=book.items.length?button('Back to '+book.items[book.current].name,'backToWork'):'';
  root.innerHTML=`${back}<section class="pitch" aria-labelledby="welcomeTitle">
      <h1 id="welcomeTitle">Start with your next order.</h1>
      <p>Each order gets one page: what buyers would pay, how much cash each supplier needs, whether the sample passed and why you chose.</p>
    </section>
    <section class="ticket" aria-label="Where are you starting?">
      <ol class="zpSteps">${JOURNEY.map(([name,line])=>`<li>${box()}<span>${name}</span><small>${line}</small></li>`).join('')}</ol>
      ${band('I have a product','<p>Set your quantity and budget, then compare supplier quotes.</p>',button('Add my product','new','hot'))}
      ${onSite?band('I have a supplier’s answer','<p>Paste the chat or email. You see what each quantity costs in total and what you still have to ask.</p>','<a class="zpBtn" href="/#paste">Paste the message</a>'):''}
      <form id="ideaForm" class="band"><h2>I have an idea</h2>
        <div class="say"><p>Test a price with a few buyers before you pay for samples.</p>
          <input aria-label="Describe your idea" id="ideaLine" maxlength="500" value="${esc(ideaText)}" placeholder="Bamboo phone stand at $15"></div>
        <div class="act"><button class="zpBtn" type="submit">${sketch?'Resume my test':'Test my idea'}</button></div></form>
    </section>
    <div id="practiceCase" aria-live="polite">${firstComparison()}</div>
    <footer class="productFooter"><div class="tools"><b>Already have a file?</b>${button('Open saved test','openStudy')}${button('Backup & restore','backup')}${button('What is new','versions')}</div></footer>`;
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
  const kind=preview||rehearsal?'Practice with made-up data. ':'';
  const round=p.closed?'Decision saved':p.log.length?'Reorder':'First order';
  return `<div class="heading"><div><h1>${esc(p.name)}</h1><p>${kind}${round}, ${p.currency}.</p></div>
    <div class="which"><label class="productPicker" ${book.items.length?'':'hidden'}><span aria-hidden="true">Product</span>
      <select aria-label="Switch product" id="zpSwitch">
        ${book.items.map((item,i)=>`<option value="${i}" ${!preview&&i===book.current?'selected':''}>${esc(item.name)}, ${item.closed?'decided':'next: '+focusStep(item).name}</option>`).join('')}
        <option value="-1" ${preview?'selected':''}>Practice product</option>
      </select></label>${preview||rehearsal?'':button('Share this order','share')}</div>
  </div>`;
}
function productFooter(){
  const saved=preview||rehearsal?'Practice only, not saved.':storage.cloud?'Private trial. No orders placed.':'Saved in this browser. It stays when you close the site. Other devices do not show it: share the order or keep a backup file to open it there. No orders placed.';
  const planning=role!=='read'?`<div class="tools"><b>Other products</b>${button('New product','new')}${button(sketch?'Resume test':'Test an idea','startStudy')}
    ${!preview?button('Plan from an idea','startIdea'):''}${button('Open saved test','openStudy')}</div>`:'';
  return `<footer class="productFooter">${planning}
    <div class="tools"><b>This workspace</b>${preview?button('Reset practice','reset'):''}${button('Backup & restore','backup')}${button('Print view','print')}${button('What is new','versions')}
      <small>${saved}</small></div></footer>`;
}
let shownPlace;
// Another page or product opens at its top. Redrawing the same page keeps your place.
function draw(){
  render();
  const place=JSON.stringify([sketchOpen,preview,practiceOpened,book.current,tab]);
  if(shownPlace&&place!==shownPlace)window.scrollTo(0,0);
  shownPlace=place;
}
function render(){
  if(sketchOpen&&role!=='read')return draftView();
  if(role==='read')sketchOpen=false;
  if(preview && !practiceOpened && role!=='read')return showFirstOrder();
  const p=current();
  const showDemand=tab==='Overview'&&nextStep(p).act!=='Validate';
  const showReview=['Overview','Quality','History'].includes(tab);
  root.innerHTML=`${blocked?'<p role="alert">Saved data could not be loaded. Storage is protected. Try another browser or recover from a backup.</p>':''}
    ${productHeading(p)}
    <div class="ticket">${stepper(p)}
      <div class="zpContent">${pages[tab](p)}
      ${showDemand?priceContext(p):''}
      ${showReview?reviewLine(p):''}</div>
    </div>
    ${productFooter()}`;
  root.querySelector('nav .chosen')?.setAttribute('aria-current','page');
  if(role==='read'){
    for(const button of root.querySelectorAll('[data-do]')){
      if(!['Validate','versions','Overview','Quality','Quotes','History','print','suppliers','request'].includes(button.dataset.do))button.hidden=true;
    }
    // Only downloading is left here, and the note above the page offers it when there is something to download.
    for(const button of document.querySelectorAll('#accountBar [data-do]'))button.hidden=true;
    if(expiredExport){
      expiredExport.hidden=!book.items.length;
      if(!book.items.length)$('expiredWords').textContent='No products are saved here, and nothing was charged. The order below is made up, for practice.';
    }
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
  return `<label class="${wide?'zpWide':type==='number'?'num':''}">${esc(label)}${control}</label>`;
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
  modal.innerHTML=`<form><header class="strip"><h2 id="zpTitle" tabindex="-1">${esc(title)}</h2><button class="zpBtn" type="button" data-cancel>Close</button></header>
    <div class="sheetBody">${html}${submit?`<p class="send"><button class="zpBtn hot" type="submit">${esc(submit)}</button></p>`:''}</div></form>`;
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
  $('zpTitle').focus({preventScroll:true});
  modal.scrollTop=0;
}

const directory = [["Skincare", "Adev", "Skincare and cosmetics", "https://adev.co.id/"], ["Skincare", "COSMAX Indonesia", "Cosmetic manufacturing", "https://cosmax.co.id/"], ["Bags", "Surasio", "Custom tote bags and pouches", "https://surasio.com/"], ["Bags", "Crescenta Bags", "Custom bags", "https://crescentabags.com/"], ["Stationery", "Hibrkraft", "Custom journals", "https://hibrkraft.com/"], ["Stationery", "Pinesman", "Custom cover branding", "https://pinesman.com/custom-orders/"], ["Electronics", "Hongqing", "Electromechanical assembly", "https://www.dghongqing.com/en/box-build-assembly/"], ["Electronics", "Nakoshi", "PCB assembly", "https://nakoshigroup.com/oem-odm.php"], ["Furniture", "Tam Quang Minh", "Wooden furniture", "https://tamquangminh.com/en/services/"], ["Furniture", "Kordia", "Outdoor furniture", "https://kordiafurniture.com/"], ["Home goods", "IKEDA", "Private-label jar candles", "https://ikedacandle.com/"], ["Home goods", "Zhongyi", "Custom candles and gift boxes", "https://www.zhongyicandle.com/custom"]];
const groups = [
  ['Skincare',/skin.?care|serum|cream|lotion|kosmetik|moisturi|cleanser|makeup/i,'Confirm package compatibility and documented product requirements with a qualified reviewer.'],
  ['Bags',/tote|bag|tas |pouch/i,'Test the handles under the intended load and inspect the seams.'],
  ['Stationery',/journal|book|planner|calendar|sticker|zine|card|poster|agenda|buku|kalender|stiker|kartu/i,'Check paper bleed and verify the binding stays open for 60 seconds.'],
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
  dialog('Check your starting budget',`<p>Step 1 of 2. Check these estimates. No supplier prices are assumed. Nothing is saved until you finish the brief.</p><div class="zpFields">`+
    field('Product name','name',suggestion.name,{wide:true})+
    field('Currency','currency',suggestion.currency,{type:currencies})+
    field('Total budget','budget',suggestion.budget,{...amt,min:.01,max:999999999999})+
    field('Units you expect to sell','need',suggestion.need,qty)+
    '</div><p id="ceiling" aria-live="polite"></p>',
    'Continue to brief',data=>{
      const draft={...product(),...suggestion,...data};
      planForm('guided',draft);
      return false;
    });
  const form=modal.querySelector('form');
  const update=()=>{
    const {budget,currency,need}=form.elements;
    const limit=Math.floor(cents(budget.valueAsNumber)/need.valueAsNumber);
    $('ceiling').textContent=form.checkValidity()?
      `At this quantity, spend at most ${cash(limit,{currency:currency.value})} per unit including freight and fees. A larger supplier minimum lowers this limit.`:
      'Enter your available cash and sales estimate to see a spending limit.';
  };
  form.oninput=update;
  update();
}
let sought={};
function supplierFinder(){
  const p=current();
  if(sought.product!==p.name)sought={product:p.name,category:category(p.name+' '+p.goal)?.[0]||'All categories',term:''};
  const options=['All categories',...groups.map(group=>group[0])];
  dialog('Find suppliers',`<p>12 manufacturers to start with, found on their own websites. Nobody at Zigkite has tested them, so check samples, minimums, prices and certificates yourself. “Ask for a quote” writes the message. You send it.</p>
    <div class="zpFields">${field('Category','category',sought.category,{type:options})}${field('Search','term',sought.term,{optional:true})}</div>
    <div id="leadResults"></div>`);
  const form=modal.querySelector('form');
  const update=()=>{
    const filter=form.elements.category.value;
    const term=form.elements.term.value.toLowerCase().trim();
    Object.assign(sought,{category:filter,term:form.elements.term.value});
    const list=directory.map(([group,name,note,url],index)=>{
      if(filter!=='All categories'&&filter!==group)return '';
      if(![group,name,note].join(' ').toLowerCase().includes(term))return '';
      return `<article class="listing"><h3>${esc(name)}</h3><p>${esc(note)}</p><div class="actions">
        ${button('Ask for a quote','request','',index)}${p.closed?'':button('Add quote','lead','',index)}
        <a class="zpBtn" href="${esc(url)}" target="_blank" rel="noreferrer noopener">Open website</a></div></article>`;
    }).join('');
    $('leadResults').innerHTML=list||'<p>No matches. Try All categories or add the supplier yourself in Quotes.</p>';
  };
  form.oninput=update;
  form.onchange=update;
  update();
}
// Every supplier gets the same request, so their answers can be pasted back and compared.
const madeLike='38 x 42 cm, 12 oz canvas, sewn handles, one-colour logo';
let asked={};
function requestForm(i){
  const p=current();
  const listed=directory[i];
  if(asked.product!==p.name)asked={product:p.name,language:asked.language||(p.currency==='IDR'?'Indonesian':'English'),currency:p.currency,place:asked.place||'',details:p.details||p.quotes[p.pick]?.spec||''};
  const names=['Units you need','Second quantity (optional)','Third quantity (optional)'];
  const counts=Q.askQuantities(p.need);
  dialog('Ask for a quote',`<p>Send every supplier the same request, then compare their answers. Leave the supplier empty and the message fits all of them. You copy it and send it yourself.</p>
    <div class="zpFields">${field('Supplier (optional)','supplier',listed?.[1]||'',{optional:true})}
      ${field('Language','language',asked.language,{type:['English','Indonesian']})}
      <fieldset class="zpWide"><legend>Units to ask a price for. The first box is the units you need. The other two are optional.</legend><div class="counts">${names.map((name,n)=>
        `<input type="number" name="count${n}" min="1" max="99999" step="1" ${n?'':'required'} value="${counts[n]??''}" aria-label="${name}">`).join('')}</div></fieldset>
      ${field('Prices in','currency',asked.currency,{type:currencies})}${field('Deliver to (optional)','place',asked.place,{optional:true})}
      ${field('Size, material and finish (optional)','details',asked.details,{...memo,optional:true})}</div>
    <label>Your message<textarea class="zpDraft" id="askText" rows="20" spellcheck="false"></textarea></label>
    <div class="tools" id="askOwn" hidden><small>You changed the message yourself, so the lines above no longer change it.</small><button type="button" class="zpBtn" id="askAgain">Write it again</button></div>
    ${listed?button('Back to suppliers','suppliers'):''}`,'Copy message',()=>{
      copyText(text,$('askNote'),after);
      // What you want made belongs to the order, so it is there for the next supplier too.
      const made=form.elements.details.value.trim();
      if(made&&!p.details&&!p.closed)change(draft=>{draft.details=made;});
      return false;
    });
  const after='When they answer, choose Add quote and paste their message there.';
  const form=modal.querySelector('form');
  const text=$('askText');
  form.elements.details.placeholder=madeLike;
  modal.querySelector('.send').insertAdjacentHTML('beforeend',`${navigator.share?'<button type="button" class="zpBtn" id="askShare">Share</button>':''}<small id="askNote" role="status">Zigkite does not send it for you.</small>`);
  const write=()=>{
    const {supplier,language,currency,place,details}=form.elements;
    Object.assign(asked,{language:language.value,currency:currency.value,place:place.value,details:details.value});
    if(!$('askOwn').hidden)return;
    text.value=Q.quoteRequest({supplier:supplier.value,language:language.value==='Indonesian'?'id':'en',currency:currency.value,product:p.name,
      details:details.value,proof:typed(p,'requirement'),place:place.value,
      quantities:names.map((_,n)=>form.elements['count'+n].valueAsNumber).filter(count=>whole(count))});
  };
  form.oninput=event=>{
    if(event.target===text)$('askOwn').hidden=false;
    else write();
  };
  $('askAgain').onclick=()=>{
    $('askOwn').hidden=true;
    write();
    text.focus();
  };
  if(navigator.share)$('askShare').onclick=()=>navigator.share({text:text.value}).catch(error=>{
    if(error.name!=='AbortError')$('askNote').textContent='Sharing is not available here. Copy the message instead.';
  });
  write();
}

const unitsWanted='Units you need';
const provesLike='Carries 10 kg for 60 seconds without a loose seam';
const budgetField=(value='',label='Cash budget')=>field(label+' (optional)','budget',value,{...amt,max:999999999999,optional:true});
function planForm(source,initial=null){
  const editing=source==='plan';
  const validated=source==='fromTest';
  const p=editing?current():(initial||product());
  const intro=validated?'The tested price and benefit are prefilled. Choose your own sales quantity. Responses are not paid orders.':editing?'Changing what the sample must prove archives the current sample results. Changing the name or price means old buyer replies no longer count.':'A name and the units you need are enough to start. Add the rest when you know it.';
  dialog(editing?'Edit product brief':validated?'Plan your tested idea':initial?'Step 2 of 2: your brief':'New product',`<p>${intro}</p><div class="zpFields">`+
    field('Product name','name',p.name)+field('Currency','currency',p.currency,{type:editing?[p.currency]:currencies})+
    field(unitsWanted,'need',p.need,qty)+budgetField(typed(p,'budget'))+
    field(validated?'Selling price per unit':'Selling price per unit (optional)','price',typed(p,'price'),{...amt,min:.01,optional:!validated})+field('Shop and payment fees per sale','fee',p.fee,amt)+
    field('Longest lead time that works (days)','deadline',p.deadline,days)+
    field('Size, material and finish (optional)','details',p.details||'',{...memo,optional:true})+
    field('What must a sample prove? (optional)','requirement',typed(p,'requirement'),{...memo,optional:true})+
    field('Customer need (optional)','goal',p.goal,{...memo,optional:true})+'</div><small>Freight and duty are not fees. They go into the supplier’s quote.</small>',editing?'Save brief':'Create product',values=>{
      const data=settled(values,p);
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
  const {details,requirement}=modal.querySelector('form').elements;
  details.placeholder=madeLike;
  requirement.placeholder=provesLike;
}
// The supplier's price list: the smallest order first, larger quantities under it.
function priceRow(line,i){
  const about=i?`, line ${i+1}`:', smallest order';
  return `<div class="priceRow"><input ${i?'':'name="min" required '}type="number" min="1" max="99999" step="1" value="${esc(line.min)}" aria-label="Units${about}">
    <input ${i?'':'name="unit" required '}type="number" min="0" max="9999999999" step="any" value="${esc(String(line.price).replace(/\.\d$/,'$&0'))}" aria-label="Price${about}"></div>`;
}
function priceFields(q){
  const rows=q.unit===''?[{min:q.min,price:''}]:Q.list(q).map(({min,unit})=>({min,price:q.runs?Q.goods(unit,min)/100:unit}));
  return `<fieldset class="prices zpWide"><legend>Prices, smallest order first</legend>
    <div class="priceRow" aria-hidden="true"><b>Units</b><b id="priceName"></b></div>
    <div id="priceRows">${rows.map(priceRow).join('')}</div>
    <div class="tools">${button('Add a larger quantity','addPrice')}
      <label class="tick"><input type="checkbox" id="wholePrices" ${q.runs?'checked':''}><span>These are totals, not prices per unit</span></label></div>
  </fieldset>`;
}
function setupPrices(){
  const clear=()=>{for(const input of $('priceRows').querySelectorAll('input'))input.setCustomValidity('');};
  const name=()=>{
    $('priceName').textContent=$('wholePrices').checked?'Total for that quantity':'Price per unit';
    clear();
  };
  $('priceRows').oninput=clear;
  $('wholePrices').onchange=name;
  name();
}
function addPrice(){
  const rows=$('priceRows');
  if(rows.children.length>Q.MOST_BREAKS)return;
  rows.insertAdjacentHTML('beforeend',priceRow({min:'',price:''},rows.children.length));
  rows.lastElementChild.querySelector('input').focus();
}
// Empty lines are skipped. A line that cannot be right keeps the form open and says why.
function readPrices(){
  const rows=[...$('priceRows').children].map(row=>row.querySelectorAll('input')).filter((row,i)=>!i||row[0].value||row[1].value);
  try{
    return Q.priceLines(rows.map(([min,price])=>({min:min.valueAsNumber,price:price.valueAsNumber})),$('wholePrices').checked);
  }catch(error){
    const input=rows[error.row][error.part==='min'?0:1];
    input.setCustomValidity(error.message);
    input.reportValidity();
    return null;
  }
}
// A supplier's message, read into the form. Under each filled blank stand the words it came from.
const exampleReply='200 pcs: USD 4.50 each\n500 pcs: USD 3.80 each\nSetup 45, shipping 30\nProduction 14 days';
const inWords=names=>names.length>1?`${names.slice(0,-1).join(', ')} and ${names[names.length-1]}`:names[0];
function pasteFields(title,open){
  return `<details class="paste" ${open?'open':''}><summary>${title}</summary>
      <label>Their message<textarea id="supplierText" rows="5" maxlength="20000" spellcheck="false" placeholder="${esc(exampleReply)}"></textarea></label>
      <div class="tools"><button type="button" class="zpBtn" id="fillForm">Fill in the form</button>
        <small id="pasteNote" role="status">Read on this device. It is not sent or saved.</small></div>
    </details><section id="readResult" aria-labelledby="readTitle" hidden></section>`;
}
function showSource(inputs,words){
  const holder=inputs[0].parentNode;
  const clear=()=>{
    holder.querySelector('.source')?.remove();
    for(const input of inputs)input.removeAttribute('aria-describedby');
  };
  clear();
  if(!words)return;
  const id=`source-${inputs[0].name||'price'+[...holder.parentNode.children].indexOf(holder)}`;
  holder.insertAdjacentHTML('beforeend',`<small class="source" id="${id}" aria-hidden="true">“${esc(words)}”</small>`);
  for(const input of inputs){
    input.setAttribute('aria-describedby',id);
    input.addEventListener('input',clear,{once:true});
  }
}
// Fills in what the message says and nothing else. Returns what to tell the user about it.
function fillQuote(found,tested){
  const form=modal.querySelector('form');
  const fields=form.elements;
  const priced=()=>$('priceRows').querySelectorAll('input')[1].value!=='';
  const notes=[...found.notes];
  const filled=[],kept=[],empty=[];
  // What you typed yourself stays. An empty blank, or one that was read before, takes their words.
  const yours=input=>input.value.trim()&&input.value!==input.dataset.read;
  const plain=name=>name.toLowerCase().replace(/\b(?:pt|cv|ud|ltd|llc|inc|co)\b|[^a-z\d]/g,'');
  const [now,said]=[fields.vendor.value,found.vendor?.value||''].map(plain);
  if(now&&said&&!now.includes(said)&&!said.includes(now)){
    if(yours(fields.vendor))notes.push(`This message is from ${found.vendor.value}. The supplier in the form was not changed.`);
    else{
      notes.push(`This message is from ${found.vendor.value}, so what was read from ${fields.vendor.value} is cleared.`);
      for(const input of ['extra','days','until','ref','spec'].map(name=>fields[name]))if(!yours(input)){
        input.value='';
        showSource([input]);
      }
      if([...$('priceRows').children].every(row=>row.querySelector('.source')))$('priceRows').innerHTML=priceRow({min:'',price:''},0);
    }
  }
  if(found.currency&&found.currency!==fields.quoteCode.value){
    if(!found.rows.length&&priced()){
      notes.push(`The extras are in ${found.currency}, the prices in ${fields.quoteCode.value}. Enter both in one currency.`);
      found.extra=null;
    }else{
      fields.quoteCode.value=found.currency;
      fields.quoteCode.onchange();
      fields.extra.value=''; // it was in the other currency
      showSource([fields.extra]);
    }
  }
  if(found.rows.length){
    $('priceRows').innerHTML=found.rows.map(({min,price},i)=>priceRow({min:min??'',price:price??''},i)).join('');
    [...$('priceRows').children].forEach((row,i)=>showSource([...row.querySelectorAll('input')],found.rows[i].from));
    $('wholePrices').checked=found.whole;
    $('wholePrices').onchange();
    filled.push('prices');
  }
  if(!priced())empty.push('price');
  else if(!found.rows.length)kept.push('prices');
  if(!$('priceRows').querySelector('input').value)empty.push('smallest order');
  const put=(name,label,numeric=true)=>{
    const input=fields[name];
    if(found[name]&&(numeric||!yours(input))){
      input.value=found[name].value;
      input.dataset.read=input.value;
      showSource([input],found[name].from);
      filled.push(label);
    }else if(!input.value){
      if(!['until','ref','spec'].includes(name))empty.push(label);
    }else if(numeric)kept.push(label);
  };
  put('vendor','supplier',false);
  put('extra','extras');
  put('days','lead time');
  put('until','last valid day');
  if(!tested){
    if(found.ref&&yours(fields.ref)&&found.ref.value!==fields.ref.value)notes.push(`Their reference is ${found.ref.value}. The one in the form was not changed.`);
    put('ref','reference',false);
    put('spec','sample material',false);
  }else if(found.ref&&found.ref.value!==fields.ref.value)notes.push(`Their reference is now ${found.ref.value}. Changing it archives the sample result, so the old one stays.`);
  if(!fields.manualRate.disabled&&!fields.manualRate.value)empty.push('exchange rate');
  form.classList.add('read');
  return {notes,filled,kept,empty,currency:fields.quoteCode.value};
}
const questionBox=request=>`<details><summary>Get a question to send them</summary>
    <textarea class="zpDraft" id="restText" rows="${request.split('\n').length+1}" aria-label="Message to the supplier">${esc(request)}</textarea>
    <div class="tools"><button type="button" class="zpBtn" id="copyRest">Copy message</button><small role="status"></small></div></details>`;
const wireQuestion=after=>{
  $('copyRest').onclick=event=>copyText($('restText'),event.target.nextElementSibling,after);
};
function setupPaste(need,tested){
  const message=$('supplierText');
  const folded=message.closest('details');
  $('fillForm').onclick=()=>{
    if(!message.value.trim()){
      $('pasteNote').textContent='Paste the message first.';
      message.focus();
      return;
    }
    const p=current();
    const found=Q.read(message.value,{currency:p.currency,today:today(),price:typed(p,'price')||0,product:p.name,need:need()});
    const lot=Q.packOrder(message.value,found,need());
    if(lot&&lot.issue){
      // Do not fill a per-piece row from unconfirmed pack terms or leave an older price in the open draft.
      $('priceRows').innerHTML=priceRow({min:'',price:''},0);
      showSource([modal.querySelector('[name=extra]')]);
      modal.querySelector('[name=extra]').value='';
      $('readResult').textContent=lot.issue;
      $('readResult').hidden=false;
      $('pasteNote').textContent='Check the pack terms before saving.';
      return;
    }
    if(lot){
      found.rows=[{min:lot.units,price:lot.goodsCents/100,from:`${lot.packs} whole packs of ${lot.size}; goods before extras.`}];
      found.whole=true;
      found.notes.push(`Fixed order for ${lot.units} pieces. Read the pack quote again if the planned quantity changes.`);
    }
    if(found.rows.length&&!found.extra){
      const extraField=modal.querySelector('[name=extra]');
      extraField.value='';
      delete extraField.dataset.read;
      showSource([extraField]);
    }
    const {notes,filled,kept,empty,currency}=fillQuote(found,tested);
    const count=found.rows.filter(row=>row.price!==null).length;
    const title=count?`${count} ${count===1?'price':'prices'} read from the message`:filled.length?'No prices in this message':'Nothing found to fill in';
    const kinds={price:'price','smallest order':'least',extras:'extra','lead time':'days'};
    const missing=empty.map(name=>kinds[name]).filter(Boolean);
    if(missing.length&&!modal.querySelector('[name=until]').value)missing.push('until');
    const request=missing.length?Q.followUp({language:found.language,currency,need:need(),missing}):'';
    $('readResult').innerHTML=`<h3 id="readTitle" tabindex="-1">${title}</h3>
      <p>${filled.length?'Their words are under each blank. Check them before you save.':'Type the quote in below, or paste another message.'}</p>
      ${notes.length?`<ul>${notes.map(text=>`<li>${esc(text)}</li>`).join('')}</ul>`:''}
      ${kept.length?`<p>Not in this message, so not changed: ${inWords(kept)}.</p>`:''}
      ${empty.length?`<p><b>Not in the message:</b> ${inWords(empty)}.</p>`:''}
      ${request?questionBox(request):''}`;
    if(request)wireQuestion('When they answer, paste both messages here.');
    $('readResult').hidden=false;
    folded.open=false;
    folded.querySelector('summary').textContent='Show the message';
    modal.scrollTop=0;
    $('readTitle').focus({preventScroll:true});
  };
}
async function copyText(area,note,after){
  try{
    await navigator.clipboard.writeText(area.value);
  }catch{
    area.select();
    if(!document.execCommand('copy')){
      note.textContent='The text is selected. Press Ctrl+C to copy it.';
      return;
    }
  }
  note.textContent='Copied. '+after;
}
function quoteForm(index,reorder=false,vendor=''){
  const p=current();
  const existing=p.quotes[index];
  const q=existing||quote(vendor);
  const open=!reorder&&(!existing||!!q.estimate); // nothing agreed yet, so an unknown lead time is fine
  const info=`<p>${reorder?'Last order values are prefilled for reference. Confirm the new price, quantity and lead time. Your last decision stays in Decision. Confirm the sample again for this order.':'Use the supplier’s smallest order, even if it exceeds your plan. Enter 0 if there are no extras.'} ${existing&&!reorder?'Changing the supplier, reference or specification archives the sample result.':''} Compare in ${p.currency}.</p>`;
  const fresh=open||reorder;
  const paste=pasteFields(fresh?'Paste the supplier’s message':'Paste a newer message',fresh);
  dialog(reorder?'Plan a reorder':existing?'Update quote':'Add supplier quote',(reorder?info+paste:paste+info)+'<div class="zpFields">'+
    field('Supplier','vendor',q.vendor)+
    currencyFields(q,p,reorder)+priceFields(q)+
    field('Freight, tax & extras (total)','extra',q.extra,amt)+field(`Lead time: days until it is ready${open?' (optional)':''}`,'days',q.estimate?'':q.days,{...days,optional:open})+
    field('Valid through (optional)','until',reorder?'':q.until,{type:'date',optional:true})+
    field('Quote reference (optional)','ref',reorder?'':q.ref,{optional:true})+
    field('Material and finish they quote (optional)','spec',q.spec,{...memo,optional:true})+
    (reorder?field('New planned units','need',p.need,qty)+budgetField(typed(p,'budget'),'New cash budget'):'')+'</div>',
    reorder?'Compare reorder':'Save quote',data=>{
      const {need,budget,quoteCode,manualRate,asOf,unit,min,...rest}=data;
      const prices=readPrices();
      if(!prices)return false;
      const offer={...rest,...prices,...(Number.isNaN(data.days)?{days:1,estimate:true}:{})};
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
          Object.assign(draft,settled({need,budget},draft),{quotes:[result],pick:0,closed:false});
          delete draft.demand; // The previous test remains in the recorded decision.
        }else if(existing)draft.quotes[index]=result;
        else draft.quotes.push(result);
      },reorder||!existing&&p.quotes.length===0?'Overview':'Quotes');
    });
  setupRate(p);
  setupPrices();
  setupPaste(()=>fields.need?.valueAsNumber||p.need,!fresh&&(q.test.status!=='Pending'||q.test.evidence));
  const fields=modal.querySelector('form').elements;
}
// A quote without a lead time lacks one number, so that is all this window asks.
function leadTimeForm(i){
  const p=current();
  const q=p.quotes[i];
  if(p.closed||!q?.estimate)return;
  const language=(asked.language||(p.currency==='IDR'?'Indonesian':'English'))==='Indonesian'?'id':'en';
  dialog('Add the lead time',`<p>How many days does ${esc(q.vendor)} need until the order is ready?</p>
    <div class="zpFields">${field('Days until it is ready','days','',days)}</div>
    ${questionBox(Q.followUp({language,currency:q.fx?.code||p.currency,need:p.need,missing:['days']}))}`,'Save lead time',data=>change(draft=>{
      const offer=draft.quotes[i];
      offer.days=data.days;
      delete offer.estimate;
    }));
  wireQuestion('When they answer, add the days here.');
}
function testForm(i){
  const p=current();
  const q=p.quotes[i];
  if(p.closed||!q||q.estimate)return;
  const prior=q.test;
  const retest=prior.status==='Fail';
  const lastResult=retest?`<div><dt>Failed last time</dt><dd>${esc(prior.evidence)}</dd></div>`:'';
  const undecided=!known(p,'requirement');
  let photo=null;
  dialog(retest?'Record retest':'Record sample result',`
    <dl class="facts"><div><dt>${esc(q.vendor)}</dt><dd>${esc(q.spec||'Specification not noted')}</dd></div>
      ${undecided?'':`<div><dt>To pass, it must do this</dt><dd>${esc(p.requirement)}</dd></div>`}${lastResult}</dl>
    <div class="zpFields">`+(undecided?field('What must it do to pass?','requirement','',memo):'')+
    field('Result','status',retest?'Pending':prior.status,{type:['Pending','Pass','Fail'],wide:true})+
    field(retest?'What you saw this time':'What you saw','evidence',retest?'':prior.evidence,memo)+
    photoControl()+'</div><small>Saving a result does not place an order.</small>',
    'Save result',({requirement,...data})=>{
      if(!retest&&!photo&&prior.status===data.status&&prior.evidence===data.evidence)return true;
      if(prior.evidence&&data.evidence===prior.evidence.trim()&&(retest||data.status!==prior.status)){
        observation.setCustomValidity('Enter a fresh observation for this result, not the previous one.');
        observation.reportValidity();
        return false;
      }
      return change(draft=>{
        const offer=draft.quotes[i];
        if(undecided)Object.assign(draft,settled({requirement},draft));
        archiveResult(draft,offer,'Earlier observation');
        offer.test=photo?{...data,photo}:data;
      },i===p.pick?'Overview':'Quality');
    });
  if(undecided)modal.querySelector('[name=requirement]').placeholder=provesLike;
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
  const terms=[q.ref,q.spec,q.days+(q.days===1?' day':' days')+' lead time',q.until?'valid through '+dateText(q.until):''];
  dialog('Record decision',`${report(p,true)}<dl class="facts"><div><dt>${esc(q.vendor)}</dt><dd>${esc(terms.filter(Boolean).join(', '))}</dd></div>
      <div><dt>The sample had to prove</dt><dd>${esc(p.requirement)}</dd></div>
      <div><dt>${mark('on','Passed')}</dt><dd>${esc(q.test.evidence)}</dd></div></dl>
    <div class="zpFields">${field('Why did you choose this offer?','note','',memo)}</div>
    <small>${preview||rehearsal?'Practice only.':'This locks this round and saves your evidence.'} No order will be placed.</small>`,
    'Record decision',data=>{
      if(!assess(p,q).ready){
        alert('The quote no longer meets the requirements. Check the Plan step before deciding.');
        return false;
      }
      return change(draft=>{
        const {log,closed,previous,...plan}=draft;
        log.push({...clone(plan),date:today(),note:data.note});
        draft.closed=true;
      },'Overview');
    });
}
// The homepage passes a comparison after the # sign, which browsers never send to a server.
function sentComparison(){
  if(!location.hash.startsWith('#compare?'))return null;
  try{
    const sent=new URLSearchParams(location.hash.slice('#compare?'.length));
    const need=Number(sent.get('need'));
    const quotes=sent.getAll('quote').map(row=>{
      const [vendor,unit,min,extra,pack]=JSON.parse(row);
      const parsed={...quote(vendor,unit,min,extra,1),estimate:true};
      if(pack!==undefined){
        if(!Array.isArray(pack)||pack.length!==3)throw Error('Incomplete pack terms');
        const lot=Q.wholePackBill(need,...pack);
        if(!lot||!Q.validPrices(parsed)||min!==lot.minimum*lot.size||Q.goods(unit,lot.size)!==lot.centsPerPack)throw Error('Check pack terms');
        Object.assign(parsed,Q.priceLines([{min:lot.units,price:lot.goodsCents/100}],true),{
          ref:`${lot.packs} whole packs of ${lot.size}, priced for ${need} pieces needed. Reconfirm for another quantity.`
        });
      }
      return parsed;
    });
    return whole(need)&&quotes.length===2&&quotes.every(validQ)?{need,quotes}:null;
  }catch{return null;}
}
function saveComparison({need,quotes}){
  const draft={...product(),need,quotes};
  dialog('Save this comparison',`<dl class="facts">${quotes.map(q=>`<div><dt>${esc(q.vendor)}</dt>
      <dd>${q.runs?`${cash(Q.goods(q.unit,q.min),draft)} for ${many(q.min)} pieces. ${esc(q.ref)}`:`${eachCash(cents(q.unit),draft)} each, minimum ${many(q.min)}`}; ${cash(cents(q.extra),draft)} setup and freight</dd></div>`).join('')}</dl>
    <p>Give the order a name, so you find it again. It is saved in this browser. Other devices do not show it: share the order or use a backup file to open it there.</p>
    <div class="zpFields">${field('Product name','name','',{wide:true})}
      ${field(unitsWanted,'need',need,qty)}${budgetField('','Cash budget in USD')}</div>
    <small>With a budget you see which quote fits it. You can add it later, together with your selling price and what the sample must prove.</small>`,
    'Save to my workspace',data=>{
      const p={...draft,...settled({price:'',requirement:'',...data})};
      p.pick=assess(p,p.quotes[1]).cost<assess(p,p.quotes[0]).cost?1:0;
      return addProduct(p);
    });
  if(quotes.some(q=>q.runs))modal.querySelector('[name=need]').readOnly=true;
  // Once this is saved or closed, a reload should not ask again.
  modal.addEventListener('close',()=>history.replaceState(null,'',location.pathname+location.search),{once:true});
}
// The homepage reads a supplier's message and leaves it in this tab. The words are never in the address.
function sentReply(){
  if(location.hash!=='#reply')return null;
  try{
    const {message,madeUp}=JSON.parse(sessionStorage.getItem('zigkiteReply'));
    return {message:String(message).slice(0,20000),madeUp:madeUp===true};
  }catch{return {message:'',madeUp:false};} // a new tab opens without it, so the message is pasted here
}
function saveReply({message,madeUp}){
  const found=Q.read(message,{currency:'USD',today:today()});
  const [first,...more]=found.rows;
  const draft={...product(),currency:found.currency||'USD',details:found.spec?.value||''};
  const name=(found.spec?.value||'').split(/[,;\n]| (?=\d+ ?(?:gsm|gr|g)\b)/)[0].trim().slice(0,60);
  // The made-up example never lands in a real order.
  const orders=madeUp?[]:book.items.map((item,i)=>[i,item]).filter(([,item])=>!item.closed);
  const said=first?`“${first.from}”${more.length?` and ${more.length} more ${more.length===1?'price':'prices'}`:''}`:message.trim()?'No price found in the message.':'Paste the message in the next step.';
  dialog('Save this quote',`<p>Step 1 of 2. Say which order the quote is for. Next, check what was read before it is saved.</p>
    <dl class="facts"><div><dt>${esc(found.vendor?.value||'Supplier')}</dt><dd>${esc(said)}</dd></div></dl>
    ${orders.length?`<div class="zpFields"><label class="zpWide">Order<select name="order">${orders.map(([i,item])=>`<option value="${i}">${esc(item.name)}</option>`).join('')}<option value="">A new order</option></select></label></div>`:''}
    <div class="zpFields" id="newOrder">${field('Product name','name',name&&madeUp?name+' (made up)':name,{wide:true})}
      ${field('Currency','currency',draft.currency,{type:currencies})}${field(unitsWanted,'need','',qty)}${budgetField()}</div>
    <small>It is saved in this browser. Other devices do not show it: share the order or use a backup file to open it there.</small>`,
    'Check the quote',({order,...data})=>{
      if(order){
        book.current=Number(order);
        preview=false;
        tab='Quotes';
        draw();
      }else if(!addProduct({...draft,...settled({price:'',requirement:'',...data})}))return false;
      quoteForm(-1);
      $('zpTitle').textContent='Step 2 of 2: check the quote';
      $('supplierText').value=message;
      if(message.trim())$('fillForm').click();
      return false; // the same window now shows the quote
    });
  const fields=modal.querySelector('form').elements;
  if(fields.order){
    const choose=()=>{
      const existing=fields.order.value!=='';
      $('newOrder').hidden=existing;
      for(const input of $('newOrder').querySelectorAll('input,select,textarea'))input.disabled=existing;
    };
    if(orders.some(([i])=>i===book.current))fields.order.value=book.current;
    fields.order.onchange=choose;
    choose();
  }
  modal.addEventListener('close',()=>{
    history.replaceState(null,'',location.pathname+location.search);
    try{sessionStorage.removeItem('zigkiteReply');}catch{}
  },{once:true});
}
// One order as a link. The order stands after the # sign, which browsers never send to a server.
const linkHome=onSite?(document.querySelector('meta[name=home]')?.content||location.origin)+location.pathname:'https://zigkite.pages.dev/workspace/';
const longestLink=8000;     // chats and mail programs may cut a longer one
const longestOrder=400000;  // what a link may hold once it is unpacked
const asLetters=bytes=>btoa(Array.from(bytes,byte=>String.fromCharCode(byte)).join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const asBytes=letters=>Uint8Array.from(atob(letters.replaceAll('-','+').replaceAll('_','/')),letter=>letter.charCodeAt(0));
async function through(bytes,stream){
  const reader=new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const parts=[];
  let size=0;
  for(let part=await reader.read();!part.done;part=await reader.read()){
    size+=part.value.length;
    if(size>longestOrder)throw Error('More than one order fits in here.');
    parts.push(part.value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
// A photo would make the link far too long.
function withoutPhotos(p){
  const copy=clone(p);
  for(const plan of [copy,...copy.log])for(const q of plan.quotes)delete q.test.photo;
  return copy;
}
async function linkFor(p){
  const bytes=new TextEncoder().encode(JSON.stringify(withoutPhotos(p)));
  // An old browser cannot pack it. Then the link is longer and still opens everywhere.
  return `${linkHome}#order=`+(window.CompressionStream?'1'+asLetters(await through(bytes,new CompressionStream('deflate-raw'))):'0'+asLetters(bytes));
}
async function shareForm(){
  const p=current();
  if(preview||!p)return;
  const link=await linkFor(p);
  if(preview||current()!==p)return;
  const all=`<div class="tools"><small>A backup file takes every order along, with photos.</small>${button('Backup & restore','backup')}</div>`;
  if(link.length>longestLink){
    dialog('Share this order',`<p>This order holds too much for a link.</p>${all}`);
    return;
  }
  const photos=JSON.stringify(withoutPhotos(p))!==JSON.stringify(p);
  dialog('Share this order',`<p>The link opens a copy of ${esc(p.name)} on another phone or computer, yours or your partner’s. It holds the plan, the quotes, the sample notes and the decision${photos?', without the photos':''}.</p>
    <label>Link<input id="shareLink" readonly value="${esc(link)}"></label>
    <small>The order is inside the link. Zigkite does not get it, and whoever has the link can read it. What you change later stays here.</small>`,
    'Copy the link',()=>{
      copyText($('shareLink'),$('shareNote'),'Paste it into a chat or an email.');
      return false;
    });
  modal.querySelector('.send').insertAdjacentHTML('beforeend',`${navigator.share?'<button type="button" class="zpBtn" id="shareSend">Share</button>':''}<small id="shareNote" role="status"></small>`);
  modal.querySelector('.sheetBody').insertAdjacentHTML('beforeend',all);
  if(navigator.share)$('shareSend').onclick=()=>navigator.share({title:p.name,url:link}).catch(error=>{
    if(error.name!=='AbortError')$('shareNote').textContent='Sharing is not available here. Copy the link instead.';
  });
}
// The order in the address: null when there is none, false when the link did not arrive whole.
async function orderInLink(){
  const [,way,letters]=location.hash.match(/^#order=([01]?)([\w-]*)/)||[];
  if(letters===undefined)return null;
  try{
    const bytes=asBytes(letters);
    const item=JSON.parse(new TextDecoder().decode(way==='1'?await through(bytes,new DecompressionStream('deflate-raw')):bytes));
    return validBook({version:1,current:0,items:[item]})&&item;
  }catch{return false;}
}
async function openLink(){
  const item=await orderInLink();
  if(item===null||modal.open)return;
  const forget=()=>history.replaceState(null,'',location.pathname+location.search);
  const here=item?book.items.findIndex(mine=>JSON.stringify(withoutPhotos(mine))===JSON.stringify(item)):-1;
  if(here>=0){
    forget();
    book.current=here;
    preview=false;
    tab='Overview';
    draw();
    status('This order is already saved here',false,serverVersion);
    return;
  }
  if(!item)dialog('This link is not complete','<p>A part of it got lost on the way, so the order cannot be opened. Ask for the link again, or for a backup file.</p>');
  else dialog('Open this order here',`<dl class="facts"><div><dt>Order</dt><dd>${esc(item.name)}, ${many(item.need)} units</dd></div>
      ${item.quotes.map((q,i)=>`<div><dt>${esc(q.vendor)}</dt><dd>${cash(assess(item,q).cost,item)} in total${item.closed&&i===item.pick?', chosen':''}</dd></div>`).join('')}</dl>
    <p>You get your own copy in this browser. What you have saved here stays as it is.</p>`,
    'Save my copy',()=>addProduct(item));
  modal.addEventListener('close',forget,{once:true});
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
  const note=noticeTarget||$('zpSavedNote');
  try{
    const packet={...book,backup:{type:'Zigkite products',revision:serverVersion,savedAt:new Date().toISOString()}};
    const digest=await fileDigest(packet);
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify({...packet,digest})],{type:'application/json'}));
    link.download=`Zigkite-products-r${packet.backup.revision}-${today()}.json`;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),3000);
    note.textContent=`Look for ${link.download} in your downloads.${noticeTarget?' Keep it somewhere safe.':' To go on with it on another device, send yourself the file, open this page there and choose it under Open a backup.'}`;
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
  const info=checked?`File check passed. Revision ${data.backup.revision}, saved ${new Date(data.backup.savedAt).toLocaleString()}.`:
    draft?`Draft from revision ${data.draftFromRevision}. Later team decisions may be missing. No checksum.`:
    'Older format. Only the structure was checked.';
  const summary=`${data.items.length} product${data.items.length===1?'':'s'}, ${decisions} decision${decisions===1?'':'s'}`;
  return {data,info,summary};
}
function backup(){
  const copies=book.items.length;
  dialog('Backup & restore',`<p>A backup is one file with all your products: quotes, sample results and photos, price tests and decisions. Keep it private. The made-up practice product is not in it.</p>
    ${copies?`<div class="tools">${button('Download a backup','download','hot')}${preview?'':button('Share only this order','share')}</div>`:'<p>No saved products to download yet.</p>'}
    <p id="zpSavedNote" class="fileNote" role="status"></p>
    <section class="backupCheck"><h3>Open a backup</h3>
      <p>Use this on a new device, or to get older data back. The products in the file are added to this workspace. What is already here stays as it is.</p>
      <input id="zpFile" type="file" aria-label="Open a backup" accept=".json">
      <p id="zpRestoreNote" class="fileNote" role="status"></p>
    </section>
    <section class="backupCheck"><h3>Check a backup</h3>
      <p>See what is in a file before you rely on it. Nothing is added, and the file stays on this device.</p>
      <input id="zpInspect" type="file" aria-label="Check a backup" accept=".json">
      <p id="zpCheckNote" class="fileNote" role="status"></p>
    </section>`);
  const target=modal.querySelector('form');
  for(const control of [$('zpInspect'),$('zpFile')]){
    control.onchange=async()=>{
      const file=control.files[0];
      if(!file)return;
      const importing=control.id==='zpFile';
      const note=$(importing?'zpRestoreNote':'zpCheckNote');
      modal.querySelectorAll('.fileNote').forEach(line=>{line.textContent='';});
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
          settleFocus();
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
    case 'request':requestForm(i);break;
    case 'lead':quoteForm(-1,false,directory[i][1]);break;
    case 'review':reviewPanel();break;
    case 'new':case 'importBatch':case 'plan':planForm(act);break;
    case 'quote':quoteForm(i);break;
    case 'addPrice':addPrice();break;
    case 'leadTime':leadTimeForm(i);break;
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
    case 'share':shareForm();break;
    case 'backup':backup();break;
    case 'download':downloadBackup(btn);break;
    case 'print':window.print();break;
  }
}
root.addEventListener('click',handle);
modal.addEventListener('click',handle);
// The header panel explains where the data lives. It closes like any menu.
const keeping=$('accountBar');
const panel=keeping?.querySelector('details');
if(panel){
  keeping.addEventListener('click',event=>{
    if(event.target.closest('[data-do]'))panel.open=false;
    handle(event);
  });
  document.addEventListener('click',event=>{if(!keeping.contains(event.target))panel.open=false;});
  keeping.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!panel.open)return;
    panel.open=false;
    panel.querySelector('summary').focus();
  });
}
loadShared().then(()=>{
  if(serverVersion<0||role==='read')return;
  const sent=sentComparison();
  const reply=sentReply();
  if(sent)saveComparison(sent);
  else if(reply)saveReply(reply);
  else openLink();
});
// A link pasted into a page that is already open changes nothing but the part after the # sign.
window.addEventListener('hashchange',()=>{if(serverVersion>=0&&role!=='read')openLink();});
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
