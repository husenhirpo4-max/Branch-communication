import React, { useState } from 'react';

export default function SuperAdminUserCreator({ users = [], onCreateUser }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [position, setPosition] = useState('');
  const [branch, setBranch] = useState('Arsi Negele');
  const [contact, setContact] = useState('');
  const [role, setRole] = useState('user');
  const [statusMsg, setStatusMsg] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanUsername = username.trim().toLowerCase();
    const cleanPassword = password.trim();
    if (!cleanUsername || !cleanPassword) {
      setStatusMsg('Username and password are required.');
      return;
    }

    const cleanPosition = position.trim();
    const effectiveRole = cleanUsername === 'hussienh' ? 'super_admin' : role;
    onCreateUser?.({
      username: cleanUsername,
      password: cleanPassword,
      fullName: fullName.trim() || cleanUsername,
      position: cleanPosition,
      roleTitle: cleanPosition,
      branch: branch.trim() || 'Arsi Negele',
      contact: contact.trim(),
      role: effectiveRole,
    });

    setStatusMsg(
      `Saved @${cleanUsername} as ${
        effectiveRole === 'super_admin' ? 'Super Admin' : 'Normal User'
      }.`
    );
    setUsername('');
    setPassword('');
    setFullName('');
    setPosition('');
    setContact('');
    setRole('user');
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
      <div>
        <h2 className="text-sm font-bold text-[#26399A]">Create / Update User Account</h2>
        <p className="text-xs text-slate-500">
          Assign Normal User (RTGS posting only) or Super Admin (full access & expired RTGS tracking).
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
          {statusMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g., wendimagegnp"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Set password"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g., Wendimagegn Petros Roba"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Position / Role Title
          </label>
          <input
            type="text"
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            placeholder="e.g., Branch Manager, Customer Service Officer"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#26399A] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Branch</label>
          <input
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            placeholder="e.g., Arsi Negele"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Contact</label>
          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="e.g., 0911223344"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
          <select
            value={username.trim().toLowerCase() === 'hussienh' ? 'super_admin' : role}
            onChange={(e) => setRole(e.target.value)}
            disabled={username.trim().toLowerCase() === 'hussienh'}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
          >
            <option value="user">Normal User</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full rounded-xl bg-[#26399A] py-2.5 text-sm font-semibold text-white hover:bg-[#1f2f80]"
          >
            Save User Account
          </button>
        </div>
      </form>

      <div className="border-t border-slate-100 pt-3 space-y-1.5">
        <div className="text-xs font-bold text-slate-700">Accounts ({users.length})</div>
        <div className="space-y-1.5 max-h-48 overflow-y-auto">
          {users.map((u) => {
            const isAdmin = u.role === 'super_admin' || u.username === 'hussienh';
            const userPosition = u.position || u.roleTitle || '';
            return (
              <div
                key={u.username}
                className="flex items-center justify-between rounded-xl bg-[#F5F7FB] px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-bold text-[#26399A]">@{u.username}</span>
                  <span className="text-slate-600">
                    {' '}
                    · {u.fullName || 'User'}
                    {userPosition ? ` · ${userPosition}` : ''} · {u.branch || 'Arsi Negele'}
                  </span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold ${
                    isAdmin
                      ? 'bg-[#26399A]/10 text-[#26399A]'
                      : 'bg-slate-200/80 text-slate-700'
                  }`}
                >
                  {isAdmin ? 'Super Admin' : 'Normal User'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
