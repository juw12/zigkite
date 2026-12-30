// Compare two supplier quotes. Everything here runs on the visitor's device.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const LIMIT = 99999;            // same ceiling as the workspace
  const SLOTS = 40;               // spines that fit on one shelf
  const IDS = ['units', 'priceA', 'minA', 'extraA', 'priceB', 'minB', 'extraB'];
  const EXAMPLE = {A: 'Harbor Goods', B: 'North Works'};
  const inputs = Object.fromEntries(IDS.map(id => [id, $(id)]));
  const slide = $('slide');
  const difference = $('difference');
  let perSpine = 10;
  let shown = null;

  const count = new Intl.NumberFormat('en-US');
  const compact = new Intl.NumberFormat('en-US', {notation: 'compact'});
  const copies = n => `${count.format(n)} ${n === 1 ? 'unit' : 'units'}`;
  const money = (cents, least = cents % 100 ? 2 : 0) => (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: least,
    maximumFractionDigits: 2
  });

  function readCount(raw) {
    const text = raw.replace(/\s/g, '');
    if (!/^(\d{1,6}|\d{1,3}([.,]\d{3})+)$/.test(text)) return null;
    const n = Number(text.replace(/[.,]/g, ''));
    return n >= 1 && n <= LIMIT ? n : null;
  }
  // 3.60, 3,60 and 1,250.00 are clear. 1.000 is not, so it is refused instead of guessed.
  function readCents(raw) {
    let text = raw.replace(/[\s$]/g, '');
    if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(text)) text = text.replaceAll(',', '');
    if (!/^\d{1,7}([.,]\d{1,2})?$/.test(text)) return null;
    const [whole, part = ''] = text.replace(',', '.').split('.');
    return Number(whole) * 100 + Number(part.padEnd(2, '0'));
  }
  function readField(id) {
    const raw = inputs[id].value;
    if (id === 'units' || id.startsWith('min')) return readCount(raw);
    const cents = readCents(raw);
    return id.startsWith('price') && cents === 0 ? null : cents;
  }

  function bill(quote, needed) {
    const units = Math.max(needed, quote.min);
    return {units, extra: units - needed, cost: units * quote.price + quote.fees};
  }
  const gap = (a, b, needed) => Math.sign(bill(a, needed).cost - bill(b, needed).cost);
  // Walk away from the current quantity until the cheaper supplier changes.
  function turn(a, b, needed, step) {
    const now = gap(a, b, needed);
    for (let n = needed + step; n >= 1 && n <= LIMIT; n += step) {
      if (gap(a, b, n) !== now) return n;
    }
    return null;
  }
  // Where the answer changes: the first thing people look for after the answer itself.
  function holds({up, down}, a, b, less, other) {
    const turning = up || down;
    if (up && down) return `${less} needs less from ${count.format(down + 1)} to ${copies(up - 1)}.`;
    if (!turning) return `${less} needs less at any quantity.`;
    if (gap(a, b, turning) === 0) return `At ${copies(turning)} both need the same.`;
    return up ? `From ${copies(up)}, ${other} needs less.` : `At ${copies(down)} or fewer, ${other} needs less.`;
  }

  // The quantities where the answer changes, marked under the ruler. The thumb hides a mark it would touch.
  function drawFlips({up, down}, needed) {
    const top = perSpine * SLOTS;
    const places = [down && down + 1, up].filter(n => n && n <= top);
    $('flips').replaceChildren(...places.map(n => {
      const mark = document.createElement('b');
      mark.style.setProperty('--flip', `${n / top * 100}%`);
      mark.textContent = `from ${count.format(n)}`;
      // The words stand on the side of the mark where there is room: away from the thumb and from the ends of the ruler.
      const near = Math.abs(n - needed) / top;
      const [early, late] = [n / top < .15, n / top > .85];
      mark.className = near < .16 ? (n > needed ? 'start' : 'end') : late ? 'end' : early ? 'start' : '';
      mark.hidden = near < .045 || near < .16 && (n > needed ? late : early);
      return mark;
    }));
  }

  function chooseSpine(most) {
    for (let size = 1; ; size *= 10) {
      for (const step of [1, 2, 5]) {
        if (most <= size * step * SLOTS) return size * step;
      }
    }
  }
  function drawScale(most) {
    perSpine = chooseSpine(most);
    const top = perSpine * SLOTS;
    slide.max = top;
    slide.step = perSpine;
    $('scale').replaceChildren(...[0, 1, 2, 3, 4].map(part => {
      const mark = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = (top < 1e5 ? count : compact).format(top * part / 4);
      mark.append(label);
      return mark;
    }));
    $('perSpine').textContent = `Each bar is ${copies(perSpine)}.`;
  }
  function drawShelf(side, units, needed) {
    const shelf = $('shelf' + side);
    const wanted = Array.from({length: Math.ceil(units / perSpine)}, (_, index) => {
      const spine = document.createElement('i');
      if (index * perSpine >= needed) spine.className = 'over';
      return spine;
    });
    shelf.replaceChildren(...wanted);
  }

  const nameOf = side => $('name' + side).value.trim() || (side === 'A' ? 'First supplier' : 'Second supplier');

  function fail(id) {
    const input = inputs[id];
    const label = id === 'units' ? 'Units you need' : `${nameOf(id.at(-1))}, ${
      {price: 'price each', min: 'minimum', extra: 'setup and freight'}[id.slice(0, -1)]}`;
    const rule = id === 'units' || id.startsWith('min')
      ? 'a whole number from 1 to 99,999' : id.startsWith('price') ? 'dollars and cents above zero, like 3.60' : 'dollars and cents, like 90.00, or 0';
    $('finding').textContent = 'One number needs a fix.';
    $('problem').textContent = `${label}: enter ${rule}.`;
    input.setAttribute('aria-invalid', 'true');
    // The sums still belong to the last good numbers, so neither one leads.
    for (const side of 'AB') $('cash' + side).closest('.printer').classList.add('more');
  }

  function update(rescale = true) {
    const values = {};
    let wrong = null;
    for (const id of IDS) {
      values[id] = readField(id);
      inputs[id].removeAttribute('aria-invalid');
      if (values[id] === null && !wrong) wrong = id;
    }
    $('problem').hidden = !wrong;
    $('tradeoff').hidden = $('holds').hidden = $('echo').hidden = Boolean(wrong);
    $('quoteDownload').disabled = Boolean(wrong);
    $('after').replaceChildren(...beside); // a link that was copied does not hold the new numbers
    if (wrong) {
      shown = null;
      fail(wrong);
      $('save').removeAttribute('href');
      $('save').setAttribute('aria-disabled', 'true');
      return;
    }
    const needed = values.units;
    const quotes = ['A', 'B'].map(side => ({
      side,
      name: nameOf(side),
      price: values['price' + side],
      min: values['min' + side],
      fees: values['extra' + side]
    }));
    const rows = quotes.map(quote => {
      const order = bill(quote, needed);
      return {...quote, ...order, each: Math.round(order.cost / order.units)};
    });
    if (rescale) drawScale(Math.max(needed, quotes[0].min, quotes[1].min));
    slide.value = needed;
    slide.setAttribute('aria-valuetext', copies(needed));
    $('ticket').style.setProperty('--at', `${needed / (perSpine * SLOTS) * 100}%`);

    const [a, b] = rows;
    const less = a.cost <= b.cost ? a : b;
    const more = less === a ? b : a;
    const same = a.cost === b.cost;
    difference.textContent = money(more.cost - less.cost);
    $('finding').replaceChildren(...same ? ['Both need the same cash.'] : [`${less.name} needs `, difference, ' less cash.']);
    const each = less.each - more.each;
    // Whoever costs less per unit makes more units. That is what the extra cash buys.
    const [large, small] = each > 0 ? [more, less] : [less, more];
    const sold = `Sell all ${count.format(large.units)} and each one costs ${money(Math.abs(each))} less.`;
    $('tradeoff').textContent = !each ? 'Each unit costs the same.'
      : same ? `${large.name} makes ${copies(large.units - small.units)} more for it. ${sold}`
      : each > 0 ? `For ${money(more.cost - less.cost)} more, ${more.name} makes ${count.format(more.units - less.units)} more ${more.units - less.units === 1 ? 'unit' : 'units'}. ${sold}`
      : `Each unit also costs less: ${money(less.each, 2)}, not ${money(more.each, 2)}.`;
    const turns = {up: turn(...quotes, needed, 1), down: turn(...quotes, needed, -1)};
    $('holds').hidden = $('echo').hidden = same;
    // On a phone the answer is a screen above the last number you type, so the turning point stands below the prices too.
    $('holds').textContent = $('echo').textContent = same ? '' : holds(turns, ...quotes, less.name, more.name);
    drawFlips(turns, needed);
    $('ticket').style.setProperty('--chars', Math.max(...rows.map(row => money(row.cost).length)));

    for (const row of rows) {
      drawShelf(row.side, row.units, needed);
      $('cash' + row.side).textContent = money(row.cost);
      $('run' + row.side).textContent = row.extra ? `Minimum ${copies(row.units)}` : copies(row.units);
      $('each' + row.side).textContent = `${money(row.each, 2)} a unit`;
      $('cash' + row.side).closest('.printer').classList.toggle('more', !same && row === more);
    }
    shown = {needed, rows};
    $('save').removeAttribute('aria-disabled');
    $('save').href = '/workspace/' + packed(shown, row => row.name + (row.name === EXAMPLE[row.side] ? ' (made up)' : ''));
  }

  // The numbers travel after the # sign, which browsers never send to a server.
  function packed({needed, rows}, nameOfRow = row => row.name) {
    const packet = new URLSearchParams({need: needed});
    for (const row of rows) packet.append('quote', JSON.stringify([nameOfRow(row), row.price / 100, row.min, row.fees / 100]));
    return '#compare?' + packet;
  }

  let speaking = 0;
  function speak() {
    clearTimeout(speaking);
    speaking = setTimeout(() => {
      $('spoken').textContent = [$('finding'), $('holds'), $('tradeoff'), $('problem')]
        .filter(line => !line.hidden).map(line => line.textContent).join(' ');
    }, 700);
  }

  for (const id of [...IDS, 'nameA', 'nameB']) {
    $(id).addEventListener('input', () => {
      update();
      speak();
    });
  }
  slide.addEventListener('input', () => {
    inputs.units.value = Math.min(LIMIT, Math.max(1, Number(slide.value)));
    update(false);
    speak();
  });
  // Letting go at the end of the ruler makes room for a bigger order.
  slide.addEventListener('change', () => {
    update();
    if (Number(slide.value) === Number(slide.max)) {
      drawScale(Number(slide.max) + 1);
      update(false);
    }
  });
  $('ticket').addEventListener('submit', event => event.preventDefault());
  $('again').addEventListener('click', () => {
    $('ticket').reset();
    $('whose').replaceChildren(...whose);
    update();
    speak();
  });
  // Some in-app browsers block the clipboard. The older way still works there. The part that reads a message uses this too.
  window.zigkiteCopy = async (words, button) => {
    try {
      await navigator.clipboard.writeText(words);
      return true;
    } catch {
      const box = document.createElement('textarea');
      box.className = 'unseen';
      box.readOnly = true;
      box.value = words;
      button.after(box);
      box.select();
      const copied = document.execCommand('copy');
      box.remove();
      button.focus({preventScroll: true});
      return copied;
    }
  };

  // What stands beside the buttons, until a link was made from these numbers.
  const beside = [...$('after').childNodes];
  function tell(...words) {
    $('after').replaceChildren(...words);
    $('spoken').textContent = $('after').textContent;
  }
  $('quoteDownload').addEventListener('click', async () => {
    if (!shown) return;
    const link = (document.querySelector('meta[name=home]')?.content || location.origin) + '/' + packed(shown);  // the program on a PC names the real address
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({title: $('finding').textContent, url: link});
        return;
      } catch (problem) {
        if (problem.name === 'AbortError') return;
      }
    }
    if (await window.zigkiteCopy(link, $('quoteDownload'))) {
      tell('Link copied. Send it to another person, and it opens a copy on their device. The numbers are inside the link, and Zigkite does not get them.');
    } else {
      const anchor = document.createElement('a');
      anchor.href = link;
      anchor.textContent = 'this link';
      tell('Copying is blocked here. Press and hold ', anchor, ' to copy it.');
    }
  });

  const whose = [...$('whose').childNodes];
  // Somebody sent a comparison as a link. Without all its numbers the example stays.
  function openLink() {
    if (!location.hash.startsWith('#compare?')) return;
    const sent = new URLSearchParams(location.hash.slice('#compare?'.length));
    history.replaceState(null, '', location.pathname + location.search);
    const pasted = sent.get('from') === 'message';
    let complete = false;
    try {
      const quotes = sent.getAll('quote').map(quote => JSON.parse(quote));
      inputs.units.value = sent.get('need');
      quotes.slice(0, 2).forEach(([name, price, min, fees], index) => {
        const side = 'AB'[index];
        $('name' + side).value = String(name).slice(0, 40);
        inputs['price' + side].value = price.toFixed(2);
        inputs['min' + side].value = min;
        inputs['extra' + side].value = fees.toFixed(2);
      });
      complete = quotes.length === 2 && IDS.every(id => readField(id) !== null);
    } catch { /* it was cut off on the way */ }
    if (!complete) $('ticket').reset();
    $('whose').textContent = !complete ? 'The link was not complete. This is a made-up example.'
      : pasted ? 'From your message. Set the units you need.' : 'Sent to you as a link. Change what you like.';
    if (pasted) $('compare').scrollIntoView();
  }
  window.addEventListener('hashchange', () => {
    openLink();
    update();
  });
  openLink();
  update();
})();
