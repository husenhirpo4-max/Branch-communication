import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronRight,
  Edit3,
  FolderPlus,
  Home,
  LogOut,
  MessageSquarePlus,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';

const STORAGE_KEY = 'branchfeed_v1_state';

const INITIAL_USERS = [
  {
    id: 'u-super-1',
    fullName: 'Hussien Hirpo',
    branchName: 'Arsi Negele Branch',
    contact: '+251 91 000 0001',
    position: 'Branch Manager (Super Admin)',
    role: 'super_admin',
    pin: '1234',
    active: true,
  },
  {
    id: 'u-staff-1',
    fullName: 'Girma Deggefa',
    branchName: 'Arsi Negele Branch',
    contact: '+251 91 000 0002',
    position: 'Senior Teller',
    role: 'user',
    pin: '0000',
    active: true,
  },
  {
    id: 'u-staff-2',
    fullName: 'Haymanot Terefe',
    branchName: 'Hawassa Branch',
    contact: '+251 91 000 0003',
    position: 'Digital Banking Officer',
    role: 'user',
    pin: '0000',
    active: true,
  },
];

const INITIAL_TOPICS = [
  {
    id: 't-1',
    title: 'Daily Deposit & Cash Update',
    description: 'Share end-of-day deposit mobilization notes and cash collection highlights.',
    createdBy: 'Hussien Hirpo',
    isOpen: true,
  },
  {
    id: 't-2',
    title: 'Digital Banking & Merchant Onboarding',
    description: 'Post merchant activations, ATM card counts, and field feedback.',
    createdBy: 'Hussien Hirpo',
    isOpen: true,
  },
  {
    id: 't-3',
    title: 'Customer Service & Branch Alerts',
    description: 'Report queue updates, connectivity notes, or customer requests.',
    createdBy: 'Hussien Hirpo',
    isOpen: true,
  },
];

