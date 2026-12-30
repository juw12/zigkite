// Writes made-up supplier messages with known answers, and counts what the reader makes of them.
// node reader.fuzz.js <quotes.js> <how many> <seed> [show]
const quotes=require(require('path').resolve(process.argv[2]));
const count=Number(process.argv[3]||2000);
let state=Number(process.argv[4]||1);
const show=Number(process.argv[5]||12);
const only=process.argv[6]||'';
const random=()=>{state=(state*1664525+1013904223)%4294967296;return state/4294967296;};
const pick=list=>list[Math.floor(random()*list.length)];
const chance=share=>random()<share;
const between=(low,high)=>low+Math.floor(random()*(high-low+1));

const FORMATS={
  USD:[v=>`$${v}`,v=>`$${v}`,v=>`USD ${v}`,v=>`US$${v}`,v=>`${v} USD`,v=>`$ ${v}`,v=>`USD${v}`],
  GBP:[v=>`£${v}`,v=>`GBP ${v}`,v=>`£ ${v}`],
  EUR:[v=>`€${v}`,v=>`EUR ${v}`,v=>`${v} €`,v=>`${v.replace(/[.,]/g,m=>m==='.'?',':'.')} €`,v=>`€ ${v.replace(/[.,]/g,m=>m==='.'?',':'.')}`],
  SGD:[v=>`S$${v}`,v=>`SGD ${v}`],
  MYR:[v=>`RM${v}`,v=>`RM ${v}`],
  AUD:[v=>`A$${v}`,v=>`AUD ${v}`],
  IDR:[v=>`Rp ${v}`,v=>`Rp${v}`,v=>`Rp. ${v}`,v=>`Rp ${v},-`,v=>`Rp${v},00`,v=>`IDR ${v.replace(/\./g,',')}`]
};
const digits=(value,currency)=>currency==='IDR'?Math.round(value).toLocaleString('de-DE'):value.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const whole=(value,currency)=>currency==='IDR'||value%1?digits(value,currency):value.toLocaleString('en-US');

