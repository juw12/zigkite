// A first answer that leaves something out, our follow-up, and the supplier's second answer: read as one paste.
// node two-messages.js <quotes.js> [count] [seed] [show]
const quotes=require(require('path').resolve(process.argv[2]));
const [count,seed,show]=[3,4,5].map((at,i)=>Number(process.argv[at]||[2000,1,5][i]));
let state=seed;
const random=()=>{state=(state*1664525+1013904223)%4294967296;return state/4294967296;};
const pick=list=>list[Math.floor(random()*list.length)];
const between=(low,high)=>low+Math.floor(random()*(high-low+1));
const today='2026-12-22';
const plus=days=>new Date(Date.parse(today+'T00:00:00Z')+days*864e5).toISOString().slice(0,10);
const kinds={};
let wrong=0,asked=0,nothing=0;
for(let round=0;round<count;round++){
  const id=random()<.4;
  const currency=id?'IDR':pick(['USD','USD','GBP','SGD']);
  const need=pick([50,100,200,250,300,500,1000]);
  const least=pick([need,need,Math.ceil(need/2)]);
  const rate=currency==='IDR'?15000:1;
  const tidy=value=>currency==='IDR'?Math.round(value/100)*100:Math.round(value*100)/100;
  const first=tidy((2+random()*10)*rate);
  const second=tidy(first*(.7+random()*.2));
  const show_=amount=>currency==='IDR'?'Rp '+amount.toLocaleString('id-ID'):currency==='USD'?pick(['$','USD '])+amount.toFixed(2):currency==='GBP'?'£'+amount.toFixed(2):'S$'+amount.toFixed(2);
  const has={price:random()<.8,least:random()<.75,extra:random()<.4,days:random()<.4};
  const setup=tidy(pick([40,60,125])*rate),ship=tidy(pick([35,95,140])*rate);
  const days=between(5,30);
  const lines=[];
  const want={rows:[],extra:null,days:null,until:null};
  if(has.price&&has.least){
    lines.push(...(id?[`${least} pcs ${show_(first)}/pcs`,`${least*3} pcs ${show_(second)}/pcs`]:[`${least} pcs: ${show_(first)} each`,`${least*3} pcs: ${show_(second)} each`]));
    want.rows=[[least,first],[least*3,second]];
  }else if(has.price)lines.push(id?`Harga ${show_(first)}/pcs`:`The price is ${show_(first)} each`);
  if(has.extra){lines.push(id?`Biaya plat ${show_(setup)}, ongkir ${show_(ship)}`:`Setup ${show_(setup)}, shipping ${show_(ship)}`);want.extra=Math.round((setup+ship)*100)/100;}
  if(has.days){lines.push(id?`Produksi ${days} hari`:`Production takes ${days} days`);want.days=days;}
  const message=[id?pick(['Halo kak, terima kasih sudah menghubungi kami.','Selamat pagi kak']):pick(['Hi Ana, thanks for your message.','Dear Ana,']),...lines,id?'Terima kasih':'Best regards, Tom'].join('\n');
  const options={currency:id?'IDR':currency,today,price:first*3,product:'Dot-grid A5 sketchbook',need};
  const one=quotes.read(message,options);
  // What the paste screen finds still empty.
  const missing=[];
  if(!one.rows.length||one.rows[0].price===null)missing.push('price');
  if(!one.rows.length||one.rows[0].min===null)missing.push('least');
  if(!one.extra)missing.push('extra');
  if(!one.days)missing.push('days');
  if(!missing.length){nothing++;continue;}
  if(!one.until)missing.push('until');
  asked++;
  const back=quotes.followUp({language:one.language,currency:one.currency||options.currency,need,missing});
  const until=plus(between(10,90));
  const together=tidy(pick([75,130,210])*rate);
  const make=between(5,25),travel=between(2,12);
  const plain=amount=>currency==='IDR'?amount.toLocaleString('id-ID'):amount.toFixed(2);
  const filled=back.split('\n').map(line=>{
    if(!line.includes('____'))return line;
    if(/^[\d.,]+ pcs: /.test(line)){want.rows=[[need,first]];return line.replace('____',plain(first));}
    if(/^(?:Smallest|Minimal)/.test(line)){want.least=least;return line.replace('____',least);}
    if(/^(?:Setup and|Biaya setup dan)/.test(line)){want.extra=together;return line.replace('____',plain(together));}
    if(/^(?:Production|Waktu produksi)/.test(line)){want.days=(want.days||0)+make;return line.replace('____',make);}
    if(/^(?:Shipping time|Waktu pengiriman)/.test(line)){want.days=(want.days||0)+travel;return line.replace('____',travel);}
    if(/^(?:Price valid|Harga berlaku)/.test(line)){want.until=until;return line.replace('____',until);}
    throw new Error('Unknown line: '+line);
  }).join('\n');
  // The price came first, the smallest order later.
  if(want.least&&!want.rows.length)want.rows=[[want.least,first]];
  if(want.least&&want.rows.length&&missing.includes('price')&&want.least<need)want.either=[[want.least,first]];
  const joined=pick([message+'\n\n'+filled,message+'\n'+filled,message+'\n\n---\n\n'+filled]);
  const got=quotes.read(joined,options);
  const problems=[];
  const rows=got.rows.map(row=>[row.min,row.price]);
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(!same(rows,want.rows)&&!(want.either&&same(rows,want.either)))problems.push(['rows',rows,want.rows]);
  for(const key of ['extra','days','until']){
    const value=got[key]&&got[key].value;
    if(value!==want[key])problems.push([key,value,want[key]]);
  }
  for(const [what] of problems)kinds[what]=(kinds[what]||0)+1;
  if(problems.length&&wrong++<show){
    console.log(`--- ${round} ${currency} need ${need}, missing ${missing}`);
    console.log(joined);
    for(const problem of problems)console.log('  ',...problem.map(part=>JSON.stringify(part)));
    console.log('   notes:',got.notes.join(' | '));
  }
}
console.log(`${asked} two-message pastes (${nothing} first answers were complete), ${wrong} wrong`,JSON.stringify(kinds));
process.exitCode=wrong?1:0;
