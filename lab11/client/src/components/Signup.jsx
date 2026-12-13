import { useState } from 'react';
import { apiRequest } from '../api';

export default function Signup({ onNavigate }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [alert, setAlert] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setAlert(null);

    if (password !== confirmPassword) {
      setAlert({ type: 'danger', text: 'Passwords do not match.' });
      return;
    }

    try {
      await apiRequest('/signup', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      setName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setAlert({
        type: 'success',
        text: 'Account created successfully! Redirecting to login...',
      });
      setTimeout(() => onNavigate('login'), 1000);
    } catch (err) {
      setAlert({ type: 'danger', text: err.message });
    }
  }

  return (
    <div className="container my-5">
      <div className="col-md-5 mx-auto">
        <div className="card shadow-sm">
          <div className="card-body p-4">
            <h2 className="text-center mb-4">Create Account</h2>

            {alert && (
              <div className={`alert alert-${alert.type}`} role="alert">
                {alert.text}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label htmlFor="signup-name" className="form-label">
                  Full Name
                </label>
                <input
                  type="text"
                  id="signup-name"
                  className="form-control"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label htmlFor="signup-email" className="form-label">
                  Email
                </label>
                <input
                  type="email"
                  id="signup-email"
                  className="form-control"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label htmlFor="signup-password" className="form-label">
                  Password
                </label>
                <input
                  type="password"
                  id="signup-password"
                  className="form-control"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label htmlFor="signup-confirm" className="form-label">
                  Confirm Password
                </label>
                <input
                  type="password"
                  id="signup-confirm"
                  className="form-control"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary w-100">
                Sign Up
              </button>
            </form>

            <p className="text-center mt-3 mb-0">
              Already have an account?{' '}
              <a
                href="#login"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('login');
                }}
              >
                Login
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