function make(){
  const currency=pick(['USD','USD','USD','GBP','EUR','IDR','IDR','SGD','MYR','AUD']);
  const local=currency==='IDR';
  const format=pick(FORMATS[currency]);
  const thousands=local&&chance(.25);   // 28rb
  const n=pick([1,2,3,3,4,5]);
  const quantities=[pick([25,50,100,100,150,200,300,500])];
  while(quantities.length<n)quantities.push(quantities[quantities.length-1]*pick([2,2,2.5,5])|0);
  let each=local?between(80,900)*100:between(150,2000)/100;
  if(thousands)each=Math.round(each/1000)*1000;
  const prices=quantities.map((_,i)=>{
    if(i)each=local?Math.round(each*(.75+random()*.2)/(thousands?1000:100))*(thousands?1000:100):Math.round(each*(.75+random()*.2)*100)/100;
    return each;
  });
  const money=value=>thousands&&value%1000===0&&value<1e6?`${value/1000}rb`:format(digits(value,currency));
  const sum=value=>format(whole(value,currency));
  const mark=pick([',',',','']);
  const number=q=>local?q.toLocaleString('de-DE'):mark?q.toLocaleString('en-US'):String(q);
  const noun=local?pick([' pcs','pcs',' buah',' eks',' pcs']):pick([' pcs','pcs',' copies',' units',' pieces',' pc']);
  const unit=local?pick(['/pcs','/buah',' per pcs','/pcs']):pick([' each','/pc',' per copy','/unit',' ea',' per unit',' / pc']);
  const maybe=chance(.4)?'':unit;
  const name=q=>number(q)+noun;
  const bare=chance(.35)?number:name;
  const lines=quantities.map((q,i)=>({q,p:prices[i],t:Math.round(q*prices[i]*100)/100}));
  const range=(line,i)=>i+1<n?`${number(line.q)}${pick(['-',' - '])}${number(quantities[i+1]-1)}${noun}`:pick([`${number(line.q)}+${noun}`,`${number(line.q)}+`,`>=${number(line.q)}${noun}`]);
  const LAYOUTS={
    colon:()=>lines.map(l=>`${bare(l.q)}: ${money(l.p)}${maybe}`).join('\n'),
    dash:()=>lines.map(l=>`${name(l.q)} - ${money(l.p)}${maybe}`).join('\n'),
    bullets:()=>lines.map(l=>`- ${name(l.q)}: ${money(l.p)}${maybe}`).join('\n'),
    equals:()=>lines.map(l=>`${bare(l.q)} = ${money(l.p)}`).join('\n'),
    at:()=>lines.map(l=>`${name(l.q)} @ ${money(l.p)}`).join('\n'),
    times:()=>lines.map(l=>`${bare(l.q)} x ${money(l.p)} = ${sum(l.t)}`).join('\n'),
    inline:()=>lines.map(l=>`${name(l.q)} ${money(l.p)}${unit}`).join(pick([', ',' / ','; ',' | '])),
    spoken:()=>lines.map(l=>`${pick(['for ','For ',''])}${name(l.q)} ${pick(["it's ",'it is ','',"that's "])}${money(l.p)}${unit}`).join(', ')+'.',
    priceFirst:()=>lines.map(l=>`${money(l.p)}${unit} for ${name(l.q)}`).join(pick(['\n',', '])),
    brackets:()=>lines.map(l=>`${money(l.p)}${maybe} (${name(l.q)})`).join(pick(['\n',', '])),
    ranges:()=>lines.map((l,i)=>`${range(l,i)}: ${money(l.p)}${maybe}`).join('\n'),
    rangesInline:()=>lines.map((l,i)=>`${range(l,i)} ${money(l.p)}`).join(', '),
    table:()=>['Quantity\tUnit price',...lines.map(l=>`${number(l.q)}\t${money(l.p)}`)].join('\n'),
    tableTotal:()=>['Qty\tUnit price\tTotal',...lines.map(l=>`${number(l.q)}\t${money(l.p)}\t${sum(l.t)}`)].join('\n'),
    pipes:()=>['| Quantity | Price |','| --- | --- |',...lines.map(l=>`| ${number(l.q)} | ${money(l.p)} |`)].join('\n'),
    across:()=>[['Quantity',...lines.map(l=>number(l.q))].join('\t'),['Unit price',...lines.map(l=>money(l.p))].join('\t')].join('\n'),
    acrossSlash:()=>`Qty: ${lines.map(l=>number(l.q)).join(' / ')}\nPrice: ${lines.map(l=>money(l.p)).join(' / ')}`,
    cellsDown:()=>['Quantity',...lines.map(l=>number(l.q)),'Unit price',...lines.map(l=>money(l.p))].join('\n'),
    cellsAcross:()=>['Quantity','Unit price',...lines.flatMap(l=>[number(l.q),money(l.p)])].join('\n'),
    under:()=>lines.map(l=>`${name(l.q)}\n${money(l.p)}${maybe}`).join('\n'),
    totals:()=>lines.map(l=>`${bare(l.q)}: ${sum(l.t)}${pick([' total','',' in total'])}`).join('\n'),
    totalFor:()=>lines.map(l=>`${name(l.q)} for ${sum(l.t)}`).join(pick(['\n',', '])),
    both:()=>lines.map(l=>`${name(l.q)}: ${money(l.p)}${unit}, total ${sum(l.t)}`).join('\n'),
    bothBrackets:()=>lines.map(l=>`${name(l.q)} - ${money(l.p)}${unit} (${sum(l.t)})`).join('\n')
  };
  const names=Object.keys(LAYOUTS).filter(key=>!only||key===only);
  const layout=pick(names);
  const small=local?between(5,60)*10000:between(20,250);
  const other=local?between(3,40)*5000:between(10,180);
  const setups=local?[['',0],['',0],[`Biaya plat ${sum(small)}`,small],[`Biaya setting: ${sum(small)}`,small]]:
    [['',0],['',0],[`Setup fee ${sum(small)}`,small],[`Plate charge: ${sum(small)}`,small],[`${sum(small)} setup (one time)`,small],['Setup included',0],['No setup fee',0],[`One-time setup: ${sum(small)}`,small]];
  const ships=local?[['',null],[`Ongkir ${sum(other)}`,other],['Belum termasuk ongkir',null],['Harga belum termasuk ongkos kirim',null],['Gratis ongkir',0],['Sudah termasuk ongkir',0]]:
    [['',null],[`Shipping ${sum(other)}`,other],[`Shipping: ${sum(other)} (DHL)`,other],['Free shipping',0],['Shipping included',0],['Shipping not included',null],['Prices exclude shipping',null],['Prices are EXW',null],[`Freight to your door: ${sum(other)}`,other],['FOB Ningbo',null],[`${sum(other)} for shipping`,other]];
  const d=between(5,30);
  const e=between(2,9);
  const leads=local?[['',null],[`Pengerjaan ${d} hari`,d],[`Lama produksi ${d}-${d+4} hari`,d+4],[`Estimasi pengerjaan ${d} hari kerja`,Math.ceil(d*7/5)]]:
    [['',null],[`Lead time: ${d} days`,d],[`Production time ${d}-${d+3} days`,d+3],[`Ready in ${e} weeks`,e*7],[`Turnaround ${d} working days`,Math.ceil(d*7/5)],[`Production ${d} days, shipping ${e} days`,d+e],[`Production takes ${d} days after proof approval`,d]];
  const valids=local?[['',null],['Harga berlaku sampai 31 Januari 2027','2027-01-31'],['Penawaran berlaku 14 hari','2027-01-05']]:
    [['',null],['Valid for 30 days','2027-01-21'],['Quote valid until 31 January 2027','2027-01-31'],['Valid until 2027-02-15','2027-02-15'],['This quote expires on 15 Feb 2027','2027-02-15'],['Prices are valid until January 20, 2027','2027-01-20']];
  const moqs=[['',0],['',0],[`MOQ ${number(quantities[0])} pcs`,quantities[0]],[local?`Minimal order ${number(quantities[0])} pcs`:`Minimum order: ${number(quantities[0])}`,quantities[0]]];
  const [setup,ship,lead,valid,moq]=[setups,ships,leads,valids,moqs].map(pick);
  const before=[pick(local?['Halo kak,','Siang kak, berikut harganya:','']:['Hi Anna,','Dear Sir/Madam,','Thanks for your enquiry about the A5 sketchbook, 120 pages, 100gsm.','Hello, here is our offer:','']),
    pick(['','','Size 148 x 210 mm, 4/4 colour','A5, 144 pages, 120gsm, 300gsm cover, matte lamination','Ref: Q-2027/118'])];
  const after=[pick(['','','Phone: +62 812 3456 7890','Tel (415) 555-0137','Office hours 9am - 5pm','We have been printing since 2009']),
    pick(['','','50% deposit, balance before shipping','Payment: 30% deposit, 70% before delivery','Carton size 40x30x25cm, 20 pcs per carton',local?'Jl. Merdeka No. 12, Bandung 40111':'12 Mill Street, Leeds LS1 4AB']),
    pick(['','','Best regards,\nLily','Thanks!\nTom'])];
  const facts=[setup,ship,lead,valid,moq].map(([text])=>text).filter(Boolean);
  for(let i=facts.length-1;i>0;i--){const j=between(0,i);[facts[i],facts[j]]=[facts[j],facts[i]];}
  const joined=chance(.3)?facts.join('. ')+(facts.length?'.':''):facts.join('\n');
  const LAST=LAYOUTS[layout]();
  const text=[...before,LAST,joined,...after].filter(Boolean).join('\n');
  return {layout,text,currency,lines,sum,priceLines:new Set(LAST.split('\n')),extra:ship[1]===null?null:ship[1]+setup[1],days:lead[1],until:valid[1],setup:setup[0],ship:ship[0]};
}


