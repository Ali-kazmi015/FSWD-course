import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Protects pages so guests are redirected to /login and wrong roles see an error.
export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="container my-5">
        <div className="alert alert-danger">
          <h5 className="alert-heading">Access Denied</h5>
          <p className="mb-2">
            Your role ({user.role}) does not have permission to open this page.
          </p>
          <Link to="/dashboard" className="btn btn-outline-danger btn-sm">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
