export default function Navbar({
  currentPage,
  onNavigate,
  user,
  cartCount,
  onLogout,
}) {
  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark sticky-top">
      <div className="container">
        <a
          className="navbar-brand fw-bold"
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('home');
          }}
        >
          ShopEasy
        </a>
        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNav"
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div className="collapse navbar-collapse" id="mainNav">
          <ul className="navbar-nav me-auto mb-2 mb-lg-0">
            <li className="nav-item">
              <a
                className={`nav-link ${currentPage === 'home' ? 'active' : ''}`}
                href="#home"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('home');
                }}
              >
                Home
              </a>
            </li>
            <li className="nav-item">
              <a
                className="nav-link"
                href="#products"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('home', 'products');
                }}
              >
                Products
              </a>
            </li>
            <li className="nav-item">
              <a
                className="nav-link"
                href="#reviews"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('home', 'reviews');
                }}
              >
                Reviews
              </a>
            </li>
            <li className="nav-item">
              <a
                className={`nav-link ${currentPage === 'cart' ? 'active' : ''}`}
                href="#cart"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('cart');
                }}
              >
                Cart <span className="badge bg-primary">{cartCount}</span>
              </a>
            </li>
          </ul>

          {user ? (
            <div className="d-flex align-items-center gap-2">
              <span className="text-light small">Hi, {user.name}</span>
              <button
                type="button"
                className="btn btn-outline-light btn-sm"
                onClick={onLogout}
              >
                Logout
              </button>
            </div>
          ) : (
            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-outline-light btn-sm"
                onClick={() => onNavigate('login')}
              >
                Login
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onNavigate('signup')}
              >
                Signup
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
