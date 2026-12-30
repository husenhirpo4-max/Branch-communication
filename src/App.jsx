import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Send,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Lock,
} from 'lucide-react';
import AwashHeader from './components/AwashHeader.jsx';
import BottomNav from './components/BottomNav.jsx';
import {
  generateAnnouncementFromIdea,
  fetchAiStatus,
  buildConceptualDraft,
} from './lib/ai.js';
import { supabase } from './lib/supabase.js';

const SUPER_ADMIN = {
  username: 'hussienh',
  code: '4105',
  role: 'super_admin',
  name: 'Hussien Hirpo',
};
const STORAGE_KEY = 'awash_branch_comm_v25';

const DEFAULT_STATE = {
  posts: [
    {
      id: 'p-1',
      type: 'Announcements',
      rtgsDirection: null,
      referenceNo: null,
      amount: null,
      author: 'hussienh',
      body: 'Dear All Managers,\n\nPlease be prepared for our upcoming deposit mobilization campaign. Ensure all desks coordinate closely and execute on schedule.\n\nThank you.',
      expiresAt: Date.now() + 7 * 86400000,
      createdAt: Date.now() - 3600000,
    },
    {
      id: 'p-2',
      type: 'Rtgs',
      rtgsDirection: 'Incoming',
      referenceNo: 'RTGS-IN-2026-104',
      amount: 1250000,
      author: 'standard_user',
      body: 'Incoming RTGS settlement received for Arsi Negele trade client. Verified and queued for posting.',
      expiresAt: Date.now() + 2 * 86400000,
      createdAt: Date.now() - 1800000,
    },
    {
      id: 'p-3',
      type: 'Rtgs',
      rtgsDirection: 'Outgoing',
      referenceNo: 'RTGS-OUT-2026-088',
      amount: 640000,
      author: 'hussienh',
      body: 'Outgoing RTGS transfer dispatched to Addis HQ clearing desk.',
      expiresAt: Date.now() - 3600000,
      createdAt: Date.now() - 9000000,
    },
  ],
  auditLogs: [
    {
      id: 'a-1',
      actor: 'hussienh',
      action: 'INITIALIZED_V25',
      detail: 'Role-scoped Dash, Feed, Incoming/Outgoing RTGS, and dual-provider AI active',
      at: Date.now(),
    },
  ],
};

function formatEtb(val) {
  const num = Number(val || 0);
  return `ETB ${num.toLocaleString()}`;
}

