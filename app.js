const grid = document.querySelector('#stay-grid');
const plannerForm = document.querySelector('#planner-form');
const plannerResult = document.querySelector('#planner-result');
const hostDialog = document.querySelector('#host-dialog');
const hostForm = document.querySelector('#host-form');
const hostStatus = document.querySelector('#host-status');
const guideMessage = document.querySelector('#guide-message');
const money = value => `S/ ${Number(value).toLocaleString('es-PE', { maximumFractionDigits: 0 })}`;
let stays = [];
let currentGuests = 2;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function stayCard(stay, index) {
  const color = ['stay-terra', 'stay-sky', 'stay-gold', 'stay-night'][index % 4];
  const initial = escapeHtml(stay.title.trim().slice(0, 1).toUpperCase() || 'P');
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stay.lat},${stay.lng}`)}`;
  const whatsapp = String(stay.whatsapp || '').replace(/\D/g, '');
  const waLink = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hola, vi ${stay.title} en Candelaria Wasi y quisiera consultar disponibilidad para la Candelaria.`)}` : '';
  return `<article class="stay-card"><a class="stay-art ${color}" href="${directions}" target="_blank" rel="noopener" aria-label="Ver ${escapeHtml(stay.title)} en el mapa"><span class="art-sun">✳</span><span class="art-number">0${index + 1}</span><div class="art-hill"></div><span class="art-house">${initial}</span></a><div class="stay-card-body"><div class="stay-tags"><span class="stay-location">⌖ ${escapeHtml(stay.zone)}</span>${stay.sample ? '<span class="reference-tag">Referencia</span>' : '<span class="new-tag">Anfitrión local</span>'}</div><h3>${escapeHtml(stay.title)}</h3><p class="stay-address">${escapeHtml(stay.address)}</p><div class="stay-details"><span>♙ Hasta ${Number(stay.capacity)} personas</span><span>▦ ${Number(stay.bedrooms)} ${Number(stay.bedrooms) === 1 ? 'habitación' : 'habitaciones'}</span></div><div class="stay-card-bottom"><div><strong>${money(stay.price)}</strong><span> / noche</span></div>${waLink ? `<a class="stay-contact" href="${waLink}" target="_blank" rel="noopener">Consultar <span>↗</span></a>` : `<a class="stay-contact" href="${directions}" target="_blank" rel="noopener">Ver zona <span>↗</span></a>`}</div></div></article>`;
}

function renderStays(budget = null, nights = 3, guests = currentGuests) {
  if (!stays.length) {
    grid.innerHTML = '<div class="loading-card">Todavía no hay hospedajes. Sé el primero en ofrecer uno.</div>';
    return;
  }
  const relevant = stays.filter(stay => Number(stay.capacity) >= Math.min(guests, 2));
  const sorted = [...(relevant.length ? relevant : stays)];
  if (budget !== null) sorted.sort((a, b) => Math.abs(Number(a.price) * nights - budget) - Math.abs(Number(b.price) * nights - budget));
  grid.innerHTML = sorted.slice(0, 4).map(stayCard).join('');
}

async function loadStays() {
  try {
    const response = await fetch('/api/stays');
    if (!response.ok) throw new Error('No se pudo cargar la lista.');
    ({ stays } = await response.json());
    renderStays();
  } catch {
    grid.innerHTML = '<div class="loading-card loading-error">No pudimos conectar con los hospedajes. Comprueba que el servidor esté activo e intenta recargar.</div>';
  }
}

plannerForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = plannerForm.querySelector('button[type="submit"]');
  const previous = submit.innerHTML;
  submit.disabled = true;
  submit.querySelector('span').textContent = 'Calculando…';
  plannerResult.hidden = false;
  plannerResult.className = 'planner-result planner-pending';
  plannerResult.innerHTML = '<span class="result-icon">✳</span><p>Revisando el rango de precios de Puno…</p>';
  const budget = Number(document.querySelector('#budget').value);
  const nights = Number(document.querySelector('#nights').value);
  const guests = Number(document.querySelector('#guests').value);
  currentGuests = guests;
  try {
    const response = await fetch('/api/estimate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ budget, nights, guests }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No pudimos calcular ese presupuesto.');
    plannerResult.className = `planner-result verdict-${result.verdict}`;
    plannerResult.innerHTML = `<span class="result-icon">✳</span><div class="result-copy"><strong>${escapeHtml(result.eyebrow)}</strong><p>Tu presupuesto es <b>${escapeHtml(result.verdict)}</b>. ${escapeHtml(result.description)}</p><small>Referencia de ${Number(result.sampleCount)} hospedajes · viaje de ${Number(result.nights)} noches</small></div><span class="result-price">${money(result.reference)}<small>referencia total</small></span>`;
    renderStays(budget, nights, guests);
    document.querySelector('#hospedajes').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    plannerResult.className = 'planner-result verdict-error';
    plannerResult.innerHTML = `<span class="result-icon">!</span><div class="result-copy"><strong>No pudimos revisar tu presupuesto.</strong><p>${escapeHtml(error.message)}</p></div>`;
  } finally {
    submit.disabled = false;
    submit.innerHTML = previous;
  }
});

document.querySelectorAll('[data-open-host]').forEach(button => button.addEventListener('click', () => {
  hostStatus.textContent = '';
  hostDialog.showModal();
}));
document.querySelector('[data-close-host]').addEventListener('click', () => hostDialog.close());
hostDialog.addEventListener('click', event => { if (event.target === hostDialog) hostDialog.close(); });

hostForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = hostForm.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = 'Publicando…';
  hostStatus.textContent = '';
  const formData = new FormData(hostForm);
  const payload = Object.fromEntries(formData.entries());
  try {
    const response = await fetch('/api/stays', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No se pudo publicar el hospedaje.');
    stays.push(result.stay);
    hostForm.reset();
    hostStatus.className = 'form-status form-success';
    hostStatus.textContent = '¡Tu hospedaje ya está en la lista! Gracias por recibir viajeros.';
    renderStays();
    document.querySelector('#hospedajes').scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => hostDialog.close(), 1500);
  } catch (error) {
    hostStatus.className = 'form-status form-error';
    hostStatus.textContent = error.message;
  } finally {
    button.disabled = false;
    button.innerHTML = 'Publicar hospedaje <b>↗</b>';
  }
});

const guideTips = {
  budget: 'Un tip de amiga: divide tu presupuesto entre noches y viajeros. Te va a resultar más fácil ver si te alcanza para una habitación compartida o una más amplia. ¡Prueba el buscador de arriba! ✨',
  neighborhood: 'El Centro histórico queda cerca de la Plaza de Armas y la Basílica. Bellavista y Salcedo pueden darte más tranquilidad; mira el mapa y compara la distancia antes de reservar. 🗺️',
  prepare: 'En febrero Puno tiene altura, días de sol y noches frías. Lleva protector solar, agua, capas de abrigo y zapatos cómodos para ver los conjuntos bailar. ¡Nos vemos en la fiesta! 💃',
};
document.querySelectorAll('[data-tip]').forEach(button => button.addEventListener('click', () => {
  guideMessage.classList.remove('message-arrive');
  void guideMessage.offsetWidth;
  guideMessage.textContent = guideTips[button.dataset.tip];
  guideMessage.classList.add('message-arrive');
}));

loadStays();
