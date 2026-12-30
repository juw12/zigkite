const el = id => document.getElementById(id);
const form = el('inquiry');
const address = 'juwpegatron@gmail.com';

form.oninput = event => event.target.setCustomValidity('');

form.onsubmit = event => {
  event.preventDefault();
  const brand = el('brand');
  const product = el('product');
  if (!brand.value.trim()) brand.setCustomValidity('Enter your brand name.');
  if (!product.value.trim()) product.setCustomValidity('Tell me what you are having made.');
  if (!form.reportValidity()) return;

  const lines = [
    'Hi Juwen,',
    '',
    'I would like to join the Zigkite founding pilot.',
    '',
    'Brand: ' + brand.value.trim(),
    'Having made: ' + product.value.trim(),
  ];
  const timing = el('timing').value;
  if (timing) lines.push('Next order: ' + timing);
  const quotes = el('quotes').value.trim();
  if (quotes) lines.push('Where we are now: ' + quotes);
  lines.push('', 'Please send me the next steps.');

  el('body').textContent = lines.join('\n');
  el('send').href = 'mailto:' + address
    + '?subject=' + encodeURIComponent('Zigkite founding pilot: ' + brand.value.trim())
    + '&body=' + encodeURIComponent(lines.join('\r\n'));
  el('notice').textContent = '';
  form.hidden = true;
  el('draft').hidden = false;
  el('ready').focus();
  el('draft').scrollIntoView({ block: 'nearest' });
};

el('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(el('body').textContent);
    el('notice').textContent = 'Copied. Paste it into an email to ' + address + '.';
  } catch {
    window.getSelection().selectAllChildren(el('body'));
    el('notice').textContent = 'Text selected. Use Copy on your device.';
  }
};

el('edit').onclick = () => {
  el('draft').hidden = true;
  form.hidden = false;
  el('brand').focus();
};
