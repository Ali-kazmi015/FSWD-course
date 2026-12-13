import { useEffect, useState } from 'react';
import {
  apiRequest,
  clearCurrentUser,
  getCurrentUser,
  saveCurrentUser,
} from './api';
import Cart from './components/Cart';
import Checkout from './components/Checkout';
import Hero from './components/Hero';
import Login from './components/Login';
import Navbar from './components/Navbar';
import ProductList from './components/ProductList';
import Reviews from './components/Reviews';
import Signup from './components/Signup';

export default function App() {
  const [page, setPage] = useState('home');
  const [user, setUser] = useState(() => getCurrentUser());
  const [cartCount, setCartCount] = useState(0);

  async function refreshCartCount() {
    try {
      const cart = await apiRequest('/cart');
      setCartCount(cart.totalItems);
    } catch {
      setCartCount(0);
    }
  }

  useEffect(() => {
    refreshCartCount();
  }, []);

  function navigateTo(nextPage, sectionId) {
    setPage(nextPage);

    if (sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleLoginSuccess(loggedInUser) {
    saveCurrentUser(loggedInUser);
    setUser(loggedInUser);
    refreshCartCount();
    navigateTo('home');
  }

  function handleLogout() {
    clearCurrentUser();
    setUser(null);
    navigateTo('home');
  }

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar
        currentPage={page}
        onNavigate={navigateTo}
        user={user}
        cartCount={cartCount}
        onLogout={handleLogout}
      />

      <main className="flex-grow-1">
        {page === 'home' && (
          <>
            <Hero onShopNow={() => navigateTo('home', 'products')} />
            <ProductList onCartUpdated={setCartCount} />
            <Reviews />
          </>
        )}

        {page === 'cart' && (
          <Cart onNavigate={navigateTo} onCartUpdated={setCartCount} />
        )}

        {page === 'checkout' && (
          <Checkout
            user={user}
            onNavigate={navigateTo}
            onCartUpdated={setCartCount}
          />
        )}

        {page === 'login' && (
          <Login onLoginSuccess={handleLoginSuccess} onNavigate={navigateTo} />
        )}

        {page === 'signup' && <Signup onNavigate={navigateTo} />}
      </main>

      <footer className="bg-dark text-light text-center py-3 mt-auto">
        <div className="container">
          <small>&copy; 2026 ShopEasy. All rights reserved.</small>
        </div>
      </footer>
    </div>
  );
}
