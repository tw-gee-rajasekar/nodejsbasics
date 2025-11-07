const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(cors());

const products = [
  { id: 'p1', name: 'T-shirt', description: 'Comfortable cotton tee', price: 1999, currency: 'USD', stock: 20 },
  { id: 'p2', name: 'Sneakers', description: 'Lightweight running shoes', price: 6999, currency: 'USD', stock: 10 },
  { id: 'p3', name: 'Cap', description: 'Adjustable baseball cap', price: 999, currency: 'USD', stock: 30 }
];

let cart = [];

function findProduct(productId) {
  return products.find(p => p.id === productId);
}

app.get('/', (req, res) => {
  res.json({ ok: true, message: 'Shopping backend running' });
});

app.get('/products', (req, res) => {
  res.json(products);
});

app.get('/products/:id', (req, res) => {
  const p = findProduct(req.params.id);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  res.json(p);
});

app.get('/cart', (req, res) => {
  const items = cart.map(item => {
    const prod = findProduct(item.productId) || { name: 'Unknown', price: 0 };
    return { id: item.id, productId: item.productId, name: prod.name, price: prod.price, currency: prod.currency, quantity: item.quantity, addedAt: item.addedAt };
  });
  res.json({ items });
});

app.post('/cart', (req, res) => {
  const { productId, quantity } = req.body;
  if (!productId || !quantity) return res.status(400).json({ error: 'productId and quantity are required' });
  const product = findProduct(productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (quantity <= 0) return res.status(400).json({ error: 'Quantity must be > 0' });
  if (product.stock < quantity) return res.status(400).json({ error: `Only ${product.stock} items left` });

  const existing = cart.find(ci => ci.productId === productId);
  if (existing) existing.quantity += quantity;
  else cart.push({ id: uuidv4(), productId, quantity, addedAt: new Date().toISOString() });

  res.status(201).json({ ok: true, message: 'Added to cart', cart });
});

app.put('/cart/:id', (req, res) => {
  const item = cart.find(ci => ci.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Cart item not found' });
  const { quantity } = req.body;
  if (typeof quantity !== 'number' || quantity < 0) return res.status(400).json({ error: 'Invalid quantity' });
  if (quantity === 0) {
    cart = cart.filter(ci => ci.id !== item.id);
    return res.json({ ok: true, message: 'Item removed', cart });
  }
  const product = findProduct(item.productId);
  if (product && product.stock < quantity) return res.status(400).json({ error: `Only ${product.stock} items left` });
  item.quantity = quantity;
  res.json({ ok: true, message: 'Quantity updated', item });
});

app.delete('/cart/:id', (req, res) => {
  const item = cart.find(ci => ci.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Cart item not found' });
  cart = cart.filter(ci => ci.id !== item.id);
  res.json({ ok: true, message: 'Item removed', cart });
});

app.post('/checkout', (req, res) => {
  if (cart.length === 0) return res.status(400).json({ error: 'Cart is empty' });
  for (const item of cart) {
    const product = findProduct(item.productId);
    if (!product) return res.status(400).json({ error: `Product ${item.productId} missing` });
    if (product.stock < item.quantity) return res.status(400).json({ error: `Not enough stock for ${product.name}` });
  }
  for (const item of cart) {
    const product = findProduct(item.productId);
    product.stock -= item.quantity;
  }
  const order = {
    id: uuidv4(),
    createdAt: new Date().toISOString(),
    items: cart,
    total: cart.reduce((s, it) => {
      const prod = findProduct(it.productId);
      return s + (prod ? prod.price * it.quantity : 0);
    }, 0)
  };
  cart = [];
  res.json({ ok: true, message: 'Checkout successful', order });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
