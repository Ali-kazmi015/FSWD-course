import { useEffect, useState } from 'react';
import { apiRequest } from '../api';

export default function Cart({ onNavigate, onCartUpdated }) {
  const [cart, setCart] = useState({ items: [], totalItems: 0, totalPrice: 0 });
  const [error, setError] = useState('');

  async function loadCart() {
    try {
      const data = await apiRequest('/cart');
      setCart(data);
      onCartUpdated(data.totalItems);
      setError('');
    } catch {
      setError('Could not load cart. Make sure the server is running on port 3000.');
    }
  }

  useEffect(() => {
    loadCart();
  }, []);

  async function changeQty(productId, newQty) {
    try {
      await apiRequest(`/cart/${encodeURIComponent(productId)}`, {
        method: 'PUT',
        body: JSON.stringify({ qty: newQty }),
      });
      await loadCart();
    } catch (err) {
      alert(err.message);
    }
  }

  async function removeFromCart(productId) {
    try {
      await apiRequest(`/cart/${encodeURIComponent(productId)}`, {
        method: 'DELETE',
      });
      await loadCart();
    } catch (err) {
      alert(err.message);
    }
  }

  async function clearCart() {
    try {
      await apiRequest('/cart', { method: 'DELETE' });
      await loadCart();
    } catch (err) {
      alert(err.message);
    }
  }

  const items = cart.items || [];

  return (
    <div className="container my-5">
      <h2 className="mb-4">Shopping Cart</h2>

      {error ? (
        <div className="alert alert-warning">{error}</div>
      ) : items.length === 0 ? (
        <div className="alert alert-info">
          Your cart is currently empty.{' '}
          <a
            href="#products"
            className="alert-link"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home', 'products');
            }}
          >
            Browse products
          </a>{' '}
          to add items.
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="table-responsive">
              <table className="table table-bordered align-middle bg-white">
                <thead className="table-light">
                  <tr>
                    <th>Product</th>
                    <th>Price</th>
                    <th>Quantity</th>
                    <th>Subtotal</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="fw-semibold">{item.name}</td>
                      <td>${item.price}</td>
                      <td>
                        <div className="btn-group btn-group-sm" role="group">
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() => changeQty(item.id, item.qty - 1)}
                          >
                            -
                          </button>
                          <span className="btn btn-light disabled">{item.qty}</span>
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() => changeQty(item.id, item.qty + 1)}
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="fw-semibold">${item.price * item.qty}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => removeFromCart(item.id)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={clearCart}
            >
              Clear Cart
            </button>
          </div>

          <div className="col-lg-4">
            <div className="card">
              <div className="card-body">
                <h4 className="card-title mb-3">Cart Summary</h4>
                <div className="d-flex justify-content-between mb-2">
                  <span>Total Items:</span>
                  <span className="fw-semibold">{cart.totalItems}</span>
                </div>
                <div className="d-flex justify-content-between mb-3">
                  <span className="fw-bold">Total Price:</span>
                  <span className="fw-bold fs-5">${cart.totalPrice}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary w-100 mb-2"
                  onClick={() => onNavigate('checkout')}
                >
                  Proceed to Checkout
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary w-100"
                  onClick={() => onNavigate('home', 'products')}
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
