import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import './App.css';

const BACKEND = `http://${window.location.hostname}:8000`;
const API = `${BACKEND}/api/mi-product-rates/`;
const AUTH_API = `${BACKEND}/api/auth`;
const empty = { SERVICE: '', EXECUTIVE_LEVEL: '', RATE: '', CREATED_USER: '', UPDATED_USER: '', STATUS: 'Active', COMMENTS: '' };
const NAV_ITEMS = ['Dashboard', 'Product Rates', 'Administration', 'Reports'];

// Set token on axios globally
const setAuthToken = (token) => {
  if (token) axios.defaults.headers.common['Authorization'] = `Token ${token}`;
  else delete axios.defaults.headers.common['Authorization'];
};

export default function App() {
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Restore session from localStorage
  useEffect(() => {
    const token = localStorage.getItem('mi_token');
    const user = localStorage.getItem('mi_user');
    if (token && user) {
      setAuthToken(token);
      setAuthUser(JSON.parse(user));
    }
    setAuthLoading(false);
  }, []);

  const handleLogin = (user, token) => {
    localStorage.setItem('mi_token', token);
    localStorage.setItem('mi_user', JSON.stringify(user));
    setAuthToken(token);
    setAuthUser(user);
  };

  const handleLogout = async () => {
    try { await axios.post(`${AUTH_API}/logout/`); } catch {}
    localStorage.removeItem('mi_token');
    localStorage.removeItem('mi_user');
    setAuthToken(null);
    setAuthUser(null);
    setActiveModal(null);
  };
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(empty);
  const [file, setFile] = useState(null);
  const [editId, setEditId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState('');
  const [msgType, setMsgType] = useState('success');
  const [deleteId, setDeleteId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [activeNav, setActiveNav] = useState('Product Rates');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [activeModal, setActiveModal] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ name: '', email: '', role: 'Viewer' });
  const [inviteMsg, setInviteMsg] = useState('');
  const [notifications, setNotifications] = useState([]);
  const notifIdRef = useRef(1);
  const notifRef = useRef(null);
  const settingsRef = useRef(null);
  const profileRef = useRef(null);
  const isNavigating = useRef(false);

  const addNotification = (text) => {
    const id = notifIdRef.current++;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setNotifications(prev => [{ id, text, time, unread: true }, ...prev].slice(0, 20));
  };

  useEffect(() => {
    const cur = window.history.state;
    if (!cur || !cur.nav) window.history.replaceState({ nav: 'Product Rates' }, '', '#Product-Rates');
    else setActiveNav(cur.nav);
    const onPop = (e) => { if (e.state?.nav) { isNavigating.current = true; setActiveNav(e.state.nav); isNavigating.current = false; } };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigateTo = (item) => {
    if (activeNav === item) return;
    setActiveNav(item);
    window.history.pushState({ nav: item }, '', `#${item.replace(/\s+/g, '-')}`);
  };

  useEffect(() => {
    const h = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifications(false);
      if (settingsRef.current && !settingsRef.current.contains(e.target)) setShowSettings(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setShowProfile(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const fetchRecords = () => {
    axios.get(API).then(res => setRecords(res.data)).catch(err => {
      if (!err?.response) notify('Cannot reach server. Make sure Django is running on port 8000.', 'error');
    });
  };
  useEffect(() => { fetchRecords(); }, []);

  const notify = (msg, type = 'success') => { setMsgType(type); setMessage(msg); setTimeout(() => setMessage(''), 3000); };
  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async () => {
    if (!form.SERVICE || !form.EXECUTIVE_LEVEL || !form.RATE || !form.CREATED_USER) { notify('Please fill all required fields.', 'error'); return; }
    if (isNaN(form.RATE) || Number(form.RATE) <= 0) { notify('Rate must be a valid positive number.', 'error'); return; }
    const data = new FormData();
    Object.keys(form).forEach(k => { if (k === 'RATE') data.append(k, Number(form[k]).toFixed(1)); else data.append(k, form[k]); });
    if (file) data.append('ATTACHMENT', file);
    try {
      if (editId) { await axios.patch(`${API}${editId}/`, data); notify('Record updated successfully!'); addNotification(`Record updated: ${form.SERVICE} (${form.EXECUTIVE_LEVEL})`); }
      else { await axios.post(API, data); notify('Record added successfully!'); addNotification(`New record added: ${form.SERVICE} (${form.EXECUTIVE_LEVEL})`); }
      setForm(empty); setFile(null); setEditId(null); setShowForm(false); fetchRecords();
    } catch (err) {
      if (!err?.response) { notify('Cannot reach server. Make sure Django is running on port 8000.', 'error'); return; }
      const errData = err.response.data;
      if (errData && typeof errData === 'object') notify(Object.entries(errData).map(([f, m]) => `${f}: ${Array.isArray(m) ? m.join(', ') : m}`).join(' | '), 'error');
      else notify(`Server error ${err.response.status}`, 'error');
    }
  };

  const handleEdit = (r) => { setForm({ SERVICE: r.SERVICE, EXECUTIVE_LEVEL: r.EXECUTIVE_LEVEL, RATE: r.RATE, CREATED_USER: r.CREATED_USER, UPDATED_USER: r.UPDATED_USER || '', STATUS: r.STATUS, COMMENTS: r.COMMENTS || '' }); setEditId(r.id); setShowForm(true); setFile(null); };

  const handleInvite = () => {
    if (!inviteForm.name || !inviteForm.email) { setInviteMsg('Please fill all required fields.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteForm.email)) { setInviteMsg('Please enter a valid email address.'); return; }
    setInviteMsg('success');
  };

  const handleDelete = async () => {
    const rec = records.find(r => r.id === deleteId);
    await axios.delete(`${API}${deleteId}/`);
    setDeleteId(null); notify('Record deleted successfully!'); addNotification(`Record deleted: ${rec?.SERVICE || deleteId}`); fetchRecords();
  };

  const filtered = records.filter(r => {
    const ms = r.SERVICE?.toLowerCase().includes(search.toLowerCase()) || r.SR_ID?.toLowerCase().includes(search.toLowerCase());
    return ms && (statusFilter === 'All' || r.STATUS === statusFilter);
  });
  const activeCount = records.filter(r => r.STATUS === 'Active').length;
  const unreadCount = notifications.filter(n => n.unread).length;

  if (authLoading) return <div className="auth-loading"><div className="auth-spinner" /></div>;
  if (!authUser) return <LoginPage onLogin={handleLogin} />;

  return (
    <div className="layout">
      <aside className={`sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="sidebar-brand"><div className="brand-label">PRODUCT RATES V2.0</div><div className="brand-title">MI Management</div></div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map(item => (
            <div key={item} className={`nav-item ${activeNav === item ? 'active' : ''}`} onClick={() => { navigateTo(item); setSidebarOpen(false); }}>
              <span className="nav-icon">{item === 'Dashboard' && <DashIcon />}{item === 'Product Rates' && <RatesIcon />}{item === 'Administration' && <AdminIcon />}{item === 'Reports' && <ReportsIcon />}</span>
              {item}
            </div>
          ))}
        </nav>
        <button className="btn-add-sidebar" onClick={() => { setShowForm(true); setEditId(null); setForm(empty); setSidebarOpen(false); }}><span style={{ fontSize: 18, marginRight: 8 }}>+</span> Add New Rate</button>
      </aside>
      {sidebarOpen && <div className="sidebar-overlay open" onClick={() => setSidebarOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button className="hamburger" aria-label="Menu" onClick={() => setSidebarOpen(v => !v)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <div className="topbar-nav">
            {NAV_ITEMS.map(item => (<span key={item} className={`topbar-link ${activeNav === item ? 'active' : ''}`} onClick={() => navigateTo(item)}>{item}</span>))}
          </div>
          <div className="topbar-right">
            <input className="topbar-search" placeholder="Quick Search..." value={search} onChange={e => setSearch(e.target.value)} />

            {/* Bell */}
            <div className="icon-btn-wrap" ref={notifRef}>
              <button className={`icon-btn ${showNotifications ? 'active' : ''}`} aria-label="Notifications"
                onClick={() => { const o = !showNotifications; setShowNotifications(o); setShowSettings(false); setShowProfile(false); if (o) setNotifications(prev => prev.map(n => ({ ...n, unread: false }))); }}>
                <BellIcon />
                {unreadCount > 0 && <span className="badge-dot">{unreadCount}</span>}
              </button>
              {showNotifications && (
                <div className="dropdown notif-dropdown">
                  <div className="dropdown-header"><span>Notifications</span><span className="notif-count">{unreadCount} new</span></div>
                  <div className="notif-list">
                    {notifications.length === 0 && <div className="notif-empty">No notifications yet</div>}
                    {notifications.map(n => (
                      <div key={n.id} className={`notif-item ${n.unread ? 'unread' : ''}`}>
                        <div className="notif-dot" /><div className="notif-body"><div className="notif-text">{n.text}</div><div className="notif-time">{n.time}</div></div>
                      </div>
                    ))}
                  </div>
                  <div className="dropdown-footer">View all notifications</div>
                </div>
              )}
            </div>

            {/* Settings */}
            <div className="icon-btn-wrap" ref={settingsRef}>
              <button className={`icon-btn ${showSettings ? 'active' : ''}`} aria-label="Settings"
                onClick={() => { setShowSettings(v => !v); setShowNotifications(false); setShowProfile(false); }}>
                <SettingsIcon />
              </button>
              {showSettings && (
                <div className="dropdown settings-dropdown">
                  <div className="dropdown-header"><span>Settings</span></div>
                  <div className="settings-list">
                    {['General', 'Appearance', 'Notifications', 'Security', 'API Access'].map(s => (
                      <div key={s} className="settings-item" onClick={() => { setActiveModal('settings-' + s.toLowerCase().replace(/ /g, '-')); setShowSettings(false); }}>
                        <span>{s}</span><ChevronIcon />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile */}
            <div className="icon-btn-wrap" ref={profileRef}>
              <button className={`avatar ${showProfile ? 'avatar-active' : ''}`} aria-label="Account"
                onClick={() => { setShowProfile(v => !v); setShowNotifications(false); setShowSettings(false); }}>{authUser?.username?.[0]?.toUpperCase() || 'A'}</button>
              {showProfile && (
                <div className="dropdown profile-dropdown">
                  <div className="profile-info">
                    <div className="profile-avatar-lg">{authUser?.username?.[0]?.toUpperCase() || 'A'}</div>
                    <div><div className="profile-name">{authUser?.first_name ? `${authUser.first_name} ${authUser.last_name}` : authUser?.username}</div><div className="profile-email">{authUser?.email || ''}</div></div>
                  </div>
                  <div className="dropdown-divider" />
                  <div className="settings-list">
                    <div className="settings-item" onClick={() => { setActiveModal('profile'); setShowProfile(false); }}><span className="profile-menu-icon"><ProfileIcon /></span> My Profile</div>
                    <div className="settings-item" onClick={() => { setActiveModal('account'); setShowProfile(false); }}><span className="profile-menu-icon"><AccountSettingsIcon /></span> Account Settings</div>
                    <div className="settings-item" onClick={() => { setActiveModal('help'); setShowProfile(false); }}><span className="profile-menu-icon"><HelpIcon /></span> Help &amp; Support</div>
                  </div>
                  <div className="dropdown-divider" />
                  <div className="settings-item logout-item" onClick={() => { setActiveModal('signout'); setShowProfile(false); }}><span className="profile-menu-icon"><SignOutIcon /></span> Sign Out</div>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="content">
          <div className="breadcrumb">Management &rsaquo; <span className="bc-active">{activeNav}</span></div>
          {activeNav === 'Product Rates' && (
            <>
              <div className="page-header">
                <div><h1 className="page-title">MI Product Rates Dashboard</h1><p className="page-sub">Manage and monitor mortgage insurance product rates across all service levels and regions.</p></div>
                <div className="page-actions">
                  <button className="btn-export" onClick={() => { const csv = ['SR_ID,Service,Executive Level,Rate,Status,Created By', ...filtered.map(r => `${r.SR_ID},${r.SERVICE},${r.EXECUTIVE_LEVEL},${r.RATE},${r.STATUS},${r.CREATED_USER}`)].join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv])); a.download = 'mi_rates.csv'; a.click(); }}>Export CSV</button>
                </div>
              </div>
              {message && <div className={`toast ${msgType}`}>{message}</div>}
              <div className="filter-bar">
                <div className="filter-group"><div className="filter-label">SEARCH FILTERS</div><div className="search-row"><input className="search-input" placeholder="Search by Service or SR_ID" value={search} onChange={e => setSearch(e.target.value)} /><button className="btn-apply">Apply</button></div></div>
                <div className="filter-group"><div className="filter-label">RATE STATUS</div><select className="status-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="All">All</option><option value="Active">Active</option><option value="Inactive">Inactive</option></select></div>
                <div className="filter-group stat-card"><div className="filter-label">TOTAL RECORDS</div><div className="stat-number">{records.length}</div><div className="stat-active">{activeCount} Active</div></div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>SR_ID</th><th>SERVICE TYPE</th><th>EXECUTIVE LEVEL</th><th>RATE (%)</th><th>STATUS</th><th>CREATED USER</th><th>COMMENTS</th><th>ATTACHMENT</th><th>ACTIONS</th></tr></thead>
                  <tbody>
                    {filtered.length === 0 && <tr><td colSpan="9" className="empty-row">No records found.</td></tr>}
                    {filtered.map(r => (
                      <tr key={r.id}>
                        <td><span className="sr-id-link">{r.SR_ID}</span></td>
                        <td>{r.SERVICE}</td><td>{r.EXECUTIVE_LEVEL}</td>
                        <td>{Number(r.RATE).toFixed(1)}</td>
                        <td><span className={`badge ${r.STATUS}`}>{r.STATUS}</span></td>
                        <td><div className="user-cell"><div className="user-avatar">{r.CREATED_USER?.[0]?.toUpperCase()}</div>{r.CREATED_USER}</div></td>
                        <td>{r.COMMENTS || '—'}</td>
                        <td>{r.ATTACHMENT ? <a href={`${BACKEND}${r.ATTACHMENT}`} target="_blank" rel="noreferrer">View File</a> : '—'}</td>
                        <td><button className="btn-edit" onClick={() => handleEdit(r)}>Edit</button><button className="btn-del" onClick={() => setDeleteId(r.id)}>Delete</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="table-footer">Showing {filtered.length} of {records.length} entries</div>
              </div>
            </>
          )}
          {activeNav === 'Dashboard' && <DashboardPage records={records} activeCount={activeCount} navigateTo={navigateTo} />}
          {activeNav === 'Administration' && <AdministrationPage setActiveModal={setActiveModal} setInviteForm={setInviteForm} setInviteMsg={setInviteMsg} />}
          {activeNav === 'Reports' && <ReportsPage records={records} />}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showForm && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowForm(false)}>
          <div className="modal">
            <div className="modal-head"><h2>{editId ? 'Edit Record' : 'Add New Rate'}</h2><button className="modal-close" onClick={() => setShowForm(false)}>×</button></div>
            <div className="form-grid">
              <label>Service *<input name="SERVICE" value={form.SERVICE} onChange={handleChange} placeholder="Enter service name" /></label>
              <label>Executive Level *<input name="EXECUTIVE_LEVEL" value={form.EXECUTIVE_LEVEL} onChange={handleChange} placeholder="e.g. Platinum" /></label>
              <label>Rate *<input name="RATE" type="number" step="0.1" value={form.RATE} onChange={handleChange} placeholder="0.0" /></label>
              <label>Status<select name="STATUS" value={form.STATUS} onChange={handleChange}><option>Active</option><option>Inactive</option></select></label>
              <label>Created By *<input name="CREATED_USER" value={form.CREATED_USER} onChange={handleChange} placeholder="Your name" /></label>
              <label>Updated By<input name="UPDATED_USER" value={form.UPDATED_USER} onChange={handleChange} placeholder="Updater name" /></label>
              <label style={{ gridColumn: 'span 2' }}>Comments<input name="COMMENTS" value={form.COMMENTS} onChange={handleChange} placeholder="Optional" /></label>
              <label style={{ gridColumn: 'span 2' }}>Attachment<input type="file" onChange={e => setFile(e.target.files[0])} /></label>
            </div>
            <div className="modal-actions"><button className="btn-cancel" onClick={() => setShowForm(false)}>Cancel</button><button className="btn-save" onClick={handleSubmit}>{editId ? 'Update' : 'Save Record'}</button></div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteId && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setDeleteId(null)}>
          <div className="modal small">
            <h2>Confirm Delete</h2><p>Are you sure you want to delete this record? This cannot be undone.</p>
            <div className="modal-actions"><button className="btn-cancel" onClick={() => setDeleteId(null)}>Cancel</button><button className="btn-delete-confirm" onClick={handleDelete}>Delete</button></div>
          </div>
        </div>
      )}

      {/* My Profile */}
      {activeModal === 'profile' && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal modal-lg">
            <div className="modal-head"><h2>My Profile</h2><button className="modal-close" onClick={() => setActiveModal(null)}>×</button></div>
            <div className="profile-modal-body">
              <div className="profile-modal-avatar">A</div>
              <div><div className="profile-modal-name">Admin User</div><div className="profile-modal-role">Administrator</div><div className="profile-modal-email">admin@mirates.com</div></div>
            </div>
            <div className="profile-modal-fields">
              <div className="profile-field-group"><label>Full Name</label><input defaultValue="Admin User" /></div>
              <div className="profile-field-group"><label>Email Address</label><input defaultValue="admin@mirates.com" /></div>
              <div className="profile-field-group"><label>Role</label><input defaultValue="Administrator" disabled /></div>
              <div className="profile-field-group"><label>Department</label><input defaultValue="MI Management" /></div>
            </div>
            <div className="modal-actions"><button className="btn-cancel" onClick={() => setActiveModal(null)}>Cancel</button><button className="btn-save" onClick={() => setActiveModal(null)}>Save Changes</button></div>
          </div>
        </div>
      )}

      {/* Account Settings */}
      {activeModal === 'account' && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal modal-lg">
            <div className="modal-head"><h2>Account Settings</h2><button className="modal-close" onClick={() => setActiveModal(null)}>×</button></div>
            <div className="settings-section">
              <div className="settings-section-title">Security</div>
              <div className="profile-modal-fields">
                <div className="profile-field-group"><label>Current Password</label><input type="password" placeholder="Enter current password" /></div>
                <div className="profile-field-group"><label>New Password</label><input type="password" placeholder="Enter new password" /></div>
                <div className="profile-field-group"><label>Confirm New Password</label><input type="password" placeholder="Confirm new password" /></div>
              </div>
            </div>
            <div className="settings-section">
              <div className="settings-section-title">Preferences</div>
              <div className="pref-row"><div className="pref-info"><div className="pref-label">Email Notifications</div><div className="pref-desc">Receive email alerts for record changes</div></div><label className="toggle"><input type="checkbox" defaultChecked /><span className="toggle-slider" /></label></div>
              <div className="pref-row"><div className="pref-info"><div className="pref-label">Two-Factor Authentication</div><div className="pref-desc">Add an extra layer of security</div></div><label className="toggle"><input type="checkbox" /><span className="toggle-slider" /></label></div>
            </div>
            <div className="modal-actions"><button className="btn-cancel" onClick={() => setActiveModal(null)}>Cancel</button><button className="btn-save" onClick={() => setActiveModal(null)}>Save Changes</button></div>
          </div>
        </div>
      )}

      {/* Help & Support */}
      {activeModal === 'help' && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal modal-lg">
            <div className="modal-head"><h2>Help &amp; Support</h2><button className="modal-close" onClick={() => setActiveModal(null)}>×</button></div>
            <div className="help-grid">
              {[{ icon: <HelpIcon />, title: 'Documentation', desc: 'Browse guides and API references.' }, { icon: <BellIcon />, title: 'Release Notes', desc: "See what's new in the latest version." }, { icon: <ProfileIcon />, title: 'Contact Support', desc: 'Reach out to our support team.' }, { icon: <RatesIcon />, title: 'FAQs', desc: 'Find answers to common questions.' }].map(h => (
                <div key={h.title} className="help-card"><div className="help-card-icon">{h.icon}</div><div className="help-card-title">{h.title}</div><div className="help-card-desc">{h.desc}</div></div>
              ))}
            </div>
            <div className="help-contact"><div className="help-contact-label">Need direct help?</div><div className="help-contact-email">support@mirates.com</div></div>
            <div className="modal-actions"><button className="btn-save" onClick={() => setActiveModal(null)}>Close</button></div>
          </div>
        </div>
      )}

      {/* Sign Out */}
      {activeModal === 'signout' && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal small">
            <div className="signout-icon"><SignOutIcon /></div>
            <h2>Sign Out</h2><p>Are you sure you want to sign out of MI Management?</p>
            <div className="modal-actions"><button className="btn-cancel" onClick={() => setActiveModal(null)}>Cancel</button><button className="btn-delete-confirm" onClick={handleLogout}>Sign Out</button></div>
          </div>
        </div>
      )}

      {/* Settings Modals */}
      {activeModal && activeModal.startsWith('settings-') && (
        <SettingsModal activeTab={activeModal.replace('settings-', '')} onClose={() => setActiveModal(null)} />
      )}

      {/* Invite User Modal */}
      {activeModal === 'invite' && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal" style={{width:480}}>
            {inviteMsg === 'success' ? (
              <>
                <div className="invite-success">
                  <div className="invite-success-icon">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  </div>
                  <div className="invite-success-title">Invitation Sent!</div>
                  <div className="invite-success-desc">An invitation email has been sent to <strong>{inviteForm.email}</strong>. They will receive instructions to set up their account.</div>
                </div>
                <div className="modal-actions"><button className="btn-save" onClick={() => { setActiveModal(null); setInviteMsg(''); }}>Done</button></div>
              </>
            ) : (
              <>
                <div className="modal-head"><h2>Invite User</h2><button className="modal-close" onClick={() => setActiveModal(null)}>×</button></div>
                <div className="invite-desc">Send an invitation to a new team member. They will receive an email with instructions to join.</div>
                {inviteMsg && <div className="toast error" style={{marginBottom:12}}>{inviteMsg}</div>}
                <div className="profile-modal-fields" style={{gridTemplateColumns:'1fr'}}>
                  <div className="profile-field-group">
                    <label>Full Name *</label>
                    <input placeholder="e.g. John Smith" value={inviteForm.name} onChange={e => setInviteForm(f => ({...f, name: e.target.value}))} />
                  </div>
                  <div className="profile-field-group">
                    <label>Email Address *</label>
                    <input type="email" placeholder="e.g. john@company.com" value={inviteForm.email} onChange={e => setInviteForm(f => ({...f, email: e.target.value}))} />
                  </div>
                  <div className="profile-field-group">
                    <label>Role</label>
                    <select value={inviteForm.role} onChange={e => setInviteForm(f => ({...f, role: e.target.value}))} style={{padding:'9px 12px',border:'1px solid #e8e8e8',borderRadius:'7px',fontSize:'13px',outline:'none'}}>
                      <option value="Viewer">Viewer — Read-only access</option>
                      <option value="Editor">Editor — Create and edit records</option>
                      <option value="Administrator">Administrator — Full access</option>
                    </select>
                  </div>
                </div>
                <div className="invite-role-info">
                  {inviteForm.role === 'Viewer' && <span>This user can view all records but cannot make changes.</span>}
                  {inviteForm.role === 'Editor' && <span>This user can create and edit records, and export data.</span>}
                  {inviteForm.role === 'Administrator' && <span>This user will have full access including user management.</span>}
                </div>
                <div className="modal-actions">
                  <button className="btn-cancel" onClick={() => setActiveModal(null)}>Cancel</button>
                  <button className="btn-save" onClick={handleInvite}>Send Invitation</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// --- Login Page ---
function LoginPage({ onLogin }) {
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPass, setShowPass] = React.useState(false);
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) { setError('Please enter your username and password.'); return; }
    setLoading(true); setError('');
    try {
      const res = await axios.post(`${AUTH_API}/login/`, { username, password });
      onLogin(res.data, res.data.token);
    } catch (err) {
      setError(err?.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="login-brand-icon"><RatesIcon /></div>
          <div className="login-brand-name">MI Management</div>
          <div className="login-brand-sub">Product Rates v2.0</div>
        </div>
        <h2 className="login-title">Welcome back</h2>
        <p className="login-sub">Sign in to your account to continue</p>
        {error && <div className="toast error" style={{marginBottom:16}}>{error}</div>}
        <form onSubmit={handleSubmit} className="login-form">
          <div className="profile-field-group">
            <label>Username</label>
            <input autoFocus placeholder="Enter your username" value={username} onChange={e => setUsername(e.target.value)} />
          </div>
          <div className="profile-field-group" style={{position:'relative'}}>
            <label>Password</label>
            <input type={showPass ? 'text' : 'password'} placeholder="Enter your password" value={password} onChange={e => setPassword(e.target.value)} style={{paddingRight:40}} />
            <button type="button" className="pass-toggle" onClick={() => setShowPass(v => !v)}>
              {showPass ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
          <button type="submit" className="btn-save login-btn" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        <div className="login-footer">Secure access — MI Management System</div>
      </div>
    </div>
  );
}

// --- Settings Modal (no sidebar) ---
function SettingsModal({ activeTab, onClose }) {
  const [selectedColor, setSelectedColor] = React.useState(
    getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#4f46e5'
  );
  // Security state
  const [autoLogout, setAutoLogout] = React.useState(true);
  const [twoFA, setTwoFA] = React.useState(false);
  const [minPassLen, setMinPassLen] = React.useState(8);
  const [passExpiry, setPassExpiry] = React.useState(90);
  // Appearance state
  const [compactMode, setCompactMode] = React.useState(false);
  const [sidebarLabels, setSidebarLabels] = React.useState(true);
  // Notifications state
  const [notifPrefs, setNotifPrefs] = React.useState({ 'Record Created': true, 'Record Updated': true, 'Record Deleted': true, 'Export Completed': true, 'System Alerts': true });
  // General state
  const [appName, setAppName] = React.useState('MI Management');
  const [language, setLanguage] = React.useState('English');
  const [timezone, setTimezone] = React.useState('UTC');
  const [dateFormat, setDateFormat] = React.useState('MM/DD/YYYY');
  const [autoSave, setAutoSave] = React.useState(true);

  const ss = { padding:'9px 12px', border:'1px solid #e8e8e8', borderRadius:'7px', fontSize:'13px', outline:'none', width:'100%' };
  const titles = { general:'General Settings', appearance:'Appearance', notifications:'Notifications', security:'Security', 'api-access':'API Access' };

  const applyColor = (color) => {
    setSelectedColor(color);
    document.documentElement.style.setProperty('--accent', color);
    // Convert hex to rgba for accent-light
    const r = parseInt(color.slice(1,3),16);
    const g = parseInt(color.slice(3,5),16);
    const b = parseInt(color.slice(5,7),16);
    document.documentElement.style.setProperty('--accent-light', `rgba(${r},${g},${b},0.1)`);
  };

  const handleSave = () => {
    if (activeTab === 'appearance') {
      document.body.classList.toggle('compact-mode', compactMode);
    }
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-head"><h2>{titles[activeTab] || 'Settings'}</h2><button className="modal-close" onClick={onClose}>×</button></div>

        {activeTab === 'general' && <>
          <div className="profile-modal-fields">
            <div className="profile-field-group"><label>Application Name</label><input value={appName} onChange={e => setAppName(e.target.value)} /></div>
            <div className="profile-field-group"><label>Default Language</label><select style={ss} value={language} onChange={e => setLanguage(e.target.value)}><option>English</option><option>French</option><option>German</option></select></div>
            <div className="profile-field-group"><label>Timezone</label><select style={ss} value={timezone} onChange={e => setTimezone(e.target.value)}><option>UTC</option><option>EST (UTC-5)</option><option>PST (UTC-8)</option></select></div>
            <div className="profile-field-group"><label>Date Format</label><select style={ss} value={dateFormat} onChange={e => setDateFormat(e.target.value)}><option>MM/DD/YYYY</option><option>DD/MM/YYYY</option><option>YYYY-MM-DD</option></select></div>
          </div>
          <div className="pref-row"><div className="pref-info"><div className="pref-label">Auto-save records</div><div className="pref-desc">Automatically save form changes</div></div><label className="toggle"><input type="checkbox" checked={autoSave} onChange={e => setAutoSave(e.target.checked)} /><span className="toggle-slider" /></label></div>
        </>}

        {activeTab === 'appearance' && <>
          <div className="pref-row"><div className="pref-info"><div className="pref-label">Compact Mode</div><div className="pref-desc">Reduce spacing in tables and lists</div></div><label className="toggle"><input type="checkbox" checked={compactMode} onChange={e => setCompactMode(e.target.checked)} /><span className="toggle-slider" /></label></div>
          <div className="pref-row"><div className="pref-info"><div className="pref-label">Show Sidebar Labels</div><div className="pref-desc">Display text labels in the sidebar</div></div><label className="toggle"><input type="checkbox" checked={sidebarLabels} onChange={e => setSidebarLabels(e.target.checked)} /><span className="toggle-slider" /></label></div>
          <div className="settings-section-title" style={{marginTop:20}}>Accent Color</div>
          <div className="color-swatches">
            {['#4f46e5','#0ea5e9','#10b981','#f59e0b','#ef4444','#8b5cf6','#1a1a2e','#ec4899','#14b8a6','#f97316','#6366f1','#84cc16','#06b6d4','#a855f7','#e11d48','#0284c7','#059669','#d97706'].map(c => (
              <div key={c} className={`color-swatch ${selectedColor === c ? 'selected' : ''}`} style={{background:c}} onClick={() => applyColor(c)} title={c} />
            ))}
          </div>
        </>}

        {activeTab === 'notifications' && <>
          {Object.keys(notifPrefs).map(key => (
            <div key={key} className="pref-row">
              <div className="pref-info"><div className="pref-label">{key}</div><div className="pref-desc">{{ 'Record Created':'Notify when a new rate record is added','Record Updated':'Notify when an existing record is modified','Record Deleted':'Notify when a record is removed','Export Completed':'Notify when a CSV or Excel export finishes','System Alerts':'Notify about system-level events' }[key]}</div></div>
              <label className="toggle"><input type="checkbox" checked={notifPrefs[key]} onChange={e => setNotifPrefs(p => ({...p, [key]: e.target.checked}))} /><span className="toggle-slider" /></label>
            </div>
          ))}
        </>}

        {activeTab === 'security' && <>
          <div className="settings-section-title">Session</div>
          <div className="pref-row"><div className="pref-info"><div className="pref-label">Auto Logout</div><div className="pref-desc">Sign out after 30 minutes of inactivity</div></div><label className="toggle"><input type="checkbox" checked={autoLogout} onChange={e => setAutoLogout(e.target.checked)} /><span className="toggle-slider" /></label></div>
          <div className="pref-row"><div className="pref-info"><div className="pref-label">Two-Factor Authentication</div><div className="pref-desc">Require 2FA on every login</div></div><label className="toggle"><input type="checkbox" checked={twoFA} onChange={e => setTwoFA(e.target.checked)} /><span className="toggle-slider" /></label></div>
          {twoFA && (
            <div className="twofa-setup">
              <div className="twofa-title">Set up Two-Factor Authentication</div>
              <div className="twofa-body">
                <div className="twofa-qr">
                  <div className="qr-placeholder">
                    <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                      <rect x="4" y="4" width="28" height="28" rx="2" stroke="#1a1a2e" strokeWidth="3"/>
                      <rect x="12" y="12" width="12" height="12" rx="1" fill="#1a1a2e"/>
                      <rect x="48" y="4" width="28" height="28" rx="2" stroke="#1a1a2e" strokeWidth="3"/>
                      <rect x="56" y="12" width="12" height="12" rx="1" fill="#1a1a2e"/>
                      <rect x="4" y="48" width="28" height="28" rx="2" stroke="#1a1a2e" strokeWidth="3"/>
                      <rect x="12" y="56" width="12" height="12" rx="1" fill="#1a1a2e"/>
                      <rect x="48" y="48" width="8" height="8" rx="1" fill="#1a1a2e"/>
                      <rect x="60" y="48" width="8" height="8" rx="1" fill="#1a1a2e"/>
                      <rect x="48" y="60" width="8" height="8" rx="1" fill="#1a1a2e"/>
                      <rect x="60" y="60" width="8" height="8" rx="1" fill="#1a1a2e"/>
                    </svg>
                  </div>
                  <div className="twofa-qr-label">Scan with your authenticator app</div>
                </div>
                <div className="twofa-steps">
                  <div className="twofa-step"><span className="twofa-step-num">1</span> Install Google Authenticator or Authy</div>
                  <div className="twofa-step"><span className="twofa-step-num">2</span> Scan the QR code on the left</div>
                  <div className="twofa-step"><span className="twofa-step-num">3</span> Enter the 6-digit code below to verify</div>
                  <div className="twofa-code-input">
                    <input placeholder="Enter 6-digit code" maxLength={6} style={{padding:'10px 14px', border:'1px solid #e8e8e8', borderRadius:'8px', fontSize:'18px', letterSpacing:'6px', width:'100%', outline:'none', textAlign:'center'}} />
                  </div>
                  <button className="btn-save" style={{width:'100%', marginTop:10}}>Verify &amp; Enable</button>
                </div>
              </div>
            </div>
          )}
          <div className="settings-section-title" style={{marginTop:20}}>Password Policy</div>
          <div className="profile-modal-fields">
            <div className="profile-field-group"><label>Minimum Password Length</label><input type="number" value={minPassLen} min={6} max={32} onChange={e => setMinPassLen(Number(e.target.value))} /></div>
            <div className="profile-field-group"><label>Password Expiry (days)</label><input type="number" value={passExpiry} onChange={e => setPassExpiry(Number(e.target.value))} /></div>
          </div>
        </>}

        {activeTab === 'api-access' && <>
          <div className="profile-modal-fields" style={{gridTemplateColumns:'1fr'}}>
            <div className="profile-field-group"><label>API Base URL</label><input defaultValue="http://127.0.0.1:8000/api/" /></div>
            <div className="profile-field-group"><label>API Key</label><input type="password" defaultValue="sk-mi-xxxxxxxxxxxxxxxxxxxx" /></div>
          </div>
          <div className="pref-row"><div className="pref-info"><div className="pref-label">Enable API Access</div><div className="pref-desc">Allow external API calls to this system</div></div><label className="toggle"><input type="checkbox" defaultChecked /><span className="toggle-slider" /></label></div>
          <div className="pref-row"><div className="pref-info"><div className="pref-label">Rate Limiting</div><div className="pref-desc">Limit to 100 requests per minute</div></div><label className="toggle"><input type="checkbox" defaultChecked /><span className="toggle-slider" /></label></div>
        </>}

        <div className="modal-actions" style={{marginTop:24}}><button className="btn-cancel" onClick={onClose}>Cancel</button><button className="btn-save" onClick={handleSave}>Save Changes</button></div>
      </div>
    </div>
  );
}

// --- Dashboard Page ---
function DashboardPage({ records, activeCount, navigateTo }) {
  const inactiveCount = records.length - activeCount;
  const recentRecords = records.slice(0, 5);
  const serviceMap = {};
  records.forEach(r => { serviceMap[r.SERVICE] = (serviceMap[r.SERVICE] || 0) + 1; });
  const topServices = Object.entries(serviceMap).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return (
    <>
      <div className="page-header"><div><h1 className="page-title">Dashboard</h1><p className="page-sub">Overview of MI product rates, activity, and system health.</p></div></div>
      <div className="dash-cards">
        <div className="dash-card"><div className="dash-card-icon blue"><RatesIcon /></div><div className="dash-card-body"><div className="dash-card-label">Total Records</div><div className="dash-card-value">{records.length}</div></div></div>
        <div className="dash-card"><div className="dash-card-icon green"><ActiveDotIcon /></div><div className="dash-card-body"><div className="dash-card-label">Active Rates</div><div className="dash-card-value">{activeCount}</div></div></div>
        <div className="dash-card"><div className="dash-card-icon red"><InactiveDotIcon /></div><div className="dash-card-body"><div className="dash-card-label">Inactive Rates</div><div className="dash-card-value">{inactiveCount}</div></div></div>
        <div className="dash-card"><div className="dash-card-icon purple"><ReportsIcon /></div><div className="dash-card-body"><div className="dash-card-label">Service Types</div><div className="dash-card-value">{Object.keys(serviceMap).length}</div></div></div>
      </div>
      <div className="dash-grid">
        <div className="dash-panel">
          <div className="dash-panel-head"><span>Recent Records</span><button className="dash-panel-link" onClick={() => navigateTo('Product Rates')}>View all</button></div>
          <table className="dash-table">
            <thead><tr><th>SR_ID</th><th>Service</th><th>Rate</th><th>Status</th></tr></thead>
            <tbody>
              {recentRecords.length === 0 && <tr><td colSpan="4" className="empty-row">No records yet.</td></tr>}
              {recentRecords.map(r => (<tr key={r.id}><td><span className="sr-id-link">{r.SR_ID}</span></td><td>{r.SERVICE}</td><td>{Number(r.RATE).toFixed(1)}</td><td><span className={`badge ${r.STATUS}`}>{r.STATUS}</span></td></tr>))}
            </tbody>
          </table>
        </div>
        <div className="dash-panel">
          <div className="dash-panel-head"><span>Top Services</span></div>
          <div className="service-bars">
            {topServices.length === 0 && <p className="empty-row">No data yet.</p>}
            {topServices.map(([name, count]) => (
              <div key={name} className="service-bar-row">
                <div className="service-bar-label">{name}</div>
                <div className="service-bar-track"><div className="service-bar-fill" style={{ width: `${Math.min((count / records.length) * 100, 100)}%` }} /></div>
                <div className="service-bar-count">{count}</div>
              </div>
            ))}
          </div>
          <div className="dash-panel-head" style={{ marginTop: 24 }}><span>Rate Status Split</span></div>
          <div className="status-split">
            <div className="split-bar">
              <div className="split-fill active-fill" style={{ width: records.length ? `${(activeCount / records.length) * 100}%` : '0%' }} />
              <div className="split-fill inactive-fill" style={{ width: records.length ? `${(inactiveCount / records.length) * 100}%` : '0%' }} />
            </div>
            <div className="split-legend"><span className="legend-dot green-dot" /> Active ({activeCount})<span className="legend-dot red-dot" style={{ marginLeft: 16 }} /> Inactive ({inactiveCount})</div>
          </div>
        </div>
      </div>
    </>
  );
}

// --- Administration Page ---
function AdministrationPage({ setActiveModal, setInviteForm, setInviteMsg }) {
  const [activeTab, setActiveTab] = React.useState('Users');
  const [editUser, setEditUser] = React.useState(null);
  const [removeUser, setRemoveUser] = React.useState(null);
  const [users, setUsers] = React.useState([
    { id: 1, name: 'Admin User', email: 'admin@mirates.com', role: 'Administrator', status: 'Active', last: 'Just now' },
    { id: 2, name: 'John Smith', email: 'john@mirates.com', role: 'Editor', status: 'Active', last: '2h ago' },
    { id: 3, name: 'Sara Lee', email: 'sara@mirates.com', role: 'Viewer', status: 'Inactive', last: '3d ago' },
  ]);
  const tabs = ['Users', 'Roles', 'Audit Log', 'System'];
  const auditLog = [
    { action: 'Record Created', user: 'Admin User', detail: 'SR-001 added', time: '5m ago' },
    { action: 'Record Updated', user: 'John Smith', detail: 'SR-002 rate changed', time: '1h ago' },
    { action: 'Record Deleted', user: 'Admin User', detail: 'SR-003 removed', time: '2h ago' },
    { action: 'Export CSV', user: 'Sara Lee', detail: 'Full export', time: '1d ago' },
  ];
  const roles = [
    { role: 'Administrator', permissions: 'Full access — create, edit, delete, export', users: 1 },
    { role: 'Editor', permissions: 'Create and edit records, export data', users: 1 },
    { role: 'Viewer', permissions: 'Read-only access to all records', users: 1 },
  ];
  const ss = { padding:'9px 12px', border:'1px solid #e8e8e8', borderRadius:'7px', fontSize:'13px', outline:'none', width:'100%' };

  return (
    <>
      <div className="page-header">
        <div><h1 className="page-title">Administration</h1><p className="page-sub">Manage users, roles, permissions, and system configuration.</p></div>
        <button className="btn-export" onClick={() => { setInviteForm({ name:'', email:'', role:'Viewer' }); setInviteMsg(''); setActiveModal('invite'); }}>+ Invite User</button>
      </div>
      <div className="admin-tabs">{tabs.map(t => (<button key={t} className={`admin-tab ${activeTab === t ? 'active' : ''}`} onClick={() => setActiveTab(t)}>{t}</button>))}</div>

      {activeTab === 'Users' && (
        <div className="table-wrap"><table><thead><tr><th>USER</th><th>EMAIL</th><th>ROLE</th><th>STATUS</th><th>LAST ACTIVE</th><th>ACTIONS</th></tr></thead><tbody>
          {users.map(u => (
            <tr key={u.id}>
              <td><div className="user-cell"><div className="user-avatar">{u.name[0]}</div>{u.name}</div></td>
              <td>{u.email}</td>
              <td><span className="role-badge">{u.role}</span></td>
              <td><span className={`badge ${u.status}`}>{u.status}</span></td>
              <td>{u.last}</td>
              <td>
                <button className="btn-edit" onClick={() => setEditUser({...u})}>Edit</button>
                <button className="btn-del" onClick={() => setRemoveUser(u)}>Remove</button>
              </td>
            </tr>
          ))}
        </tbody></table></div>
      )}
      {activeTab === 'Roles' && (
        <div className="table-wrap"><table><thead><tr><th>ROLE</th><th>PERMISSIONS</th><th>USERS</th><th>ACTIONS</th></tr></thead><tbody>
          {roles.map(r => (<tr key={r.role}><td><span className="role-badge">{r.role}</span></td><td style={{ color: '#666' }}>{r.permissions}</td><td>{r.users}</td><td><button className="btn-edit">Edit</button></td></tr>))}
        </tbody></table></div>
      )}
      {activeTab === 'Audit Log' && (
        <div className="table-wrap"><table><thead><tr><th>ACTION</th><th>USER</th><th>DETAIL</th><th>TIME</th></tr></thead><tbody>
          {auditLog.map((l, i) => (<tr key={i}><td><span className="audit-action">{l.action}</span></td><td><div className="user-cell"><div className="user-avatar">{l.user[0]}</div>{l.user}</div></td><td style={{ color: '#666' }}>{l.detail}</td><td style={{ color: '#aaa' }}>{l.time}</td></tr>))}
        </tbody></table></div>
      )}
      {activeTab === 'System' && (
        <div className="sys-grid">
          {[{ label: 'Application Version', value: 'v2.0.0' }, { label: 'Django Version', value: '6.0.3' }, { label: 'Database', value: 'PostgreSQL' }, { label: 'Environment', value: 'Development' }, { label: 'Debug Mode', value: 'Enabled' }, { label: 'Media Storage', value: '/media/attachments' }].map(s => (
            <div key={s.label} className="sys-card"><div className="sys-label">{s.label}</div><div className="sys-value">{s.value}</div></div>
          ))}
        </div>
      )}

      {/* Edit User Modal */}
      {editUser && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setEditUser(null)}>
          <div className="modal" style={{width:480}}>
            <div className="modal-head"><h2>Edit User</h2><button className="modal-close" onClick={() => setEditUser(null)}>×</button></div>
            <div className="profile-modal-fields" style={{gridTemplateColumns:'1fr'}}>
              <div className="profile-field-group"><label>Full Name</label><input value={editUser.name} onChange={e => setEditUser(u => ({...u, name: e.target.value}))} /></div>
              <div className="profile-field-group"><label>Email Address</label><input value={editUser.email} onChange={e => setEditUser(u => ({...u, email: e.target.value}))} /></div>
              <div className="profile-field-group"><label>Role</label>
                <select value={editUser.role} onChange={e => setEditUser(u => ({...u, role: e.target.value}))} style={ss}>
                  <option>Viewer</option><option>Editor</option><option>Administrator</option>
                </select>
              </div>
              <div className="profile-field-group"><label>Status</label>
                <select value={editUser.status} onChange={e => setEditUser(u => ({...u, status: e.target.value}))} style={ss}>
                  <option>Active</option><option>Inactive</option>
                </select>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setEditUser(null)}>Cancel</button>
              <button className="btn-save" onClick={() => { setUsers(prev => prev.map(u => u.id === editUser.id ? editUser : u)); setEditUser(null); }}>Save Changes</button>
            </div>
          </div>
        </div>
      )}

      {/* Remove User Confirm */}
      {removeUser && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setRemoveUser(null)}>
          <div className="modal small">
            <div className="signout-icon" style={{background:'#fee2e2'}}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
            </div>
            <h2>Remove User</h2>
            <p>Are you sure you want to remove <strong>{removeUser.name}</strong>? This action cannot be undone.</p>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setRemoveUser(null)}>Cancel</button>
              <button className="btn-delete-confirm" onClick={() => { setUsers(prev => prev.filter(u => u.id !== removeUser.id)); setRemoveUser(null); }}>Remove</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// --- Reports Page ---
function ReportsPage({ records }) {
  const [showExportMenu, setShowExportMenu] = React.useState(false);
  const exportRef = React.useRef(null);
  const activeCount = records.filter(r => r.STATUS === 'Active').length;
  const inactiveCount = records.length - activeCount;
  const byService = {};
  records.forEach(r => { if (!byService[r.SERVICE]) byService[r.SERVICE] = { active: 0, inactive: 0, totalRate: 0, count: 0 }; byService[r.SERVICE].count++; byService[r.SERVICE].totalRate += Number(r.RATE); if (r.STATUS === 'Active') byService[r.SERVICE].active++; else byService[r.SERVICE].inactive++; });
  const byLevel = {};
  records.forEach(r => { byLevel[r.EXECUTIVE_LEVEL] = (byLevel[r.EXECUTIVE_LEVEL] || 0) + 1; });
  React.useEffect(() => { const h = (e) => { if (exportRef.current && !exportRef.current.contains(e.target)) setShowExportMenu(false); }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h); }, []);
  const exportCSV = () => { const csv = ['Service,Total,Active,Inactive,Avg Rate', ...Object.entries(byService).map(([s, d]) => `${s},${d.count},${d.active},${d.inactive},${(d.totalRate / d.count).toFixed(1)}`)].join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'mi_report.csv'; a.click(); setShowExportMenu(false); };
  const exportExcel = () => { import('xlsx').then(XLSX => { const data = Object.entries(byService).map(([s, d]) => ({ Service: s, Total: d.count, Active: d.active, Inactive: d.inactive, 'Avg Rate': (d.totalRate / d.count).toFixed(1) })); const ws = XLSX.utils.json_to_sheet(data); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'MI Report'); XLSX.writeFile(wb, 'mi_report.xlsx'); }); setShowExportMenu(false); };
  return (
    <>
      <div className="page-header">
        <div><h1 className="page-title">Reports</h1><p className="page-sub">Analyze rate distribution, service breakdowns, and executive level summaries.</p></div>
        <div className="export-wrap" ref={exportRef}>
          <button className="btn-export" onClick={() => setShowExportMenu(v => !v)}><DownloadIcon /> Export Report <ChevronDownIcon /></button>
          {showExportMenu && (<div className="export-dropdown"><div className="export-item" onClick={exportCSV}><CsvIcon /> Export as CSV</div><div className="export-item" onClick={exportExcel}><ExcelIcon /> Export as Excel</div></div>)}
        </div>
      </div>
      <div className="dash-cards">
        <div className="dash-card"><div className="dash-card-icon blue"><RatesIcon /></div><div className="dash-card-body"><div className="dash-card-label">Total Records</div><div className="dash-card-value">{records.length}</div></div></div>
        <div className="dash-card"><div className="dash-card-icon green"><ActiveDotIcon /></div><div className="dash-card-body"><div className="dash-card-label">Active</div><div className="dash-card-value">{activeCount}</div></div></div>
        <div className="dash-card"><div className="dash-card-icon red"><InactiveDotIcon /></div><div className="dash-card-body"><div className="dash-card-label">Inactive</div><div className="dash-card-value">{inactiveCount}</div></div></div>
        <div className="dash-card"><div className="dash-card-icon purple"><AdminIcon /></div><div className="dash-card-body"><div className="dash-card-label">Exec Levels</div><div className="dash-card-value">{Object.keys(byLevel).length}</div></div></div>
      </div>
      <div className="dash-grid">
        <div className="dash-panel">
          <div className="dash-panel-head"><span>Service Breakdown</span></div>
          <table className="dash-table"><thead><tr><th>SERVICE</th><th>TOTAL</th><th>ACTIVE</th><th>INACTIVE</th><th>AVG RATE</th></tr></thead><tbody>
            {Object.keys(byService).length === 0 && <tr><td colSpan="5" className="empty-row">No data.</td></tr>}
            {Object.entries(byService).map(([s, d]) => (<tr key={s}><td>{s}</td><td>{d.count}</td><td><span className="badge Active">{d.active}</span></td><td><span className="badge Inactive">{d.inactive}</span></td><td>{(d.totalRate / d.count).toFixed(1)}</td></tr>))}
          </tbody></table>
        </div>
        <div className="dash-panel">
          <div className="dash-panel-head"><span>Executive Level Distribution</span></div>
          <div className="service-bars">
            {Object.keys(byLevel).length === 0 && <p className="empty-row">No data yet.</p>}
            {Object.entries(byLevel).sort((a, b) => b[1] - a[1]).map(([level, count]) => (
              <div key={level} className="service-bar-row"><div className="service-bar-label">{level}</div><div className="service-bar-track"><div className="service-bar-fill" style={{ width: `${Math.min((count / records.length) * 100, 100)}%` }} /></div><div className="service-bar-count">{count}</div></div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function EyeIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>; }
function EyeOffIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>; }
function ActiveDotIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><circle cx="8" cy="8" r="6" /></svg>; }
function InactiveDotIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="8" cy="8" r="6" /></svg>; }
function DownloadIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>; }
function ChevronDownIcon() { return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>; }
function CsvIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="16" y2="17" /></svg>; }
function ExcelIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="9" y1="15" x2="15" y2="15" /><line x1="9" y1="11" x2="15" y2="11" /></svg>; }
function ProfileIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>; }
function AccountSettingsIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>; }
function HelpIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>; }
function SignOutIcon() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>; }
function BellIcon() { return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>; }
function SettingsIcon() { return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>; }
function ChevronIcon() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>; }
function DashIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="1" width="6" height="6" rx="1" /><rect x="9" y="1" width="6" height="6" rx="1" /><rect x="1" y="9" width="6" height="6" rx="1" /><rect x="9" y="9" width="6" height="6" rx="1" /></svg>; }
function RatesIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="1" width="14" height="3" rx="1" /><rect x="1" y="6" width="14" height="3" rx="1" /><rect x="1" y="11" width="14" height="3" rx="1" /></svg>; }
function AdminIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><circle cx="8" cy="5" r="3" /><path d="M2 14c0-3.314 2.686-5 6-5s6 1.686 6 5H2z" /></svg>; }
function ReportsIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="8" width="3" height="7" rx="1" /><rect x="6" y="5" width="3" height="10" rx="1" /><rect x="11" y="2" width="3" height="13" rx="1" /></svg>; }
