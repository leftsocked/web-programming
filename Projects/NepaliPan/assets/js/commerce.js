/* Demonstration authentication and checkout. No credentials or personal details are stored. */
/** Connect the demonstration login and registration forms. */
function initAuth() {
  // Find the account form and its controls.
  const form = document.querySelector('#auth-form');
  // Start in login mode.
  let register = false;
  const switcher = document.querySelector('#auth-switch');
  /** Update the form labels, required fields and visibility for the current account mode. */
  function refresh() {
    // Change the heading when switching account modes.
    document.querySelector('#auth-title').textContent = register ? 'Create account' : 'Login';
    // Show or hide registration-only fields.
    document.querySelector('#register-fields').hidden = !register;
    // Show or hide the password confirmation field.
    document.querySelector('#confirm-label').hidden = !register;
    // Require registration fields only while creating an account.
    document.querySelectorAll('[data-register]').forEach((el) => {
      el.required = register;
      el.disabled = !register;
    });
    form.querySelector('button').textContent = register ? 'Create account' : 'Login';
    switcher.textContent = register ? 'Back to login' : 'Create account';
    form.querySelector('[name=confirm]').setCustomValidity('');
  }
  // Switch between login and registration.
  switcher.onclick = () => {
    register = !register;
    refresh();
  };
  // Validate the demo form before continuing to the next page.
  form.onsubmit = (e) => {
    e.preventDefault();
    // Read the confirmation input for the password comparison.
    const confirm = form.elements.confirm;
    if (register && confirm.value !== form.elements.password.value) {
      confirm.setCustomValidity('Passwords must match.');
      confirm.reportValidity();
      return;
    }
    // Record the temporary demo login state.
    Store.login();
    // Return to checkout when login was requested from checkout.
    go(params.get('next') === 'checkout' ? 'checkout.html' : 'shop.html');
  };
  form.elements.confirm.oninput = () => form.elements.confirm.setCustomValidity('');
  refresh();
}
/** Check the demo session, display the order summary and handle confirmation. */
function initCheckout() {
  // Ask for a demo login before displaying checkout.
  if (!Store.logged()) {
    location.replace('login.html?next=checkout');
    return;
  }
  if (!Store.cart.length) {
    document.querySelector('#page-content').innerHTML =
      '<div class="empty"><h2>Your cart is empty.</h2><a class="primary" href="shop.html">Explore the shop</a></div>';
    return;
  }
  // Find the checkout form.
  const form = document.querySelector('#checkout-form');
  // Show a read-only summary of the cart.
  document.querySelector('#order-summary').innerHTML =
    cartRows({ editable: false }) + /* HTML */ `<p class="price">Total ${money(total())}</p>`;
  // Keep the payment label in sync with the selected radio button.
  form.onchange = () =>
    (document.querySelector('#payment-label').textContent = form.elements.payment.value);
  form.onsubmit = (e) => {
    e.preventDefault();
    // Create the demo reference and copy the non-personal order details.
    const order = {
      reference: 'NP-' + Date.now().toString(36).toUpperCase(),
      payment: form.elements.payment.value,
      rows: Store.cart.map((r) => ({ id: r.id, options: r.options, qty: r.qty })),
      total: total(),
    };
    // Only non-personal order summary data is retained for the confirmation page.
    // Keep the order summary available on the confirmation page.
    Store.write(sessionStorage, 'nepalipan_demo_order', order);
    // Empty the cart after recording the demo order.
    Store.clear();
    // Navigate to the confirmation page.
    go('confirmation.html');
  };
}
/** Display the saved demonstration order or a message when none exists. */
function renderConfirmation() {
  // Read the most recent demo order from this tab.
  const order = Store.read(sessionStorage, 'nepalipan_demo_order', null);
  const area = document.querySelector('#page-content');
  if (!order || !Array.isArray(order.rows)) {
    area.innerHTML = '<p>No demonstration order found.</p><a href="shop.html">Return to shop</a>';
    return;
  }
  area.innerHTML = /* HTML */ `<div class="confirmation">
    <p class="eyebrow">Demonstration order</p>
    <h1>Thank you.</h1>
    <p>Reference ${escapeHTML(order.reference)}</p>
    <p>This order has not been sent to a real store. No payment was taken.</p>
    <h2>Order summary</h2>
    ${order.rows
      .map((r) => {
        const p = productById(r.id);
        return p
          ? /* HTML */ `<p>
              ${escapeHTML(p.name)} × ${r.qty} · ${escapeHTML(Object.values(r.options).join(' / '))}
              · ${money(p.price * r.qty)}
            </p>`
          : '';
      })
      .join('')}
    <p>Payment · ${escapeHTML(order.payment)}</p>
    <strong>Total ${money(order.total)}</strong>
    <p><a class="primary" href="shop.html">Continue shopping</a></p>
  </div>`;
}
