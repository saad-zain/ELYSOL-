const cart = [];

const cartCountEl = document.getElementById("cartCount");
const cartItemsEl = document.getElementById("cartItems");
const cartTotalEl = document.getElementById("cartTotal");
const cartDrawerEl = document.getElementById("cartDrawer");
const cartBackdropEl = document.getElementById("cartBackdrop");
const openCartBtn = document.getElementById("openCartBtn");
const closeCartBtn = document.getElementById("closeCartBtn");
const clearCartBtn = document.getElementById("clearCartBtn");
const yearEl = document.getElementById("year");

if (yearEl) {
  yearEl.textContent = String(new Date().getFullYear());
}

function renderCart() {
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  if (cartCountEl) cartCountEl.textContent = String(totalQty);
  if (cartTotalEl) cartTotalEl.textContent = `${totalPrice} ر.س`;

  if (!cartItemsEl) return;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = '<p class="cart-empty">السلة فارغة حالياً.</p>';
    return;
  }

  cartItemsEl.innerHTML = cart
    .map(
      (item) => `
      <div class="cart-item">
        <div>
          <strong>${item.name}</strong>
          <div class="cart-item-meta">الكمية: ${item.qty} × ${item.price} ر.س</div>
        </div>
        <strong>${item.qty * item.price} ر.س</strong>
      </div>
    `
    )
    .join("");
}

function setCartOpen(isOpen) {
  if (!cartDrawerEl || !cartBackdropEl) return;
  cartDrawerEl.classList.toggle("open", isOpen);
  cartBackdropEl.classList.toggle("open", isOpen);
  cartDrawerEl.setAttribute("aria-hidden", String(!isOpen));
}

document.querySelectorAll(".add-to-cart").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.id;
    const name = btn.dataset.name;
    const price = Number(btn.dataset.price || 0);

    const existing = cart.find((item) => item.id === id);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({ id, name, price, qty: 1 });
    }

    renderCart();
    setCartOpen(true);
  });
});

openCartBtn?.addEventListener("click", () => setCartOpen(true));
closeCartBtn?.addEventListener("click", () => setCartOpen(false));
cartBackdropEl?.addEventListener("click", () => setCartOpen(false));

clearCartBtn?.addEventListener("click", () => {
  cart.length = 0;
  renderCart();
});

renderCart();