const INITIAL_POSTS = [
  {
    id: 'p-101',
    topicId: 't-1',
    authorId: 'u-super-1',
    authorSnapshot: {
      fullName: 'Hussien Hirpo',
      branchName: 'Arsi Negele Branch',
      contact: '+251 91 000 0001',
      position: 'Branch Manager (Super Admin)',
    },
    content: 'Welcome to BranchFeed. Please post your daily updates under the prepared topics above.',
    pinned: true,
    createdAt: 'Today, 08:30 AM',
  },
  {
    id: 'p-102',
    topicId: 't-2',
    authorId: 'u-staff-1',
    authorSnapshot: {
      fullName: 'Girma Deggefa',
      branchName: 'Arsi Negele Branch',
      contact: '+251 91 000 0002',
      position: 'Senior Teller',
    },
    content: 'Onboarded 6 new local merchants this morning and assisted 14 customers with mobile activation.',
    pinned: false,
    createdAt: 'Today, 10:15 AM',
  },
];

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        users: INITIAL_USERS,
        topics: INITIAL_TOPICS,
        posts: INITIAL_POSTS,
        currentUserId: 'u-super-1',
      };
    }
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) && parsed.users.length ? parsed.users : INITIAL_USERS,
      topics: Array.isArray(parsed.topics) && parsed.topics.length ? parsed.topics : INITIAL_TOPICS,
      posts: Array.isArray(parsed.posts) ? parsed.posts : INITIAL_POSTS,
      currentUserId: parsed.currentUserId || 'u-super-1',
    };
  } catch {
    return {
      users: INITIAL_USERS,
      topics: INITIAL_TOPICS,
      posts: INITIAL_POSTS,
      currentUserId: 'u-super-1',
    };
  }
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [tab, setTab] = useState('feed'); // feed | compose | admin | profile
  const [selectedTopicId, setSelectedTopicId] = useState('all');
  const [toast, setToast] = useState('');

  // Compose state
  const [composeTopicId, setComposeTopicId] = useState('');
  const [composeText, setComposeText] = useState('');

  // Super Admin: Add topic
  const [topicTitle, setTopicTitle] = useState('');
  const [topicDesc, setTopicDesc] = useState('');

  // Super Admin: Add user
  const [newUser, setNewUser] = useState({
    fullName: '',
    branchName: '',
    contact: '',
    position: '',
    role: 'user',
    pin: '1111',
  });

  // Profile edit state
  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) || state.users[0],
    [state.users, state.currentUserId]
  );

  const [profileForm, setProfileForm] = useState({
    fullName: currentUser.fullName,
    branchName: currentUser.branchName,
    contact: currentUser.contact,
    position: currentUser.position,
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    setProfileForm({
      fullName: currentUser.fullName,
      branchName: currentUser.branchName,
      contact: currentUser.contact,
      position: currentUser.position,
    });
  }, [currentUser]);

  useEffect(() => {
    const openTopics = state.topics.filter((t) => t.isOpen);
    if (!composeTopicId && openTopics.length > 0) {
      setComposeTopicId(openTopics[0].id);
    }
  }, [state.topics, composeTopicId]);

  const isSuperAdmin = currentUser?.role === 'super_admin';

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  }

  function handleCreatePost(e) {
    e.preventDefault();
    const text = composeText.trim();
    if (!text) return notify('Please write your post before submitting.');
    const topic = state.topics.find((t) => t.id === composeTopicId && t.isOpen);
    if (!topic) return notify('Select a Super Admin-prepared open topic.');

    const post = {
      id: `p-${Date.now()}`,
      topicId: topic.id,
      authorId: currentUser.id,
      authorSnapshot: {
        fullName: currentUser.fullName,
        branchName: currentUser.branchName,
        contact: currentUser.contact,
        position: currentUser.position,
      },
      content: text,
      pinned: false,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setState((prev) => ({ ...prev, posts: [post, ...prev.posts] }));
    setComposeText('');
    setTab('feed');
    notify('Posted to channel.');
  }

  function handleAddTopic(e) {
    e.preventDefault();
    if (!isSuperAdmin) return notify('Only Super Admin can prepare topics.');
    const title = topicTitle.trim();
    if (!title) return notify('Topic title is required.');

    const topic = {
      id: `t-${Date.now()}`,
      title,
      description: topicDesc.trim() || 'Prepared by Super Admin.',
      createdBy: currentUser.fullName,
      isOpen: true,
    };

    setState((prev) => ({ ...prev, topics: [topic, ...prev.topics] }));
    setComposeTopicId(topic.id);
    setTopicTitle('');
    setTopicDesc('');
    notify('New topic added.');
  }

  function toggleTopicOpen(topicId) {
    if (!isSuperAdmin) return;
    setState((prev) => ({
      ...prev,
      topics: prev.topics.map((t) => (t.id === topicId ? { ...t, isOpen: !t.isOpen } : t)),
    }));
    notify('Topic status updated.');
  }

  function deleteTopic(topicId) {
    if (!isSuperAdmin) return;
    setState((prev) => ({
      ...prev,
      topics: prev.topics.filter((t) => t.id !== topicId),
      posts: prev.posts.filter((p) => p.topicId !== topicId),
    }));
    if (selectedTopicId === topicId) setSelectedTopicId('all');
    notify('Topic and related posts removed.');
  }

  function handleAddUser(e) {
    e.preventDefault();
    if (!isSuperAdmin) return notify('Only Super Admin can add users.');
    if (!newUser.fullName.trim() || !newUser.branchName.trim() || !newUser.contact.trim() || !newUser.position.trim()) {
      return notify('Complete Full Name, Branch Name, Contact, and Position.');
    }

    const user = {
      id: `u-${Date.now()}`,
      fullName: newUser.fullName.trim(),
      branchName: newUser.branchName.trim(),
      contact: newUser.contact.trim(),
      position: newUser.position.trim(),
      role: newUser.role === 'super_admin' ? 'super_admin' : 'user',
      pin: (newUser.pin || '0000').trim(),
      active: true,
    };

    setState((prev) => ({ ...prev, users: [user, ...prev.users] }));
    setNewUser({ fullName: '', branchName: '', contact: '', position: '', role: 'user', pin: '1111' });
    notify('User added.');
  }

  function togglePinPost(postId) {
    if (!isSuperAdmin) return;
    setState((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => (p.id === postId ? { ...p, pinned: !p.pinned } : p)),
    }));
  }

  function deletePost(postId) {
    if (!isSuperAdmin) return;
    setState((prev) => ({
      ...prev,
      posts: prev.posts.filter((p) => p.id !== postId),
    }));
    notify('Post deleted.');
  }

  function handleSaveProfile(e) {
    e.preventDefault();
    if (!profileForm.fullName.trim() || !profileForm.branchName.trim() || !profileForm.contact.trim() || !profileForm.position.trim()) {
      return notify('All 4 profile fields are required.');
    }

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              fullName: profileForm.fullName.trim(),
              branchName: profileForm.branchName.trim(),
              contact: profileForm.contact.trim(),
              position: profileForm.position.trim(),
            }
          : u
      ),
    }));
    notify('Your profile was updated.');
  }

  const visiblePosts = useMemo(() => {
    const filtered =
      selectedTopicId === 'all'
        ? state.posts
        : state.posts.filter((p) => p.topicId === selectedTopicId);
    return [...filtered].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [state.posts, selectedTopicId]);

  const topicMap = useMemo(() => {
    const map = {};
    state.topics.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [state.topics]);

  return (
    <div className="min-h-screen bg-slate-100 flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-white shadow-xl flex flex-col relative">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-brandNavy text-white px-4 py-3.5 flex items-center justify-between shadow">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-lg tracking-tight">BranchFeed</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/15 font-medium">
                {isSuperAdmin ? 'Super Admin' : 'Member'}
              </span>
            </div>
            <p className="text-xs text-blue-100 truncate max-w-[240px]">
              {currentUser.fullName} · {currentUser.branchName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
            title="Profile & Switch User"
          >
            <Users className="w-5 h-5" />
          </button>
        </header>

        {/* Toast */}
        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toast}</span>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-4 pb-24 space-y-4">
          {tab === 'feed' && (
            <>
              {/* Topic filter strip */}
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedTopicId('all')}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                    selectedTopicId === 'all'
                      ? 'bg-brandOrange text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  All Topics
                </button>
                {state.topics.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTopicId(t.id)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                      selectedTopicId === t.id
                        ? 'bg-brandOrange text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {t.title} {!t.isOpen ? '(Closed)' : ''}
                  </button>
                ))}
              </div>

              {/* Posts */}
              {visiblePosts.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <Bell className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                  <p className="text-sm font-medium text-slate-600">No posts in this topic yet</p>
                  <button
                    type="button"
                    onClick={() => setTab('compose')}
                    className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brandNavy text-white text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" /> Create a Post
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {visiblePosts.map((post) => {
                    const topic = topicMap[post.topicId];
                    return (
                      <article
                        key={post.id}
                        className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-sm text-slate-900">
                                {post.authorSnapshot.fullName}
                              </span>
                              {post.pinned && (
                                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                  Pinned
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {post.authorSnapshot.position} · {post.authorSnapshot.branchName}
                            </p>
                            <p className="text-[11px] text-slate-400">{post.authorSnapshot.contact}</p>
                          </div>
                          <span className="text-[11px] text-slate-400 shrink-0">{post.createdAt}</span>
                        </div>

                        <div className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-brandNavy">
                          {topic ? topic.title : 'General Topic'}
                        </div>

                        <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                          {post.content}
                        </p>

                        {isSuperAdmin && (
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-3 text-xs">
                            <button
                              type="button"
                              onClick={() => togglePinPost(post.id)}
                              className="text-brandNavy font-medium hover:underline"
                            >
                              {post.pinned ? 'Unpin' : 'Pin'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deletePost(post.id)}
                              className="text-rose-600 font-medium inline-flex items-center gap-1 hover:underline"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'compose' && (
            <form onSubmit={handleCreatePost} className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Post to Channel</h2>
                <p className="text-xs text-slate-500">
                  Choose a topic prepared by the Super Admin and share your update.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Prepared Topic (Required)
                </label>
                <select
                  value={composeTopicId}
                  onChange={(e) => setComposeTopicId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brandNavy"
                >
                  <option value="">Select a topic...</option>
                  {state.topics
                    .filter((t) => t.isOpen)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                </select>
                {composeTopicId && topicMap[composeTopicId] && (
                  <p className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded-xl">
                    {topicMap[composeTopicId].description}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">Your Post</label>
                <textarea
                  rows={5}
                  value={composeText}
                  onChange={(e) => setComposeText(e.target.value)}
                  placeholder="Write your update based on the selected topic..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-brandNavy"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-brandOrange text-white font-semibold text-sm shadow active:scale-[0.99] transition"
              >
                Publish Post
              </button>
            </form>
          )}

          {tab === 'admin' && (
            <div className="space-y-5">
              {!isSuperAdmin ? (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
                  <div className="flex items-center gap-2 font-semibold mb-1">
                    <Shield className="w-4 h-4" /> Super Admin Access Only
                  </div>
                  <p className="text-xs">
                    Standard users can view posts, post inside prepared topics, and edit their own profile.
                  </p>
                </div>
              ) : (
                <>
                  {/* Prepare Topics */}
                  <section className="rounded-2xl border border-slate-200 p-3.5 space-y-3">
                    <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                      <FolderPlus className="w-4 h-4 text-brandNavy" /> Prepare Posting Topics
                    </div>
                    <form onSubmit={handleAddTopic} className="space-y-2.5">
                      <input
                        type="text"
                        value={topicTitle}
                        onChange={(e) => setTopicTitle(e.target.value)}
                        placeholder="Topic title (e.g., Weekly Target Review)"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={topicDesc}
                        onChange={(e) => setTopicDesc(e.target.value)}
                        placeholder="Instructions for users"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-xl bg-brandNavy text-white text-xs font-semibold"
                      >
                        Add Topic
                      </button>
                    </form>

                    <div className="space-y-2 pt-1">
                      {state.topics.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate">{t.title}</p>
                            <p className="text-slate-500">{t.isOpen ? 'Open for posts' : 'Closed'}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleTopicOpen(t.id)}
                              className="px-2 py-1 rounded bg-white border border-slate-200 font-medium"
                            >
                              {t.isOpen ? 'Close' : 'Open'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTopic(t.id)}
                              className="p-1 text-rose-600"
                              title="Delete topic"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Add User */}
                  <section className="rounded-2xl border border-slate-200 p-3.5 space-y-3">
                    <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                      <UserPlus className="w-4 h-4 text-brandOrange" /> Add New User
                    </div>
                    <form onSubmit={handleAddUser} className="space-y-2.5">
                      <input
                        type="text"
                        value={newUser.fullName}
                        onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                        placeholder="Full Name"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={newUser.branchName}
                        onChange={(e) => setNewUser({ ...newUser, branchName: e.target.value })}
                        placeholder="Branch Name"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={newUser.contact}
                        onChange={(e) => setNewUser({ ...newUser, contact: e.target.value })}
                        placeholder="Contact (Phone / Email)"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={newUser.position}
                        onChange={(e) => setNewUser({ ...newUser, position: e.target.value })}
                        placeholder="Position"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                      <select
                        value={newUser.role}
                        onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                      >
                        <option value="user">Standard User (Post & Edit Own Profile)</option>
                        <option value="super_admin">Super Admin (Full Access)</option>
                      </select>
                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-xl bg-brandOrange text-white text-xs font-semibold"
                      >
                        Create User
                      </button>
                    </form>
                  </section>

                  {/* Roster */}
                  <section className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Users ({state.users.length})
                    </h3>
                    {state.users.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{u.fullName}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {u.position} · {u.branchName}
                          </p>
                          <p className="text-[11px] text-slate-400">{u.contact}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setState((prev) => ({ ...prev, currentUserId: u.id }));
                            notify(`Switched to ${u.fullName}`);
                          }}
                          className="shrink-0 text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium inline-flex items-center gap-1"
                        >
                          Switch <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </section>
                </>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <div className="space-y-4">
              <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Edit3 className="w-4 h-4 text-brandNavy" /> My Profile
                  </h2>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-brandNavy font-semibold">
                    {isSuperAdmin ? 'Super Admin' : 'User'}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Branch Name</label>
                  <input
                    type="text"
                    value={profileForm.branchName}
                    onChange={(e) => setProfileForm({ ...profileForm, branchName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Contact</label>
                  <input
                    type="text"
                    value={profileForm.contact}
                    onChange={(e) => setProfileForm({ ...profileForm, contact: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Position</label>
                  <input
                    type="text"
                    value={profileForm.position}
                    onChange={(e) => setProfileForm({ ...profileForm, position: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-brandNavy text-white text-sm font-semibold"
                >
                  Save My Profile
                </button>
              </form>

              {/* Quick demo account switcher */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-brandOrange" /> Switch Active Account (Demo)
                </p>
                {state.users.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setState((prev) => ({ ...prev, currentUserId: u.id }));
                      notify(`Signed in as ${u.fullName}`);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between border ${
                      u.id === currentUser.id
                        ? 'bg-white border-brandNavy font-semibold text-brandNavy'
                        : 'bg-white/70 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="truncate">
                      {u.fullName} · {u.role === 'super_admin' ? 'Super Admin' : 'User'}
                    </span>
                    <LogOut className="w-3.5 h-3.5 shrink-0 opacity-60" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </main>

        {/* Bottom Navigation */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-slate-200 px-2 py-2 grid grid-cols-4 gap-1 z-30">
          <button
            type="button"
            onClick={() => setTab('feed')}
            className={`flex flex-col items-center py-1 rounded-xl text-[11px] font-semibold ${
              tab === 'feed' ? 'text-brandNavy bg-blue-50' : 'text-slate-500'
            }`}
          >
            <Home className="w-5 h-5 mb-0.5" />
            Feed
          </button>
          <button
            type="button"
            onClick={() => setTab('compose')}
            className={`flex flex-col items-center py-1 rounded-xl text-[11px] font-semibold ${
              tab === 'compose' ? 'text-brandOrange bg-orange-50' : 'text-slate-500'
            }`}
          >
            <MessageSquarePlus className="w-5 h-5 mb-0.5" />
            Post
          </button>
          <button
            type="button"
            onClick={() => setTab('admin')}
            className={`flex flex-col items-center py-1 rounded-xl text-[11px] font-semibold ${
              tab === 'admin' ? 'text-brandNavy bg-blue-50' : 'text-slate-500'
            }`}
          >
            <Shield className="w-5 h-5 mb-0.5" />
            Admin
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`flex flex-col items-center py-1 rounded-xl text-[11px] font-semibold ${
              tab === 'profile' ? 'text-brandNavy bg-blue-50' : 'text-slate-500'
            }`}
          >
            <Users className="w-5 h-5 mb-0.5" />
            Profile
          </button>
        </nav>
      </div>
    </div>
  );
}
