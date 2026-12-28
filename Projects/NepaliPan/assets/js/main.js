document.addEventListener('DOMContentLoaded', () => {
  // Build the shared navigation and footer first.
  initShell();
  // Read the page name from the body attribute.
  const page = document.body.dataset.page;
  if (page === 'login') initAuth();
  if (page === 'contact') {
    // Handle the contact form locally for the demonstration.
    document.querySelector('#contact-form').onsubmit = (e) => {
      e.preventDefault();
      e.target.reset();
      document.querySelector('#contact-status').textContent =
        'Demo complete. Your message was not sent.';
    };
  }

  
  // Wait for the catalogue before rendering data-driven pages.
  loadCatalog()
    .then(() => {
      (
        ({
          home: renderHome,
          shop: renderShop,
          product: renderProduct,
          wishlist: renderWishlist,
          cart: renderCart,
          checkout: initCheckout,
          confirmation: renderConfirmation,
        })[page] || (() => {})
      )();
    })
    .catch(() => {
      document
        .querySelectorAll('.catalog-status')
        .forEach(
          (el) => (el.textContent = 'The catalogue could not be loaded. Please refresh the page.')
        );
      // Find the page content area for an error message.
      const area = document.querySelector('#page-content');
      if (area && ['product', 'wishlist', 'cart', 'checkout', 'confirmation'].includes(page))
        area.innerHTML = '<p>Unable to load the catalogue. Please refresh.</p>';
    });
});
