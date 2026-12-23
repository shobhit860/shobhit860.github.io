'use strict';

const $ = (selector, scope=document) => scope.querySelector(selector);
const $$ = (selector, scope=document) => Array.from(scope.querySelectorAll(selector));
const root = document.documentElement;
const themeButton = $('.theme');
function updateTheme() {
  const isDark = root.dataset.theme === 'dark';
  const action = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  themeButton.title = action;
  themeButton.setAttribute('aria-label', action);
  $('meta[name=theme-color]').content = isDark ? '#171816' : '#faf9f6';
}
updateTheme();
themeButton.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('sg-theme', next); } catch {}
  updateTheme();
});

const menuButton = $('.menu');
const nav = $('nav');
const links = $$('nav a');
const sections = links.map(link => $(link.hash));
function toggleMenu(open) {
  nav.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  $('use',menuButton).setAttribute('href', open ? '#close' : '#menu');
}
menuButton.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
document.addEventListener('click', e => {
  if (nav.classList.contains('open') && !menuButton.contains(e.target)) toggleMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menuButton.focus();
  }
});
document.addEventListener('focusin', e => {
  if (nav.classList.contains('open') && !nav.contains(e.target) && !menuButton.contains(e.target)) toggleMenu(false);
});
menuButton.addEventListener('keydown', e => {
  if (e.key === 'Tab' && !e.shiftKey && nav.classList.contains('open')) {
    e.preventDefault();
    links[0].focus();
  }
});
matchMedia('(max-width:760px)').addEventListener('change', () => toggleMenu(false));
let activeIndex = 0;
function currentSection() {
  const activation = Math.min(230, innerHeight * .33);
  let index = sections.reduce((last, node, i) => node.getBoundingClientRect().top <= activation ? i : last, 0);
  if (scrollY + innerHeight >= root.scrollHeight - 3) index = sections.length - 1;
  if (index === activeIndex) return;
  links[activeIndex].removeAttribute('aria-current');
  links[index].setAttribute('aria-current','location');
  activeIndex = index;
}
window.addEventListener('scroll', currentSection, {passive:true});
window.addEventListener('resize', currentSection);
window.addEventListener('load',currentSection);
currentSection();

const copyButton = $('.copy-email');
let clearMessage;
copyButton.addEventListener('click', async () => {
  const email = $('.email');
  const result = $('.copy-result');
  clearTimeout(clearMessage);
  try {
    await navigator.clipboard.writeText(email.textContent);
    result.textContent = 'Email copied';
    $('use',copyButton).setAttribute('href','#check');
  } catch {
    const range = document.createRange();
    range.selectNodeContents(email);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    result.textContent = 'Email selected for copying';
  }
  clearMessage = setTimeout(() => {
    result.textContent = '';
    $('use',copyButton).setAttribute('href','#copy');
  }, 2600);
});

$$('[data-open]').forEach(opener => opener.addEventListener('click', () => {
  const dialog = document.getElementById(opener.dataset.open);
  dialog.showModal();
  dialog.scrollTop = 0;
}));
$$('dialog').forEach(dialog => {
  $('[data-close]',dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close();
  });
});

