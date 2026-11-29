const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "data.json");

app.use(express.json());

// Allow cross-origin requests if frontend is opened via file:// or another port
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
});

app.use(express.static(__dirname));

function readData() {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function cartSummary(cart) {
    const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
    const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    return { items: cart, totalItems, totalPrice };
}

// POST /api/signup
app.post("/api/signup", (req, res) => {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!name || !email || !password) {
        return res.status(400).json({ error: "Name, email, and password are required." });
    }

    const data = readData();
    if (data.users.some((u) => u.email.toLowerCase() === email)) {
        return res.status(409).json({ error: "An account with this email already exists." });
    }

    const newUser = { id: Date.now(), name, email, password };
    data.users.push(newUser);
    writeData(data);

    res.status(201).json({
        message: "Account created successfully",
        user: { id: newUser.id, name: newUser.name, email: newUser.email }
    });
});

// POST /api/login
app.post("/api/login", (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required." });
    }

    const data = readData();
    const user = data.users.find(
        (u) => u.email.toLowerCase() === email && u.password === password
    );

    if (!user) {
        return res.status(401).json({ error: "Invalid email or password." });
    }

    res.json({
        message: "Login successful",
        user: { id: user.id, name: user.name, email: user.email }
    });
});

// GET /api/products
app.get("/api/products", (req, res) => {
    const data = readData();
    res.json(data.products);
});

// POST /api/products
app.post("/api/products", (req, res) => {
    const name = String(req.body.name || "").trim();
    const price = Number(req.body.price);
    const description = String(req.body.description || "").trim();

    if (!name || !Number.isFinite(price) || price <= 0) {
        return res.status(400).json({ error: "Valid product name and positive price are required." });
    }

    const data = readData();
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const id = slug && !data.products.some((p) => p.id === slug) ? slug : String(Date.now());

    const product = { id, name, description, price };
    data.products.push(product);
    writeData(data);

    res.status(201).json(product);
});

// GET /api/reviews
app.get("/api/reviews", (req, res) => {
    const data = readData();
    res.json(data.reviews);
});

// POST /api/reviews
app.post("/api/reviews", (req, res) => {
    const name = String(req.body.name || "").trim();
    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || "").trim();

    if (!name || !comment || !Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: "Name, rating (1-5), and comment are required." });
    }

    const data = readData();
    const review = { id: Date.now(), name, rating, comment };
    data.reviews.push(review);
    writeData(data);

    res.status(201).json(review);
});

// GET /api/cart
app.get("/api/cart", (req, res) => {
    const data = readData();
    res.json(cartSummary(data.cart));
});

// POST /api/cart
app.post("/api/cart", (req, res) => {
    const productId = String(req.body.productId || "").trim();
    const qty = req.body.qty === undefined ? 1 : Number(req.body.qty);

    if (!productId || !Number.isInteger(qty) || qty <= 0) {
        return res.status(400).json({ error: "Valid productId and positive integer qty are required." });
    }

    const data = readData();
    const product = data.products.find((p) => p.id === productId);
    if (!product) {
        return res.status(404).json({ error: "Product not found." });
    }

    const existing = data.cart.find((item) => item.id === product.id);
    if (existing) {
        existing.qty += qty;
    } else {
        data.cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            qty
        });
    }

    writeData(data);
    res.status(201).json(cartSummary(data.cart));
});

// PUT /api/cart/:id
app.put("/api/cart/:id", (req, res) => {
    const itemId = req.params.id;
    const qty = Number(req.body.qty);

    if (!Number.isFinite(qty)) {
        return res.status(400).json({ error: "Valid numeric qty is required." });
    }

    const data = readData();
    const index = data.cart.findIndex((item) => item.id === itemId);
    if (index === -1) {
        return res.status(404).json({ error: "Cart item not found." });
    }

    if (qty <= 0) {
        data.cart.splice(index, 1);
    } else {
        data.cart[index].qty = qty;
    }

    writeData(data);
    res.json(cartSummary(data.cart));
});

// DELETE /api/cart/:id
app.delete("/api/cart/:id", (req, res) => {
    const itemId = req.params.id;
    const data = readData();
    const index = data.cart.findIndex((item) => item.id === itemId);

    if (index === -1) {
        return res.status(404).json({ error: "Cart item not found." });
    }

    data.cart.splice(index, 1);
    writeData(data);
    res.json(cartSummary(data.cart));
});

// DELETE /api/cart
app.delete("/api/cart", (req, res) => {
    const data = readData();
    data.cart = [];
    writeData(data);
    res.json(cartSummary(data.cart));
});

// POST /api/checkout
app.post("/api/checkout", (req, res) => {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim();
    const address = String(req.body.address || "").trim();
    const city = String(req.body.city || "").trim();
    const paymentMethod = String(req.body.paymentMethod || "").trim();

    if (!name || !email || !address || !city || !paymentMethod) {
        return res.status(400).json({ error: "All checkout fields are required." });
    }

    const data = readData();
    if (data.cart.length === 0) {
        return res.status(400).json({ error: "Cart is empty." });
    }

    const total = data.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const order = {
        id: Date.now(),
        name,
        email,
        address,
        city,
        paymentMethod,
        items: data.cart,
        total,
        createdAt: new Date().toISOString()
    };

    data.orders.push(order);
    data.cart = [];
    writeData(data);

    res.status(201).json({
        message: "Order placed successfully",
        order
    });
});

// GET /api/orders
app.get("/api/orders", (req, res) => {
    const data = readData();
    res.json(data.orders);
});

app.listen(PORT, () => {
    console.log(`ShopEasy server running at http://localhost:${PORT}`);
});
