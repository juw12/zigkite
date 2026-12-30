// Zigkite demand test: deterministic, local grouping, deliberately independent of purchase approval.
const ZigkiteDemand = (() => {
  'use strict';
  const labels = Object.freeze({
    pending:'Awaiting reply', interested:'Interested', 'at-price':'Would buy at price', declined:'Not now'
  });
  const topics = Object.freeze({
    auto:'Suggest from note', cost:'Price', quality:'Quality', delivery:'Delivery',
    fit:'Fit & design', feature:'Missing feature', other:'Review manually'
  });
  const words = {
    cost:/\b(price|pricing|expensive|cost|budget|cheaper|discount|mahal|harga|murah|anggaran)\b/i,
    quality:/\b(quality|binding|paper|fabric|durable|stronger|material|breaks|stitching|finish|kualitas|bahan|awet|rapuh|jilid)\b/i,
    delivery:/\b(arrive|delivery|shipping|ships|weeks?|faster|lead time|kirim|pengiriman|sampai|minggu)\b/i,
    fit:/\b(design|color|colour|size|fits?|shape|lighter|larger|smaller|style|dimensions?|ukuran|warna|desain|ringan)\b/i,
    feature:/\b(missing|add|feature|option|support|pockets?|export|alerts?|permission|weekly|fitur|tambah|ekspor|laporan)\b/i
  };
  const currencies = ['USD','IDR','SGD','MYR','EUR','GBP','AUD','CAD'];
  const id = () => crypto.randomUUID().replaceAll('-','');
  const text = (s,n,blank=false) => typeof s==='string' && s.length<=n && (blank || !!s.trim());
  const okRef = s=>typeof s==='string' && /^[0-9a-f]{32}$/.test(s);
  const keys = (o,expected) => !!o && typeof o==='object' && !Array.isArray(o) &&
    Object.keys(o).length===expected.length && expected.every(k=>Object.hasOwn(o,k));
  const validAlias = s=>typeof s==='string' && /^[A-Z][A-Z0-9_-]{0,17}$/.test(s);
  const prices = n=>Number.isFinite(n) && n>0 && n<=999999999 && Math.round(n*100)/100===n;
  function valid(d) {
    if (!keys(d,['ref','label','currency','price','benefit','target','signals']) || !okRef(d.ref) ||
        !text(d.label,80) || !text(d.benefit,400) || !currencies.includes(d.currency) || !prices(d.price) ||
        !Number.isInteger(d.target) || d.target<1 || d.target>100 || !Array.isArray(d.signals) || d.signals.length>100) return false;
    const aliases = new Set();
    const refs = new Set();
    for (const s of d.signals) {
      if (!keys(s,['alias','ref','stage','feedback','tag']) || !validAlias(s.alias) || !okRef(s.ref) ||
          typeof s.stage!=='string' || typeof s.tag!=='string' || !Object.hasOwn(labels,s.stage) || !Object.hasOwn(topics,s.tag) || !text(s.feedback,400,true) ||
          refs.has(s.ref) || aliases.has(s.alias)) return false;
      aliases.add(s.alias);
      refs.add(s.ref);
    }
    return true;
  }
  const hasContact = s=>/(?:@|https?:\/\/|www\.|(?:\d[\s().-]*){8})/i.test(s);
  function create({label,benefit,price,currency,target}) {
    const d={ref:id(),label,benefit,price,currency,target,signals:[]};
    if (!valid(d)) throw Error('Check the product name, 1–400 character benefit, currency, price and target.');
    if (hasContact(label+' '+benefit)) throw Error('Remove contact details and links from your concept.');
    return d;
  }
  function tagFor(s) {
    if (s.tag!=='auto') return s.tag;
    const phrase=s.feedback;
    if (/\b(not|never|no longer|isn.t|don.t|doesn.t|bukan|tidak|jangan)\b/i.test(phrase)) return 'other';
    const matched=Object.keys(words).filter(k=>words[k].test(phrase));
    return matched.length===1?matched[0]:'other';
  }
  function record(d,fields,ref=null) {
    const {stage,feedback,tag}=fields;
    const alias=String(fields.alias).trim().toUpperCase();
    if (!validAlias(alias)) throw Error('Use a short anonymous code starting with a letter, like B14.');
    if (d.signals.some(s=>s.alias===alias && s.ref!==ref)) throw Error('Code already used. Edit the existing reply instead.');
    if (hasContact(feedback)) throw Error('Remove contact details from the feedback.');
    const current=d.signals.find(s=>s.ref===ref);
    if (ref!==null && (!current || current.alias!==alias)) throw Error('This invitation changed. Reopen the current record.');
    const row={alias,ref:ref||id(),stage,feedback,tag};
    const updated={...d,signals:ref?d.signals.map(s=>s.ref===ref?row:s):[...d.signals,row]};
    if (!valid(updated)) throw Error('Use up to 100 unique buyers and 400 characters per note.');
    return updated;
  }

  function importNotes(d,source) {
    const lines=source.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    if (!lines.length || d.signals.length+lines.length>100) throw Error('Add at least one row, within the 100-buyer limit.');
    let next=d;
    lines.forEach((line,i)=>{
      const separator=line.indexOf('|');
      const alias=line.slice(0,separator).trim();
      const feedback=line.slice(separator+1).trim();
      if (separator<1 || !feedback) throw Error(`Row ${i+1}: use a code, a vertical bar and a note.`);
      try {
        // The words in a note never change buyer intent. Require explicit review.
        next=record(next,{alias,feedback,stage:'pending',tag:'auto'});
      } catch (error) {
        throw Error(`Row ${i+1}: ${error.message}`);
      }
    });
    return next;
  }
  function tally(d) {
    if (!valid(d)) throw Error('Invalid price test.');
    const groups={};
    const counts={pending:0,interested:0,'at-price':0,declined:0};
    for (const row of d.signals) {
      counts[row.stage]++;
      if (row.feedback) {
        const topic=tagFor(row);
        groups[topic]=(groups[topic]||0)+1;
      }
    }
    const positive=counts['at-price'];
    const answered=d.signals.length-counts.pending;
    const left=Math.max(d.target-positive,0);
    return {positive,answered,left,counts,groups,verdict:!left?'met':answered?'test':'empty'};
  }
  function samePrice(p,d) {
    return p.price===d.price && p.currency===d.currency && p.name===d.label;
  }
  function demo(p) {
    let d=create({label:p.name,benefit:'Sketch across a full spread without holding the pages down.',
      currency:p.currency,price:p.price,target:3});
    const sample = [
      ['A01','at-price','The binding would make this useful outdoors.'],
      ['A02','interested','Can you offer a smaller size?'],
      ['A03','at-price','I like the paper weight.'],
      ['A04','declined','It is above my current budget.'],
      ['A05','pending','']
    ];
    for (const [alias,stage,feedback] of sample) d=record(d,{alias,stage,feedback,tag:'auto'});
    return d;
  }
  function parseReply(d,reply,practice) {
    if (!keys(reply,['type','study','invitation','choice','practice']) || reply.type!=='zigkite.response.v1' ||
        reply.study!==d.ref || reply.practice!==practice || !['at-price','declined','interested'].includes(reply.choice)) {
      throw Error('This file does not match this test and price. Nothing changed.');
    }
    const row=d.signals.find(s=>s.ref===reply.invitation);
    if (!row) throw Error('Unknown invitation. Nothing changed.');
    if (row.stage!=='pending') throw Error('This buyer already replied. Review changes manually.');
    return row;
  }
  function money(d) {
    const value=new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(d.price);
    return `${d.currency} ${value}`;
  }
  // Positive allowlist: the concept file never contains codes, notes, supplier terms, budgets, or other responses.
  function proposal(d,row,practice,escape) {
    if (!valid(d) || !d.signals.some(s=>s.ref===row.ref) || hasContact(d.label+' '+d.benefit)) {
      throw Error('Review your concept and remove links or contact details.');
    }
    const data = JSON.stringify({type:'zigkite.response.v1',study:d.ref,invitation:row.ref,practice});
    const choices=['at-price','interested','declined'];
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
    <title>Concept review · Zigkite</title><style>
    *{box-sizing:border-box}body{margin:0;color:#172335;background:#fbf9f4;font:17px/1.6 system-ui,sans-serif;padding:6vw 16px}
    main{max-width:620px;margin:auto;padding:clamp(20px,5vw,44px);border-radius:20px;border:1px solid #dededb;background:white;overflow-wrap:anywhere}
    h1{font-size:clamp(29px,5vw,42px);line-height:1.15;letter-spacing:-.04em}small{color:#465367;font-size:14px}strong{display:block;font-size:26px}
    label,button{display:flex;align-items:center;padding:12px;gap:9px;border:1px solid #bbc5cb;min-height:50px;cursor:pointer;margin:10px 0;border-radius:12px}
    label:has(:checked){background:#fff0df;border-color:#a14100}input{width:20px;height:20px;accent-color:#913800;flex-shrink:0}
    button{color:#172335;background:#ff9a45;font:600 16px system-ui;width:100%;justify-content:center;border:0}button:disabled{background:#ecf0f3;color:#536175;cursor:default}
    </style></head><body><main><small>Zigkite · ${practice?'FICTIONAL PRACTICE':'PRODUCT CONCEPT'}</small>
    <h1>${escape(d.label)}</h1><p>${escape(d.benefit)}</p><strong>${escape(money(d))} each</strong>
    <p>Would you buy one at this price?</p>${choices.map((k,i)=>`<label><input type="radio" name="choice" value="${k}">${['Yes, at this price','Interested, but undecided','Not at this price'][i]}</label>`).join('')}
    <small>No order, commitment or payment. Nothing is sent. Your file contains your selection and a reference to this invitation, not your name.</small>
    <button id="download" type="button" disabled>Save my reply</button><p role="status" id="result"></p>
    <script>
    const reply=${data};
    const save=document.getElementById('download');
    document.addEventListener('change',event=>{
      reply.choice=event.target.value;
      save.disabled=false;
      document.getElementById('result').textContent='';
    });
    save.onclick=()=>{
      const url=URL.createObjectURL(new Blob([JSON.stringify(reply)],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;
      link.download='Zigkite-reply-'+reply.invitation.slice(0,6)+'.json';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),20000);
      document.getElementById('result').textContent='Return this file in the original conversation. Nothing has been sent automatically.';
    };
    <\/script></body></html>`;
  }
  return Object.freeze({labels,topics,valid,create,record,importNotes,tally,tagFor,samePrice,demo,parseReply,money,proposal});
})();
if(typeof module!=='undefined') module.exports=ZigkiteDemand;
