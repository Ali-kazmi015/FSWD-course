import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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

export default function RequestDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [reqData, setReqData] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Form states for role-specific actions
  const [editTitle, setEditTitle] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editPriority, setEditPriority] = useState('MEDIUM');
  const [technicianId, setTechnicianId] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  async function loadDetails() {
    try {
      const data = await apiRequest(`/requests/${id}`);
      setReqData(data);
      setEditTitle(data.title);
      setEditRoom(data.room);
      setEditPriority(data.priority);
      setError('');

      if (user.role === 'DISPATCHER' && data.status === 'OPEN') {
        const dash = await apiRequest('/dashboard');
        setTechnicians(dash.technicianSummaries || []);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadDetails();
  }, [id]);

  async function runAction(label, path, method = 'PATCH', body = undefined) {
    setError('');
    setNotice('');
    try {
      await apiRequest(path, {
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      setNotice(label);
      setResolutionNote('');
      setReopenReason('');
      setComment('');
      await loadDetails();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!reqData && error) {
    return (
      <div className="container my-5">
        <div className="alert alert-danger">{error}</div>
        <Link to="/requests" className="btn btn-outline-secondary btn-sm">
          Back to Requests
        </Link>
      </div>
    );
  }

  if (!reqData) {
    return (
      <div className="container my-5">
        <p className="text-muted">Loading request details...</p>
      </div>
    );
  }

  const isOwner = user.role === 'REQUESTER' && user.id === reqData.requesterId;
  const isAssignedTech =
    user.role === 'TECHNICIAN' && user.id === reqData.assignedTechnicianId;

  return (
    <div className="container my-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2>
          Request #{reqData.id}{' '}
          <span className={`badge fs-6 ${STATUS_BADGES[reqData.status]}`}>
            {reqData.status}
          </span>
        </h2>
        <Link to="/requests" className="btn btn-outline-secondary btn-sm">
          Back to Requests
        </Link>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-4">
        <div className="col-lg-7">
          {/* Request Information */}
          <div className="card mb-4">
            <div className="card-body">
              <h4 className="card-title">{reqData.title}</h4>
              <p className="text-muted">{reqData.description}</p>
              <hr />
              <div className="row g-2 small">
                <div className="col-6">
                  <strong>Category:</strong> {reqData.category?.name || `#${reqData.categoryId}`}
                </div>
                <div className="col-6">
                  <strong>Priority:</strong> {reqData.priority}
                </div>
                <div className="col-6">
                  <strong>Building:</strong> {reqData.building}
                </div>
                <div className="col-6">
                  <strong>Room:</strong> {reqData.room}
                </div>
                <div className="col-6">
                  <strong>Requester ID:</strong> #{reqData.requesterId}
                </div>
                <div className="col-6">
                  <strong>Assigned Technician:</strong>{' '}
                  {reqData.assignedTechnician
                    ? `${reqData.assignedTechnician.fullName} (#${reqData.assignedTechnician.id})`
                    : 'Not assigned'}
                </div>
              </div>
            </div>
          </div>

          {/* Feedback Display */}
          {reqData.feedback && (
            <div className="card mb-4 border-success">
              <div className="card-body">
                <h5 className="card-title">Submitted Feedback</h5>
                <p className="mb-1">
                  <strong>Rating:</strong> {reqData.feedback.rating} / 5
                </p>
                {reqData.feedback.comment && (
                  <p className="mb-0 text-muted">"{reqData.feedback.comment}"</p>
                )}
              </div>
            </div>
          )}

          {/* Chronological Audit History */}
          <div className="card">
            <div className="card-body">
              <h5 className="card-title">Status History</h5>
              <ul className="list-group list-group-flush">
                {(reqData.statusHistory || []).map((entry, idx) => (
                  <li className="list-group-item px-0" key={idx}>
                    <div className="d-flex justify-content-between">
                      <strong>
                        {entry.oldStatus ? `${entry.oldStatus} → ` : ''}
                        {entry.newStatus}
                      </strong>
                      <small className="text-muted">
                        {new Date(entry.timestamp).toLocaleString()}
                      </small>
                    </div>
                    <small className="text-muted d-block">
                      Actor #{entry.actorId}
                      {entry.note ? ` — ${entry.note}` : ''}
                    </small>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Role-Specific Actions Column */}
        <div className="col-lg-5">
          {/* Requester + OPEN: Edit or Cancel */}
          {isOwner && reqData.status === 'OPEN' && (
            <div className="card mb-3">
              <div className="card-body">
                <h5 className="card-title">Edit OPEN Request</h5>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction('Request updated.', `/requests/${id}`, 'PATCH', {
                      title: editTitle,
                      room: editRoom,
                      priority: editPriority,
                    });
                  }}
                >
                  <div className="mb-2">
                    <label className="form-label small">Title</label>
                    <input
                      className="form-control form-control-sm"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label className="form-label small">Room</label>
                      <input
                        className="form-control form-control-sm"
                        value={editRoom}
                        onChange={(e) => setEditRoom(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small">Priority</label>
                      <select
                        className="form-select form-select-sm"
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value)}
                      >
                        <option value="LOW">LOW</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HIGH">HIGH</option>
                      </select>
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm w-100 mb-2">
                    Save Changes
                  </button>
                </form>
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm w-100"
                  onClick={() =>
                    runAction('Request cancelled.', `/requests/${id}/cancel`, 'PATCH')
                  }
                >
                  Cancel Request
                </button>
              </div>
            </div>
          )}

          {/* Dispatcher + OPEN: Assign Technician */}
          {user.role === 'DISPATCHER' && reqData.status === 'OPEN' && (
            <div className="card mb-3">
              <div className="card-body">
                <h5 className="card-title">Assign Technician</h5>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction('Technician assigned.', `/requests/${id}/assign`, 'PATCH', {
                      technicianId: Number(technicianId),
                    });
                  }}
                >
                  <div className="mb-3">
                    <label className="form-label small">Choose Technician</label>
                    <select
                      className="form-select form-select-sm"
                      value={technicianId}
                      onChange={(e) => setTechnicianId(e.target.value)}
                      required
                    >
                      <option value="">Select technician...</option>
                      {technicians.map((tech) => (
                        <option key={tech.technicianId} value={tech.technicianId}>
                          {tech.fullName} — Categories [{tech.supportedCategoryIds.join(', ')}] — Load {tech.activeWorkload}/3
                        </option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm w-100">
                    Assign Technician
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Technician + ASSIGNED: Start Work */}
          {isAssignedTech && reqData.status === 'ASSIGNED' && (
            <div className="card mb-3">
              <div className="card-body">
                <h5 className="card-title">Technician Action</h5>
                <button
                  type="button"
                  className="btn btn-primary w-100"
                  onClick={() => runAction('Work started.', `/requests/${id}/start`, 'PATCH')}
                >
                  Start Work
                </button>
              </div>
            </div>
          )}

          {/* Technician + IN_PROGRESS: Resolve */}
          {isAssignedTech && reqData.status === 'IN_PROGRESS' && (
            <div className="card mb-3">
              <div className="card-body">
                <h5 className="card-title">Resolve Request</h5>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction('Request resolved.', `/requests/${id}/resolve`, 'PATCH', {
                      resolutionNote,
                    });
                  }}
                >
                  <div className="mb-3">
                    <label className="form-label small">
                      Resolution Note (20–1000 chars)
                    </label>
                    <textarea
                      className="form-control form-control-sm"
                      rows="3"
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      placeholder="Explain what you repaired..."
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-success btn-sm w-100">
                    Mark as Resolved
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Requester + RESOLVED: Close */}
          {isOwner && reqData.status === 'RESOLVED' && (
            <div className="card mb-3">
              <div className="card-body">
                <h5 className="card-title">Confirm Repair</h5>
                <p className="small text-muted">
                  Confirm the repair is complete to close this request.
                </p>
                <button
                  type="button"
                  className="btn btn-success w-100"
                  onClick={() => runAction('Request closed.', `/requests/${id}/close`, 'PATCH')}
                >
                  Confirm & Close Request
                </button>
              </div>
            </div>
          )}

          {/* Requester + CLOSED: Feedback & Reopen */}
          {isOwner && reqData.status === 'CLOSED' && (
            <>
              {!reqData.feedback && (
                <div className="card mb-3">
                  <div className="card-body">
                    <h5 className="card-title">Submit Feedback</h5>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const payload = { rating: Number(rating) };
                        if (comment.trim()) payload.comment = comment.trim();
                        runAction(
                          'Feedback submitted!',
                          `/requests/${id}/feedback`,
                          'POST',
                          payload,
                        );
                      }}
                    >
                      <div className="mb-2">
                        <label className="form-label small">Rating (1–5)</label>
                        <select
                          className="form-select form-select-sm"
                          value={rating}
                          onChange={(e) => setRating(e.target.value)}
                        >
                          <option value="5">5 - Excellent</option>
                          <option value="4">4 - Good</option>
                          <option value="3">3 - Okay</option>
                          <option value="2">2 - Poor</option>
                          <option value="1">1 - Bad</option>
                        </select>
                      </div>
                      <div className="mb-3">
                        <label className="form-label small">Comment (Optional)</label>
                        <textarea
                          className="form-control form-control-sm"
                          rows="2"
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                        />
                      </div>
                      <button type="submit" className="btn btn-primary btn-sm w-100">
                        Submit Feedback
                      </button>
                    </form>
                  </div>
                </div>
              )}

              <div className="card">
                <div className="card-body">
                  <h5 className="card-title">Reopen Request</h5>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runAction('Request reopened.', `/requests/${id}/reopen`, 'PATCH', {
                        reason: reopenReason,
                      });
                    }}
                  >
                    <div className="mb-3">
                      <label className="form-label small">Reason (10–500 chars)</label>
                      <textarea
                        className="form-control form-control-sm"
                        rows="2"
                        value={reopenReason}
                        onChange={(e) => setReopenReason(e.target.value)}
                        placeholder="Why does this need to be reopened?"
                        required
                      />
                    </div>
                    <button type="submit" className="btn btn-outline-warning btn-sm w-100">
                      Reopen Request
                    </button>
                  </form>
                </div>
              </div>
            </>
          )}

          {/* Default info box when no action applies */}
          {!(
            (isOwner && ['OPEN', 'RESOLVED', 'CLOSED'].includes(reqData.status)) ||
            (user.role === 'DISPATCHER' && reqData.status === 'OPEN') ||
            (isAssignedTech && ['ASSIGNED', 'IN_PROGRESS'].includes(reqData.status))
          ) && (
            <div className="card">
              <div className="card-body">
                <h6 className="card-title mb-1">No Actions Available</h6>
                <p className="small text-muted mb-0">
                  There are no workflow actions for your role ({user.role}) when this request is{' '}
                  <strong>{reqData.status}</strong>.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
