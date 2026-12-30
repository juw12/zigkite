// Read a supplier's reply. The reader is the one the workspace uses, and it runs on the visitor's device.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('letter');
  const message = $('message');
  const example = message.defaultValue;
  const EXAMPLE_NOTE = $('origin').textContent;
  const MISSING = {
    price: 'the price each',
    least: 'the smallest order',
    extra: 'the setup and freight costs',
    days: 'the lead time (days until it is ready)',
    until: 'how long the price holds'
  };
  // The page already holds one line of each kind. New lines are copies of them.
  const priceLine = $('prices').firstElementChild;
  const factLine = $('facts').firstElementChild;
  const headCells = $('list').querySelectorAll('th');
  let question = '';

  const count = new Intl.NumberFormat('en-US');
  const money = (value, currency, least, most) => value.toLocaleString('en-US', {
    style: 'currency', currency, minimumFractionDigits: least, maximumFractionDigits: most
  });
  const cash = (cents, currency) => money(cents / 100, currency, cents % 100 ? 2 : 0, 2);
  const day = iso => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'});
  const listed = words => words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0];
  const quoted = words => words ? `“${words}”` : '';

  let loading = null;
  function reader() {
    loading ||= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = form.dataset.reader;
      script.onload = () => window.ZigkiteQuotes ? resolve(window.ZigkiteQuotes) : reject(Error('No reader'));
      script.onerror = reject;
      document.head.append(script);
    });
    loading.catch(() => { loading = null; });
    return loading;
  }

  function fill(blank, words) {
    const line = blank.cloneNode(true);
    [...line.children].forEach((cell, i) => {
      cell.textContent = words[i];
      cell.hidden = blank === factLine && !words[i];
    });
    return line;
  }

  // One screen for every answer: a headline, remarks, the prices, the other facts, what is still missing and where to go on.
  function show({title = 'A supplier’s reply', headline, sum = '', remarks = [], heads = [], prices = [], facts = [], missing = [], ready = false, next = ['Save this quote', '/workspace/#reply']}) {
    $('letter-title').textContent = title;
    $('origin').textContent = message.value === example ? EXAMPLE_NOTE : '';
    $('starts').textContent = headline;
    $('behind').textContent = sum;
    $('behind').hidden = !sum;
    $('remarks').replaceChildren(...remarks.map(words => {
      const item = document.createElement('li');
      item.textContent = words;
      return item;
    }));
    $('remarks').hidden = !remarks.length;
    heads.forEach((words, i) => { headCells[i + 1].textContent = words; });
    $('prices').replaceChildren(...prices.map(words => fill(priceLine, words)));
    $('list').hidden = !prices.length;
    $('facts').replaceChildren(...facts.map(words => fill(factLine, words)));
    $('facts').hidden = !facts.length;
    $('still').hidden = !ready && !facts.length && !missing.length;
    $('asked').classList.toggle('on', !missing.length);
    $('missing').textContent = missing.length ? `Still to ask: ${listed(missing.map(name => MISSING[name]))}.` : 'Nothing left to ask.';
    $('ask').hidden = !question;
    $('ask').textContent = 'Copy the question';
    $('keep').textContent = next[0];
    if (ready) {
      $('keep').href = next[1];
      $('keep').removeAttribute('aria-disabled');
    } else {
      $('keep').setAttribute('aria-disabled', 'true');
      $('keep').removeAttribute('href');
    }
  }

  function answer(found, quotes) {
    const lot = quotes.packOrder(message.value, found, neededUnits());
    if (lot) {
      const missing = found.extra ? [] : ['extra'];
      const ready = !lot.issue && !!found.extra;
      question = missing.length ? quotes.followUp({currency:'USD',need:neededUnits() || 1,missing}) : '';
      return show({
        headline: lot.issue ? 'Check the whole-pack terms.' : ready ? `This order needs ${cash(lot.goodsCents + Math.round(found.extra.value*100),'USD')}.` : 'Confirm setup and freight before comparing totals.',
        sum: lot.issue ? lot.issue : `${lot.packs} whole packs of ${lot.size}: ${lot.units} units, ${cash(lot.goodsCents,'USD')} for goods.`,
        missing, ready, next: ready ? ['Save this quote','/workspace/#reply'] : ['Waiting for complete terms','']
      });
    }
    const {currency, whole, extra} = found;
    // A sign such as $ stays with the number. A code such as IDR moves to the top of the column.
    const coded = Boolean(currency) && cash(0, currency).startsWith(currency);
    const figure = words => coded ? words.replace(currency, '').trim() : words;
    const fees = extra ? Math.round(extra.value * 100) : 0;
    const cents = found.rows.some(row => row.price % 1) ? 2 : 0;
    const rows = found.rows.map(row => {
      if (row.price === null) return row;
      const each = whole ? row.price / row.min : row.price;
      const goods = row.min === null ? null : whole ? Math.round(row.price * 100) : quotes.goods(each, row.min);
      return {...row, each: money(each, currency, whole && each % 1 ? 2 : cents, whole ? 2 : 4), cost: goods === null ? null : cash(goods + fees, currency)};
    });
    const first = rows.find(row => row.price !== null);
    const least = rows.find(row => row.min !== null);
    const name = found.vendor ? found.vendor.value : 'This quote';

    let headline = rows.length ? 'The price is not clear.' : 'No price to compare yet.';
    if (first) headline = first.cost === null ? `${name} asks ${first.each} each.`
      : `${name} starts at ${first.cost} ${extra ? 'in total' : 'before setup and freight'}.`;

    const missing = [!first && 'price', !least && 'least', !extra && 'extra', !found.days && 'days', !found.until && 'until'].filter(Boolean);
    // Without a quantity there is nothing to ask a price for.
    const askable = missing.length && (least || !missing.some(kind => kind === 'price' || kind === 'extra'));
    question = askable ? quotes.followUp({language: found.language, currency: currency || 'USD', need: least ? least.min : 1, missing}) : '';

    // How the total is made, for everybody who checks a figure twice.
    const goods = first && first.cost !== null && (whole ? `${count.format(first.min)} for ${cash(Math.round(first.price * 100), currency)}` : `${count.format(first.min)} × ${first.each}`);
    show({
      title: found.vendor ? `Reply from ${name}` : undefined,
      headline,
      sum: goods && extra ? `${goods} + ${cash(fees, currency)} setup and freight` : '',
      remarks: found.notes,
      heads: coded ? [`${currency} each`, `${currency}${extra ? ' total' : ', no extras'}`] : ['Price each', extra ? 'Total' : 'Without extras'],
      prices: rows.map(row => [
        row.min === null ? 'Not given' : count.format(row.min),
        row.price === null ? 'Not clear' : figure(row.each),
        figure(row.cost || ''),
        quoted(row.from)
      ]),
      facts: [
        extra && [first && first.cost !== null ? 'Setup, freight, in each total' : 'Setup, freight', cash(fees, currency || 'USD'), quoted(extra.from)],
        found.days && ['Lead time', `${count.format(found.days.value)} ${found.days.value === 1 ? 'day' : 'days'}`, quoted(found.days.from)],
        found.until && ['Valid until', day(found.until.value), quoted(found.until.from)],
        found.spec && ['Material', '', quoted(found.spec.value)],
        found.ref && ['Reference', '', quoted(found.ref.value)]
      ].filter(Boolean),
      missing,
      ready: Boolean(first)
    });
  }

  // Both prices in one paste, each in a line of its own that begins with a name: "Paper Kiln: $3.85 each, minimum 50 ...".
  // Words that stand in front of a colon in one supplier's own price list are no names.
  const LABELS = new Set(`a an and as at by for from in of on or per the to with up over above below more less than if each every one ea untuk dari di ke dan atau per ke mulai atas hi hello dear hey halo hai kak selamat pagi siang sore thanks thank you terima kasih re subject price prices unit units rate cost costs fee fees charge charges total subtotal sum amount budget harga biaya satuan jumlah quote quotation offer penawaran option options opsi pilihan setup set plate plates plat proof proofs sample samples sampel freight shipping ship delivery courier postage ongkir kirim pengiriman tax vat ppn pajak discount diskon deposit payment pembayaran dp min minimum minimal moq mov qty quantity quantities copies copy pcs pc pieces piece tier step level lead production produksi turnaround time times waktu day days hari week weeks minggu valid validity until berlaku size ukuran paper stock kertas material bahan cover softcover hardcover hardback paperback softback binding jilid pages page halaman print printing cetak colour color warna finish finishing note notes catatan ref reference invoice no number date tanggal`.split(' '));
  const isName = words => words.toLowerCase().split(/[^\p{L}]+/u).some(word => word && !LABELS.has(word));
  function pair(words, quotes, options) {
    const parts = [], rest = [];
    for (const line of words.split(/\n+|;\s+/)) {
      const [, name, offer] = line.match(/^[\s\d.)*•-]*(\p{L}[\p{L}\d&'’. -]{1,38}?)\s*(?::|\s[-–—]\s)\s*(.*\d.*)$/u) || [];
      if (!name || !isName(name)) { rest.push(line); continue; }
      const found = quotes.read(offer, options);
      const row = found.rows.length === 1 && !found.whole && found.currency === 'USD' ? found.rows[0] : null;
      parts.push({name, line: line.trim().replace(/[.;]$/, ''), row, found});
    }
    if (parts.length !== 2) return null;
    const beside = quotes.read(rest.join('\n'), options);
    if (beside.rows.length || beside.extra) parts.forEach(part => { part.unclear = true; });
    return parts;
  }

  function neededUnits() {
    const raw = $('units').value.trim();
    if (!/^(?:\d{1,5}|\d{1,2}(?:[.,]\d{3}))$/.test(raw)) return null;
    const n = Number(raw.replace(/[.,]/g, ''));
    return n >= 1 && n <= 99999 ? n : null;
  }

  function answerPair(parts, quotes) {
    const need = neededUnits();
    const rows = parts.map(part => {
      const lot = quotes.packOrder(part.line, part.found, need);
      const issue = part.unclear ? 'Put each cost on the line for its supplier.' : lot?.issue ||
        (!(part.row?.price > 0 && part.row.min > 0) ? 'Confirm one USD price, its order unit and its minimum.' : null);
      if (issue || !need) return {...part, issue: issue || 'Enter a valid number of units you need.'};
      const units = lot ? lot.units : Math.max(need, part.row.min);
      const goods = lot ? lot.goodsCents : quotes.goods(part.row.price, units);
      const fees = part.found.extra ? Math.round(part.found.extra.value * 100) : null;
      const total = fees === null ? null : goods + fees;
      return {...part, lot, units, goods, fees, total};
    });
    const incomplete = rows.some(row => row.issue || row.total === null);
    const packed = rows.some(row => row.lot);
    const exactWorkspace = packed || rows.some(row => row.row?.price !== undefined && Math.abs(row.row.price * 100 - Math.round(row.row.price * 100)) > 1e-8);
    const missing = ['extra', 'days', 'until'].filter(key => !parts.every(part => part.found[key]));
    question = missing.length ? quotes.followUp({language: parts[0].found.language, currency: 'USD', need: need || 1, missing}) : '';
    const remarks = rows.flatMap(row => {
      if (row.issue) return [`${row.name}: ${row.issue}`];
      const notes = row.lot ? [`${row.name}: ${count.format(row.lot.packs)} whole packs of ${count.format(row.lot.size)} at ${cash(row.lot.centsPerPack,'USD')} per pack.`] : [];
      if (row.fees === null) notes.push(`${row.name}: ${row.found.notes.find(note => /shipping|setup|freight/i.test(note)) || 'Confirm setup and freight, including zero if they are free.'}`);
      return notes;
    });
    let headline = 'Two supplier quotes.';
    if (incomplete) headline = rows.some(row => row.issue) ? 'Check the order units and terms first.' : 'No winner yet: confirm setup and freight.';
    else if (packed) {
      const difference = rows[0].total - rows[1].total;
      headline = difference === 0 ? `Both need the same cash for ${count.format(need)} units.` :
        `${rows[difference < 0 ? 0 : 1].name} needs ${cash(Math.abs(difference),'USD')} less for ${count.format(need)} units.`;
    } else headline = `${parts[0].name} and ${parts[1].name}.`;
    const packet = new URLSearchParams({need: need || '', from: 'message'});
    if (!incomplete) for (const row of rows) {
      const quote = [row.name, row.row.price, row.row.min, row.fees / 100];
      if (row.lot) quote.push([row.lot.size, row.lot.minimum, row.lot.centsPerPack]);
      packet.append('quote', JSON.stringify(quote));
    }
    const displayRows = rows.map(row => row.issue ? ['—','Check terms','Not confirmed',quoted(row.line)] : [
      count.format(row.units), money(row.row.price,'USD',2,4),
      row.total === null ? `${cash(row.goods,'USD')} goods only` : cash(row.total,'USD'), quoted(row.line)
    ]);
    show({
      title: 'Two prices in one message', headline,
      sum: need ? `For ${count.format(need)} units needed. Quantities below include minimums and whole packs.` : '',
      remarks, heads: ['Price each', incomplete ? 'Known cost' : 'Total'], prices: displayRows, missing,
      ready: !incomplete,
      next: incomplete ? ['Waiting for complete quotes', ''] : exactWorkspace ? ['Save this order comparison', '/workspace/#compare?' + packet] : ['Compare these two', '#compare?' + packet]
    });
  }

  async function read() {
    const words = message.value;
    question = '';
    $('wipe').textContent = words.trim() ? 'Clear' : 'Show the example';
    if (!words.trim()) return show({headline: 'Paste a message to read it.'});
    const late = setTimeout(() => show({headline: 'Reading…'}), 400);
    try {
      const quotes = await reader();
      if (words !== message.value) return;
      const now = new Date();
      const today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      const options = {currency: 'USD', today};
      const parts = pair(words, quotes, options);
      if (parts) answerPair(parts, quotes);
      else answer(quotes.read(words, options), quotes);
    } catch {
      show({headline: 'The reader did not load.', remarks: ['Check your connection, then paste the message again.']});
    } finally {
      clearTimeout(late);
    }
  }

  let speaking = 0;
  function speak() {
    clearTimeout(speaking);
    speaking = setTimeout(() => {
      $('heard').textContent = [$('starts'), $('remarks'), $('missing')]
        .filter(part => !part.closest('[hidden]')).map(part => part.textContent).join(' ');
    }, 900);
  }

  for (const id of ['units','slide']) $(id).addEventListener('input', () => {
    if (message.value.trim() && message.value !== example) read().then(speak);
  });
  let typing = 0;
  // "Paste your own over it" works without selecting the example first.
  message.addEventListener('paste', () => {
    if (message.value === example) message.select();
  });
  message.addEventListener('input', () => {
    $('keep').removeAttribute('href');
    $('keep').setAttribute('aria-disabled', 'true');
    clearTimeout(typing);
    typing = setTimeout(() => read().then(speak), 150);
  });
  $('wipe').addEventListener('click', () => {
    const clearing = Boolean(message.value.trim());
    message.value = clearing ? '' : example;
    message.scrollTop = 0;
    if (clearing) message.focus();
    read().then(speak);
  });
  $('ask').addEventListener('click', async () => {
    const copied = await window.zigkiteCopy(question, $('ask'));
    $('ask').textContent = copied ? 'Copied' : 'Copying is blocked here';
    $('heard').textContent = copied ? 'Copied. When they answer, paste both messages here.' : 'Copying is blocked here.';
  });
  // The message stays in this tab. It is never part of the address.
  $('keep').addEventListener('click', () => {
    if (!$('keep').href || $('keep').hash.startsWith('#compare')) return;
    try {
      sessionStorage.setItem('zigkiteReply', JSON.stringify({message: message.value, madeUp: message.value === example}));
    } catch { /* The workspace opens with an empty message box. */ }
  });
  form.addEventListener('submit', event => event.preventDefault());
  $('wipe').hidden = false;
  // The reader is fetched when this part of the page comes near the screen. Until then the written example stays.
  new IntersectionObserver((seen, watch) => {
    if (!seen.some(part => part.isIntersecting)) return;
    watch.disconnect();
    reader().then(read, () => {});
  }, {rootMargin: '300px'}).observe(form);
})();
