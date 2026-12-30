
// Random pieces in a random order: the reader must never stop with an error or give back something the form cannot hold.
const quotes=require(require('path').resolve(process.argv[2]));
const count=Number(process.argv[3]||20000);
let state=Number(process.argv[4]||1);
const random=()=>{state=(state*1664525+1013904223)%4294967296;return state/4294967296;};
const pick=list=>list[Math.floor(random()*list.length)];
const words=['100','250','1,000','1.000','2.500,00','4.50','$','$4.50','USD','€','£','Rp','Rp 28.000','28rb','1,5jt','RM12','pcs','copies','each','/pc','per 100','per dozen','/box','total','setup','shipping','free','included','not included','MOQ','minimum','min order',
  'days','14 days','2-3 weeks','working days','valid until','31 January 2027','2027-02-30','12/31/2026','1/2/27','sample','-','–','=',':','|','\t','\n','\n','\n',',','.',';','(',')','+','x','@','/','and','or','for','at','from','over','up to','>','>=','<','Quotation No.','Q-1/2','Ltd','PT','10%','-10%','0','00','0.00','99999999999','1e5','NaN','∞','½','²','１００','🙏','“','”','<b>','&amp;','null','undefined','__proto__','constructor'];
const bad=[];
for(let i=0;i<count&&bad.length<8;i++){
  const text=Array.from({length:3+Math.floor(random()*30)},()=>pick(words)).join(pick([' ',' ','']));
  const own=pick(['USD','EUR','IDR','GBP','CAD','MYR']);
  let got;
  try{got=quotes.read(text,{currency:own,today:'2026-12-22',price:pick([0,14,200000]),product:pick(['','A5 sketchbook','constructor (x) + [y]*','$& $1']),need:pick([0,200])});}
  catch(error){bad.push('ERROR '+error.stack.split('\n').slice(0,3).join(' ')+' <= '+JSON.stringify(text));continue;}
  const wrong=[];
  if(got.rows.length>quotes.MOST_BREAKS+1)wrong.push('too many rows');
  got.rows.forEach((row,k)=>{
    if(!(row.min===null||Number.isInteger(row.min)&&row.min>0&&row.min<100000))wrong.push('min '+row.min);
    if(!(row.price===null||Number.isFinite(row.price)&&row.price>0))wrong.push('price '+row.price);
    if(k&&row.min!==null&&got.rows[k-1].min!==null&&row.min<=got.rows[k-1].min)wrong.push('order '+got.rows[k-1].min+' '+row.min);
    if(typeof row.from!=='string'||!row.from)wrong.push('from '+row.from);
  });
  if(got.rows.length&&!['USD','EUR','GBP','IDR','SGD','MYR','AUD','CAD'].includes(got.currency))wrong.push('currency '+got.currency);
  if(got.extra&&!(Number.isFinite(got.extra.value)&&got.extra.value>=0))wrong.push('extra '+got.extra.value);
  if(got.days&&!(Number.isInteger(got.days.value)&&got.days.value>0&&got.days.value<=3650))wrong.push('days '+got.days.value);
  if(got.until&&!(/^\d{4}-\d\d-\d\d$/.test(got.until.value)&&!isNaN(Date.parse(got.until.value))&&got.until.value>'2022'&&got.until.value<'2042'))wrong.push('until '+got.until.value);
  for(const key of ['vendor','ref','spec'])if(got[key]&&!(typeof got[key].value==='string'&&got[key].value))wrong.push(key);
  if(got.notes.some(note=>/undefined|null|NaN|\u0001/.test(note)&&!/undefined|null|NaN/.test(text)))wrong.push('note: '+got.notes.join(' | '));
  if(wrong.length)bad.push(wrong.join('; ')+' <= '+JSON.stringify(text));
}
console.log(bad.length?bad.join('\n'):count+' random messages, no error');
