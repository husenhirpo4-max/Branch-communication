import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Send, RefreshCw, ShieldCheck, CheckCircle2, AlertTriangle } from 'lucide-react';
import AwashHeader from './components/AwashHeader';
import BottomNav from './components/BottomNav';
import {
  generateAnnouncementFromIdea,
  fetchAiStatus,
  buildConceptualDraft,
} from './lib/ai';
import { supabase } from './lib/supabase';

const SUPER_ADMIN = { username: 'hussienh', code: '4105', role: 'super_admin', name: 'Hussien Hirpo' };
const STORAGE_KEY = 'awash_branch_comm_v24';

const DEFAULT_STATE = {
  posts: [
    {
      id: 'p-1',
      type: 'Announcements',
      author: 'hussienh',
      body: 'Dear All Managers,\n\nPlease be prepared for our upcoming deposit mobilization campaign. Ensure all desks coordinate closely and execute on schedule.\n\nThank you.',
      expiresAt: Date.now() + 7 * 86400000,
      createdAt: Date.now() - 3600000,
    },
  ],
  auditLogs: [
    {
      id: 'a-1',
      actor: 'hussienh',
      action: 'INITIALIZED_V24',
      detail: 'Dual-provider Gemini + Pollinations router active',
      at: Date.now(),
    },
  ],
};