// Real messages are messier: bullets, numbering, bold marks, odd spaces, capitals and side remarks with numbers of their own.
function mess(want){
  const local=want.currency==='IDR';
  let lines=want.text.split('\n');
  const isPrice=line=>/\d/.test(line)&&want.priceLines.has(line);
  const change=[
    ()=>{const mark=pick(['✅ ','👉 ','• ','– ','* ','▪️ ','➡️ ','🔹 ']);lines=lines.map(l=>isPrice(l)?mark+l:l);},
    ()=>{let n=0;const mark=pick(['. ',') ','.) ']);lines=lines.map(l=>isPrice(l)?`${++n}${mark}${l}`:l);},
    ()=>{lines=lines.flatMap(l=>isPrice(l)?[l,'']:[l]);},
    ()=>{lines=lines.map(l=>l.replace(/ /g,'\u00a0'));},
    ()=>{lines=lines.map(l=>l.toUpperCase());},
    ()=>{lines=lines.map(l=>l.toLowerCase());},
    ()=>{const tail=pick(local?[' ya kak',' (nett)',' aja',' 🙏']:[' (incl. polybag)',' net',' only',' ex VAT','.',' 😊',' excl. tax']);lines=lines.map(l=>isPrice(l)?l+tail:l);},
    ()=>{lines=lines.map(l=>isPrice(l)?l.replace(/ /g,'  '):l);},
    ()=>{lines=lines.map(l=>isPrice(l)?`*${l}*`:l);},
    ()=>{lines=lines.map(l=>isPrice(l)?l.replace(/: /g,' : ').replace(/ - /g,' – '):l);}
  ];
  const small=local?'Rp 150.000':want.sum(45);
  const remarks=local?[`Sampel ${small}`,'Toleransi jumlah 5%','Bahan kertas 100 gsm, cover 260 gsm','Bisa COD Bandung','Jam kerja 08.00 - 17.00','Sudah 12 tahun di percetakan','Pembayaran BCA 1234567890 a/n CV Maju','DP 50%, sisanya sebelum kirim']:
    [`Sample: ${small} (refundable on order)`,`Pre-production sample ${small}, 7 days`,'PayPal fee is 4.4%','Colour tolerance +/- 5%','A box of 50 weighs about 12 kg','Paper has gone up 3% since October',
      `Foil stamping is ${want.sum(1)} extra each`,'We are closed 24 December - 2 January','Overs/unders of 5% are normal','Printed on 2 Heidelberg presses','Reply within 24 hours please','Can you confirm by Friday 4pm?','20 years of experience, 150 staff'];
  for(let i=pick([1,1,2,3]);i>0;i--)pick(change)();
  if(chance(.6)){
    const at=lines.findIndex(l=>/\d/.test(l)&&want.priceLines.has(l));
    const remark=pick(remarks);
    if(chance(.5))lines.push(remark);else lines.unshift(remark);
    if(at<0&&chance(.2))lines.push(pick(remarks));
  }
  return {...want,text:lines.join('\n')};
}

