import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail) {
    setEmail(demoEmail);
    setPassword('Campus123');
    setError('');
  }

  return (
    <div className="container my-5">
      <div className="col-md-5 mx-auto">
        <div className="card shadow-sm">
          <div className="card-body p-4">
            <h2 className="text-center mb-3">FixFlow Login</h2>

            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label htmlFor="login-email" className="form-label">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alice@campus.edu"
                  required
                />
              </div>

              <div className="mb-3">
                <label htmlFor="login-password" className="form-label">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary w-100" disabled={loading}>
                {loading ? 'Logging in...' : 'Login'}
              </button>
            </form>

            <p className="text-center mt-3 mb-0">
              Need a requester account? <Link to="/register">Register</Link>
            </p>
          </div>
        </div>

        <div className="card mt-3">
          <div className="card-body">
            <h6 className="card-title mb-2">Quick Fill Demo Accounts (Password: Campus123)</h6>
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => fillDemo('alice@campus.edu')}
              >
                Requester (Alice)
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => fillDemo('tech.electric@campus.edu')}
              >
                Technician (Usman)
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => fillDemo('dispatcher@campus.edu')}
              >
                Dispatcher (Dr. Nadia)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
