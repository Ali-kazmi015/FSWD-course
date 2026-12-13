import { useEffect, useState } from 'react';
import { apiRequest } from '../api';

export default function Checkout({ user, onNavigate, onCartUpdated }) {
  const [cart, setCart] = useState({ items: [], totalItems: 0, totalPrice: 0 });
  const [loadError, setLoadError] = useState('');

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cod');

  const [errorMsg, setErrorMsg] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [user]);

  useEffect(() => {
    async function loadSummary() {
      try {
        const data = await apiRequest('/cart');
        setCart(data);
        setLoadError('');
      } catch {
        setLoadError('Could not load order summary. Make sure the server is running.');
      }
    }
    loadSummary();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMsg('');

    try {
      const data = await apiRequest('/checkout', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          address: address.trim(),
          city: city.trim(),
          paymentMethod,
        }),
      });
      onCartUpdated(0);
      setPlacedOrder(data.order);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  const items = cart.items || [];

  return (
    <div className="container my-5">
      <h2 className="mb-4">Checkout</h2>

      {placedOrder ? (
        <div className="alert alert-success">
          <h4 className="alert-heading">Order Placed!</h4>
          <p className="mb-3">
            Thank you, {placedOrder.name}! Order #{placedOrder.id} for $
            {placedOrder.total} has been placed.
          </p>
          <button
            type="button"
            className="btn btn-success btn-sm"
            onClick={() => onNavigate('home')}
          >
            Back to Store
          </button>
        </div>
      ) : (
        <>
          {errorMsg && (
            <div className="alert alert-danger" role="alert">
              {errorMsg}
            </div>
          )}

          <div className="row g-4">
            <div className="col-md-7">
              <div className="card">
                <div className="card-body">
                  <h4 className="card-title mb-3">Shipping & Payment</h4>
                  <form onSubmit={handleSubmit}>
                    <div className="mb-3">
                      <label htmlFor="checkout-name" className="form-label">
                        Full Name
                      </label>
                      <input
                        type="text"
                        id="checkout-name"
                        className="form-control"
                        placeholder="Enter your full name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="mb-3">
                      <label htmlFor="checkout-email" className="form-label">
                        Email
                      </label>
                      <input
                        type="email"
                        id="checkout-email"
                        className="form-control"
                        placeholder="Enter your email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="mb-3">
                      <label htmlFor="checkout-address" className="form-label">
                        Shipping Address
                      </label>
                      <input
                        type="text"
                        id="checkout-address"
                        className="form-control"
                        placeholder="Street, house/apt number"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        required
                      />
                    </div>
                    <div className="mb-3">
                      <label htmlFor="checkout-city" className="form-label">
                        City
                      </label>
                      <input
                        type="text"
                        id="checkout-city"
                        className="form-control"
                        placeholder="Enter your city"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        required
                      />
                    </div>
                    <div className="mb-3">
                      <label htmlFor="payment-method" className="form-label">
                        Payment Method
                      </label>
                      <select
                        id="payment-method"
                        className="form-select"
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      >
                        <option value="cod">Cash on Delivery</option>
                        <option value="card">Credit / Debit Card</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="btn btn-primary w-100"
                      disabled={Boolean(loadError) || items.length === 0}
                    >
                      Place Order
                    </button>
                  </form>
                </div>
              </div>
            </div>

            <div className="col-md-5">
              <div className="card">
                <div className="card-body">
                  <h4 className="card-title mb-3">Order Summary</h4>
                  <ul className="list-group list-group-flush mb-3">
                    {loadError ? (
                      <li className="list-group-item text-danger">{loadError}</li>
                    ) : items.length === 0 ? (
                      <li className="list-group-item text-muted">Your cart is empty.</li>
                    ) : (
                      items.map((item) => (
                        <li
                          key={item.id}
                          className="list-group-item d-flex justify-content-between align-items-center"
                        >
                          <span>
                            {item.name} × {item.qty}
                          </span>
                          <span className="fw-semibold">
                            ${item.price * item.qty}
                          </span>
                        </li>
                      ))
                    )}
                  </ul>
                  <div className="d-flex justify-content-between pt-2 border-top">
                    <span className="fw-bold">Total:</span>
                    <span className="fw-bold fs-5">${cart.totalPrice || 0}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
