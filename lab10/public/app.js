const API_BASE =
    window.location.origin === "http://localhost:3000" ? "/api" : "http://localhost:3000/api";
const USER_KEY = "lab10_user";

function getCurrentUser() {
    return JSON.parse(localStorage.getItem(USER_KEY));
}

function showAlert(elementId, message, type) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.className = `alert alert-${type}`;
    el.textContent = message;
    el.classList.remove("d-none");
}

function productImage(name) {
    const safeName = String(name).replace(/[<>&'"]/g, "");
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='220'><rect width='100%' height='100%' fill='%23e9ecef'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='%23495057' font-family='sans-serif' font-size='22'>${safeName}</text></svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function apiRequest(endpoint, options = {}) {
    const user = getCurrentUser();
    const headers = {
        "Content-Type": "application/json",
        ...(user && user.token ? { Authorization: `Bearer ${user.token}` } : {}),
        ...(options.headers || {})
    };

    const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(json.message || json.error || `Request failed (${response.status})`);
    }
    return json && typeof json === "object" && "data" in json ? json.data : json;
}

async function updateNavbar() {
    const user = getCurrentUser();
    const navGuest = document.getElementById("nav-guest");
    const navUser = document.getElementById("nav-user");
    const navUsername = document.getElementById("nav-username");

    if (navGuest && navUser) {
        if (user) {
            navGuest.classList.add("d-none");
            navUser.classList.remove("d-none");
            if (navUsername) navUsername.textContent = `Hi, ${user.name}`;
        } else {
            navGuest.classList.remove("d-none");
            navUser.classList.add("d-none");
        }
    }

    const badge = document.getElementById("cart-count");
    if (!badge) return;

    try {
        const cart = await apiRequest("/cart");
        badge.textContent = cart.totalItems;
    } catch (error) {
        badge.textContent = "0";
    }
}

async function loadProducts() {
    const list = document.getElementById("product-list");
    if (!list) return;

    try {
        const products = await apiRequest("/products");
        list.innerHTML = "";

        products.forEach((product) => {
            const col = document.createElement("div");
            col.className = "col-md-4";

            const card = document.createElement("div");
            card.className = "card h-100";

            const img = document.createElement("img");
            img.src = productImage(product.name);
            img.className = "card-img-top";
            img.alt = product.name;

            const body = document.createElement("div");
            body.className = "card-body d-flex flex-column";

            const title = document.createElement("h5");
            title.className = "card-title";
            title.textContent = product.name;

            const desc = document.createElement("p");
            desc.className = "card-text text-muted";
            desc.textContent = product.description || "";

            const price = document.createElement("p");
            price.className = "fw-bold fs-5 mt-auto";
            price.textContent = `$${product.price}`;

            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn btn-primary w-100";
            btn.textContent = "Add to Cart";
            btn.addEventListener("click", () => addToCart(product.id, product.name));

            body.append(title, desc, price, btn);
            card.append(img, body);
            col.appendChild(card);
            list.appendChild(col);
        });
    } catch (error) {
        list.innerHTML = `<div class="col-12"><div class="alert alert-warning">Could not load products. Make sure the server is running on port 3000.</div></div>`;
    }
}

async function loadReviews() {
    const list = document.getElementById("review-list");
    if (!list) return;

    try {
        const reviews = await apiRequest("/reviews");
        list.innerHTML = "";

        reviews.forEach((review) => {
            const col = document.createElement("div");
            col.className = "col-md-4";

            const card = document.createElement("div");
            card.className = "card h-100 p-3";

            const body = document.createElement("div");
            body.className = "card-body";

            const name = document.createElement("h5");
            name.className = "card-title";
            name.textContent = review.name;

            const rating = Number(review.rating) || 5;
            const stars = document.createElement("p");
            stars.className = "text-warning mb-2";
            stars.textContent = "★".repeat(rating) + "☆".repeat(Math.max(0, 5 - rating));

            const comment = document.createElement("p");
            comment.className = "card-text text-muted";
            comment.textContent = `"${review.comment}"`;

            body.append(name, stars, comment);
            card.appendChild(body);
            col.appendChild(card);
            list.appendChild(col);
        });
    } catch (error) {
        list.innerHTML = `<div class="col-12"><div class="alert alert-warning">Could not load reviews.</div></div>`;
    }
}

async function addToCart(productId, name) {
    try {
        const cart = await apiRequest("/cart", {
            method: "POST",
            body: JSON.stringify({ productId, qty: 1 })
        });
        const badge = document.getElementById("cart-count");
        if (badge) badge.textContent = cart.totalItems;
        showAlert("cart-alert", `"${name}" added to cart.`, "success");
    } catch (error) {
        showAlert("cart-alert", error.message || "Failed to add product to cart.", "danger");
    }
}

async function changeQty(productId, newQty) {
    try {
        await apiRequest(`/cart/${encodeURIComponent(productId)}`, {
            method: "PUT",
            body: JSON.stringify({ qty: newQty })
        });
        await updateNavbar();
        await renderCart();
    } catch (error) {
        alert(error.message);
    }
}

async function removeFromCart(productId) {
    try {
        await apiRequest(`/cart/${encodeURIComponent(productId)}`, {
            method: "DELETE"
        });
        await updateNavbar();
        await renderCart();
    } catch (error) {
        alert(error.message);
    }
}

async function clearCart() {
    try {
        await apiRequest("/cart", { method: "DELETE" });
        await updateNavbar();
        await renderCart();
    } catch (error) {
        alert(error.message);
    }
}

async function handleSignup(event) {
    event.preventDefault();
    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (password !== confirmPassword) {
        showAlert("signup-msg", "Passwords do not match.", "danger");
        return;
    }

    try {
        await apiRequest("/signup", {
            method: "POST",
            body: JSON.stringify({ name, email, password })
        });
        event.target.reset();
        showAlert("signup-msg", "Account created successfully! Redirecting to login...", "success");
        setTimeout(() => {
            window.location.href = "login.html";
        }, 1000);
    } catch (error) {
        showAlert("signup-msg", error.message, "danger");
    }
}

async function handleLogin(event) {
    event.preventDefault();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;

    try {
        const data = await apiRequest("/login", {
            method: "POST",
            body: JSON.stringify({ email, password })
        });
        localStorage.setItem(USER_KEY, JSON.stringify({ ...data.user, token: data.token }));
        window.location.href = "index.html";
    } catch (error) {
        showAlert("login-msg", error.message, "danger");
    }
}

function logout() {
    localStorage.removeItem(USER_KEY);
    window.location.href = "index.html";
}

async function renderCart() {
    const cartBody = document.getElementById("cart-body");
    const cartEmpty = document.getElementById("cart-empty");
    const cartContent = document.getElementById("cart-content");
    if (!cartBody || !cartEmpty || !cartContent) return;

    try {
        const cart = await apiRequest("/cart");
        const items = cart.items || [];

        if (items.length === 0) {
            cartEmpty.classList.remove("d-none");
            cartContent.classList.add("d-none");
            return;
        }

        cartEmpty.classList.add("d-none");
        cartContent.classList.remove("d-none");
        cartBody.innerHTML = "";

        items.forEach((item) => {
            const row = document.createElement("tr");

            const nameTd = document.createElement("td");
            nameTd.className = "fw-semibold";
            nameTd.textContent = item.name;

            const priceTd = document.createElement("td");
            priceTd.textContent = `$${item.price}`;

            const qtyTd = document.createElement("td");
            const btnGroup = document.createElement("div");
            btnGroup.className = "btn-group btn-group-sm";
            btnGroup.setAttribute("role", "group");

            const minusBtn = document.createElement("button");
            minusBtn.type = "button";
            minusBtn.className = "btn btn-outline-secondary";
            minusBtn.textContent = "-";
            minusBtn.addEventListener("click", () => changeQty(item.id, item.qty - 1));

            const qtySpan = document.createElement("span");
            qtySpan.className = "btn btn-light disabled";
            qtySpan.textContent = item.qty;

            const plusBtn = document.createElement("button");
            plusBtn.type = "button";
            plusBtn.className = "btn btn-outline-secondary";
            plusBtn.textContent = "+";
            plusBtn.addEventListener("click", () => changeQty(item.id, item.qty + 1));

            btnGroup.append(minusBtn, qtySpan, plusBtn);
            qtyTd.appendChild(btnGroup);

            const subtotalTd = document.createElement("td");
            subtotalTd.className = "fw-semibold";
            subtotalTd.textContent = `$${item.price * item.qty}`;

            const actionTd = document.createElement("td");
            const removeBtn = document.createElement("button");
            removeBtn.type = "button";
            removeBtn.className = "btn btn-sm btn-danger";
            removeBtn.textContent = "Remove";
            removeBtn.addEventListener("click", () => removeFromCart(item.id));
            actionTd.appendChild(removeBtn);

            row.append(nameTd, priceTd, qtyTd, subtotalTd, actionTd);
            cartBody.appendChild(row);
        });

        document.getElementById("summary-items").textContent = cart.totalItems;
        document.getElementById("summary-total").textContent = `$${cart.totalPrice}`;
    } catch (error) {
        cartEmpty.className = "alert alert-warning";
        cartEmpty.textContent = "Could not load cart. Make sure the server is running on port 3000.";
        cartContent.classList.add("d-none");
    }
}

async function renderCheckout() {
    const itemsList = document.getElementById("checkout-items");
    const totalEl = document.getElementById("checkout-total");
    const submitBtn = document.getElementById("place-order-btn");
    if (!itemsList || !totalEl || !submitBtn) return;

    const user = getCurrentUser();
    if (user) {
        const nameInput = document.getElementById("checkout-name");
        const emailInput = document.getElementById("checkout-email");
        if (nameInput && !nameInput.value) nameInput.value = user.name;
        if (emailInput && !emailInput.value) emailInput.value = user.email;
    }

    try {
        const cart = await apiRequest("/cart");
        const items = cart.items || [];
        itemsList.innerHTML = "";

        if (items.length === 0) {
            const emptyLi = document.createElement("li");
            emptyLi.className = "list-group-item text-muted";
            emptyLi.textContent = "Your cart is empty.";
            itemsList.appendChild(emptyLi);
            totalEl.textContent = "$0";
            submitBtn.disabled = true;
            return;
        }

        items.forEach((item) => {
            const li = document.createElement("li");
            li.className = "list-group-item d-flex justify-content-between align-items-center";

            const label = document.createElement("span");
            label.textContent = `${item.name} × ${item.qty}`;

            const amount = document.createElement("span");
            amount.className = "fw-semibold";
            amount.textContent = `$${item.price * item.qty}`;

            li.append(label, amount);
            itemsList.appendChild(li);
        });

        totalEl.textContent = `$${cart.totalPrice}`;
        submitBtn.disabled = false;
    } catch (error) {
        itemsList.innerHTML = `<li class="list-group-item text-danger">Could not load order summary. Make sure the server is running.</li>`;
        submitBtn.disabled = true;
    }
}

async function handleCheckout(event) {
    event.preventDefault();
    const name = document.getElementById("checkout-name").value.trim();
    const email = document.getElementById("checkout-email").value.trim();
    const address = document.getElementById("checkout-address").value.trim();
    const city = document.getElementById("checkout-city").value.trim();
    const paymentMethod = document.getElementById("payment-method").value;

    try {
        const data = await apiRequest("/checkout", {
            method: "POST",
            body: JSON.stringify({ name, email, address, city, paymentMethod })
        });
        await updateNavbar();

        const msgEl = document.getElementById("checkout-msg");
        if (msgEl) msgEl.classList.add("d-none");

        document.getElementById("checkout-section").classList.add("d-none");
        document.getElementById("order-details").textContent =
            `Thank you, ${data.order.name}! Order #${data.order.id} for $${data.order.total} has been placed.`;
        document.getElementById("order-success").classList.remove("d-none");
    } catch (error) {
        showAlert("checkout-msg", error.message, "danger");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    updateNavbar();
    loadProducts();
    loadReviews();
    renderCart();
    renderCheckout();
});
