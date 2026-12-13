/* =========================================================================
   السلة والتفاعل العام
   ========================================================================= */
const cart = [];
let selectedSize = "52";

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
          <div class="cart-item-meta">مقاس ${item.size || "-"} • الكمية: ${item.qty} × ${item.price} ر.س</div>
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

document.querySelectorAll(".size-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".size-chip").forEach((c) => c.classList.remove("is-selected"));
    chip.classList.add("is-selected");
    selectedSize = chip.dataset.size || "52";
  });
});

document.querySelectorAll(".add-to-cart").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.id;
    const baseName = btn.dataset.name;
    const price = Number(btn.dataset.price || 0);
    const size = btn.id === "galleryAddBtn" ? selectedSize : "موحد";
    const key = `${id}__${size}`;

    const existing = cart.find((item) => item.key === key);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.push({ key, id, name: baseName, size, price, qty: 1 });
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

/* =========================================================================
   بطاقات المميزات: ظهور متتابع عند النزول + تفاعل لمسي على الجوال
   ========================================================================= */
(function initFeatureCardsMotion() {
  const cards = Array.from(document.querySelectorAll(".highlight-card"));
  if (!cards.length) return;

  cards.forEach((card, idx) => {
    card.style.setProperty("--stagger-index", String(idx));
  });

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced || !("IntersectionObserver" in window)) {
    cards.forEach((card) => card.classList.add("is-revealed"));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -30px 0px" }
    );

    cards.forEach((card) => observer.observe(card));
  }

  cards.forEach((card) => {
    card.addEventListener(
      "touchstart",
      () => {
        cards.forEach((other) => {
          if (other !== card) other.classList.remove("is-touched");
        });
        card.classList.add("is-touched");
      },
      { passive: true }
    );

    card.addEventListener(
      "touchend",
      () => {
        window.setTimeout(() => card.classList.remove("is-touched"), 240);
      },
      { passive: true }
    );
  });
})();

/* =========================================================================
   معرض صور المنتج: تبديل ناعم + عدسة تكبير دائرية + سحب وتكبير للجوال
   ========================================================================= */
