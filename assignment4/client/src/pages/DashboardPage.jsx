import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api';

const STATUS_BADGES = {
  OPEN: 'bg-warning text-dark',
  ASSIGNED: 'bg-info text-dark',
  IN_PROGRESS: 'bg-primary',
  RESOLVED: 'bg-success',
  CLOSED: 'bg-secondary',
  CANCELLED: 'bg-danger',
};

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadDashboard() {
      try {
        const data = await apiRequest('/dashboard');
        setDashboard(data);
        setError('');
      } catch (err) {
        setError(err.message);
      }
    }
    loadDashboard();
  }, []);

  if (error) {
    return (
      <div className="container my-5">
        <div className="alert alert-danger">{error}</div>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="container my-5">
        <p className="text-muted">Loading dashboard...</p>
      </div>
    );
  }

  const statuses = Object.entries(dashboard.countsByStatus || {});

  return (
    <div className="container my-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="mb-0">{dashboard.role} Dashboard</h2>
          <small className="text-muted">Live data from FixFlow NestJS + PostgreSQL API</small>
        </div>
        <div className="d-flex gap-2">
          {dashboard.role === 'REQUESTER' && (
            <Link to="/requests/new" className="btn btn-primary btn-sm">
              + New Request
            </Link>
          )}
          {dashboard.role === 'DISPATCHER' && (
            <Link to="/categories" className="btn btn-outline-dark btn-sm">
              Manage Categories
            </Link>
          )}
          <Link to="/requests" className="btn btn-outline-primary btn-sm">
            View All Requests
          </Link>
        </div>
      </div>

      {/* Status Counts */}
      <div className="row g-3 mb-4">
        {statuses.map(([status, count]) => (
          <div className="col-6 col-md-2" key={status}>
            <div className="card text-center h-100">
              <div className="card-body py-3">
                <span className={`badge mb-2 ${STATUS_BADGES[status] || 'bg-dark'}`}>
                  {status}
                </span>
                <h4 className="mb-0">{count}</h4>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* REQUESTER VIEW */}
      {dashboard.role === 'REQUESTER' && (
        <div className="card">
          <div className="card-body">
            <h5 className="card-title">
              My Recent Requests ({dashboard.totalRequests} total)
            </h5>
            {dashboard.recentRequests.length === 0 ? (
              <p className="text-muted mb-0">No requests submitted yet.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Title</th>
                      <th>Location</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboard.recentRequests.map((req) => (
                      <tr key={req.id}>
                        <td>#{req.id}</td>
                        <td>{req.title}</td>
                        <td>
                          {req.building} - {req.room}
                        </td>
                        <td>
                          <span className={`badge ${STATUS_BADGES[req.status]}`}>
                            {req.status}
                          </span>
                        </td>
                        <td>
                          <Link to={`/requests/${req.id}`} className="btn btn-sm btn-outline-primary">
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TECHNICIAN VIEW */}
      {dashboard.role === 'TECHNICIAN' && (
        <div className="row g-3">
          <div className="col-md-4">
            <div className="card">
              <div className="card-body">
                <h6 className="text-muted">Total Assigned Jobs</h6>
                <h3 className="mb-0">{dashboard.totalAssignedRequests}</h3>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card">
              <div className="card-body">
                <h6 className="text-muted">Active Workload (Max 3)</h6>
                <h3 className="mb-0">{dashboard.activeJobs} / 3</h3>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card">
              <div className="card-body">
                <h6 className="text-muted">Rating ({dashboard.feedbackCount} reviews)</h6>
                <h3 className="mb-0">
                  {dashboard.averageRating !== null ? `${dashboard.averageRating} / 5` : 'No ratings yet'}
                </h3>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DISPATCHER VIEW */}
      {dashboard.role === 'DISPATCHER' && (
        <>
          <div className="card mb-4">
            <div className="card-body">
              <h5 className="card-title">
                Unassigned OPEN Requests ({dashboard.unassignedOpenCount})
              </h5>
              {dashboard.unassignedOpenRequests.length === 0 ? (
                <p className="text-muted mb-0">All open requests are assigned.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Title</th>
                        <th>Priority</th>
                        <th>Category ID</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.unassignedOpenRequests.map((req) => (
                        <tr key={req.id}>
                          <td>#{req.id}</td>
                          <td>{req.title}</td>
                          <td>{req.priority}</td>
                          <td>#{req.categoryId}</td>
                          <td>
                            <Link to={`/requests/${req.id}`} className="btn btn-sm btn-primary">
                              Assign
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="row g-4">
            <div className="col-md-5">
              <div className="card h-100">
                <div className="card-body">
                  <h5 className="card-title">Requests by Category</h5>
                  <table className="table table-sm mb-0">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Active</th>
                        <th>Requests</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.countsByCategory.map((cat) => (
                        <tr key={cat.categoryId}>
                          <td>{cat.categoryName}</td>
                          <td>{cat.isActive ? 'Yes' : 'No'}</td>
                          <td>{cat.requestCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="col-md-7">
              <div className="card h-100">
                <div className="card-body">
                  <h5 className="card-title">Technician Workload & Ratings</h5>
                  <div className="table-responsive">
                    <table className="table table-sm mb-0">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Categories</th>
                          <th>Active</th>
                          <th>Avg Rating</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.technicianSummaries.map((tech) => (
                          <tr key={tech.technicianId}>
                            <td>{tech.fullName}</td>
                            <td>[{tech.supportedCategoryIds.join(', ')}]</td>
                            <td>{tech.activeWorkload} / 3</td>
                            <td>
                              {tech.averageRating !== null
                                ? `${tech.averageRating} (${tech.feedbackCount})`
                                : 'No ratings'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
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
