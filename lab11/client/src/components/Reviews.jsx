import { useEffect, useState } from 'react';
import { apiRequest } from '../api';

export default function Reviews() {
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadReviews() {
      try {
        const data = await apiRequest('/reviews');
        setReviews(data);
        setError('');
      } catch {
        setError('Could not load reviews.');
      }
    }
    loadReviews();
  }, []);

  return (
    <section id="reviews" className="bg-light py-5 border-top">
      <div className="container">
        <h2 className="text-center mb-4">Customer Reviews</h2>

        {error ? (
          <div className="alert alert-warning">{error}</div>
        ) : (
          <div className="row g-4">
            {reviews.map((review) => {
              const rating = Number(review.rating) || 5;
              const stars = '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));

              return (
                <div className="col-md-4" key={review.id || review.name}>
                  <div className="card h-100 p-3">
                    <div className="card-body">
                      <h5 className="card-title">{review.name}</h5>
                      <p className="text-warning mb-2">{stars}</p>
                      <p className="card-text text-muted">"{review.comment}"</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