// A browser-only recreation of the Folio Press cart, using the original catalog.
const prints = [
  ['dusk','Dusk in Jaipur',1299], ['tide','Blue Hour',999],
  ['fig','Fig Study',1199], ['orbit','Soft Orbit',899],
  ['valley','Nilgiri Mist',1499], ['bloom','Poppy Field',1099]
];
const quantities = prints.map(() => 0);
const rupees = amount => '₹' + amount.toLocaleString('en-IN');
const total = () => quantities.reduce((sum,qty,i) => sum + qty * prints[i][2], 0);
const catalog = $('#catalog');
prints.forEach(([file,title,price], index) => {
  const item = document.createElement('article');
  item.className = 'product';
  item.innerHTML = `<img loading="lazy" src="${file}.webp" alt="">
    <h3>${title}</h3><p>${rupees(price)}</p>
    <div class="stepper"><button aria-label="Remove one ${title}" data-delta="-1">−</button>
    <output aria-label="${title} quantity">0</output>
    <button aria-label="Add one ${title}" data-delta="1">+</button></div>`;
  item.addEventListener('click', e => {
    const button = e.target.closest('[data-delta]');
    if (!button) return;
    quantities[index] += Number(button.dataset.delta);
    renderCart();
  });
  catalog.appendChild(item);
});
function renderCart() {
  $$('.product',catalog).forEach((item,i) => {
    $('output',item).value = quantities[i];
    $('button:first-child',item).disabled = quantities[i] === 0;
    $('button:last-child',item).disabled = quantities[i] === 99;
  });
  const count = quantities.reduce((a,b) => a + b, 0);
  $('#item-count').textContent = count + (count === 1 ? ' print' : ' prints');
  $('#subtotal').textContent = rupees(total());
  $('#checkout').disabled = count === 0;
}
renderCart();
$('#checkout').addEventListener('click', () => {
  if (!total()) return;
  const lines = $('#order-lines');
  lines.replaceChildren();
  function addLine(name,price) {
    const row = document.createElement('p');
    const amount = document.createElement('span');
    amount.textContent = rupees(price);
    row.append(name,amount);
    lines.appendChild(row);
  }
  prints.forEach(([,title,price],i) => {
    if (quantities[i]) addLine(quantities[i] + ' × ' + title, quantities[i]*price);
  });
  addLine('Total',total());
  quantities.fill(0);
  renderCart();
  $('.cart-demo').hidden = true;
  $('.receipt').hidden = false;
  $('#store').scrollTop = 0;
  $('#receipt-title').focus();
});
$('#again').addEventListener('click', () => {
  $('.receipt').hidden = true;
  $('.cart-demo').hidden = false;
  $('#store').scrollTop = 0;
  $('#catalog button:not(:disabled)').focus();
});

// Simulated REST routes. Changes live only in this page's memory.
const form = $('#request');
const controls = form.elements;
const method = $('#method');
let records, nextId;
const recordById = () => records.find(item => item.id === Number(controls.artId.value));
function fillPayload(record) {
  controls.artTitle.value = record?.title ?? '';
  controls.artist.value = record?.artist ?? '';
  controls.year.value = record?.year ?? '';
}
function updateRequest() {
  const op = method.value;
  const hasId = ['GET','PUT','DELETE'].includes(op);
  const hasBody = ['POST','PUT'].includes(op);
  $('#id-field').hidden = controls.artId.disabled = !hasId;
  $('.payload').hidden = !hasBody;
  $$('.payload input').forEach(input => {input.disabled = !hasBody;});
  if (op === 'PUT') fillPayload(recordById());
  if (op === 'POST') fillPayload({title:'Poppy Field',artist:'Sample artist',year:2026});
  $('#endpoint').textContent = (op === 'LIST' ? 'GET' : op) + ' /api/artPieces' + (hasId ? '/' + controls.artId.value : '');
}
function respond(status,body) {
  $('#response-status').textContent = status;
  $('#response-status').classList.toggle('missing',status.startsWith('4'));
  $('#response-body').textContent = typeof body === 'string' ? body : JSON.stringify(body,null,2);
  $('#response-body').scrollTop = 0;
}
function seed() {
  records = ['Dusk in Jaipur','Blue Hour'].map((title,i) => ({id:i+1,title,artist:'Sample artist',year:2026}));
  nextId = records.length + 1;
  method.value = 'GET';
  controls.artId.value = '1';
  updateRequest();
  respond('200 OK',records[0]);
}
seed();
method.addEventListener('change',updateRequest);
controls.artId.addEventListener('input',updateRequest);
$('#reset-records').addEventListener('click',seed);
form.addEventListener('submit', e => {
  e.preventDefault();
  const op = method.value;
  const item = recordById();
  const body = {title:controls.artTitle.value.trim(),artist:controls.artist.value.trim(),year:Number(controls.year.value)};
  if (op === 'LIST') return respond('200 OK',records);
  if (['POST','PUT'].includes(op) && (!body.title || !body.artist)) return respond('400 Bad Request','Enter a title and an artist.');
  if (op === 'POST') {
    const record = {id:nextId++,...body};
    records.push(record);
    controls.artId.value = record.id;
    return respond('201 Created',record);
  }
  if (op === 'DELETE') {
    records = records.filter(art => art !== item);
    return respond('204 No Content','');
  }
  if (!item) return respond('404 Not Found','Art piece not found');
  if (op === 'PUT') Object.assign(item,body);
  respond('200 OK',item);
});
