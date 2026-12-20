import { useEffect, useState } from 'react';
import { apiRequest } from '../api';

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadCategories() {
    try {
      const [activeList, dash] = await Promise.all([
        apiRequest('/categories'),
        apiRequest('/dashboard'),
      ]);

      const activeById = new Map(activeList.map((c) => [c.id, c]));
      const merged = (dash.countsByCategory || []).map((item) => ({
        id: item.categoryId,
        name: item.categoryName,
        description: activeById.get(item.categoryId)?.description || '',
        isActive: item.isActive,
        requestCount: item.requestCount,
      }));

      setCategories(merged);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadCategories();
  }, []);

  async function handleCreate(event) {
    event.preventDefault();
    setError('');
    setNotice('');

    try {
      await apiRequest('/categories', {
        method: 'POST',
        body: JSON.stringify({ name, description }),
      });
      setName('');
      setDescription('');
      setNotice('Category created.');
      await loadCategories();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdate(event) {
    event.preventDefault();
    setError('');
    setNotice('');

    try {
      const payload = { name: editName };
      if (editDescription.trim()) payload.description = editDescription;
      await apiRequest(`/categories/${editingId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setEditingId(null);
      setNotice('Category updated.');
      await loadCategories();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeactivate(id) {
    setError('');
    setNotice('');

    try {
      await apiRequest(`/categories/${id}/deactivate`, { method: 'PATCH' });
      setNotice('Category deactivated.');
      await loadCategories();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container my-4">
      <h2 className="mb-3">Manage Categories</h2>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-4">
        <div className="col-md-5">
          <div className="card">
            <div className="card-body">
              <h5 className="card-title">Create New Category</h5>
              <form onSubmit={handleCreate}>
                <div className="mb-3">
                  <label className="form-label small">Name (3–50 chars)</label>
                  <input
                    className="form-control form-control-sm"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="HVAC Systems"
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small">Description (10–300 chars)</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows="2"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Air conditioning, heating, and ventilation repairs."
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-sm w-100">
                  Create Category
                </button>
              </form>
            </div>
          </div>

          {editingId !== null && (
            <div className="card mt-3 border-primary">
              <div className="card-body">
                <h5 className="card-title">Edit Category #{editingId}</h5>
                <form onSubmit={handleUpdate}>
                  <div className="mb-2">
                    <label className="form-label small">Name</label>
                    <input
                      className="form-control form-control-sm"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small">Description (optional)</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows="2"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                    />
                  </div>
                  <div className="d-flex gap-2">
                    <button type="submit" className="btn btn-primary btn-sm">
                      Save
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>

        <div className="col-md-7">
          <div className="card">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Status</th>
                    <th>Requests</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.id}>
                      <td>#{cat.id}</td>
                      <td>
                        <strong>{cat.name}</strong>
                        {cat.description && (
                          <div className="small text-muted">{cat.description}</div>
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge ${cat.isActive ? 'bg-success' : 'bg-secondary'}`}
                        >
                          {cat.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>{cat.requestCount}</td>
                      <td>
                        <div className="d-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => {
                              setEditingId(cat.id);
                              setEditName(cat.name);
                              setEditDescription(cat.description);
                            }}
                          >
                            Edit
                          </button>
                          {cat.isActive && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleDeactivate(cat.id)}
                            >
                              Deactivate
                            </button>
                          )}
                        </div>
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
  );
}
