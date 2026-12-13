import { useEffect, useState } from 'react';
import { apiRequest, productImage } from '../api';

export default function ProductList({ onCartUpdated }) {
  const [products, setProducts] = useState([]);
  const [error, setError] = useState('');
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    async function loadProducts() {
      try {
        const data = await apiRequest('/products');
        setProducts(data);
        setError('');
      } catch {
        setError('Could not load products. Make sure the server is running on port 3000.');
      }
    }
    loadProducts();
  }, []);

  async function handleAddToCart(product) {
    try {
      const cart = await apiRequest('/cart', {
        method: 'POST',
        body: JSON.stringify({ productId: product.id, qty: 1 }),
      });
      onCartUpdated(cart.totalItems);
      setAlert({ type: 'success', text: `"${product.name}" added to cart.` });
    } catch (err) {
      setAlert({
        type: 'danger',
        text: err.message || 'Failed to add product to cart.',
      });
    }
  }

  return (
    <>
      {alert && (
        <div className="container mt-4">
          <div className={`alert alert-${alert.type}`} role="alert">
            {alert.text}
          </div>
        </div>
      )}

      <section id="products" className="container my-5">
        <h2 className="text-center mb-4">Our Products</h2>

        {error ? (
          <div className="alert alert-warning">{error}</div>
        ) : (
          <div className="row g-4">
            {products.map((product) => (
              <div className="col-md-4" key={product.id}>
                <div className="card h-100">
                  <img
                    src={productImage(product.name)}
                    className="card-img-top"
                    alt={product.name}
                  />
                  <div className="card-body d-flex flex-column">
                    <h5 className="card-title">{product.name}</h5>
                    <p className="card-text text-muted">{product.description || ''}</p>
                    <p className="fw-bold fs-5 mt-auto">${product.price}</p>
                    <button
                      type="button"
                      className="btn btn-primary w-100"
                      onClick={() => handleAddToCart(product)}
                    >
                      Add to Cart
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
