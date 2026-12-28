/* Shared state. Only product IDs, options and quantities are persisted. */
// Keep cart and wishlist state together in a closure shared by every page.
const Store = (() => {
  /** Read a JSON value from the chosen browser storage, using the fallback when unavailable. */
  function read(storage, key, fallback) {
    try {
      // Turn the stored text back into a JavaScript value.
      const value = JSON.parse(storage.getItem(key));
      // Use the fallback when the stored value is absent.
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }
  /** Convert a value to JSON and save it under the supplied storage key. */
  function write(storage, key, value) {
    try {
      // Browser storage accepts strings, so serialize the value first.
      storage.setItem(key, JSON.stringify(value));
    } catch {
      /* Storage may be unavailable. */
    }
  }
  const array = (value) => (Array.isArray(value) ? value : []);
  // Restore only cart rows with a usable ID, quantity and options object.
  let cart = array(read(localStorage, 'nepalipan_cart', [])).filter(
    (x) =>
      x &&
      typeof x.id === 'string' &&
      Number.isInteger(x.qty) &&
      x.qty > 0 &&
      x.qty <= 99 &&
      x.options &&
      typeof x.options === 'object'
  );
  // Restore the list of saved product IDs.
  let wishlist = array(read(localStorage, 'nepalipan_wishlist', [])).filter(
    (x) => typeof x === 'string'
  );
  /** Persist both shopping lists and refresh the cart badge. */
  function save() {
    // Save the current cart in this browser.
    write(localStorage, 'nepalipan_cart', cart);
    // Save the current wishlist in this browser.
    write(localStorage, 'nepalipan_wishlist', wishlist);
    updateCount();
  }
  /** Show the sum of all cart quantities in the header. */
  function updateCount() {
    document
      .querySelectorAll('[data-cart-count]')
      .forEach((el) => (el.textContent = cart.reduce((n, x) => n + x.qty, 0)));
  }
  /** Create a consistent key from a product ID and its sorted options. */
  function key(id, options) {
    return JSON.stringify([id, Object.entries(options).sort(([a], [b]) => a.localeCompare(b))]);
  }
  return {
    get cart() {
      return cart;
    },
    get wishlist() {
      return wishlist;
    },
    updateCount,
    /** Add a product, merging rows with identical options and limiting quantity to 99. */
    add(id, options = {}, qty = 1) {
      // Identify rows with the same product and selected options.
      const k = key(id, options);
      // Find an existing matching row before adding another.
      const row = cart.find((x) => key(x.id, x.options) === k);
      if (row) row.qty = Math.min(99, row.qty + qty);
      else cart.push({ id, options, qty: Math.min(99, qty) });
      save();
    },
    /** Update a cart row by index, or remove it when the quantity is below one. */
    change(index, qty) {
      if (qty < 1) cart.splice(index, 1);
      else if (cart[index]) cart[index].qty = Math.min(99, qty);
      save();
    },
    /** Remove saved IDs that no longer exist in the loaded catalogue. */
    reconcile(ids) {
      // Use a Set for quick checks against the catalogue IDs.
      const valid = new Set(ids);
      // Keep cart rows whose products still exist.
      const nextCart = cart.filter((row) => valid.has(row.id));
      // Keep wishlist IDs whose products still exist.
      const nextWishlist = wishlist.filter((id) => valid.has(id));
      if (nextCart.length !== cart.length || nextWishlist.length !== wishlist.length) {
        cart = nextCart;
        wishlist = nextWishlist;
        save();
      }
    },
    /** Empty the cart after a demonstration order. */
    clear() {
      cart = [];
      save();
    },
    /** Add or remove a product ID from the wishlist. */
    toggle(id) {
      wishlist = wishlist.includes(id) ? wishlist.filter((x) => x !== id) : [...wishlist, id];
      save();
    },
    /** Return whether this tab has a demonstration login session. */
    logged() {
      return read(sessionStorage, 'nepalipan_demo_login', false) === true;
    },
    /** Remember the demonstration login for this tab. */
    login() {
      write(sessionStorage, 'nepalipan_demo_login', true);
    },
    read,
    write,
  };
})();
// Represent special characters as text when building HTML strings.
const escapeHTML = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
// Format numeric prices with the NPR currency label.
const money = (value) => 'NPR ' + Number(value).toLocaleString('en-US');
// Read query parameters such as the selected product ID.
const params = new URLSearchParams(location.search);
// Navigate to another relative page.
const go = (path) => {
  location.href = path;
};
// The AJAX response is assigned here when it arrives.
let catalog;
/** Find the catalogue product matching an ID. */
function productById(id) {
  return catalog?.products.find((p) => p.id === id);
}
/** Look up the display name for a category ID. */
function categoryName(id) {
  return catalog?.categories.find((c) => c.id === id)?.name || id;
}
/** Show a short status message, then hide it after a delay. */
function notify(message) {
  // Find the status message element.
  const el = document.querySelector('#notice');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  // Cancel the previous message timer before starting a new one.
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => (el.hidden = true), 2500);
}
// The same outline is used in both states. Only its fill changes.
/** Return the shared SVG outline used for both wishlist states. */
function heartIcon() {
  return '<svg class="wishlist-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.9a5.5 5.5 0 0 0-7.8 0L12 6l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.2 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
}
/** Build the HTML for one product card using its catalogue data. */
function productCard(p) {
  // Check whether this product is already saved.
  const saved = Store.wishlist.includes(p.id);
  return /* HTML */ `<article class="product-card">
    <div class="product-image">
      <a href="product.html?id=${encodeURIComponent(p.id)}"
        ><img loading="lazy" src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" /></a
      ><button
        class="heart"
        data-wish="${escapeHTML(p.id)}"
        aria-label="${saved ? 'Remove from' : 'Add to'} wishlist"
        aria-pressed="${saved}"
      >
        ${heartIcon()}
      </button>
    </div>
    <div class="product-meta">
      ${escapeHTML(categoryName(p.category))} · ${escapeHTML(p.region)}
    </div>
    <h3><a href="product.html?id=${encodeURIComponent(p.id)}">${escapeHTML(p.name)}</a></h3>
    <strong>${money(p.price)}</strong>
  </article>`;
}
/** Combine the HTML for a list of product cards. */
function cards(items) {
  return items.map(productCard).join('');
}
/** Build the shared header, footer and navigation and attach their event handlers. */
function initShell() {
  document.querySelector('#site-header').innerHTML = /* HTML */ `<div class="header-inner">
    <a class="wordmark" href="index.html">Nepaliपन</a>
    <div class="header-actions">
      <a class="cart-link" href="cart.html" aria-label="Shopping cart"
        ><svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 4h3l3 12h11l3-9H6M9 20h.01M18 20h.01" /></svg
        ><span>(<span data-cart-count>0</span>)</span></a
      ><button class="menu-toggle" aria-label="Open navigation" aria-expanded="false">
        <span></span><span></span><span></span>
      </button>
    </div>
  </div>`;
  document.querySelector('#site-footer').innerHTML = /* HTML */ `<div class="footer-content">
    <div class="footer-brand">
      <a class="wordmark" href="index.html">Nepaliपन</a>
      <p><b>Rooted in the Himalayas. Rooted in Nepal.</b></p>
      <p>
        A cultural lifestyle collection exploring the objects, textures and traditions of Nepal.
      </p>
    </div>
    <div>
      <h3>Shop</h3>
      <a href="shop.html">All products</a>
      <div id="footer-categories"></div>
    </div>
    <div>
      <h3>Information</h3>
      <a href="about.html">Our Story</a><a href="contact.html">Contact</a
      ><a href="wishlist.html">Wishlist</a><a href="cart.html">Cart</a
      ><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a
      ><a href="credits.html">Image credits</a>
    </div>
    <div>
      <h3>Contact</h3>
      <a href="contact.html">Contact form</a
      ><a href="https://www.instagram.com/" target="_blank" rel="noopener">Instagram ↗</a
      ><a href="https://www.facebook.com/" target="_blank" rel="noopener">Facebook ↗</a>
    </div>
  </div>`;
  // Find the dialog that will contain the navigation links.
  const menu = document.querySelector('#navigation');
  menu.innerHTML = /* HTML */ `<button class="menu-close" aria-label="Close navigation">
      Close ×
    </button>
    <nav aria-label="Main navigation">
      <a href="index.html">Home</a><a href="shop.html">Shop</a
      ><a href="index.html#categories">Categories</a><a href="about.html">Our Story</a
      ><a href="wishlist.html">Wishlist</a><a href="contact.html">Contact</a>
    </nav>`;
  // Find the hamburger button that opens the dialog.
  const toggle = document.querySelector('.menu-toggle');
  /** Close the navigation dialog and update the menu button state. */
  function close() {
    menu.close();
    toggle.setAttribute('aria-expanded', 'false');
  }
  /** Place the popup just below the menu button. */
  function positionMenu() {
    // Measure the button in viewport coordinates.
    const rect = toggle.getBoundingClientRect();
    menu.style.top = rect.bottom + 8 + 'px';
    menu.style.right = Math.max(12, window.innerWidth - rect.right) + 'px';
  }
  // Open the dialog and mark the menu button as expanded.
  toggle.onclick = () => {
    positionMenu();
    // Open the navigation dialog.
    menu.showModal();
    toggle.setAttribute('aria-expanded', 'true');
  };
  // Reposition the popup when the window changes size.
  window.addEventListener('resize', positionMenu);
  // Close the popup when the click lands outside its bounds.
  menu.addEventListener('click', (e) => {
    if (e.target !== menu) return;
    // Measure the dialog to detect clicks outside it.
    const r = menu.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      close();
  });
  menu.querySelector('button').onclick = close;
  // Restore keyboard focus when the dialog closes.
  menu.addEventListener('close', () => {
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus();
  });
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', close));
  // Set the initial cart badge from the stored quantities.
  Store.updateCount();
  // Handle wishlist buttons, including ones added after page load.
  document.addEventListener('click', (e) => {
    // Find the wishlist button even when its inner SVG was clicked.
    const b = e.target.closest('[data-wish]');
    if (!b) return;
    // Add or remove the product ID from the saved wishlist.
    Store.toggle(b.dataset.wish);
    // Check whether this product is already saved.
    const saved = Store.wishlist.includes(b.dataset.wish);
    document.querySelectorAll('[data-wish]').forEach((x) => {
      if (x.dataset.wish === b.dataset.wish) {
        if (!x.querySelector('.wishlist-heart')) x.innerHTML = heartIcon();
        x.setAttribute('aria-pressed', saved);
        x.setAttribute('aria-label', saved ? 'Remove from wishlist' : 'Add to wishlist');
      }
    });
    // Show feedback after the wishlist changes.
    notify(saved ? 'Saved to wishlist' : 'Removed from wishlist');
    if (document.body.dataset.page === 'wishlist') renderWishlist();
  });
}
/* jQuery AJAX demonstration: asynchronous JSON loading, success and failure states. */
/** Request the product JSON with jQuery and return a Promise for its result. */
function loadCatalog() {
  // Expose the asynchronous request as a Promise for the startup code.
  return new Promise((resolve, reject) => {
    // Request the local catalogue as JSON using jQuery.
    $.ajax({ url: 'data/products.json', dataType: 'json', cache: true })
      .done((data) => {
        if (!Array.isArray(data.products) || !Array.isArray(data.categories)) {
          reject(new Error('Invalid catalogue'));
          return;
        }
        // Make the loaded catalogue available to the page renderers.
        catalog = data;
        // Remove saved IDs that are no longer in the catalogue.
        Store.reconcile(data.products.map((p) => p.id));
        // jQuery DOM manipulation and delegated event handling are demonstrated here.
        // Insert the category links into the shared footer.
        $('#footer-categories').html(
          data.categories
            .map(
              (c) =>
                /* HTML */ `<a href="shop.html?category=${encodeURIComponent(c.id)}"
                  >${escapeHTML(c.name)}</a
                >`
            )
            .join('')
        );
        // Clear the loading message after the data arrives.
        $('.catalog-status').text('');
        // Announce that the catalogue is ready for any interested listeners.
        $(document).trigger('catalog:ready');
        // Allow the startup code to continue with the loaded data.
        resolve(data);
      })
      .fail(() => reject(new Error('Could not load the catalogue.')));
  });
}