export default function App() {
  const [user, setUser] = useState(SUPER_ADMIN);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginCode, setLoginCode] = useState('');
  const [tab, setTab] = useState('post');
  const [state, setState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return saved?.posts ? saved : DEFAULT_STATE;
    } catch {
      return DEFAULT_STATE;
    }
  });

  // Post form state
  const [postType, setPostType] = useState('Announcements');
  const [idea, setIdea] = useState('');
  const [postBody, setPostBody] = useState('');
  const [expireHours, setExpireHours] = useState(72);
  const [ifbAmount, setIfbAmount] = useState('');
  const [convAmount, setConvAmount] = useState('');
  const [providerPref, setProviderPref] = useState('auto');
  const [aiStatus, setAiStatus] = useState(null);
  const [aiMeta, setAiMeta] = useState(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [toast, setToast] = useState(null);

  const isSuperAdmin = user?.username === SUPER_ADMIN.username;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    fetchAiStatus().then((status) => {
      if (status) setAiStatus(status);
    });
  }, []);

  const showToast = (message, tone = 'info') => {
    setToast({ message, tone });
    window.clearTimeout(window.__toastTimer);
    window.__toastTimer = window.setTimeout(() => setToast(null), 6500);
  };

  const logAudit = (action, detail) => {
    setState((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: `a-${Date.now()}`,
          actor: user?.username || 'system',
          action,
          detail,
          at: Date.now(),
        },
        ...prev.auditLogs,
      ],
    }));
  };

  const handleLogin = (e) => {
    e.preventDefault();
    const u = loginUsername.trim().toLowerCase();
    const c = loginCode.trim();
    if (u === SUPER_ADMIN.username && c === SUPER_ADMIN.code) {
      setUser(SUPER_ADMIN);
      setTab('post');
      showToast('Signed in as Super Admin (hussienh).', 'success');
      return;
    }
    if (!u || !c) {
      showToast('Enter username and PIN.', 'error');
      return;
    }
    setUser({ username: u, code: c, role: 'standard', name: u });
    setTab('feed');
    showToast(`Signed in as ${u}.`, 'success');
  };

  const handleGenerateAi = async () => {
    if (!idea.trim()) {
      showToast('Write an announcement idea first.', 'error');
      return;
    }
    setLoadingAi(true);
    try {
      const result = await generateAnnouncementFromIdea({
        idea,
        branchName: 'Arsi Negele Branch',
        managerName: user?.name || user?.username,
        preferredProvider: providerPref,
      });
      setPostBody(result.text);
      setAiMeta(result);
      if (result.source === 'fallback') {
        showToast(`Local draft used: ${result.reason}`, 'error');
      } else {
        showToast(`Generated via ${result.source} (${result.model || 'default'}).`, 'success');
      }
      logAudit('AI_GENERATE', `${result.source}:${result.model || 'local'}`);
    } catch (err) {
      const draft = buildConceptualDraft(idea);
      setPostBody(draft);
      showToast(err?.message || 'AI generation failed.', 'error');
    } finally {
      setLoadingAi(false);
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!user) return;

    let finalBody = postBody.trim();
    if (postType === 'Commitments') {
      const ifb = Number(ifbAmount || 0);
      const conv = Number(convAmount || 0);
      if (!ifb && !conv && !finalBody) {
        showToast('Enter IFB or Conventional commitment amount.', 'error');
        return;
      }
      finalBody = [
        `IFB Commitment: ETB ${ifb.toLocaleString()}`,
        `Conventional Commitment: ETB ${conv.toLocaleString()}`,
        finalBody ? `Notes: ${finalBody}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    }

    if (!finalBody) {
      showToast('Post content cannot be empty.', 'error');
      return;
    }

    const newPost = {
      id: `p-${Date.now()}`,
      type: postType,
      author: user.username,
      body: finalBody,
      ifbAmount: postType === 'Commitments' ? Number(ifbAmount || 0) : null,
      convAmount: postType === 'Commitments' ? Number(convAmount || 0) : null,
      expiresAt: Date.now() + Number(expireHours || 72) * 3600000,
      createdAt: Date.now(),
    };

    setState((prev) => ({
      ...prev,
      posts: [newPost, ...prev.posts],
    }));

    if (supabase) {
      await supabase.from('branch_posts').insert(newPost).catch(() => null);
    }

    logAudit('PUBLISH_POST', `${postType} by ${user.username}`);
    setPostBody('');
    setIdea('');
    setIfbAmount('');
    setConvAmount('');
    setTab('feed');
    showToast('Published to Branch Communications.', 'success');
  };

  const visiblePosts = useMemo(() => {
    const now = Date.now();
    return state.posts.filter((p) => {
      if (p.expiresAt && p.expiresAt < now) return false;
      if (p.type === 'Commitments' && !isSuperAdmin) {
        return p.author === user?.username;
      }
      return true;
    });
  }, [state.posts, isSuperAdmin, user?.username]);

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F5F7FB]">
        <AwashHeader currentUser={null} onOpenUsers={() => {}} onLogout={() => {}} />
        <form onSubmit={handleLogin} className="mx-auto mt-8 max-w-sm rounded-2xl bg-white p-6 shadow-sm border border-slate-200 space-y-4">
          <h2 className="text-lg font-bold text-[#26399A]">Sign In</h2>
          <input
            value={loginUsername}
            onChange={(e) => setLoginUsername(e.target.value)}
            placeholder="Username"
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
          />
          <input
            type="password"
            value={loginCode}
            onChange={(e) => setLoginCode(e.target.value)}
            placeholder="Access Code"
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#26399A] py-2.5 text-sm font-semibold text-white hover:bg-[#1f2f80]"
          >
            Continue
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] pb-24">
      <AwashHeader
        currentUser={user}
        onOpenUsers={() => setTab('admin')}
        onLogout={() => setUser(null)}
      />

      {toast && (
        <div className="fixed top-20 inset-x-4 z-50 mx-auto max-w-md">
          <div
            className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 text-xs font-medium text-white shadow-xl ${
              toast.tone === 'error' ? 'bg-slate-900' : 'bg-[#26399A]'
            }`}
          >
            {toast.tone === 'error' ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#FFB300] mt-0.5" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300 mt-0.5" />
            )}
            <span className="leading-relaxed">{toast.message}</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-2xl px-3.5 pt-4 space-y-4">
        {tab === 'post' && (
          <form onSubmit={handlePublish} className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Post to Channel</h2>
                <p className="text-xs text-slate-500">
                  Super Admin full privileges; Commitments scoped per user.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fetchAiStatus().then((s) => s && setAiStatus(s))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                AI Status
              </button>
            </div>

            {aiStatus && (
              <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Gemini: <b>{aiStatus.hasGeminiKey ? 'Bound' : 'Missing'}</b> · Pollinations:{' '}
                  <b>{aiStatus.hasPollinationsKey ? 'Bound' : 'Missing'}</b>
                </span>
                <select
                  value={providerPref}
                  onChange={(e) => setProviderPref(e.target.value)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px]"
                >
                  <option value="auto">Auto (Gemini → Pollinations)</option>
                  <option value="pollinations">Pollinations First</option>
                </select>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-700">What?</label>
              <select
                value={postType}
                onChange={(e) => setPostType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                <option value="Announcements">Announcements</option>
                <option value="Commitments">Commitments</option>
                <option value="Others">Others</option>
              </select>
            </div>

            {postType === 'Announcements' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    AI Announcement Idea
                  </label>
                  <span className="rounded-full bg-[#26399A] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    {aiMeta?.source && aiMeta.source !== 'fallback'
                      ? `${aiMeta.source}`
                      : 'AI Draft'}
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  placeholder="Example: Dear all managers, be ready for next month's campaign"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={handleGenerateAi}
                  disabled={loadingAi}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#26399A] py-2.5 text-sm font-semibold text-white hover:bg-[#1f2f80] disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {loadingAi ? 'Generating...' : 'Generate Announcement with AI'}
                </button>
              </div>
            )}

            {postType === 'Commitments' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    IFB (ETB)
                  </label>
                  <input
                    type="number"
                    value={ifbAmount}
                    onChange={(e) => setIfbAmount(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Conventional (ETB)
                  </label>
                  <input
                    type="number"
                    value={convAmount}
                    onChange={(e) => setConvAmount(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">Your Post</label>
              <textarea
                rows={6}
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                placeholder="Write or refine your message..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm leading-relaxed"
              />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Expire Time (Hours)
              </label>
              <select
                value={expireHours}
                onChange={(e) => setExpireHours(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value={24}>24 Hours</option>
                <option value={72}>72 Hours</option>
                <option value={168}>7 Days</option>
              </select>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E65100] py-3 text-sm font-semibold text-white hover:bg-[#cc4800]"
            >
              <Send className="h-4 w-4" />
              Publish Post
            </button>
          </form>
        )}

        {tab !== 'post' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 capitalize">{tab}</h2>
              {isSuperAdmin && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#26399A]/10 px-2.5 py-1 text-xs font-semibold text-[#26399A]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Super Admin
                </span>
              )}
            </div>

            {tab === 'dash' && isSuperAdmin && (
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="text-xs text-slate-500">Active Posts</div>
                  <div className="text-xl font-bold text-[#26399A]">{visiblePosts.length}</div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="text-xs text-slate-500">Audit Events</div>
                  <div className="text-xl font-bold text-[#E65100]">{state.auditLogs.length}</div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="text-xs text-slate-500">Providers</div>
                  <div className="text-xl font-bold text-slate-900">2 + Local</div>
                </div>
              </div>
            )}

            {tab === 'admin' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="text-sm font-bold text-slate-900">Audit Log</div>
                {state.auditLogs.slice(0, 20).map((log) => (
                  <div
                    key={log.id}
                    className="border-b border-slate-100 pb-2 text-xs flex justify-between gap-2"
                  >
                    <div>
                      <span className="font-semibold text-[#26399A]">{log.action}</span> —{' '}
                      {log.detail}
                    </div>
                    <span className="text-slate-400 shrink-0">{log.actor}</span>
                  </div>
                ))}
              </div>
            )}

            {tab === 'profile' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-1 text-sm">
                <div className="font-bold text-slate-900">{user.name}</div>
                <div className="text-slate-500">@{user.username} · {user.role}</div>
              </div>
            )}

            {(tab === 'feed' || tab === 'incoming' || tab === 'outgoing' || tab === 'dash') &&
              visiblePosts.map((post) => (
                <article
                  key={post.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="rounded-full bg-[#26399A]/10 px-2.5 py-0.5 font-semibold text-[#26399A]">
                      {post.type}
                    </span>
                    <span className="text-slate-400">by {post.author}</span>
                  </div>
                  <p className="whitespace-pre-line text-sm text-slate-800 leading-relaxed">
                    {post.body}
                  </p>
                </article>
              ))}
          </div>
        )}
      </main>

      <BottomNav activeTab={tab} onSelect={setTab} isSuperAdmin={isSuperAdmin} />
    </div>
  );
}
