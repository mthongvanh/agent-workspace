import React, { useState, useEffect } from 'react';

const API_URL = 'http://localhost:3005/api';

const COLUMNS = [
  { id: 'backlog', title: 'To Do', class: 'col-todo', icon: '🎯' },
  { id: 'in-progress', title: 'In Progress', class: 'col-progress', icon: '⚙️' },
  { id: 'review', title: 'In Review', class: 'col-review', icon: '👁️' },
  { id: 'done', title: 'Completed', class: 'col-done', icon: '✅' }
];

function App() {
  const [tasks, setTasks] = useState([]);
  const [agents, setAgents] = useState([]);
  const [worktrees, setWorktrees] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [viewMode, setViewMode] = useState('kanban'); // 'kanban' | 'list'
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');
  const [expandedTasks, setExpandedTasks] = useState(new Set());
  const [collapsedGroups, setCollapsedGroups] = useState(new Set());
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    fetchData();
    document.documentElement.setAttribute('data-theme', theme);
    
    // SSE setup for auto-refresh
    const eventSource = new EventSource(`${API_URL}/events`);
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'update') {
        fetchData();
      }
    };

    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => {
      clearInterval(timer);
      eventSource.close();
    };
  }, [theme]);

  const fetchData = async () => {
    try {
      const res = await fetch(`${API_URL}/data`);
      const data = await res.json();
      setTasks(data.tasks);
      setAgents(data.agents);
      setWorktrees(data.worktrees);
    } catch (err) {
      console.error('Failed to fetch data:', err);
    }
  };

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
  };

  const updateTaskStatus = async (taskId, newStatus) => {
    try {
      await fetch(`${API_URL}/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      fetchData();
    } catch (err) {
      console.error('Failed to update task:', err);
    }
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const taskData = Object.fromEntries(formData.entries());

    try {
      if (editingTask?.id) {
        await fetch(`${API_URL}/tasks/${editingTask.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(taskData)
        });
      } else {
        await fetch(`${API_URL}/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...taskData, status: editingTask?.status || 'backlog' })
        });
      }
      setIsModalOpen(false);
      setEditingTask(null);
      setIsEditing(false);
      fetchData();
    } catch (err) {
      console.error('Failed to save task:', err);
    }
  };

  const deleteTask = async (id) => {
    if (!confirm('Are you sure?')) return;
    try {
      await fetch(`${API_URL}/tasks/${id}`, { method: 'DELETE' });
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      console.error('Failed to delete task:', err);
    }
  };

  const toggleExpand = (id) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(id)) newExpanded.delete(id);
    else newExpanded.add(id);
    setExpandedTasks(newExpanded);
  };

  const toggleGroup = (statusId) => {
    const newCollapsed = new Set(collapsedGroups);
    if (newCollapsed.has(statusId)) newCollapsed.delete(statusId);
    else newCollapsed.add(statusId);
    setCollapsedGroups(newCollapsed);
  };

  const getWaitTime = (statusChangedAt) => {
    if (!statusChangedAt) return '0m';
    const diff = Math.floor((now - new Date(statusChangedAt)) / 60000);
    if (diff < 60) return `${diff}m`;
    const hours = Math.floor(diff / 60);
    if (hours < 24) return `${hours}h ${diff % 60}m`;
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h`;
  };

  const openTask = (task, forceEdit = false) => {
    setEditingTask(task);
    setIsEditing(forceEdit || !task.id);
    setIsModalOpen(true);
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <h2 style={{ fontWeight: 800 }}>Agentic Workspace</h2>
        <div className="header-actions">
          <div className="view-toggle">
            <button className={viewMode === 'kanban' ? 'active' : ''} onClick={() => setViewMode('kanban')}>Kanban</button>
            <button className={viewMode === 'list' ? 'active' : ''} onClick={() => setViewMode('list')}>Table</button>
          </div>
          <button className="theme-btn" onClick={toggleTheme}>
            {theme === 'light' ? '🌙' : '☀️'}
          </button>
          <button className="add-segment-btn" onClick={() => openTask(null, true)}>+ New Protocol</button>
        </div>
      </header>

      <main className="board-wrapper">
        {viewMode === 'kanban' ? (
          <div className="swimlane-layout">
            <div className="kanban-header-grid">
              {COLUMNS.map(col => (
                <div key={col.id} className="header-cell">
                  <div className="status-label">
                    <div className={`status-dot dot-${col.id}`}></div>
                    {col.title}
                  </div>
                  <div className="count-badge">
                    {tasks.filter(t => t.status === col.id).length}
                  </div>
                </div>
              ))}
            </div>

            {agents.filter(agent => tasks.some(t => t.agent === agent)).map(agent => (
              <div key={agent} className="agent-swimlane">
                <div className="agent-info">
                  <div className="agent-avatar">{agent[agent.length-1]}</div>
                  {agent} Protocol
                </div>
                
                <div className="kanban-grid">
                  {COLUMNS.map(col => (
                    <div key={`${agent}-${col.id}`} className="task-list">
                      {tasks.filter(t => t.agent === agent && t.status === col.id).map(task => (
                        <div key={task.id} className={`task-card card-${col.id}`}>
                          <div className="task-title" onClick={() => openTask(task, false)}>
                            {task.title}
                          </div>

                          <div className="card-meta">
                            {col.id === 'done' && (
                              <button onClick={() => deleteTask(task.id)} className="delete-btn" title="Delete Task">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                              </button>
                            )}
                          </div>
                          <div 
                            className={`task-description ${expandedTasks.has(task.id) ? 'expanded' : ''}`}
                            onClick={() => toggleExpand(task.id)}
                          >
                            {task.description}
                          </div>
                          <div className="card-footer">
                            <div className="wait-pill">⏳ {getWaitTime(task.statusChangedAt || task.createdAt)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="table-view">
            <div className="table-header-row">
              <div className="col-name">Name</div>
              <div className="col-wait">Wait Time</div>
              <div className="col-assignee">Assignee</div>
            </div>

            {COLUMNS.map(col => (
              <div key={col.id} className="table-group">
                <div className="group-header" onClick={() => toggleGroup(col.id)}>
                  <span className={`arw ${collapsedGroups.has(col.id) ? '' : 'down'}`}>▶</span>
                  <span className={`status-pill-header ${col.id}`}>{col.title}</span>
                  <span className="group-count">{tasks.filter(t => t.status === col.id).length}</span>
                </div>
                
                {!collapsedGroups.has(col.id) && (
                  <div className="group-content">
                    {tasks.filter(t => t.status === col.id).map(task => (
                      <div key={task.id} className="table-row" onClick={() => openTask(task, false)}>
                        <div className="col-name">
                          <span className="task-icon">{col.icon}</span>
                          <span className="task-name-text">{task.title}</span>
                        </div>
                        <div className="col-wait">{getWaitTime(task.statusChangedAt || task.createdAt)}</div>
                        <div className="col-assignee">
                          <div className="assignee-circle" title={task.agent}>
                            {task.agent.split(' ').map(n => n[0]).join('')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>

      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal">
            {!isEditing ? (
              <div className="read-only-view">
                <div className="modal-header">
                  <h2>Protocol Details</h2>
                  <button className="btn-edit" onClick={() => setIsEditing(true)}>Edit Protocol</button>
                </div>
                
                <div className="detail-item">
                  <label>Header</label>
                  <div className="detail-value title">{editingTask.title}</div>
                </div>
                
                <div className="detail-item">
                  <label>Definition</label>
                  <div className="detail-value desc">{editingTask.description}</div>
                </div>
                
                <div className="detail-grid">
                  <div className="detail-item">
                    <label>System Environment</label>
                    <div className="detail-value">{editingTask.worktree}</div>
                  </div>
                  <div className="detail-item">
                    <label>Assigned Node</label>
                    <div className="detail-value">{editingTask.agent}</div>
                  </div>
                </div>

                <div className="detail-item">
                  <label>Current Status</label>
                  <div className="detail-value status">
                    <span className={`status-pill ${editingTask.status}`}>
                      {COLUMNS.find(c => c.id === editingTask.status)?.title}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '2rem' }}>
                  {editingTask.status === 'done' && (
                    <button onClick={() => deleteTask(editingTask.id)} style={{ border: 'none', background: 'transparent', color: '#ff3b30', fontWeight: 600, cursor: 'pointer', marginRight: 'auto' }}>Delete Task</button>
                  )}
                  <button onClick={() => setIsModalOpen(false)} style={{ border: 'none', background: 'transparent', color: 'var(--text-dim)', fontWeight: 600, cursor: 'pointer' }}>Close</button>
                </div>
              </div>
            ) : (
              <div className="edit-view">
                <h2 style={{ marginBottom: '1.5rem' }}>{editingTask?.id ? 'Modify Protocol' : 'Initialize Protocol'}</h2>
                <form onSubmit={handleSaveTask}>
                  <div className="form-group">
                    <label>Task Title</label>
                    <input name="title" defaultValue={editingTask?.title} placeholder="Protocol Identifier" required />
                  </div>
                  <div className="form-group">
                    <label>Description</label>
                    <textarea name="description" defaultValue={editingTask?.description} rows={5} placeholder="Detailed instructions..." required />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                      <label>Worktree</label>
                      <select name="worktree" defaultValue={editingTask?.worktree || worktrees[0]}>
                        {worktrees.map(w => <option key={w} value={w}>{w}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Agent</label>
                      <select name="agent" defaultValue={editingTask?.agent || agents[0]}>
                        {agents.map(a => <option key={a} value={a}>{a}</option>)}
                      </select>
                    </div>
                  </div>
                  {editingTask?.id && (
                    <div className="form-group">
                      <label>Current Status</label>
                      <select name="status" defaultValue={editingTask?.status}>
                        {COLUMNS.map(col => <option key={col.id} value={col.id}>{col.title}</option>)}
                      </select>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                    <button type="button" onClick={() => editingTask?.id ? setIsEditing(false) : setIsModalOpen(false)} style={{ border: 'none', background: 'transparent', color: 'var(--text-dim)', fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
                    <button type="submit" style={{ background: 'var(--todo-clr)', color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '12px', fontWeight: 600, cursor: 'pointer' }}>Save Changes</button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
