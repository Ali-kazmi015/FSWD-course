export default function Hero({ onShopNow }) {
  return (
    <header className="bg-light py-5 text-center border-bottom">
      <div className="container py-3">
        <h1 className="display-5 fw-bold">Welcome to ShopEasy</h1>
        <p className="lead text-muted mb-4">
          Simple, quality everyday essentials at affordable prices.
        </p>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={onShopNow}
        >
          Shop Now
        </button>
      </div>
    </header>
  );
}
