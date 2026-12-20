import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';

const STATUS_BADGES = {
  OPEN: 'bg-warning text-dark',
  ASSIGNED: 'bg-info text-dark',
  IN_PROGRESS: 'bg-primary',
  RESOLVED: 'bg-success',
  CLOSED: 'bg-secondary',
  CANCELLED: 'bg-danger',
};

export default function RequestsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, totalItems: 0, totalPages: 0 });
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    apiRequest('/categories')
      .then((data) => setCategories(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    async function loadRequests() {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryId) params.set('categoryId', categoryId);
      if (status) params.set('status', status);
      if (priority) params.set('priority', priority);
      params.set('page', String(page));
      params.set('limit', '10');

      try {
        const data = await apiRequest(`/requests?${params.toString()}`);
        setItems(data.items);
        setPagination(data.pagination);
        setError('');
      } catch (err) {
        setError(err.message);
      }
    }
    loadRequests();
  }, [search, categoryId, status, priority, page]);

  function resetFilters() {
    setSearch('');
    setCategoryId('');
    setStatus('');
    setPriority('');
    setPage(1);
  }

  return (
    <div className="container my-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2>Maintenance Requests</h2>
        {user.role === 'REQUESTER' && (
          <Link to="/requests/new" className="btn btn-primary btn-sm">
            + New Request
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="card mb-3">
        <div className="card-body">
          <div className="row g-2">
            <div className="col-md-3">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Search title..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <div className="col-md-2">
              <select
                className="form-select form-select-sm"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-2">
              <select
                className="form-select form-select-sm"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                {Object.keys(STATUS_BADGES).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-2">
              <select
                className="form-select form-select-sm"
                value={priority}
                onChange={(e) => {
                  setPriority(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Priorities</option>
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </div>

            <div className="col-md-2">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm w-100"
                onClick={resetFilters}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>ID</th>
                <th>Title</th>
                <th>Location</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Tech ID</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center text-muted py-4">
                    No matching requests found.
                  </td>
                </tr>
              ) : (
                items.map((req) => (
                  <tr key={req.id}>
                    <td>#{req.id}</td>
                    <td>{req.title}</td>
                    <td>
                      {req.building} - {req.room}
                    </td>
                    <td>{req.priority}</td>
                    <td>
                      <span className={`badge ${STATUS_BADGES[req.status]}`}>
                        {req.status}
                      </span>
                    </td>
                    <td>{req.assignedTechnicianId ?? '—'}</td>
                    <td>
                      <Link
                        to={`/requests/${req.id}`}
                        className="btn btn-sm btn-outline-primary"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="d-flex justify-content-between align-items-center mt-3">
        <small className="text-muted">
          Page {pagination.page} of {pagination.totalPages || 1} (Total: {pagination.totalItems})
        </small>
        <div className="btn-group btn-group-sm">
          <button
            type="button"
            className="btn btn-outline-secondary"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