export default function App() {
  const [user, setUser] = useState(SUPER_ADMIN);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginCode, setLoginCode] = useState('');
  const [tab, setTab] = useState('dash');
  const [dashFilter, setDashFilter] = useState('All');

  const [state, setState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return saved?.posts ? saved : DEFAULT_STATE;
    } catch {
      return DEFAULT_STATE;
    }
  });

  const isSuperAdmin = user?.username === SUPER_ADMIN.username;

  // Post form state
  const [postType, setPostType] = useState(isSuperAdmin ? 'Announcements' : 'Rtgs');
  const [rtgsDirection, setRtgsDirection] = useState('Incoming');
  const [rtgsRef, setRtgsRef] = useState('');
  const [rtgsAmount, setRtgsAmount] = useState('');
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

  useEffect(() => {
    if (!isSuperAdmin && postType !== 'Rtgs') {
      setPostType('Rtgs');
    }
    if (isSuperAdmin && tab === 'dash') {
      // stay on dash
    } else if (!isSuperAdmin && tab === 'dash') {
      setTab('feed');
    }
  }, [isSuperAdmin, postType, tab]);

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
      setPostType('Announcements');
      setTab('dash');
      showToast('Signed in as Super Admin (hussienh).', 'success');
      return;
    }
    if (!u || !c) {
      showToast('Enter username and PIN.', 'error');
      return;
    }
    setUser({ username: u, code: c, role: 'standard', name: u });
    setPostType('Rtgs');
    setTab('feed');
    showToast(`Signed in as ${u}.`, 'success');
  };

  const handleGenerateAi = async () => {
    if (!isSuperAdmin) {
      showToast('AI Announcements are restricted to Super Admin.', 'error');
      return;
    }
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

    const effectiveType = isSuperAdmin ? postType : 'Rtgs';
    let finalBody = postBody.trim();

    if (effectiveType === 'Rtgs') {
      const amt = Number(rtgsAmount || 0);
      const header = [
        `${rtgsDirection} RTGS`,
        rtgsRef.trim() ? `Ref: ${rtgsRef.trim()}` : '',
        amt ? `Amount: ${formatEtb(amt)}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      if (!finalBody && !amt && !rtgsRef.trim()) {
        showToast('Enter RTGS reference, amount, or details.', 'error');
        return;
      }
      finalBody = [header, finalBody].filter(Boolean).join('\n\n');
    } else if (effectiveType === 'Commitments') {
      const ifb = Number(ifbAmount || 0);
      const conv = Number(convAmount || 0);
      if (!ifb && !conv && !finalBody) {
        showToast('Enter IFB or Conventional commitment amount.', 'error');
        return;
      }
      finalBody = [
        `IFB Commitment: ${formatEtb(ifb)}`,
        `Conventional Commitment: ${formatEtb(conv)}`,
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
      type: effectiveType,
      rtgsDirection: effectiveType === 'Rtgs' ? rtgsDirection : null,
      referenceNo: effectiveType === 'Rtgs' ? rtgsRef.trim() || null : null,
      amount: effectiveType === 'Rtgs' ? Number(rtgsAmount || 0) : null,
      author: user.username,
      body: finalBody,
      ifbAmount: effectiveType === 'Commitments' ? Number(ifbAmount || 0) : null,
      convAmount: effectiveType === 'Commitments' ? Number(convAmount || 0) : null,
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

    logAudit(
      'PUBLISH_POST',
      `${effectiveType}${effectiveType === 'Rtgs' ? `:${rtgsDirection}` : ''} by ${user.username}`
    );

    setPostBody('');
    setIdea('');
    setRtgsRef('');
    setRtgsAmount('');
    setIfbAmount('');
    setConvAmount('');

    if (effectiveType === 'Rtgs') {
      setTab(rtgsDirection === 'Incoming' ? 'incoming' : 'outgoing');
    } else if (effectiveType === 'Announcements') {
      setTab('feed');
    } else {
      setTab(isSuperAdmin ? 'dash' : 'feed');
    }

    showToast('Published to Branch Communications.', 'success');
  };

  const now = Date.now();
  const isExpired = (p) => Boolean(p.expiresAt && p.expiresAt < now);

  const activeAnnouncements = useMemo(
    () => state.posts.filter((p) => p.type === 'Announcements' && !isExpired(p)),
    [state.posts, now]
  );

  const activeIncomingRtgs = useMemo(
    () =>
      state.posts.filter(
        (p) => p.type === 'Rtgs' && p.rtgsDirection === 'Incoming' && !isExpired(p)
      ),
    [state.posts, now]
  );

  const activeOutgoingRtgs = useMemo(
    () =>
      state.posts.filter(
        (p) => p.type === 'Rtgs' && p.rtgsDirection === 'Outgoing' && !isExpired(p)
      ),
    [state.posts, now]
  );

  const dashStats = useMemo(() => {
    const total = state.posts.length;
    const expired = state.posts.filter(isExpired).length;
    const active = total - expired;
    const incoming = state.posts.filter((p) => p.type === 'Rtgs' && p.rtgsDirection === 'Incoming').length;
    const outgoing = state.posts.filter((p) => p.type === 'Rtgs' && p.rtgsDirection === 'Outgoing').length;
    const announcements = state.posts.filter((p) => p.type === 'Announcements').length;
    const commitments = state.posts.filter((p) => p.type === 'Commitments').length;
    const others = state.posts.filter((p) => p.type === 'Others').length;
    return { total, active, expired, incoming, outgoing, announcements, commitments, others };
  }, [state.posts, now]);

  const dashFilteredPosts = useMemo(() => {
    return state.posts.filter((p) => {
      if (dashFilter === 'All') return true;
      if (dashFilter === 'Active') return !isExpired(p);
      if (dashFilter === 'Expired') return isExpired(p);
      if (dashFilter === 'Incoming Rtgs') return p.type === 'Rtgs' && p.rtgsDirection === 'Incoming';
      if (dashFilter === 'Outgoing Rtgs') return p.type === 'Rtgs' && p.rtgsDirection === 'Outgoing';
      return p.type === dashFilter;
    });
  }, [state.posts, dashFilter, now]);

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F5F7FB]">
        <AwashHeader currentUser={null} onOpenUsers={() => {}} onLogout={() => {}} />
        <form
          onSubmit={handleLogin}
          className="mx-auto mt-8 max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
        >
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

  const renderPostCard = (post, showScope = false) => {
    const expired = isExpired(post);
    const label =
      post.type === 'Rtgs' ? `${post.rtgsDirection || 'Incoming'} Rtgs` : post.type;
    return (
      <article
        key={post.id}
        className={`rounded-2xl border bg-white p-4 space-y-2 ${
          expired ? 'border-amber-300/80 opacity-80' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="rounded-full bg-[#26399A]/10 px-2.5 py-0.5 font-semibold text-[#26399A]">
              {label}
            </span>
            {showScope && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                  expired
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                <Clock className="h-3 w-3" />
                {expired ? 'Expired' : 'Active'}
              </span>
            )}
          </div>
          <span className="text-slate-400 shrink-0">by {post.author}</span>
        </div>
        <p className="whitespace-pre-line text-sm text-slate-800 leading-relaxed">
          {post.body}
        </p>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] pb-24">
      <AwashHeader
        currentUser={user}
        onOpenUsers={() => setTab('admin')}
        onLogout={() => setUser(null)}
      />

      {toast && (
        <div className="fixed top-24 inset-x-4 z-50 mx-auto max-w-md">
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
        {tab === 'dash' && isSuperAdmin && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Dash</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#26399A]/10 px-2.5 py-1 text-xs font-semibold text-[#26399A]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Super Admin
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <div className="text-[10px] text-slate-500">Active</div>
                <div className="text-lg font-bold text-emerald-700">{dashStats.active}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <div className="text-[10px] text-slate-500">Expired</div>
                <div className="text-lg font-bold text-amber-700">{dashStats.expired}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <div className="text-[10px] text-slate-500">In / Out RTGS</div>
                <div className="text-lg font-bold text-[#26399A]">
                  {dashStats.incoming}/{dashStats.outgoing}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <div className="text-[10px] text-slate-500">Ann / Com / Oth</div>
                <div className="text-sm font-bold text-[#E65100] pt-0.5">
                  {dashStats.announcements}/{dashStats.commitments}/{dashStats.others}
                </div>
              </div>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {[
                'All',
                'Active',
                'Expired',
                'Incoming Rtgs',
                'Outgoing Rtgs',
                'Announcements',
                'Commitments',
                'Others',
              ].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setDashFilter(f)}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    dashFilter === f
                      ? 'bg-[#26399A] text-white'
                      : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              {dashFilteredPosts.map((p) => renderPostCard(p, true))}
              {dashFilteredPosts.length === 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                  No posts under {dashFilter}.
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'feed' && (
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Feed — Active Announcements</h2>
            {activeAnnouncements.map((p) => renderPostCard(p, false))}
            {activeAnnouncements.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                No active announcements.
              </div>
            )}
          </div>
        )}

        {tab === 'incoming' && (
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Incoming Rtgs</h2>
            {activeIncomingRtgs.map((p) => renderPostCard(p, false))}
            {activeIncomingRtgs.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                No active incoming RTGS posts.
              </div>
            )}
          </div>
        )}

        {tab === 'outgoing' && (
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Outgoing Rtgs</h2>
            {activeOutgoingRtgs.map((p) => renderPostCard(p, false))}
            {activeOutgoingRtgs.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                No active outgoing RTGS posts.
              </div>
            )}
          </div>
        )}

        {tab === 'post' && (
          <form onSubmit={handlePublish} className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Posts</h2>
                <p className="text-xs text-slate-500">
                  {isSuperAdmin
                    ? 'Super Admin: Rtgs, Announcements, Commitments, Others.'
                    : 'Standard Users: Rtgs (Incoming / Outgoing) only.'}
                </p>
              </div>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => fetchAiStatus().then((s) => s && setAiStatus(s))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  AI Status
                </button>
              )}
            </div>

            {isSuperAdmin && aiStatus && (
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
                value={isSuperAdmin ? postType : 'Rtgs'}
                onChange={(e) => setPostType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                <option value="Rtgs">Rtgs</option>
                {isSuperAdmin && <option value="Announcements">Announcements</option>}
                {isSuperAdmin && <option value="Commitments">Commitments</option>}
                {isSuperAdmin && <option value="Others">Others</option>}
              </select>
              {!isSuperAdmin && (
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Lock className="h-3.5 w-3.5 text-[#26399A]" />
                  Announcements, Commitments, and Others are Super Admin only.
                </div>
              )}
            </div>

            {(isSuperAdmin ? postType : 'Rtgs') === 'Rtgs' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <label className="block text-xs font-semibold text-slate-700">
                  RTGS Direction
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {['Incoming', 'Outgoing'].map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setRtgsDirection(dir)}
                      className={`rounded-xl py-2 text-sm font-semibold border transition ${
                        rtgsDirection === dir
                          ? 'bg-[#26399A] text-white border-[#26399A]'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {dir}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Reference No.
                    </label>
                    <input
                      value={rtgsRef}
                      onChange={(e) => setRtgsRef(e.target.value)}
                      placeholder="RTGS-2026-..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Amount (ETB)
                    </label>
                    <input
                      type="number"
                      value={rtgsAmount}
                      onChange={(e) => setRtgsAmount(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {isSuperAdmin && postType === 'Announcements' && (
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

            {isSuperAdmin && postType === 'Commitments' && (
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

        {tab === 'admin' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="text-sm font-bold text-slate-900">Audit Log</div>
            {state.auditLogs.slice(0, 25).map((log) => (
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
            <div className="text-slate-500">
              @{user.username} · {user.role}
            </div>
          </div>
        )}
      </main>

      <BottomNav activeTab={tab} onSelect={setTab} isSuperAdmin={isSuperAdmin} />
    </div>
  );
}
