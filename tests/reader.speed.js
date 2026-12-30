
const quotes=require(require('path').resolve(process.argv[2]));
const only=process.argv[3]||'';
const size=Number(process.argv[4]||2000);
const fill=piece=>piece.repeat(Math.ceil(size/piece.length)).slice(0,size);
const cases={
  digits:fill('1'),digitsSpaced:fill('100 '),decimals:fill('1.5,'),commas:fill(','),spaces:fill(' ')+'1',letters:fill('a'),words:fill('not included shipping '),
  prices:fill('100 pcs $4.50 '),priceLines:fill('100 pcs: $4.50\n'),risingLines:Array.from({length:size/20|0},(_,i)=>`${100+i*10} pcs: $${(9-i/200).toFixed(2)}`).join('\n'),
  dashes:fill('1-'),slashes:fill('1/'),x:fill('10 x '),dots:fill('.'),brackets:fill('('),minimum:fill('minimum order quantity is '),phone:fill('+62 812 3456 '),
  dates:fill('1 January 2027 '),durations:fill('7-14 days '),costs:fill('setup shipping sample fee '),free:fill('free of the '),excl:fill('not yet including the '),quote:fill('Quotation no '),
  company:fill("A & B's Co. - "),at:fill('@ '),newlines:fill('\n'),cells:fill('100\n$4.50\n'),cellsQ:fill('100\n'),mixed:fill('Rp 1.000.000,- per 100 pcs = 1jt / 28rb-30rb min 500 '),
  email:fill('a.b-c+d@'),url:fill('www.'),tabs:fill('100\t4.50\t'),pipes:fill('| 100 | 4.50 '),gt:fill('> '),unicode:fill('✅ １００ ｐｃｓ '),long:fill('We can offer the notebook with a cover of 300 gsm and 120 pages of 100 gsm paper, '),
  longLines:fill('We can offer the notebook with a cover of 300 gsm and 120 pages of 100 gsm paper, delivery to your door in 3 weeks.\n'),chat:fill('[12/22/26, 10:14:03 AM] Lily: 100 pcs $4.50 each, 14 days\n'),
};

const read=text=>quotes.read(text,{currency:'USD',today:'2026-12-22',price:14,product:'A5 sketchbook',need:200});
read('100 pcs $4.50');
const slow=[];
for(const name of Object.keys(cases)){
  if(only&&only!=='all'&&only!==name)continue;
  let best=Infinity;
  for(let i=0;i<2;i++){
    const at=process.cpuUsage().user;
    read(cases[name]);
    best=Math.min(best,(process.cpuUsage().user-at)/1000);
    if(best>400)break;
  }
  console.log(name,best.toFixed(0));
}
