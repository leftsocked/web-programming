/** Render the category, featured-product and regional sections. */
function renderHome() {
  // Find the homepage container for category cards.
  const cats = document.querySelector('#category-grid');
  cats.innerHTML = catalog.categories
    .map(
      (c, i) =>
        /* HTML */ `<article class="category-card">
          <a
            class="category-image-link"
            aria-label="Explore ${escapeHTML(c.name)}"
            href="shop.html?category=${encodeURIComponent(c.id)}"
            ><img
              loading="lazy"
              src="${escapeHTML(c.image)}"
              alt="${escapeHTML(c.name)} collection image"
          /></a>
          <div class="card-heading"><h3>${escapeHTML(c.name)}</h3></div>
          <p>${escapeHTML(c.description)}</p>
        </article>`
    )
    .join('');
  // Render at most four products marked as featured.
  document.querySelector('#featured-grid').innerHTML = cards(
    catalog.products.filter((p) => p.featured).slice(0, 4)
  );
  // Build the three regional discovery cards.
  document.querySelector('#region-grid').innerHTML = ['Himalayan', 'Hill', 'Terai']
    .map(
      (r, i) =>
        /* HTML */ `<article class="region-card">
          <img
            class="region-image"
            src="assets/images/${['photo-mountains.jpg', 'paper-making.jpg', 'photo-terai.jpg'][i]}"
            alt="${['Annapurna mountain landscape', 'Lokta paper production', 'Terai landscape'][i]}"
            loading="lazy"
          />
          <h3>${r} Regions</h3>
          <p>
            ${['Explore textile studies inspired by mountain landscapes.', 'Discover paper, textiles and objects in the hill collection.', 'Browse craft studies inspired by the plains of Nepal.'][i]}
          </p>
          <a class="text-link" href="shop.html?region=${r}">Explore region ↗</a>
        </article>`
    )
    .join('');
}
/** Build the filter controls and show the matching catalogue products. */
function renderShop() {
  // Find the category dropdown.
  const category = document.querySelector('#category-filter');
  // Find the region dropdown.
  const region = document.querySelector('#region-filter');
  category.innerHTML += catalog.categories
    .map((c) => /* HTML */ `<option value="${escapeHTML(c.id)}">${escapeHTML(c.name)}</option>`)
    .join('');
  region.innerHTML += [...new Set(catalog.products.map((p) => p.region))]
    .map((r) => /* HTML */ `<option>${escapeHTML(r)}</option>`)
    .join('');
  // Apply the category from the URL when present.
  category.value = params.get('category') || '';
  // Apply the region from the URL when present.
  region.value = params.get('region') || '';
  const search = document.querySelector('#search');
  const sort = document.querySelector('#sort');
  const edition = document.querySelector('#edition');
  /** Apply the current filters and sort order, then redraw the product grid. */
  function refresh() {
    // Keep products that match all active filters.
    let list = catalog.products.filter(
      (p) =>
        (!category.value || p.category === category.value) &&
        (!region.value || p.region === region.value) &&
        (!edition.value || p[edition.value]) &&
        (p.name + ' ' + p.description + ' ' + categoryName(p.category))
          .toLowerCase()
          .includes(search.value.trim().toLowerCase())
    );
    // Sort matching prices from low to high.
    if (sort.value === 'low') list.sort((a, b) => a.price - b.price);
    // Sort matching prices from high to low.
    if (sort.value === 'high') list.sort((a, b) => b.price - a.price);
    // Update the visible number of matching products.
    document.querySelector('#result-count').textContent = list.length + ' products';
    // jQuery rendering and delegated filter event handling for the assignment.
    // Replace the grid using jQuery, including the empty state.
    $('#shop-grid').html(
      list.length
        ? cards(list)
        : '<p class="empty">No products match. Try changing your filters.</p>'
    );
  }
  // Delegate input and change events to the filter form.
  $('#shop-filters').on('input', 'input', refresh).on('change', 'select', refresh);
  document.querySelector('#reset-filters').onclick = () => {
    document.querySelector('#shop-filters').reset();
    refresh();
  };
  refresh();
}
/** Read the product ID from the URL and render its gallery and purchase form. */
function renderProduct() {
  // Read the product ID from the URL.
  const p = productById(params.get('id'));
  const area = document.querySelector('#page-content');
  if (!p) {
    area.innerHTML = '<h1>Product not found</h1><a href="shop.html">Return to shop</a>';
    return;
  }
  // Convert option names and choices into pairs for the form.
  const opts = Object.entries(p.options || {});
  area.innerHTML = /* HTML */ `<div class="product-layout">
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="index.html">Home</a><a href="shop.html">Shop</a
      ><a href="shop.html?category=${encodeURIComponent(p.category)}"
        >${escapeHTML(categoryName(p.category))}</a
      ><span aria-current="page">${escapeHTML(p.name)}</span>
    </nav>
    <div class="gallery">
      <img id="main-product-image" src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" />
      <div class="thumbs">
        ${p.images.map((src, i) => /* HTML */ `<button data-gallery="${escapeHTML(src)}" aria-label="View image ${i + 1}"><img src="${escapeHTML(src)}" alt="" /></button>`).join('')}
      </div>
    </div>
    <div class="product-info">
      <p class="eyebrow">${escapeHTML(categoryName(p.category))} / ${escapeHTML(p.region)}</p>
      <h1>${escapeHTML(p.name)}</h1>
      <p class="price">${money(p.price)}</p>
      <p>${escapeHTML(p.description)}</p>
      <form id="product-form">
        ${opts
          .map(
            ([name, values]) =>
              /* HTML */ `<label
                >${escapeHTML(name)}<select required name="${escapeHTML(name)}">
                  <option value="">Choose ${escapeHTML(name)}</option>
                  ${values.map((v) => /* HTML */ `<option>${escapeHTML(v)}</option>`).join('')}
                </select></label
              >`
          )
          .join('')}<label
          >Quantity<input
            name="quantity"
            type="number"
            min="1"
            max="99"
            value="1"
            required /></label
        ><button class="primary">Add to cart</button>
      </form>
      <button
        class="secondary"
        data-wish="${escapeHTML(p.id)}"
        aria-label="Toggle wishlist"
        aria-pressed="${Store.wishlist.includes(p.id)}"
      >
        ${heartIcon()}
      </button>
      <details>
        <summary>Specifications</summary>
        <dl>
          ${Object.entries(p.specifications)
            .map(
              ([k, v]) =>
                /* HTML */ `<dt>${escapeHTML(k)}</dt>
                  <dd>${escapeHTML(v)}</dd>`
            )
            .join('')}
        </dl>
      </details>
    </div>
  </div>`;
  area
    .querySelectorAll('[data-gallery]')
    .forEach(
      (b) => (b.onclick = () => (area.querySelector('#main-product-image').src = b.dataset.gallery))
    );
  // Collect the selected options and quantity when the form is submitted.
  area.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    // Collect the values entered in the product form.
    const data = new FormData(e.target);
    // Build the selected option values for this cart entry.
    const options = Object.fromEntries(opts.map(([name]) => [name, data.get(name)]));
    // Save the product, its options and quantity.
    Store.add(p.id, options, Number(data.get('quantity')));
    notify('Added to cart');
  };
}
/** Show saved products, or an empty state when none are saved. */
function renderWishlist() {
  // Find catalogue products whose IDs are in the wishlist.
  const list = catalog.products.filter((p) => Store.wishlist.includes(p.id));
  document.querySelector('#page-content').innerHTML = list.length
    ? /* HTML */ `<div class="product-grid">
        ${list
          .map(
            (p) =>
              /* HTML */ `<div class="wishlist-item">
                ${productCard(p)}
                <div class="wish-action">
                  ${Object.keys(p.options).length ? /* HTML */ `<a class="text-link" href="product.html?id=${encodeURIComponent(p.id)}">Choose options ↗</a>` : /* HTML */ `<button class="secondary" data-wish-cart="${escapeHTML(p.id)}">Add to cart</button>`}
                </div>
              </div>`
          )
          .join('')}
      </div>`
    : '<div class="empty"><h2>Your wishlist is empty.</h2><p>Save pieces you love while exploring the collection.</p><a class="primary" href="shop.html">Explore the shop</a></div>';
}
// Handle direct cart additions from saved products without options.
document.addEventListener('click', (e) => {
  // Find a direct add-to-cart button inside the wishlist.
  const button = e.target.closest('[data-wish-cart]');
  if (button) {
    Store.add(button.dataset.wishCart);
    notify('Added to cart');
  }
});
/** Build cart-row HTML; set editable to false for a read-only checkout summary. */
// The same row renderer serves the editable cart and read-only checkout.
function cartRows({ editable = true } = {}) {
  // Build one row for each stored cart entry.
  return Store.cart
    .map((row, index) => {
      const p = productById(row.id);
      if (!p) return '';
      return /* HTML */ `<div class="cart-row">
        <a href="product.html?id=${encodeURIComponent(p.id)}"
          ><img src="${escapeHTML(p.image)}" alt=""
        /></a>
        <div>
          <h3><a href="product.html?id=${encodeURIComponent(p.id)}">${escapeHTML(p.name)}</a></h3>
          <p>${escapeHTML(Object.values(row.options).join(' / '))}</p>
          <span>${money(p.price)} each</span>
        </div>
        ${
          editable
            ? /* HTML */ `<div>
                <label
                  >Quantity
                  <input
                    data-quantity="${index}"
                    type="number"
                    min="1"
                    max="99"
                    value="${row.qty}"
                  />
                </label>
                <button class="text-link" data-remove="${index}">Remove</button>
              </div>`
            : ''
        }
        <strong>${money(p.price * row.qty)}</strong>
      </div>`;
    })
    .join('');
}
/** Calculate the sum of each product price multiplied by its quantity. */
function total() {
  // Build one row for each stored cart entry.
  return Store.cart.reduce((sum, row) => sum + (productById(row.id)?.price || 0) * row.qty, 0);
}
/** Show cart rows and totals, and connect quantity and remove controls. */
function renderCart() {
  const area = document.querySelector('#page-content');
  // Create the cart markup before choosing the populated or empty view.
  const rows = cartRows();
  area.innerHTML = rows
    ? `${rows}<div class="summary"><p>Subtotal <strong>${money(total())}</strong></p><p>Total <strong>${money(total())}</strong></p><a class="primary" href="checkout.html">Checkout</a> <a class="text-link" href="shop.html">Continue shopping</a></div>`
    : '<div class="empty"><h2>Your cart is empty.</h2><a class="primary" href="shop.html">Explore the shop</a></div>';
  area.querySelectorAll('[data-quantity]').forEach(
    (el) =>
      (el.onchange = () => {
        // Convert the quantity input text to a number.
        const n = Number(el.value);
        if (Number.isInteger(n) && n >= 1 && n <= 99) Store.change(Number(el.dataset.quantity), n);
        renderCart();
      })
  );
  area.querySelectorAll('[data-remove]').forEach(
    (el) =>
      (el.onclick = () => {
        Store.change(Number(el.dataset.remove), 0);
        renderCart();
      })
  );
}
