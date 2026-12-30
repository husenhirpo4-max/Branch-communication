import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';

export default function SuperAdminUserCreator({ users, onCreateUser }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [branch, setBranch] = useState('');
  const [contact, setContact] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim() || !fullName.trim()) return;
    onCreateUser({
      username: username.trim().toLowerCase(),
      password: password.trim(),
      fullName: fullName.trim(),
      branch: branch.trim() || 'Arsi Negele',
      contact: contact.trim() || '',
      role: 'user',
    });
    setUsername('');
    setPassword('');
    setFullName('');
    setBranch('');
    setContact('');
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[#26399A]">
          <UserPlus className="h-4 w-4 text-[#E65100]" />
          <span>Create User Account</span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            User name
          </label>
          <input
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. abebe.t"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Password
          </label>
          <input
            required
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Full Name
          </label>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Hussien Hirpo Boke"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Branch
            </label>
            <input
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="Arsi Negele"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Contact
            </label>
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="0911223344"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-[#26399A] py-2.5 text-sm font-semibold text-white hover:bg-[#1f2f80]"
        >
          Create User
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
        <div className="text-xs font-bold text-[#26399A]">
          Registered Users ({users.length})
        </div>
        {users.map((u) => (
          <div
            key={u.username}
            className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs"
          >
            <div>
              <div className="font-semibold text-slate-900">{u.fullName || u.username}</div>
              <div className="text-slate-500">
                @{u.username} · {u.branch || 'Arsi Negele'} · {u.contact || 'N/A'}
              </div>
            </div>
            <span className="rounded-full bg-[#26399A]/10 px-2 py-0.5 font-semibold text-[#26399A]">
              {u.role || 'user'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