const tally={};
const add=(field,kind)=>{const row=tally[field]=tally[field]||{right:0,empty:0,wrong:0};row[kind]++;};
const byLayout={};
let shown=0;
for(let i=0;i<count;i++){
  const want=process.env.NOISE?mess(make()):make();
  let got;
  const selling=want.currency==='IDR'?Math.max(...want.lines.map(l=>l.p))*2.2:Math.max(...want.lines.map(l=>l.p))*2.2;
  const options={currency:chance(.8)?want.currency:'USD',today:'2026-12-22',price:0,product:'A5 sketchbook',need:200};
  if(options.currency===want.currency)options.price=Math.round(selling*100)/100;
  try{got=quotes.read(want.text,options);}catch(error){console.log('ERROR',error.stack.split('\n').slice(0,3).join('\n'),'\n'+want.text);process.exit(2);}
  const problems=[];
  const judge=(field,ok,empty,detail)=>{const kind=ok?'right':empty?'empty':'wrong';add(field,kind);if(kind==='wrong'||process.env.SHOW_EMPTY&&kind==='empty'&&field==='prices')problems.push(`${field}: ${detail}`);return kind;};
  // Rows: every filled price must be the true one for its quantity.
  const truth=new Map(want.lines.map(l=>[l.q,l.p]));
  const each=row=>row.price===null?null:got.whole?row.price/row.min:row.price;
  const bad=got.rows.some(row=>row.price!==null&&(row.min===null?want.lines.length>1||Math.abs(row.price-want.lines[0].p)>.006:!truth.has(row.min)||Math.abs(each(row)-truth.get(row.min))>Math.max(.0051,truth.get(row.min)*.0001)));
  const complete=got.rows.length===want.lines.length&&got.rows.every(row=>row.min!==null&&row.price!==null);
  const wrongMoney=got.rows.length&&got.currency!==want.currency;
  const kind=judge('prices',!bad&&complete&&!wrongMoney,!bad&&!wrongMoney,JSON.stringify(got.rows.map(r=>[r.min,r.price]))+(got.whole?' totals':'')+' '+got.currency+' instead of '+JSON.stringify(want.lines.map(l=>[l.q,l.p]))+' '+want.currency);
  const stats=byLayout[want.layout]=byLayout[want.layout]||{right:0,empty:0,wrong:0};
  stats[kind]++;
  const value=key=>got[key]?got[key].value:null;
  judge('extra',value('extra')===want.extra||want.extra!==null&&value('extra')!==null&&Math.abs(value('extra')-want.extra)<.006,value('extra')===null,`${value('extra')} instead of ${want.extra}`);
  judge('days',value('days')===want.days,value('days')===null,`${value('days')} instead of ${want.days}`);
  judge('until',value('until')===want.until,value('until')===null,`${value('until')} instead of ${want.until}`);
  if(problems.length&&shown<show){shown++;console.log(`--- ${want.layout} (${options.currency}, sells at ${options.price})\n${want.text}\n=> ${problems.join('\n=> ')}\n   notes: ${got.notes.join(' | ')}`);}
}
console.log(JSON.stringify(tally));
console.log(Object.entries(byLayout).map(([key,s])=>`${key} ${s.right}/${s.empty}/${s.wrong}`).join(', '));