(function initProductGallery() {
  const thumbsContainer = document.getElementById("galleryThumbs");
  const stage = document.getElementById("galleryStage");
  const pinchLayer = document.getElementById("galleryPinchLayer");
  const mainImage = document.getElementById("galleryMainImage");
  const zoomLens = document.getElementById("zoomLens");
  const captionEl = document.getElementById("galleryCaption");
  const dotsContainer = document.getElementById("galleryDots");
  const counterEl = document.getElementById("galleryCounter");
  const resetZoomBtn = document.getElementById("resetMobileZoomBtn");

  if (!thumbsContainer || !stage || !pinchLayer || !mainImage) return;

  let thumbButtons = Array.from(thumbsContainer.querySelectorAll(".thumb-btn"));
  let items = thumbButtons.map((btn, index) => {
    const img = btn.querySelector("img");
    return {
      index,
      title: btn.dataset.title || img?.alt || `صورة ${index + 1}`,
      fullSrc: btn.dataset.full || img?.currentSrc || img?.src || "",
      thumbSrc: img?.src || "",
      alt: img?.alt || `صورة المنتج ${index + 1}`
    };
  });

  let activeIndex = 0;
  let fadeTimeoutId = null;

  // حالة التكبير والسحب على الجوال
  let mobileScale = 1;
  let mobilePanX = 0;
  let mobilePanY = 0;
  let lastTapTime = 0;
  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let isPinching = false;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartTime = 0;
  let swipeLock = null; // 'horizontal' | 'vertical' | null

  // حالة العدسة الدائرية للماوس
  const ZOOM_FACTOR = 2.15;
  let lensTargetX = 0;
  let lensTargetY = 0;
  let lensCurrentX = 0;
  let lensCurrentY = 0;
  let lensVisible = false;
  let rafId = null;

  function applyMobileTransform(instant = false) {
    pinchLayer.classList.toggle("is-gesturing", instant);
    pinchLayer.style.transform = `translate3d(${mobilePanX}px, ${mobilePanY}px, 0) scale(${mobileScale})`;
  }

  function resetMobileZoom() {
    mobileScale = 1;
    mobilePanX = 0;
    mobilePanY = 0;
    applyMobileTransform(false);
  }

  function clampMobilePan() {
    if (mobileScale <= 1) {
      mobilePanX = 0;
      mobilePanY = 0;
      return;
    }
    const rect = stage.getBoundingClientRect();
    const maxX = ((mobileScale - 1) * rect.width) / 2;
    const maxY = ((mobileScale - 1) * rect.height) / 2;
    mobilePanX = Math.max(-maxX, Math.min(maxX, mobilePanX));
    mobilePanY = Math.max(-maxY, Math.min(maxY, mobilePanY));
  }

  function renderDots() {
    if (!dotsContainer) return;
    dotsContainer.innerHTML = "";
    items.forEach((item, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = `gallery-dot${idx === activeIndex ? " is-active" : ""}`;
      dot.setAttribute("aria-label", `الانتقال إلى ${item.title}`);
      dot.addEventListener("click", () => selectSlide(idx));
      dotsContainer.appendChild(dot);
    });
  }

  function syncUiState() {
    thumbButtons.forEach((btn, idx) => {
      const active = idx === activeIndex;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    if (dotsContainer) {
      Array.from(dotsContainer.children).forEach((dot, idx) => {
        dot.classList.toggle("is-active", idx === activeIndex);
      });
    }

    if (captionEl && items[activeIndex]) {
      captionEl.textContent = items[activeIndex].title;
    }

    if (counterEl) {
      counterEl.textContent = `${activeIndex + 1} / ${items.length}`;
    }
  }

  function selectSlide(nextIndex) {
    if (!items.length) return;
    const targetIdx = ((nextIndex % items.length) + items.length) % items.length;
    if (targetIdx === activeIndex && mainImage.classList.contains("is-visible")) return;

    activeIndex = targetIdx;
    resetMobileZoom();
    syncUiState();

    const nextItem = items[activeIndex];
    if (fadeTimeoutId) window.clearTimeout(fadeTimeoutId);

    mainImage.classList.remove("is-visible");
    fadeTimeoutId = window.setTimeout(() => {
      mainImage.src = nextItem.fullSrc;
      mainImage.alt = nextItem.alt;
      if (zoomLens) {
        zoomLens.style.backgroundImage = `url("${nextItem.fullSrc}")`;
      }
      requestAnimationFrame(() => {
        mainImage.classList.add("is-visible");
      });
    }, 150);
  }

  function updateLensBackgroundSize() {
    if (!zoomLens) return;
    const rect = stage.getBoundingClientRect();
    zoomLens.style.backgroundSize = `${rect.width * ZOOM_FACTOR}px ${rect.height * ZOOM_FACTOR}px`;
  }

  function stepLensLoop() {
    if (!zoomLens) return;
    lensCurrentX += (lensTargetX - lensCurrentX) * 0.24;
    lensCurrentY += (lensTargetY - lensCurrentY) * 0.24;

    const rect = stage.getBoundingClientRect();
    const lensRadius = zoomLens.offsetWidth / 2 || 82;
    const clampedX = Math.max(0, Math.min(rect.width, lensCurrentX));
    const clampedY = Math.max(0, Math.min(rect.height, lensCurrentY));

    const bgX = -(clampedX * ZOOM_FACTOR - lensRadius);
    const bgY = -(clampedY * ZOOM_FACTOR - lensRadius);

    zoomLens.style.backgroundPosition = `${bgX}px ${bgY}px`;
    zoomLens.style.transform = `translate3d(${clampedX - lensRadius}px, ${clampedY - lensRadius}px, 0) scale(${
      lensVisible ? 1 : 0.92
    })`;

    if (lensVisible || Math.abs(lensTargetX - lensCurrentX) > 0.3 || Math.abs(lensTargetY - lensCurrentY) > 0.3) {
      rafId = requestAnimationFrame(stepLensLoop);
    } else {
      rafId = null;
    }
  }

  function showLensAt(clientX, clientY) {
    if (!zoomLens || window.innerWidth <= 640 || mobileScale > 1) return;
    const rect = stage.getBoundingClientRect();
    lensTargetX = clientX - rect.left;
    lensTargetY = clientY - rect.top;

    if (!lensVisible) {
      lensCurrentX = lensTargetX;
      lensCurrentY = lensTargetY;
      lensVisible = true;
      updateLensBackgroundSize();
      zoomLens.classList.add("is-active");
    }

    if (!rafId) {
      rafId = requestAnimationFrame(stepLensLoop);
    }
  }

  function hideLens() {
    if (!zoomLens) return;
    lensVisible = false;
    zoomLens.classList.remove("is-active");
    if (!rafId) {
      rafId = requestAnimationFrame(stepLensLoop);
    }
  }

  stage.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse") {
      showLensAt(e.clientX, e.clientY);
    }
  });

  stage.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") {
      showLensAt(e.clientX, e.clientY);
    }
  });

  stage.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") {
      hideLens();
    }
  });

  window.addEventListener("resize", updateLensBackgroundSize, { passive: true });

  // تفاعلات الجوال: سحب للتنقل + ضغط مزدوج + تقريب بإصبعين
  function getTouchDistance(t1, t2) {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.hypot(dx, dy);
  }

  stage.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 2) {
        isPinching = true;
        swipeLock = null;
        pinchStartDist = getTouchDistance(e.touches[0], e.touches[1]);
        pinchStartScale = mobileScale;
        return;
      }

      if (e.touches.length === 1) {
        const touch = e.touches[0];
        const now = Date.now();

        if (now - lastTapTime < 280) {
          mobileScale = mobileScale > 1 ? 1 : 2;
          mobilePanX = 0;
          mobilePanY = 0;
          applyMobileTransform(false);
          lastTapTime = 0;
          return;
        }
        lastTapTime = now;

        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        touchStartTime = now;
        swipeLock = null;
      }
    },
    { passive: true }
  );

  stage.addEventListener(
    "touchmove",
    (e) => {
      if (isPinching && e.touches.length === 2) {
        e.preventDefault();
        const dist = getTouchDistance(e.touches[0], e.touches[1]);
        if (pinchStartDist > 0) {
          const rawScale = pinchStartScale * (dist / pinchStartDist);
          mobileScale = Math.max(1, Math.min(3, rawScale));
          clampMobilePan();
          applyMobileTransform(true);
        }
        return;
      }

      if (e.touches.length === 1 && mobileScale > 1) {
        e.preventDefault();
        const touch = e.touches[0];
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        mobilePanX += dx;
        mobilePanY += dy;
        clampMobilePan();
        applyMobileTransform(true);
        return;
      }

      if (e.touches.length === 1 && mobileScale === 1) {
        const touch = e.touches[0];
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        if (!swipeLock && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
          swipeLock = Math.abs(dx) > Math.abs(dy) * 1.25 ? "horizontal" : "vertical";
        }
        if (swipeLock === "horizontal") {
          e.preventDefault();
        }
      }
    },
    { passive: false }
  );

  stage.addEventListener(
    "touchend",
    (e) => {
      if (e.touches.length < 2) {
        isPinching = false;
        applyMobileTransform(false);
      }

      if (e.changedTouches.length === 1 && mobileScale === 1 && swipeLock === "horizontal") {
        const endTouch = e.changedTouches[0];
        const deltaX = endTouch.clientX - touchStartX;
        const elapsed = Date.now() - touchStartTime;

        if (Math.abs(deltaX) > 45 && elapsed < 700) {
          // في RTL: السحب لليسار ينتقل للصورة التالية، ولليمين ينتقل للسابقة
          if (deltaX < 0) {
            selectSlide(activeIndex + 1);
          } else {
            selectSlide(activeIndex - 1);
          }
        }
      }
      swipeLock = null;
    },
    { passive: true }
  );

  resetZoomBtn?.addEventListener("click", resetMobileZoom);

  function bindThumbs() {
    thumbButtons.forEach((btn, idx) => {
      btn.addEventListener("click", () => selectSlide(idx));
    });
  }

  // واجهة برمجية مساعدة لاستبدال صور المعاينة بصور المنتج الحقيقية بسهولة
  window.initElysolGallery = function initElysolGallery(customImages) {
    if (!Array.isArray(customImages) || !customImages.length) return;

    thumbsContainer.innerHTML = "";
    items = customImages.map((imgData, idx) => ({
      index: idx,
      title: imgData.title || `صورة ${idx + 1}`,
      fullSrc: imgData.fullSrc || imgData.src || "",
      thumbSrc: imgData.thumbSrc || imgData.src || "",
      alt: imgData.alt || imgData.title || `صورة المنتج ${idx + 1}`
    }));

    items.forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `thumb-btn${idx === 0 ? " is-active" : ""}`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(idx === 0));
      btn.dataset.index = String(idx);
      btn.dataset.title = item.title;
      btn.dataset.full = item.fullSrc;

      const img = document.createElement("img");
      if (idx > 0) img.loading = "lazy";
      img.src = item.thumbSrc;
      img.alt = item.alt;

      btn.appendChild(img);
      thumbsContainer.appendChild(btn);
    });

    thumbButtons = Array.from(thumbsContainer.querySelectorAll(".thumb-btn"));
    bindThumbs();
    renderDots();
    activeIndex = 0;
    resetMobileZoom();
    syncUiState();
    mainImage.classList.remove("is-visible");
    mainImage.src = items[0].fullSrc;
    mainImage.alt = items[0].alt;
    if (zoomLens) zoomLens.style.backgroundImage = `url("${items[0].fullSrc}")`;
    requestAnimationFrame(() => mainImage.classList.add("is-visible"));
  };

  bindThumbs();
  renderDots();
  syncUiState();
  if (zoomLens && items[0]) {
    zoomLens.style.backgroundImage = `url("${items[0].fullSrc}")`;
  }
})();
