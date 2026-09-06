let addHighlightBtn = document.getElementById('addHighlightBtn');
let highlightList = document.querySelector('.highlightList');
let highlightDiv = document.querySelectorAll('.highlightDiv')[0];

if (addHighlightBtn && highlightList && highlightDiv) {
  addHighlightBtn.addEventListener('click', function(){
    let newHighlight = highlightDiv.cloneNode(true);
    let input = newHighlight.getElementsByTagName('input')[0];
    input.value = '';
    highlightList.appendChild(newHighlight);
  });
}

const wishlistKey = 'rathoreWishlist';
const recentKey = 'rathoreRecentlyViewed';

function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch (error) {
    return [];
  }
}

function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function formatPrice(value) {
  const price = Number(value || 0);
  return price ? `Rs. ${price.toLocaleString('en-IN')}` : 'Price on request';
}

function productFromCard(card) {
  const image = card.querySelector('img');
  return {
    id: card.getAttribute('href'),
    name: card.dataset.name || image?.alt || '',
    category: card.dataset.category || '',
    fabric: card.dataset.fabric || '',
    price: Number(card.dataset.price || 0),
    image: image?.getAttribute('src') || ''
  };
}

function updateWishlistCount() {
  const count = document.getElementById('wishlistCount');
  if (count) count.textContent = readStorage(wishlistKey).length;
}

function renderCardActions(card) {
  if (card.querySelector('.product-card-actions')) return;

  const product = productFromCard(card);
  const actions = document.createElement('div');
  actions.className = 'product-card-actions';
  actions.innerHTML = `
    <button type="button" class="product-action quick-view-btn" aria-label="Quick view ${product.name}">
      <i class="bi bi-eye"></i>
    </button>
    <button type="button" class="product-action wishlist-btn" aria-label="Add ${product.name} to wishlist">
      <i class="bi bi-heart"></i>
    </button>
  `;

  const imageBox = card.querySelector('.category__img');
  if (imageBox) imageBox.appendChild(actions);
}

function syncWishlistButtons() {
  const wishlist = readStorage(wishlistKey);
  document.querySelectorAll('.wishlist-btn').forEach((button) => {
    const card = button.closest('.product-card');
    const product = productFromCard(card);
    const active = wishlist.some((item) => item.id === product.id);
    button.classList.toggle('is-active', active);
    button.innerHTML = `<i class="bi ${active ? 'bi-heart-fill' : 'bi-heart'}"></i>`;
  });
  updateWishlistCount();
}

function toggleWishlist(card) {
  const product = productFromCard(card);
  const wishlist = readStorage(wishlistKey);
  const exists = wishlist.some((item) => item.id === product.id);
  const next = exists ? wishlist.filter((item) => item.id !== product.id) : [product, ...wishlist].slice(0, 40);
  writeStorage(wishlistKey, next);
  syncWishlistButtons();
}

function rememberProduct(product) {
  if (!product.id || !product.name) return;
  const recent = readStorage(recentKey).filter((item) => item.id !== product.id);
  writeStorage(recentKey, [product, ...recent].slice(0, 8));
}

function openQuickView(card) {
  const product = productFromCard(card);
  const modalEl = document.getElementById('quickViewModal');
  if (!modalEl || !window.bootstrap) return;

  document.getElementById('quickViewImage').src = product.image;
  document.getElementById('quickViewImage').alt = product.name;
  document.getElementById('quickViewCategory').textContent = product.category;
  document.getElementById('quickViewTitle').textContent = product.name;
  document.getElementById('quickViewFabric').textContent = product.fabric;
  document.getElementById('quickViewPrice').textContent = formatPrice(product.price);
  document.getElementById('quickViewLink').href = product.id;
  document.getElementById('quickViewWhatsapp').href = `https://wa.me/918224994958?text=${encodeURIComponent(`Hello, I want to know more about ${product.name}.`)}`;

  rememberProduct(product);

  new bootstrap.Modal(modalEl).show();
}

function renderRecentlyViewed() {
  const main = document.querySelector('.site-main');
  if (!main) return;

  const current = document.getElementById('currentProduct');
  if (current) {
    rememberProduct({
      id: current.dataset.id,
      name: current.dataset.name,
      category: current.dataset.category,
      fabric: current.dataset.fabric,
      price: Number(current.dataset.price || 0),
      image: current.dataset.image
    });
  }

  const recent = readStorage(recentKey).filter((item) => !current || item.id !== current.dataset.id).slice(0, 5);
  if (recent.length === 0 || document.querySelector('.recently-viewed')) return;

  const section = document.createElement('section');
  section.className = 'recently-viewed py-4';
  section.innerHTML = `
    <div class="d-flex align-items-center mb-3">
      <h2>Recently Viewed</h2>
    </div>
    <div class="recent-strip">
      ${recent.map((item) => `
        <a href="${item.id}" class="recent-card">
          <img src="${item.image}" alt="${item.name}">
          <span>${item.name}</span>
          <strong>${formatPrice(item.price)}</strong>
        </a>
      `).join('')}
    </div>
  `;

  main.appendChild(section);
}

function setupProductCards() {
  document.querySelectorAll('.product-card').forEach((card) => {
    renderCardActions(card);
    card.addEventListener('click', (event) => {
      const action = event.target.closest('.product-action');
      if (!action) {
        rememberProduct(productFromCard(card));
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (action.classList.contains('quick-view-btn')) openQuickView(card);
      if (action.classList.contains('wishlist-btn')) toggleWishlist(card);
    });
  });
  syncWishlistButtons();
}

function setupProductDiscovery() {
  const grid = document.getElementById('productGrid');
  if (!grid) return;

  const search = document.getElementById('productSearch');
  const category = document.getElementById('categoryFilter');
  const sort = document.getElementById('sortProducts');
  const empty = document.getElementById('emptyProducts');
  const wishlistToggle = document.getElementById('wishlistToggle');
  const cards = Array.from(grid.querySelectorAll('.product-card'));
  let wishlistOnly = false;

  function applyDiscovery() {
    const term = (search?.value || '').toLowerCase().trim();
    const activeCategory = category?.value || '';
    const wishlist = readStorage(wishlistKey);
    const wishlistIds = new Set(wishlist.map((item) => item.id));
    let visibleCount = 0;

    cards.forEach((card) => {
      const product = productFromCard(card);
      const text = `${product.name} ${product.category} ${product.fabric}`.toLowerCase();
      const visible = (!term || text.includes(term))
        && (!activeCategory || product.category === activeCategory)
        && (!wishlistOnly || wishlistIds.has(product.id));
      card.classList.toggle('d-none', !visible);
      if (visible) visibleCount += 1;
    });

    const sortedCards = [...cards].sort((a, b) => {
      if (sort?.value === 'price-low') return Number(a.dataset.price || 0) - Number(b.dataset.price || 0);
      if (sort?.value === 'price-high') return Number(b.dataset.price || 0) - Number(a.dataset.price || 0);
      if (sort?.value === 'name') return (a.dataset.name || '').localeCompare(b.dataset.name || '');
      return 0;
    });
    sortedCards.forEach((card) => grid.appendChild(card));

    if (empty) empty.classList.toggle('d-none', visibleCount !== 0);
  }

  [search, category, sort].forEach((control) => control?.addEventListener('input', applyDiscovery));
  wishlistToggle?.addEventListener('click', () => {
    wishlistOnly = !wishlistOnly;
    wishlistToggle.classList.toggle('is-active', wishlistOnly);
    applyDiscovery();
  });

  applyDiscovery();
}

setupProductCards();
setupProductDiscovery();
renderRecentlyViewed();
