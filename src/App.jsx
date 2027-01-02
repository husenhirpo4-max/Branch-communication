import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AwashHeader from './components/AwashHeader.jsx';
import BottomNav from './components/BottomNav.jsx';
import RtgsComposer, { buildRtgsPostText } from './components/RtgsComposer.jsx';
import LetterComposer from './components/LetterComposer.jsx';
import PostCardWithEngagement from './components/PostCardWithEngagement.jsx';
import CommitmentRequestCard from './components/CommitmentRequestCard.jsx';
import CommitmentsSummaryDashboard from './components/CommitmentsSummaryDashboard.jsx';
import EngagementAuditPanel from './components/EngagementAuditPanel.jsx';
import SuperAdminUserCreator from './components/SuperAdminUserCreator.jsx';
import ScreenshotGuard from './components/ScreenshotGuard.jsx';
import {
  formatAnnouncementMessage,
  deriveLetterSubject,
} from './utils/formatAnnouncement.js';
import { supabase } from './lib/supabase.js';
import {
  normalizePostRow,
  loadUsersFromSupabase,
  upsertUserToSupabase,
  deleteUserFromSupabase,
  loadPostsFromSupabase,
  insertPostToSupabase,
  updatePostInSupabase,
  deletePostFromSupabase,
} from './lib/store.js';
import { playPostAlertSound, unlockAlertSound } from './lib/alertSound.js';

const STORAGE_USERS = 'bc_v32_users';
const STORAGE_POSTS = 'bc_v32_posts';
const STORAGE_LOGS = 'bc_v32_logs';
const STORAGE_SESSION = 'bc_v32_session';
const STORAGE_SESSION_TOKEN = 'bc_v32_session_token';
const STORAGE_COMMITMENTS = 'bc_v32_commitments';
const STORAGE_SOUND_ALERTS = 'bc_v32_sound_alerts';
const PASSWORD_LENGTH = 4;
const POST_TYPES = ['Announcements', 'Rtgs', 'Commitments', 'Others', 'Letters'];

const EXPIRY_OPTIONS = [
  { label: '1 Hour', ms: 1 * 3600 * 1000 },
  { label: '4 Hours', ms: 4 * 3600 * 1000 },
  { label: '8 Hours', ms: 8 * 3600 * 1000 },
  { label: '12 Hours', ms: 12 * 3600 * 1000 },
  { label: '24 Hours', ms: 24 * 3600 * 1000 },
  { label: '48 Hours', ms: 48 * 3600 * 1000 },
  { label: '7 Days', ms: 7 * 24 * 3600 * 1000 },
  { label: 'Never Expire', ms: 0 },
];

const DEFAULT_USERS = [
  {
    username: 'hussienh',
    password: '4105',
    fullName: 'Hussien Hirpo Boke',
    branch: 'Arsi Negele',
    contact: '0911223344',
    role: 'super_admin',
    mustChangePassword: false,
  },
  {
    username: 'staff.user',
    password: '1234',
    fullName: 'Branch Staff',
    branch: 'Arsi Negele',
    contact: '0911000000',
    role: 'user',
    mustChangePassword: true,
  },
];

const DEFAULT_POSTS = [
  {
    id: 'p-1',
    type: 'Announcements',
    author: 'hussienh',
    body: 'Dear All,\n\nArsi Negele Branch will hold a branch meeting tomorrow at 12:00 PM (noon).',
    createdAt: Date.now() - 3600 * 1000,
    expiresAt: Date.now() + 7 * 24 * 3600 * 1000,
    reactions: { like: [], love: [] },
    replies: [],
    viewers: ['hussienh'],
  },
  {
    id: 'p-2',
    type: 'Rtgs',
    rtgsDirection: 'Incoming',
    bankName: 'Abay Bank S.C',
    author: 'hussienh',
    body: 'From:Abay Bank S.C\nAmount: 1,000,000.00\nBranch: Arsi Negele\nContact: 0911223344\nManager: Hussien Hirpo Boke',
    createdAt: Date.now() - 1800 * 1000,
    expiresAt: Date.now() + 24 * 3600 * 1000,
    reactions: { like: [], love: [] },
    replies: [],
    viewers: ['hussienh'],
  },
];

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function normalizeDirectionValue(val) {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'outgoing' || s.startsWith('outgoing')) return 'Outgoing';
  if (s === 'incoming' || s.startsWith('incoming')) return 'Incoming';
  return null;
}

function getStrictRtgsDirection(post, fallback = null) {
  if (!post || post.type !== 'Rtgs') return null;

  const body = String(post.body || post.content || '');
  const hasTo = /^\s*to\s*:/im.test(body);
  const hasFrom = /^\s*from\s*:/im.test(body);
  if (hasTo && !hasFrom) return 'Outgoing';
  if (hasFrom && !hasTo) return 'Incoming';

  const explicitCols = [
    post.rtgsDirection,
    post.rtgs_direction,
    post.rtgsSubtype,
    post.rtgs_type,
    post.bank_direction,
    post.direction,
    post._rtgsDirectionLocked,
  ];
  for (const col of explicitCols) {
    const parsed = normalizeDirectionValue(col);
    if (parsed) return parsed;
  }

  if (/\boutgoing\s*rtgs\b/i.test(body)) return 'Outgoing';
  if (/\bincoming\s*rtgs\b/i.test(body)) return 'Incoming';

  return normalizeDirectionValue(fallback) || 'Incoming';
}

function resolveRtgsDirection(raw, fallback = null) {
  return getStrictRtgsDirection({ ...raw, type: 'Rtgs' }, fallback) || 'Incoming';
}

function normalizeRtgsPost(raw, lockedDirectionMap = null) {
  const base = normalizePostRow(raw);
  if (!base?.id) return null;

  const locked = lockedDirectionMap?.get(base.id) || raw?._rtgsDirectionLocked || null;
  const resolvedType = base.type || raw?.type || 'Announcements';

  if (resolvedType === 'Rtgs') {
    const direction =
      locked || getStrictRtgsDirection({ ...raw, ...base, type: 'Rtgs' }, 'Incoming');
    return {
      ...base,
      type: 'Rtgs',
      rtgsDirection: direction,
      rtgs_direction: direction,
      bank_direction: direction,
      rtgs_type: `${direction} Rtgs`,
      _rtgsDirectionLocked: direction,
    };
  }

  return {
    ...base,
    type: resolvedType,
  };
}

function buildAlertTitle(post) {
  if (post?.subject) return post.subject;
  if (post?.type === 'Rtgs') {
    const dir = resolveRtgsDirection(post, 'Incoming');
    return `New ${dir} RTGS${post.bankName ? ` · ${post.bankName}` : ''}`;
  }
  return `New ${post.type || 'branch'} posted`;
}

function mergeRemotePosts(prevPosts, remoteRows, deletedIdsSet, lockedDirectionMap) {
  const normalized = (Array.isArray(remoteRows) ? remoteRows : [])
    .map((row) => normalizeRtgsPost(row, lockedDirectionMap))
    .filter((p) => p?.id && !deletedIdsSet.has(p.id));

  const remoteMap = new Map(normalized.map((p) => [p.id, p]));
  const prevMap = new Map((Array.isArray(prevPosts) ? prevPosts : []).map((p) => [p.id, p]));
  const merged = [];

  for (const rp of normalized) {
    const existing = prevMap.get(rp.id);
    if (existing) {
      const locked =
        lockedDirectionMap.get(rp.id) ||
        existing._rtgsDirectionLocked ||
        (rp.type === 'Rtgs' ? getStrictRtgsDirection(rp, rp.rtgsDirection) : null);
      merged.push({
        ...existing,
        ...rp,
        rtgsDirection: rp.type === 'Rtgs' ? locked || rp.rtgsDirection : existing.rtgsDirection,
        _rtgsDirectionLocked: locked || existing._rtgsDirectionLocked,
        _optimistic: false,
      });
    } else {
      merged.push(rp);
    }
  }

  for (const [id, localPost] of prevMap.entries()) {
    if (
      String(id).startsWith('p-') &&
      !remoteMap.has(id) &&
      !deletedIdsSet.has(id) &&
      localPost?._optimistic
    ) {
      merged.push(localPost);
    }
  }

  return merged;
}

export default function App() {
  const [users, setUsers] = useState(() => {
    const saved = loadJson(STORAGE_USERS, DEFAULT_USERS);
    const map = new Map(DEFAULT_USERS.map((u) => [u.username.toLowerCase(), u]));
    for (const u of Array.isArray(saved) ? saved : []) {
      const key = String(u.username || '').toLowerCase();
      if (key === 'hussienh') {
        map.set(key, {
          ...u,
          username: 'hussienh',
          password: String(u.password || '4105').trim(),
          role: 'super_admin',
          mustChangePassword: false,
        });
      } else if (key) {
        map.set(key, {
          ...u,
          mustChangePassword: Boolean(u.mustChangePassword),
        });
      }
    }
    return Array.from(map.values());
  });
  const [posts, setPosts] = useState(() =>
    loadJson(STORAGE_POSTS, DEFAULT_POSTS).map((p) => normalizeRtgsPost(p) || p)
  );
  const [commitmentSubmissions, setCommitmentSubmissions] = useState(() =>
    loadJson(STORAGE_COMMITMENTS, [])
  );
  const [logs, setLogs] = useState(() =>
    loadJson(STORAGE_LOGS, [
      { id: 'l-1', action: 'INITIALIZED_V32', detail: 'Role-scoped app ready', actor: 'hussienh' },
    ])
  );
  const [currentUser, setCurrentUser] = useState(() => loadJson(STORAGE_SESSION, null));

  const [pendingTakeoverUser, setPendingTakeoverUser] = useState(null);
  const [isCheckingSession, setIsCheckingSession] = useState(false);
  const [selectedLogIds, setSelectedLogIds] = useState(() => new Set());
  const sessionTokenRef = useRef(loadJson(STORAGE_SESSION_TOKEN, null));

  const [liveAlert, setLiveAlert] = useState(null);
  const [syncNotice, setSyncNotice] = useState('');
  const [soundAlertsEnabled, setSoundAlertsEnabled] = useState(() => {
    const saved = loadJson(STORAGE_SOUND_ALERTS, true);
    return typeof saved === 'boolean' ? saved : true;
  });

  const soundEnabledRef = useRef(soundAlertsEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundAlertsEnabled;
  }, [soundAlertsEnabled]);

  const seenAlertIdsRef = useRef(new Set());
  const deletedIdsRef = useRef(new Set());
  const lockedDirectionRef = useRef(new Map());
  const realtimeChannelRef = useRef(null);
  const alertTimerRef = useRef(null);
  const isInitialPostHydrationRef = useRef(true);
  const syncInFlightRef = useRef(false);

  const [loginUsername, setLoginUsername] = useState('hussienh');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [profileNewPassword, setProfileNewPassword] = useState('');
  const [profileConfirmPassword, setProfileConfirmPassword] = useState('');
  const [profilePasswordError, setProfilePasswordError] = useState('');
  const [profilePasswordSavedMsg, setProfilePasswordSavedMsg] = useState('');
  const [isUpdatingProfilePassword, setIsUpdatingProfilePassword] = useState(false);

  const [resetTargetUsername, setResetTargetUsername] = useState('');
  const [resetTempPassword, setResetTempPassword] = useState('');
  const [adminPasswordNotice, setAdminPasswordNotice] = useState('');
  const [adminNoticeTone, setAdminNoticeTone] = useState('success');

  const [activeTab, setActiveTab] = useState('feed');
  const [postType, setPostType] = useState('Announcements');
  const [announcementSubject, setAnnouncementSubject] = useState('');
  const [announcementExpandCount, setAnnouncementExpandCount] = useState(0);
  const [postBody, setPostBody] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [rtgsSubtype, setRtgsSubtype] = useState('Incoming Rtgs');
  const [selectedBank, setSelectedBank] = useState('Abay Bank S.C');
  const [rtgsAmount, setRtgsAmount] = useState('1,000.00');
  const [rtgsExpiryMs, setRtgsExpiryMs] = useState(24 * 3600 * 1000);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const [dashEditingPostId, setDashEditingPostId] = useState(null);
  const [dashEditBody, setDashEditBody] = useState('');

  const [profileFullName, setProfileFullName] = useState('');
  const [profileContact, setProfileContact] = useState('');
  const [profileBranch, setProfileBranch] = useState('Arsi Negele');
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  const removePostEverywhere = useCallback((postId) => {
    if (!postId) return;
    deletedIdsRef.current.add(postId);
    lockedDirectionRef.current.delete(postId);
    seenAlertIdsRef.current.delete(postId);
    setLiveAlert((prev) => (prev?.id === postId ? null : prev));
    setPosts((prev) => {
      const next = prev.filter((p) => p.id !== postId);
      try {
        localStorage.setItem(STORAGE_POSTS, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const triggerPostAlert = useCallback(({ id, title, author, playSound = true }) => {
    if (!id || seenAlertIdsRef.current.has(id) || deletedIdsRef.current.has(id)) return;
    seenAlertIdsRef.current.add(id);

    setLiveAlert({
      id,
      title: title || 'New branch update posted',
      author: author || 'Branch team',
    });

    if (playSound && soundEnabledRef.current) {
      Promise.resolve()
        .then(() => unlockAlertSound())
        .then(() => playPostAlertSound())
        .catch((err) => {
          console.warn('Post alert sound failed:', err);
        });
    }

    if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    alertTimerRef.current = setTimeout(() => {
      setLiveAlert((prev) => (prev?.id === id ? null : prev));
    }, 6000);
  }, []);

  const ingestIncomingPost = useCallback(
    (rawPost, activeUsername, { allowAlert = true } = {}) => {
      if (!rawPost?.id || deletedIdsRef.current.has(rawPost.id)) return;
      const normalizedPost = normalizeRtgsPost(rawPost, lockedDirectionRef.current);
      if (!normalizedPost) return;

      setPosts((prev) => {
        const idx = prev.findIndex((p) => p.id === normalizedPost.id);
        if (idx >= 0) {
          const existing = prev[idx];
          const locked =
            lockedDirectionRef.current.get(normalizedPost.id) ||
            existing._rtgsDirectionLocked ||
            (normalizedPost.type === 'Rtgs'
              ? getStrictRtgsDirection(normalizedPost, normalizedPost.rtgsDirection)
              : null);
          const updated = [...prev];
          updated[idx] = {
            ...existing,
            ...normalizedPost,
            rtgsDirection:
              normalizedPost.type === 'Rtgs'
                ? locked || normalizedPost.rtgsDirection
                : existing.rtgsDirection,
            _rtgsDirectionLocked: locked || existing._rtgsDirectionLocked,
            _optimistic: false,
          };
          return updated;
        }
        return [normalizedPost, ...prev];
      });

      const isOwnPost =
        activeUsername &&
        String(normalizedPost.author || '').toLowerCase() ===
          String(activeUsername).toLowerCase();

      if (isOwnPost) {
        seenAlertIdsRef.current.add(normalizedPost.id);
        return;
      }

      if (allowAlert && !isInitialPostHydrationRef.current) {
        triggerPostAlert({
          id: normalizedPost.id,
          title: buildAlertTitle(normalizedPost),
          author: normalizedPost.author,
          playSound: true,
        });
      }
    },
    [triggerPostAlert]
  );

  const syncPostsFromServer = useCallback(
    async (activeUsername) => {
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      try {
        const remotePosts = await loadPostsFromSupabase();
        if (!Array.isArray(remotePosts)) return;

        const normalizedList = remotePosts
          .map((p) => normalizeRtgsPost(p, lockedDirectionRef.current))
          .filter((p) => p?.id && !deletedIdsRef.current.has(p.id));

        setPosts((prev) =>
          mergeRemotePosts(prev, normalizedList, deletedIdsRef.current, lockedDirectionRef.current)
        );

        if (isInitialPostHydrationRef.current) {
          for (const rp of normalizedList) {
            if (rp?.id) seenAlertIdsRef.current.add(rp.id);
          }
          isInitialPostHydrationRef.current = false;
          return;
        }

        if (!activeUsername) return;
        for (const rp of normalizedList) {
          if (!rp?.id || seenAlertIdsRef.current.has(rp.id)) continue;
          if (String(rp.author || '').toLowerCase() === String(activeUsername).toLowerCase()) {
            seenAlertIdsRef.current.add(rp.id);
            continue;
          }
          triggerPostAlert({
            id: rp.id,
            title: buildAlertTitle(rp),
            author: rp.author,
            playSound: true,
          });
        }
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [triggerPostAlert]
  );

  useEffect(() => {
    const onFirstGesture = () => {
      unlockAlertSound();
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    window.addEventListener('keydown', onFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
      if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let lastTouchEnd = 0;

    const onTouchStart = (e) => {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    };
    const onTouchMove = (e) => {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    };
    const onTouchEnd = (e) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 300) e.preventDefault();
      lastTouchEnd = now;
    };
    const onGesture = (e) => e.preventDefault();
    const onWheel = (e) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    };

    document.addEventListener('touchstart', onTouchStart, { passive: false });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd, { passive: false });
    document.addEventListener('gesturestart', onGesture, { passive: false });
    document.addEventListener('gesturechange', onGesture, { passive: false });
    document.addEventListener('gestureend', onGesture, { passive: false });
    window.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('gesturestart', onGesture);
      document.removeEventListener('gesturechange', onGesture);
      document.removeEventListener('gestureend', onGesture);
      window.removeEventListener('wheel', onWheel);
    };
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    setProfileFullName(currentUser.fullName || '');
    setProfileContact(currentUser.contact || '');
    setProfileBranch(currentUser.branch || 'Arsi Negele');
    setProfileSavedMsg('');
    setCurrentPasswordInput('');
    setProfileNewPassword('');
    setProfileConfirmPassword('');
    setProfilePasswordError('');
    setProfilePasswordSavedMsg('');
  }, [currentUser?.username, currentUser?.fullName, currentUser?.contact, currentUser?.branch]);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => localStorage.setItem(STORAGE_USERS, JSON.stringify(users)), [users]);
  useEffect(() => localStorage.setItem(STORAGE_POSTS, JSON.stringify(posts)), [posts]);
  useEffect(
    () => localStorage.setItem(STORAGE_COMMITMENTS, JSON.stringify(commitmentSubmissions)),
    [commitmentSubmissions]
  );
  useEffect(() => localStorage.setItem(STORAGE_LOGS, JSON.stringify(logs)), [logs]);
  useEffect(() => localStorage.setItem(STORAGE_SESSION, JSON.stringify(currentUser)), [currentUser]);
  useEffect(
    () => localStorage.setItem(STORAGE_SOUND_ALERTS, JSON.stringify(soundAlertsEnabled)),
    [soundAlertsEnabled]
  );

  // Single-device session enforcement via Supabase Realtime Presence + Broadcast
  useEffect(() => {
    const username = currentUser?.username;
    if (!username || !supabase?.channel) return;

    const cleanUser = String(username).toLowerCase();
    const myToken = sessionTokenRef.current || `sess-${Date.now()}`;
    sessionTokenRef.current = myToken;

    const sessionChannel = supabase
      .channel(`user-session-${cleanUser}`, {
        config: { presence: { key: myToken } },
      })
      .on('broadcast', { event: 'session-takeover' }, (payload) => {
        const incomingToken = payload?.payload?.token;
        if (incomingToken && incomingToken !== sessionTokenRef.current) {
          sessionTokenRef.current = null;
          try {
            localStorage.removeItem(STORAGE_SESSION_TOKEN);
            localStorage.removeItem(STORAGE_SESSION);
          } catch {
            // ignore storage errors
          }
          setPendingTakeoverUser(null);
          setCurrentUser(null);
          setLoginError(
            'You were signed out because this account signed in on another device.'
          );
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          try {
            await sessionChannel.track({
              username: cleanUser,
              token: myToken,
              signedInAt: Date.now(),
            });
          } catch {
            // ignore presence track errors
          }
        }
      });

    return () => {
      supabase.removeChannel(sessionChannel);
    };
  }, [currentUser?.username]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [remoteUsers, remotePosts] = await Promise.all([
        loadUsersFromSupabase(),
        loadPostsFromSupabase(),
      ]);
      if (!active) return;
      if (remoteUsers && remoteUsers.length) {
        setUsers((prev) => {
          const map = new Map(prev.map((u) => [u.username.toLowerCase(), u]));
          for (const ru of remoteUsers) {
            const key = String(ru.username || '').toLowerCase();
            if (key === 'hussienh') {
              const existingAdmin = map.get(key);
              map.set(key, {
                ...existingAdmin,
                ...ru,
                username: 'hussienh',
                password: String(ru.password || existingAdmin?.password || '4105').trim(),
                role: 'super_admin',
                mustChangePassword: false,
              });
            } else if (key) {
              const existing = map.get(key);
              map.set(key, {
                ...existing,
                ...ru,
                mustChangePassword:
                  typeof ru.mustChangePassword === 'boolean'
                    ? ru.mustChangePassword
                    : Boolean(existing?.mustChangePassword),
              });
            }
          }
          return Array.from(map.values());
        });
      }
      if (remotePosts && remotePosts.length) {
        for (const rp of remotePosts) {
          if (rp?.id) seenAlertIdsRef.current.add(rp.id);
        }
        isInitialPostHydrationRef.current = false;
        setPosts((prev) =>
          mergeRemotePosts(prev, remotePosts, deletedIdsRef.current, lockedDirectionRef.current)
        );
      } else {
        isInitialPostHydrationRef.current = false;
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const username = currentUser?.username;
    if (!username || !supabase?.channel) return;

    const channelName = 'branch-posts-live-shared';
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'bf_posts' },
        (payload) => {
          ingestIncomingPost(payload.new, username, { allowAlert: true });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'bf_posts' },
        (payload) => {
          ingestIncomingPost(payload.new, username, { allowAlert: false });
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'bf_posts' },
        (payload) => {
          const deletedId = payload.old?.id;
          if (!deletedId) return;
          removePostEverywhere(deletedId);
        }
      )
      .on('broadcast', { event: 'post-deleted' }, (payload) => {
        const deletedId = payload?.payload?.id;
        if (!deletedId) return;
        removePostEverywhere(deletedId);
      })
      .subscribe((status, err) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('branch-posts-live-shared status:', status, err || '');
          syncPostsFromServer(username);
        }
      });

    realtimeChannelRef.current = channel;

    return () => {
      if (realtimeChannelRef.current === channel) {
        realtimeChannelRef.current = null;
      }
      supabase.removeChannel(channel);
    };
  }, [currentUser?.username, ingestIncomingPost, removePostEverywhere, syncPostsFromServer]);

  useEffect(() => {
    const username = currentUser?.username;
    if (!username) return;

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        unlockAlertSound();
        syncPostsFromServer(username);
      }
    };
    const onOnline = () => {
      syncPostsFromServer(username);
    };

    syncPostsFromServer(username);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncPostsFromServer(username);
      }
    }, 5000);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      clearInterval(timer);
    };
  }, [currentUser?.username, syncPostsFromServer]);

  const isSuperAdmin =
    currentUser?.role === 'super_admin' ||
    String(currentUser?.username || '').toLowerCase() === 'hussienh';

  const screenshotGuardEnabled = Boolean(currentUser && !isSuperAdmin);

  useEffect(() => {
    const shouldProtect = !currentUser || !isSuperAdmin;
    try {
      window.AndroidSecurity?.setFlagSecure?.(shouldProtect);
    } catch {
      // Outside Android native wrapper
    }
  }, [currentUser, isSuperAdmin]);

  useEffect(() => {
    if (!currentUser) return;
    if (!isSuperAdmin && (activeTab === 'dash' || activeTab === 'admin')) {
      setActiveTab('feed');
    }
    if (!isSuperAdmin && postType !== 'Rtgs') {
      setPostType('Rtgs');
    }
  }, [currentUser, isSuperAdmin, activeTab, postType]);

  const isPostExpired = (p) => Boolean(p.expiresAt && p.expiresAt <= nowTick);

  const expiredRtgsPosts = useMemo(
    () => posts.filter((p) => p.type === 'Rtgs' && isPostExpired(p)),
    [posts, nowTick]
  );

  const visiblePostsForCurrentTab = useMemo(() => {
    const isActive = (p) => !isPostExpired(p);

    if (activeTab === 'feed') {
      return posts.filter((p) => {
        if (!isActive(p)) return false;
        if (p.type === 'Announcements' || p.type === 'Others') return true;
        return !isSuperAdmin && p.type === 'Commitments';
      });
    }
    if (activeTab === 'incoming') {
      return posts.filter(
        (p) => isActive(p) && p.type === 'Rtgs' && getStrictRtgsDirection(p) === 'Incoming'
      );
    }
    if (activeTab === 'outgoing') {
      return posts.filter(
        (p) => isActive(p) && p.type === 'Rtgs' && getStrictRtgsDirection(p) === 'Outgoing'
      );
    }
    return [];
  }, [posts, activeTab, nowTick, isSuperAdmin]);

  useEffect(() => {
    if (!currentUser?.username || visiblePostsForCurrentTab.length === 0) return;
    const ids = new Set(visiblePostsForCurrentTab.map((p) => p.id));
    setPosts((prev) =>
      prev.map((p) => {
        if (!ids.has(p.id)) return p;
        const viewers = p.viewers || [];
        if (viewers.includes(currentUser.username)) return p;
        return { ...p, viewers: [...viewers, currentUser.username] };
      })
    );
  }, [currentUser?.username, activeTab, visiblePostsForCurrentTab]);

  const addLog = useCallback(
    (action, detail) => {
      setLogs((prev) => [
        {
          id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          action,
          detail,
          actor: currentUser?.username || 'system',
        },
        ...prev,
      ]);
    },
    [currentUser?.username]
  );

  const checkActiveDeviceSession = useCallback(async (username) => {
    if (!supabase?.channel) return false;
    const cleanUser = String(username || '').toLowerCase();
    const probeKey = `probe-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const ch = supabase.channel(`user-session-${cleanUser}`, {
      config: { presence: { key: probeKey } },
    });

    return new Promise((resolve) => {
      let settled = false;
      const finish = (hasOther) => {
        if (settled) return;
        settled = true;
        supabase.removeChannel(ch);
        resolve(hasOther);
      };

      const timeout = setTimeout(() => finish(false), 1200);
      ch.on('presence', { event: 'sync' }, () => {
        const state = ch.presenceState() || {};
        const otherKeys = Object.keys(state).filter((k) => k !== probeKey);
        clearTimeout(timeout);
        finish(otherKeys.length > 0);
      }).subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          clearTimeout(timeout);
          finish(false);
        }
      });
    });
  }, []);

  const completeSignIn = useCallback(async (targetUser, { kickOtherDevices = false } = {}) => {
    const isAdmin =
      targetUser.role === 'super_admin' || targetUser.username.toLowerCase() === 'hussienh';
    const loggedInUser = isAdmin
      ? { ...targetUser, username: 'hussienh', role: 'super_admin', mustChangePassword: false }
      : targetUser;

    const token = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    sessionTokenRef.current = token;
    try {
      localStorage.setItem(STORAGE_SESSION_TOKEN, JSON.stringify(token));
    } catch {
      // ignore storage errors
    }

    if (kickOtherDevices && supabase?.channel) {
      const ch = supabase.channel(`user-session-${loggedInUser.username.toLowerCase()}`);
      await new Promise((resolve) => {
        const fallbackTimer = setTimeout(() => {
          supabase.removeChannel(ch);
          resolve();
        }, 1200);

        ch.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            ch.send({
              type: 'broadcast',
              event: 'session-takeover',
              payload: { username: loggedInUser.username, token },
            });
            setTimeout(() => {
              clearTimeout(fallbackTimer);
              supabase.removeChannel(ch);
              resolve();
            }, 300);
          }
        });
      });
    }

    setPendingTakeoverUser(null);
    setLoginError('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
    setSyncNotice('');
    setCurrentUser(loggedInUser);

    if (loggedInUser.mustChangePassword && !isAdmin) return;
    setPostType(isAdmin ? 'Announcements' : 'Rtgs');
    setActiveTab(isAdmin ? 'dash' : 'feed');
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (isCheckingSession) return;
    unlockAlertSound();

    const normUser = loginUsername.trim().toLowerCase();
    const normPass = loginPassword.trim();
    const found = users.find(
      (u) =>
        u.username.toLowerCase() === normUser &&
        String(u.password ?? '').trim() === normPass
    );

    if (!found) {
      setLoginError('Invalid username or password.');
      return;
    }

    setIsCheckingSession(true);
    setLoginError('');
    try {
      const activeOnOtherDevice = await checkActiveDeviceSession(found.username);
      if (activeOnOtherDevice) {
        setPendingTakeoverUser(found);
        return;
      }
      await completeSignIn(found, { kickOtherDevices: false });
    } finally {
      setIsCheckingSession(false);
    }
  };

  const handleLogout = useCallback(() => {
    sessionTokenRef.current = null;
    try {
      localStorage.removeItem(STORAGE_SESSION_TOKEN);
      localStorage.removeItem(STORAGE_SESSION);
    } catch {
      // ignore storage errors
    }
    setPendingTakeoverUser(null);
    setCurrentUser(null);
  }, []);

  const handleCompleteForcedPasswordChange = async (e) => {
    e.preventDefault();
    if (!currentUser || isSavingPassword) return;

    const trimmed = newPassword.trim();
    const confirm = confirmPassword.trim();

    if (trimmed.length !== PASSWORD_LENGTH) {
      setPasswordError('Password must be exactly 4 characters.');
      return;
    }
    if (trimmed !== confirm) {
      setPasswordError('Passwords do not match.');
      return;
    }
    if (trimmed === String(currentUser.password ?? '').trim()) {
      setPasswordError('Choose a new password different from your current one.');
      return;
    }

    setIsSavingPassword(true);
    setPasswordError('');
    try {
      const updatedUser = { ...currentUser, password: trimmed, mustChangePassword: false };
      const syncResult = await upsertUserToSupabase(updatedUser);
      if (syncResult?.synced === false) {
        setPasswordError(
          `Could not sync password to server: ${syncResult?.error?.message || 'try again'}`
        );
        return;
      }

      setCurrentUser(updatedUser);
      setUsers((prev) =>
        prev.map((u) =>
          u.username.toLowerCase() === updatedUser.username.toLowerCase()
            ? { ...u, password: trimmed, mustChangePassword: false }
            : u
        )
      );
      addLog('CHANGE_PASSWORD', `Completed required password change for @${updatedUser.username}`);
      setNewPassword('');
      setConfirmPassword('');
      setPostType(updatedUser.role === 'super_admin' ? 'Announcements' : 'Rtgs');
      setActiveTab(updatedUser.role === 'super_admin' ? 'dash' : 'feed');
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleChangeOwnPassword = async (e) => {
    e.preventDefault();
    if (!currentUser || isUpdatingProfilePassword) return;

    const curr = currentPasswordInput.trim();
    const next = profileNewPassword.trim();
    const confirm = profileConfirmPassword.trim();

    if (curr !== String(currentUser.password ?? '').trim()) {
      setProfilePasswordError('Current password is incorrect.');
      return;
    }
    if (next.length !== PASSWORD_LENGTH) {
      setProfilePasswordError('New password must be exactly 4 characters.');
      return;
    }
    if (next !== confirm) {
      setProfilePasswordError('New passwords do not match.');
      return;
    }
    if (next === curr) {
      setProfilePasswordError('Choose a new password different from your current one.');
      return;
    }

    setIsUpdatingProfilePassword(true);
    setProfilePasswordError('');
    setProfilePasswordSavedMsg('');
    try {
      const updatedUser = { ...currentUser, password: next, mustChangePassword: false };
      const syncResult = await upsertUserToSupabase(updatedUser);
      if (syncResult?.synced === false) {
        setProfilePasswordError(
          `Saved locally, but Supabase sync failed: ${syncResult?.error?.message || 'check connection'}`
        );
        return;
      }

      setCurrentUser(updatedUser);
      setUsers((prev) =>
        prev.map((u) =>
          u.username.toLowerCase() === updatedUser.username.toLowerCase()
            ? { ...u, password: next, mustChangePassword: false }
            : u
        )
      );
      addLog('CHANGE_PASSWORD', `Changed password for @${updatedUser.username}`);
      setCurrentPasswordInput('');
      setProfileNewPassword('');
      setProfileConfirmPassword('');
      setProfilePasswordSavedMsg('Password updated and synced. Use it on your next sign-in.');
    } finally {
      setIsUpdatingProfilePassword(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    const updatedUser = {
      ...currentUser,
      fullName: profileFullName.trim() || currentUser.username,
      contact: profileContact.trim(),
      branch: profileBranch.trim() || 'Arsi Negele',
    };
    setCurrentUser(updatedUser);
    setUsers((prev) =>
      prev.map((u) =>
        u.username.toLowerCase() === updatedUser.username.toLowerCase()
          ? { ...u, ...updatedUser }
          : u
      )
    );
    const syncResult = await upsertUserToSupabase(updatedUser);
    addLog('UPDATE_PROFILE', `Updated profile for @${updatedUser.username}`);
    setProfileSavedMsg(
      syncResult?.synced === false
        ? `Profile saved locally, but Supabase sync failed: ${syncResult?.error?.message || 'retry'}`
        : 'Profile updated and synced.'
    );
  };

  const handleGenerateAnnouncement = async () => {
    if (isGenerating || isPublishing || !isSuperAdmin) return;
    const raw = postBody.trim();
    const subj = announcementSubject.trim();
    if (!raw && !subj) {
      setGenerateError('Enter a subject or short message first.');
      return;
    }

    const isExpand = Boolean(raw);
    const nextExpandCount = isExpand ? announcementExpandCount + 1 : 0;

    setGenerateError('');
    setIsGenerating(true);
    try {
      const generated = await formatAnnouncementMessage(raw, {
        mode: 'announcement',
        subject: subj,
        expand: isExpand,
        expandLevel: nextExpandCount,
        branchName: currentUser?.branch || 'Arsi Negele',
        managerName: currentUser?.fullName || currentUser?.username || '',
      });
      const text =
        typeof generated === 'string'
          ? generated
          : String(generated?.body || generated?.text || '').trim();
      if (text) {
        setPostBody(text);
        setAnnouncementExpandCount(nextExpandCount);
      }
    } catch {
      setGenerateError('Could not generate message. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateLetterAi = async ({
    prompt,
    subject,
    conceptualSubject,
    language,
    docType,
    recipientName,
    recipientAddress,
    bodyParagraphs,
    pageCount,
  }) => {
    const topic = String(conceptualSubject || subject || '').trim();
    const branchName = currentUser?.branch || 'Arsi Negele';

    const formatted = await formatAnnouncementMessage(prompt || topic, {
      mode: 'letter',
      docType,
      language,
      recipientName,
      recipientAddress,
      bodyParagraphs,
      pageCount,
      subject: topic,
      branchName,
      managerName: currentUser?.fullName || currentUser?.username || '',
    });

    const body =
      typeof formatted === 'string'
        ? formatted.trim()
        : String(formatted?.body || formatted?.text || '').trim();
    const aiSubject =
      formatted && typeof formatted === 'object'
        ? String(formatted.subject || '').trim()
        : '';

    const alignedSubject = deriveLetterSubject({
      body: body || prompt || '',
      fallbackSubject: aiSubject,
      branchName,
    });

    return { body, subject: alignedSubject };
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!currentUser || isPublishing || isGenerating) return;

    const effectiveType = isSuperAdmin ? postType : 'Rtgs';
    if (effectiveType === 'Letters') return;

    let finalBody = postBody.trim();
    let rtgsDirection = null;
    let bankName = null;
    let amountValue = '';
    const cleanSubject =
      effectiveType === 'Announcements' ? announcementSubject.trim() : '';

    if (effectiveType === 'Rtgs') {
      rtgsDirection =
        String(rtgsSubtype || '').toLowerCase().includes('outgoing')
          ? 'Outgoing'
          : 'Incoming';
      bankName = selectedBank;
      amountValue = String(rtgsAmount ?? '').trim();
      finalBody = buildRtgsPostText({
        direction: rtgsDirection === 'Outgoing' ? 'Outgoing Rtgs' : 'Incoming Rtgs',
        bankName: selectedBank,
        amount: amountValue,
        userProfile: currentUser,
      });
    } else if (effectiveType === 'Announcements' && !finalBody && cleanSubject) {
      setIsPublishing(true);
      setSyncNotice('');
      setGenerateError('');
      try {
        const generated = await formatAnnouncementMessage('', {
          mode: 'announcement',
          subject: cleanSubject,
          branchName: currentUser?.branch || 'Arsi Negele',
          managerName: currentUser?.fullName || currentUser?.username || '',
        });
        finalBody =
          typeof generated === 'string'
            ? generated.trim()
            : String(generated?.body || generated?.text || '').trim();
      } catch (err) {
        console.error('Announcement generation failed:', err);
        setGenerateError('Could not generate announcement. Please try again.');
        setIsPublishing(false);
        return;
      }
    }

    if (!finalBody) {
      setIsPublishing(false);
      setGenerateError('Please enter a subject or post content before publishing.');
      return;
    }

    const createdAt = Date.now();
    const expiresAt =
      effectiveType === 'Rtgs' || effectiveType === 'Commitments'
        ? rtgsExpiryMs > 0
          ? createdAt + rtgsExpiryMs
          : null
        : createdAt + 7 * 24 * 3600 * 1000;

    const tempId = `p-${createdAt}-${Math.random().toString(36).slice(2, 6)}`;
    const newPost = {
      id: tempId,
      type: effectiveType,
      subject: cleanSubject,
      rtgsDirection,
      rtgs_direction: rtgsDirection,
      bank_direction: rtgsDirection,
      rtgs_type: effectiveType === 'Rtgs' ? `${rtgsDirection} Rtgs` : '',
      rtgsSubtype:
        effectiveType === 'Rtgs'
          ? rtgsDirection === 'Outgoing'
            ? 'Outgoing Rtgs'
            : 'Incoming Rtgs'
          : null,
      bankName,
      amount: amountValue,
      author: currentUser.username,
      body: finalBody,
      createdAt,
      expiresAt,
      reactions: { like: [], love: [] },
      replies: [],
      viewers: [currentUser.username],
      _optimistic: true,
      _rtgsDirectionLocked: effectiveType === 'Rtgs' ? rtgsDirection : null,
    };

    setIsPublishing(true);
    setSyncNotice('');
    setGenerateError('');
    seenAlertIdsRef.current.add(tempId);
    if (effectiveType === 'Rtgs' && rtgsDirection) {
      lockedDirectionRef.current.set(tempId, rtgsDirection);
    }
    setPosts((prev) => [newPost, ...prev]);

    try {
      const insertResult = await insertPostToSupabase(newPost);

      if (insertResult?.error || insertResult?.synced === false) {
        const errMsg = insertResult?.error?.message || 'Supabase insert failed';
        console.error('bf_posts insert failed:', insertResult?.error || insertResult);
        seenAlertIdsRef.current.delete(tempId);
        lockedDirectionRef.current.delete(tempId);
        setPosts((prev) => prev.filter((p) => p.id !== tempId));
        setSyncNotice(`Could not publish to Supabase: ${errMsg}`);
        addLog('PUBLISH_SYNC_ERR', `${tempId}: ${errMsg}`);
        return;
      }

      const rawSaved = insertResult?.data?.id ? insertResult.data : null;
      const savedId = rawSaved?.id || tempId;
      if (effectiveType === 'Rtgs' && rtgsDirection) {
        lockedDirectionRef.current.set(savedId, rtgsDirection);
      }

      const normalizedSaved = rawSaved
        ? normalizeRtgsPost(rawSaved, lockedDirectionRef.current)
        : null;

      const savedPost = normalizedSaved
        ? {
            ...normalizedSaved,
            rtgsDirection:
              effectiveType === 'Rtgs' ? rtgsDirection : normalizedSaved.rtgsDirection,
            rtgs_direction:
              effectiveType === 'Rtgs' ? rtgsDirection : normalizedSaved.rtgs_direction,
            bank_direction:
              effectiveType === 'Rtgs' ? rtgsDirection : normalizedSaved.bank_direction,
            rtgs_type:
              effectiveType === 'Rtgs' ? `${rtgsDirection} Rtgs` : normalizedSaved.rtgs_type,
            _rtgsDirectionLocked: effectiveType === 'Rtgs' ? rtgsDirection : null,
            _optimistic: false,
            viewers: Array.from(
              new Set([
                ...(normalizedSaved.viewers || []),
                currentUser.username,
              ])
            ),
          }
        : { ...newPost, _optimistic: false };

      if (
        effectiveType === 'Rtgs' &&
        rawSaved?.id &&
        normalizeDirectionValue(rawSaved.bank_direction ?? rawSaved.rtgs_direction) !== rtgsDirection
      ) {
        await updatePostInSupabase(savedPost);
      }

      seenAlertIdsRef.current.add(tempId);
      seenAlertIdsRef.current.add(savedPost.id);

      setPosts((prev) => {
        const filtered = prev.filter((p) => p.id !== tempId && p.id !== savedPost.id);
        return [savedPost, ...filtered];
      });

      addLog(
        'PUBLISH_POST',
        `${effectiveType}${rtgsDirection ? ` (${rtgsDirection})` : ''} by ${currentUser.username}`
      );
      setPostBody('');
      setAnnouncementSubject('');
      setAnnouncementExpandCount(0);

      if (effectiveType === 'Rtgs') {
        setActiveTab(rtgsDirection === 'Outgoing' ? 'outgoing' : 'incoming');
      } else {
        setActiveTab('feed');
      }

      syncPostsFromServer(currentUser.username);
    } catch (err) {
      const errMsg = err?.message || 'Unexpected error while publishing';
      console.error('handlePublish threw:', err);
      seenAlertIdsRef.current.delete(tempId);
      lockedDirectionRef.current.delete(tempId);
      setPosts((prev) => prev.filter((p) => p.id !== tempId));
      setSyncNotice(`Could not publish to Supabase: ${errMsg}`);
      addLog('PUBLISH_SYNC_ERR', `${tempId}: ${errMsg}`);
    } finally {
      setIsPublishing(false);
    }
  };

  const handleSubmitCommitment = (postId, { ifbAmount, conventionalAmount, totalAmount }) => {
    if (!currentUser || isSuperAdmin) return;
    const alreadyExists = commitmentSubmissions.some(
      (s) =>
        s.postId === postId &&
        String(s.username || '').toLowerCase() === currentUser.username.toLowerCase()
    );
    if (alreadyExists) return;

    const entry = {
      id: `c-${postId}-${currentUser.username.toLowerCase()}`,
      postId,
      username: currentUser.username,
      fullName: currentUser.fullName || currentUser.username,
      branch: currentUser.branch || 'Arsi Negele',
      ifbAmount,
      conventionalAmount,
      totalAmount,
      updatedAt: Date.now(),
    };
    setCommitmentSubmissions((prev) => [entry, ...prev]);
    addLog(
      'SUBMIT_COMMITMENT',
      `@${currentUser.username} IFB=${ifbAmount}, Conv=${conventionalAmount}, Total=${totalAmount}`
    );
  };

  const handleUpdateCommitmentSubmission = (
    subId,
    { ifbAmount, conventionalAmount, totalAmount }
  ) => {
    if (!isSuperAdmin) return;
    setCommitmentSubmissions((prev) =>
      prev.map((s) =>
        s.id === subId
          ? { ...s, ifbAmount, conventionalAmount, totalAmount, updatedAt: Date.now() }
          : s
      )
    );
    addLog('AMEND_COMMITMENT', `Updated submission ${subId}`);
  };

  const handleDeleteCommitmentSubmission = (subId) => {
    if (!isSuperAdmin) return;
    setCommitmentSubmissions((prev) => prev.filter((s) => s.id !== subId));
    addLog('DELETE_COMMITMENT', `Deleted submission ${subId}`);
  };

  const handleToggleReaction = (postId, key) => {
    if (!currentUser) return;
    setPosts((prev) => {
      const next = prev.map((p) => {
        if (p.id !== postId) return p;
        const curr = p.reactions || { like: [], love: [] };
        const list = curr[key] || [];
        const nextList = list.includes(currentUser.username)
          ? list.filter((u) => u !== currentUser.username)
          : [...list, currentUser.username];
        return { ...p, reactions: { ...curr, [key]: nextList } };
      });
      const updated = next.find((p) => p.id === postId);
      if (updated) updatePostInSupabase(updated);
      return next;
    });
  };

  const handleClearAllReactions = (postId) => {
    if (!isSuperAdmin) return;
    setPosts((prev) => {
      const next = prev.map((p) =>
        p.id === postId ? { ...p, reactions: { like: [], love: [] } } : p
      );
      const updated = next.find((p) => p.id === postId);
      if (updated) updatePostInSupabase(updated);
      return next;
    });
    addLog('CLEAR_REACTIONS', `Post ${postId}`);
  };

  const handleAddReply = (postId, text) => {
    if (!currentUser) return;
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    if (target.type === 'Commitments' && !isSuperAdmin) return;

    setPosts((prev) => {
      const next = prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              replies: [
                ...(p.replies || []),
                { id: `r-${Date.now()}`, author: currentUser.username, text },
              ],
            }
          : p
      );
      const updated = next.find((p) => p.id === postId);
      if (updated) updatePostInSupabase(updated);
      return next;
    });
  };

  const handleEditPost = (postId, body) => {
    if (!isSuperAdmin) return;
    setPosts((prev) => {
      const next = prev.map((p) => (p.id === postId ? { ...p, body } : p));
      const updated = next.find((p) => p.id === postId);
      if (updated) updatePostInSupabase(updated);
      return next;
    });
    addLog('AMEND_POST', `Post ${postId}`);
  };

  const handleDeletePost = useCallback(
    async (postId) => {
      if (!isSuperAdmin || !postId) return;
      removePostEverywhere(postId);
      if (dashEditingPostId === postId) {
        setDashEditingPostId(null);
        setDashEditBody('');
      }
      if (realtimeChannelRef.current) {
        realtimeChannelRef.current.send({
          type: 'broadcast',
          event: 'post-deleted',
          payload: { id: postId },
        });
      }
      const res = await deletePostFromSupabase(postId);
      if (res?.error || res?.synced === false) {
        setSyncNotice(
          `Deleted locally, but Supabase delete failed: ${res?.error?.message || 'check RLS'}`
        );
      }
      addLog('DELETE_POST', `Post ${postId}`);
    },
    [isSuperAdmin, removePostEverywhere, dashEditingPostId, addLog]
  );

  const handleEditReply = (postId, replyId, text) => {
    if (!isSuperAdmin) return;
    setPosts((prev) => {
      const next = prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              replies: (p.replies || []).map((r) => (r.id === replyId ? { ...r, text } : r)),
            }
          : p
      );
      const updated = next.find((p) => p.id === postId);
      if (updated) updatePostInSupabase(updated);
      return next;
    });
  };

  const handleDeleteReply = (postId, replyId) => {
    if (!isSuperAdmin) return;
    setPosts((prev) => {
      const next = prev.map((p) =>
        p.id === postId
          ? { ...p, replies: (p.replies || []).filter((r) => r.id !== replyId) }
          : p
      );
      const updated = next.find((p) => p.id === postId);
      if (updated) updatePostInSupabase(updated);
      return next;
    });
  };

  const handleCreateUser = async (userObj) => {
    if (!isSuperAdmin) return;
    const cleanUsername = String(userObj.username || '').trim().toLowerCase();
    const effectiveRole =
      cleanUsername === 'hussienh'
        ? 'super_admin'
        : userObj.role === 'super_admin'
          ? 'super_admin'
          : 'user';

    const existing = users.find((u) => u.username.toLowerCase() === cleanUsername);
    const cleanUser = {
      ...userObj,
      username: cleanUsername,
      password: String(userObj.password || '').trim(),
      role: effectiveRole,
      mustChangePassword:
        effectiveRole === 'super_admin'
          ? false
          : typeof userObj.mustChangePassword === 'boolean'
            ? userObj.mustChangePassword
            : existing
              ? Boolean(existing.mustChangePassword)
              : true,
    };

    setUsers((prev) => [
      ...prev.filter((u) => u.username.toLowerCase() !== cleanUser.username),
      cleanUser,
    ]);

    const result = await upsertUserToSupabase(cleanUser);
    if (result?.synced === false) {
      setAdminNoticeTone('error');
      setAdminPasswordNotice(
        `Saved locally, but Supabase sync failed for @${cleanUser.username}: ${
          result?.error?.message || 'check bf_users columns/RLS'
        }`
      );
      addLog(
        'CREATE_USER_SYNC_ERR',
        `@${cleanUser.username}: ${result?.error?.message || 'failed'}`
      );
      return;
    }

    setAdminNoticeTone('success');
    setAdminPasswordNotice(`Synced @${cleanUser.username} to Supabase.`);
    addLog('CREATE_USER', `Saved @${cleanUser.username} (${effectiveRole})`);
  };

  const handleResetUserPassword = async (username, tempPassword) => {
    if (!isSuperAdmin) return;
    const clean = String(username || '').trim().toLowerCase();
    const nextPass = String(tempPassword || '').trim();
    if (!clean) return;
    if (nextPass.length !== PASSWORD_LENGTH) {
      setAdminNoticeTone('error');
      setAdminPasswordNotice('Temporary password must be exactly 4 characters.');
      return;
    }

    const target = users.find((u) => String(u.username).toLowerCase() === clean);
    if (!target) return;

    const updated = { ...target, password: nextPass, mustChangePassword: true };

    setUsers((prev) =>
      prev.map((u) => (String(u.username).toLowerCase() === clean ? updated : u))
    );

    const result = await upsertUserToSupabase(updated);
    if (result?.synced === false) {
      setAdminNoticeTone('error');
      setAdminPasswordNotice(
        `Reset saved locally for @${clean}, but Supabase sync failed: ${
          result?.error?.message || 'unknown error'
        }`
      );
      addLog('RESET_PASSWORD_SYNC_ERR', `@${clean}: ${result?.error?.message || 'failed'}`);
      return;
    }

    addLog('RESET_PASSWORD', `Reset password for @${clean} (must change on next login)`);
    setResetTargetUsername('');
    setResetTempPassword('');
    setAdminNoticeTone('success');
    setAdminPasswordNotice(`Password reset for @${clean}. User must change it on next login.`);
  };

  const handleDeleteUser = async (username) => {
    if (!isSuperAdmin) return;
    const clean = String(username || '').trim().toLowerCase();
    if (!clean) return;
    if (clean === 'hussienh' && users.length <= 1) {
      setAdminNoticeTone('error');
      setAdminPasswordNotice('Cannot delete the last remaining super admin account.');
      return;
    }

    setUsers((prev) => prev.filter((u) => String(u.username).toLowerCase() !== clean));
    if (resetTargetUsername.toLowerCase() === clean) {
      setResetTargetUsername('');
      setResetTempPassword('');
    }

    const res = await deleteUserFromSupabase(clean);
    if (res?.synced === false) {
      setAdminNoticeTone('error');
      setAdminPasswordNotice(
        `Removed locally, but Supabase sync failed for @${clean}: ${res?.error?.message || 'check RLS'}`
      );
      addLog('DELETE_USER_SYNC_ERR', `@${clean}: ${res?.error?.message || 'failed'}`);
      return;
    }

    addLog('DELETE_USER', `Deleted user @${clean} (${res.mode || 'synced'})`);
    setAdminNoticeTone('success');
    setAdminPasswordNotice(`Deleted user @${clean}.`);
  };

  const toggleSelectLog = (id) => {
    setSelectedLogIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllLogs = () => {
    if (selectedLogIds.size === logs.length) {
      setSelectedLogIds(new Set());
    } else {
      setSelectedLogIds(new Set(logs.map((l) => l.id)));
    }
  };

  const handleDeleteSelectedLogs = () => {
    if (!isSuperAdmin || selectedLogIds.size === 0) return;
    const count = selectedLogIds.size;
    setLogs((prev) => prev.filter((l) => !selectedLogIds.has(l.id)));
    setSelectedLogIds(new Set());
    setAdminNoticeTone('success');
    setAdminPasswordNotice(`Deleted ${count} selected audit log entr${count === 1 ? 'y' : 'ies'}.`);
  };

  const startDashEdit = (post) => {
    setDashEditingPostId(post.id);
    setDashEditBody(post.body || '');
  };

  const saveDashEdit = (postId) => {
    const trimmed = dashEditBody.trim();
    if (trimmed) handleEditPost(postId, trimmed);
    setDashEditingPostId(null);
    setDashEditBody('');
  };

  const renderDashPreviewItem = (p, accentClass) => {
    const isEditing = dashEditingPostId === p.id;
    return (
      <div key={p.id} className="rounded-xl bg-[#F5F7FB] p-2.5 text-xs space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className={`font-semibold truncate ${accentClass}`}>
            {p.bankName || p.type} · by {p.author}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => startDashEdit(p)}
              className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#26399A] hover:bg-indigo-100"
            >
              Amend
            </button>
            <button
              type="button"
              onClick={() => handleDeletePost(p.id)}
              className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 hover:bg-red-100"
            >
              Delete
            </button>
          </div>
        </div>

        {isEditing ? (
          <div className="space-y-1.5">
            <textarea
              rows={3}
              value={dashEditBody}
              onChange={(e) => setDashEditBody(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => saveDashEdit(p.id)}
                className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setDashEditingPostId(null);
                  setDashEditBody('');
                }}
                className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="line-clamp-2 whitespace-pre-line text-slate-700">{p.body}</div>
        )}
      </div>
    );
  };

  if (!currentUser) {
    return (
      <div
        className="min-h-dvh w-full overflow-x-hidden flex flex-col items-center justify-center bg-[#F5F7FB] px-4 select-none"
        style={{
          paddingTop: 'max(16px, env(safe-area-inset-top, 0px))',
          paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
          touchAction: 'manipulation',
        }}
      >
        {pendingTakeoverUser ? (
          <div className="w-full max-w-sm rounded-2xl border border-amber-300 bg-white p-5 space-y-4 shadow-sm">
            <div className="space-y-1">
              <h1 className="text-base font-extrabold text-[#26399A]">
                Active Session Detected
              </h1>
              <p className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-900">
                  @{pendingTakeoverUser.username}
                </span>{' '}
                is currently signed in on another device. Continuing will sign out the other
                device.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() =>
                  completeSignIn(pendingTakeoverUser, { kickOtherDevices: true })
                }
                className="w-full rounded-xl bg-[#E65100] py-3 text-sm font-semibold text-white hover:bg-[#cc4700]"
              >
                Continue & Sign Out Other Device
              </button>
              <button
                type="button"
                onClick={() => setPendingTakeoverUser(null)}
                className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleLogin}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 shadow-sm"
          >
            <div className="text-center space-y-1">
              <img
                src="/awash-bank.png"
                alt="Awash Bank"
                className="mx-auto h-11 w-auto object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <h1 className="text-base font-extrabold text-[#26399A]">Branch Communications</h1>
            </div>
            {loginError && (
              <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                {loginError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
              <input
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 select-text"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                maxLength={PASSWORD_LENGTH}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter 4-character password"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 select-text"
              />
            </div>
            <button
              type="submit"
              disabled={isCheckingSession}
              className="w-full rounded-xl bg-[#26399A] py-3 text-sm font-semibold text-white active:scale-[0.99] disabled:opacity-60"
            >
              {isCheckingSession ? 'Checking session...' : 'Sign In'}
            </button>
          </form>
        )}
      </div>
    );
  }

  if (currentUser?.mustChangePassword && !isSuperAdmin) {
    return (
      <div
        className="min-h-dvh w-full overflow-x-hidden flex flex-col items-center justify-center bg-[#F5F7FB] px-4 select-none"
        style={{
          paddingTop: 'max(16px, env(safe-area-inset-top, 0px))',
          paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
          touchAction: 'manipulation',
        }}
      >
        <form
          onSubmit={handleCompleteForcedPasswordChange}
          className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 shadow-sm"
        >
          <div className="space-y-1">
            <h1 className="text-base font-extrabold text-[#26399A]">Change Password Required</h1>
            <p className="text-xs text-slate-600">
              Set a 4-character password for{' '}
              <span className="font-semibold">@{currentUser.username}</span> before continuing.
            </p>
          </div>

          {passwordError && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{passwordError}</div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
            <input
              type="password"
              maxLength={PASSWORD_LENGTH}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setPasswordError('');
              }}
              placeholder="Exactly 4 characters"
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 select-text"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              maxLength={PASSWORD_LENGTH}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setPasswordError('');
              }}
              placeholder="Re-enter 4 characters"
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 select-text"
            />
          </div>

          <button
            type="submit"
            disabled={isSavingPassword}
            className="w-full rounded-xl bg-[#26399A] py-3 text-sm font-semibold text-white hover:bg-[#1f2f80] disabled:opacity-60"
          >
            {isSavingPassword ? 'Saving...' : 'Save New Password'}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-600"
          >
            Sign Out
          </button>
        </form>
      </div>
    );
  }

  const activePosts = posts.filter((p) => !isPostExpired(p));
  const incomingActive = activePosts.filter(
    (p) => p.type === 'Rtgs' && getStrictRtgsDirection(p) === 'Incoming'
  );
  const outgoingActive = activePosts.filter(
    (p) => p.type === 'Rtgs' && getStrictRtgsDirection(p) === 'Outgoing'
  );
  const feedActive = activePosts.filter(
    (p) => p.type === 'Announcements' || p.type === 'Others'
  );
  const commitmentPosts = posts.filter((p) => p.type === 'Commitments');

  const effectivePostType = isSuperAdmin ? postType : 'Rtgs';
  const isAnnouncementComposer = isSuperAdmin && effectivePostType === 'Announcements';
  const isLettersComposer = isSuperAdmin && effectivePostType === 'Letters';

  return (
    <div
      className={`min-h-dvh w-full overflow-x-hidden bg-[#F5F7FB] ${
        isSuperAdmin ? '' : 'select-none'
      }`}
      style={{
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6rem)',
        touchAction: 'manipulation',
        WebkitTouchCallout: isSuperAdmin ? 'default' : 'none',
      }}
    >
      <ScreenshotGuard enabled={screenshotGuardEnabled} />

      {!isSuperAdmin && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 opacity-[0.06] select-none overflow-hidden"
          style={{
            backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(
              `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='140'><text x='16' y='75' fill='%2326399A' font-size='14' font-family='sans-serif' transform='rotate(-22 110 70)'>${currentUser.username} · ${currentUser.branch || ''}</text></svg>`
            )}")`,
          }}
        />
      )}

      {liveAlert && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-3 left-3 right-3 z-50 mx-auto max-w-2xl rounded-xl bg-[#26399A] px-4 py-3 text-white shadow-lg flex items-center justify-between gap-3"
        >
          <div className="min-w-0 text-xs">
            <div className="font-bold truncate">{liveAlert.title}</div>
            <div className="text-white/80 truncate">By {liveAlert.author}</div>
          </div>
          <button
            type="button"
            onClick={() => setLiveAlert(null)}
            className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold hover:bg-white/25"
          >
            Dismiss
          </button>
        </div>
      )}

      <AwashHeader
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenUsers={() => {
          setAdminPasswordNotice('');
          setActiveTab('admin');
        }}
      />

      <main className="mx-auto max-w-2xl px-4 py-4 space-y-4">
        {syncNotice && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-center justify-between gap-2">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice('')}
              className="font-semibold underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'dash' && isSuperAdmin && (
          <section className="space-y-4">
            <div className="grid grid-cols-4 gap-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">Feed</div>
                <div className="text-xl font-extrabold text-[#26399A]">{feedActive.length}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">Incoming</div>
                <div className="text-xl font-extrabold text-emerald-700">
                  {incomingActive.length}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="text-[11px] text-slate-500">Outgoing</div>
                <div className="text-xl font-extrabold text-red-600">
                  {outgoingActive.length}
                </div>
              </div>
              <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-3">
                <div className="text-[11px] text-amber-800">Expired RTGS</div>
                <div className="text-xl font-extrabold text-amber-900">
                  {expiredRtgsPosts.length}
                </div>
              </div>
            </div>

            <CommitmentsSummaryDashboard
              commitmentPosts={commitmentPosts}
              submissions={commitmentSubmissions}
              users={users}
              onUpdateSubmission={handleUpdateCommitmentSubmission}
              onDeleteSubmission={handleDeleteCommitmentSubmission}
              onDeleteCommitmentPost={handleDeletePost}
            />

            <EngagementAuditPanel posts={posts} />

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="text-xs font-bold text-[#26399A]">Latest Feed Preview</div>
              {feedActive.slice(0, 2).map((p) => renderDashPreviewItem(p, 'text-[#26399A]'))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
                <div className="text-xs font-bold text-emerald-700">Incoming RTGS Preview</div>
                {incomingActive
                  .slice(0, 2)
                  .map((p) => renderDashPreviewItem(p, 'text-emerald-700'))}
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
                <div className="text-xs font-bold text-red-600">Outgoing RTGS Preview</div>
                {outgoingActive
                  .slice(0, 2)
                  .map((p) => renderDashPreviewItem(p, 'text-red-600'))}
              </div>
            </div>

            <div className="rounded-2xl border border-amber-300 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-amber-900">
                  Expired RTGS Tracker (Super Admin Only)
                </div>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  {expiredRtgsPosts.length}
                </span>
              </div>
              {expiredRtgsPosts.length === 0 ? (
                <div className="text-xs text-slate-500">No expired RTGS posts right now.</div>
              ) : (
                <div className="space-y-3">
                  {expiredRtgsPosts.map((post) => (
                    <PostCardWithEngagement
                      key={post.id}
                      post={post}
                      currentUser={currentUser}
                      isSuperAdmin={isSuperAdmin}
                      onToggleReaction={handleToggleReaction}
                      onClearAllReactions={handleClearAllReactions}
                      onAddReply={handleAddReply}
                      onEditPost={handleEditPost}
                      onDeletePost={handleDeletePost}
                      onEditReply={handleEditReply}
                      onDeleteReply={handleDeleteReply}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {(activeTab === 'feed' || activeTab === 'incoming' || activeTab === 'outgoing') && (
          <section className="space-y-3">
            {visiblePostsForCurrentTab.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                No active items in this menu.
              </div>
            ) : (
              visiblePostsForCurrentTab.map((post) =>
                post.type === 'Commitments' ? (
                  <CommitmentRequestCard
                    key={post.id}
                    post={post}
                    currentUser={currentUser}
                    isSuperAdmin={isSuperAdmin}
                    existingSubmission={commitmentSubmissions.find(
                      (s) =>
                        s.postId === post.id &&
                        String(s.username).toLowerCase() === currentUser.username.toLowerCase()
                    )}
                    onSubmitCommitment={handleSubmitCommitment}
                    onToggleReaction={handleToggleReaction}
                    onClearAllReactions={handleClearAllReactions}
                    onEditPost={handleEditPost}
                    onDeletePost={handleDeletePost}
                  />
                ) : (
                  <PostCardWithEngagement
                    key={post.id}
                    post={post}
                    currentUser={currentUser}
                    isSuperAdmin={isSuperAdmin}
                    onToggleReaction={handleToggleReaction}
                    onClearAllReactions={handleClearAllReactions}
                    onAddReply={handleAddReply}
                    onEditPost={handleEditPost}
                    onDeletePost={handleDeletePost}
                    onEditReply={handleEditReply}
                    onDeleteReply={handleDeleteReply}
                  />
                )
              )
            )}
          </section>
        )}

        {activeTab === 'post' && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">What?</label>
              <select
                value={effectivePostType}
                onChange={(e) => {
                  if (!isSuperAdmin) return;
                  setPostType(e.target.value);
                  setAnnouncementExpandCount(0);
                  setGenerateError('');
                }}
                disabled={!isSuperAdmin}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm disabled:bg-slate-50 disabled:text-slate-700"
              >
                {isSuperAdmin ? (
                  POST_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))
                ) : (
                  <option value="Rtgs">Rtgs</option>
                )}
              </select>
            </div>

            {isLettersComposer ? (
              <LetterComposer
                currentUser={currentUser}
                onGenerateAi={handleGenerateLetterAi}
                onSaveAudit={(action, detail) => addLog(action, detail)}
              />
            ) : (
              <form onSubmit={handlePublish} className="space-y-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                  {effectivePostType === 'Rtgs' ? (
                    <div className="space-y-3">
                      <RtgsComposer
                        rtgsSubtype={rtgsSubtype}
                        onChangeSubtype={setRtgsSubtype}
                        selectedBank={selectedBank}
                        onChangeBank={setSelectedBank}
                        amount={rtgsAmount}
                        onChangeAmount={setRtgsAmount}
                        userProfile={currentUser}
                      />
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Expire After
                        </label>
                        <select
                          value={rtgsExpiryMs}
                          onChange={(e) => setRtgsExpiryMs(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                        >
                          {EXPIRY_OPTIONS.map((opt) => (
                            <option key={opt.label} value={opt.ms}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {isAnnouncementComposer && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Subject
                          </label>
                          <input
                            type="text"
                            value={announcementSubject}
                            onChange={(e) => {
                              setAnnouncementSubject(e.target.value);
                              setAnnouncementExpandCount(0);
                            }}
                            placeholder="e.g., Happy new year all managers"
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm select-text"
                          />
                        </div>
                      )}

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-semibold text-slate-700">
                            Your Post
                          </label>
                          {isAnnouncementComposer && (
                            <button
                              type="button"
                              onClick={handleGenerateAnnouncement}
                              disabled={isGenerating || isPublishing}
                              className="rounded-lg bg-[#E65100] px-3 py-1 text-xs font-semibold text-white hover:bg-[#cc4700] disabled:opacity-60"
                            >
                              {isGenerating ? 'Generating...' : 'Generate'}
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={6}
                          value={postBody}
                          onChange={(e) => setPostBody(e.target.value)}
                          placeholder={
                            isAnnouncementComposer
                              ? 'Optional details (or leave blank and click Generate from Subject)...'
                              : 'Write your post...'
                          }
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm whitespace-pre-line select-text"
                        />
                        {generateError && (
                          <div className="mt-1 text-xs text-red-600">{generateError}</div>
                        )}
                      </div>

                      {effectivePostType === 'Commitments' && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Expire After
                          </label>
                          <select
                            value={rtgsExpiryMs}
                            onChange={(e) => setRtgsExpiryMs(Number(e.target.value))}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                          >
                            {EXPIRY_OPTIONS.map((opt) => (
                              <option key={opt.label} value={opt.ms}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isPublishing || isGenerating}
                    className="w-full rounded-xl bg-[#26399A] py-2.5 text-sm font-semibold text-white hover:bg-[#1f2f80] disabled:opacity-60"
                  >
                    {isPublishing ? 'Publishing...' : 'Publish'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {activeTab === 'admin' && isSuperAdmin && (
          <section className="space-y-4">
            <SuperAdminUserCreator users={users} onCreateUser={handleCreateUser} />

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="text-xs font-bold text-[#26399A]">User Accounts</div>
              {adminPasswordNotice && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-medium ${
                    adminNoticeTone === 'error'
                      ? 'bg-red-50 text-red-700'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {adminPasswordNotice}
                </div>
              )}
              {users.map((u) => {
                const isProtected =
                  String(u.username).toLowerCase() === 'hussienh' || u.role === 'super_admin';
                const isResetting = resetTargetUsername === u.username;
                return (
                  <div
                    key={u.username}
                    className="border-b border-slate-100 py-2.5 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900">
                          {u.fullName || u.username}{' '}
                          <span className="text-slate-400">@{u.username}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {u.branch || 'Arsi Negele'} · {u.role}
                          {!isProtected && u.mustChangePassword && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                              Must change password
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!isProtected && (
                          <button
                            type="button"
                            onClick={() => {
                              setResetTargetUsername(isResetting ? '' : u.username);
                              setResetTempPassword('');
                              setAdminPasswordNotice('');
                            }}
                            className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-[#26399A] hover:bg-indigo-100"
                          >
                            Reset Password
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u.username)}
                          className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {!isProtected && isResetting && (
                      <div className="flex items-center gap-2">
                        <input
                          type="password"
                          maxLength={PASSWORD_LENGTH}
                          value={resetTempPassword}
                          onChange={(e) => setResetTempPassword(e.target.value)}
                          placeholder="4-character temporary password"
                          className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 select-text"
                        />
                        <button
                          type="button"
                          onClick={() => handleResetUserPassword(u.username, resetTempPassword)}
                          className="rounded-lg bg-[#E65100] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#cc4700]"
                        >
                          Confirm Reset
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={logs.length > 0 && selectedLogIds.size === logs.length}
                    onChange={toggleSelectAllLogs}
                    className="h-4 w-4 rounded border-slate-300 text-[#26399A]"
                  />
                  <span className="text-xs font-bold text-[#26399A]">
                    Audit Log ({logs.length})
                  </span>
                </div>
                {selectedLogIds.size > 0 && (
                  <button
                    type="button"
                    onClick={handleDeleteSelectedLogs}
                    className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                  >
                    Delete Selected ({selectedLogIds.size})
                  </button>
                )}
              </div>

              {logs.length === 0 ? (
                <div className="text-xs text-slate-400">No audit log entries.</div>
              ) : (
                logs.map((l) => (
                  <label
                    key={l.id}
                    className="flex items-start gap-2 border-b border-slate-100 pb-1.5 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedLogIds.has(l.id)}
                      onChange={() => toggleSelectLog(l.id)}
                      className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-[#26399A]"
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-[#26399A]">{l.action}</span> —{' '}
                      {l.detail} <span className="text-slate-400">({l.actor})</span>
                    </div>
                  </label>
                ))
              )}
            </div>
          </section>
        )}

        {activeTab === 'profile' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
            <div>
              <div className="text-base font-bold text-[#26399A]">
                {currentUser.fullName || currentUser.username}
              </div>
              <div className="text-xs text-slate-500">
                @{currentUser.username} · {currentUser.role}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2.5">
              <div>
                <div className="text-xs font-semibold text-slate-800">Post Alert Sound</div>
                <div className="text-[11px] text-slate-500">
                  Play chime when new posts arrive
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  unlockAlertSound();
                  setSoundAlertsEnabled((prev) => {
                    const next = !prev;
                    if (next) playPostAlertSound();
                    return next;
                  });
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  soundAlertsEnabled
                    ? 'bg-[#26399A] text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {soundAlertsEnabled ? 'On' : 'Muted'}
              </button>
            </div>

            {profileSavedMsg && (
              <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                {profileSavedMsg}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  value={profileFullName}
                  onChange={(e) => {
                    setProfileFullName(e.target.value);
                    setProfileSavedMsg('');
                  }}
                  placeholder="Enter your full name"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 select-text"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contact</label>
                <input
                  type="tel"
                  value={profileContact}
                  onChange={(e) => {
                    setProfileContact(e.target.value);
                    setProfileSavedMsg('');
                  }}
                  placeholder="e.g., 0911223344"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 select-text"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Branch Name
                </label>
                <input
                  value={profileBranch}
                  onChange={(e) => {
                    setProfileBranch(e.target.value);
                    setProfileSavedMsg('');
                  }}
                  placeholder="e.g., Arsi Negele"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 select-text"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#26399A] py-2.5 text-sm font-semibold text-white hover:bg-[#1f2f80]"
              >
                Save Profile
              </button>
            </form>

            <div className="border-t border-slate-100 pt-4 space-y-3">
              <div className="text-sm font-bold text-[#26399A]">Change Password</div>

              {profilePasswordError && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                  {profilePasswordError}
                </div>
              )}
              {profilePasswordSavedMsg && (
                <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                  {profilePasswordSavedMsg}
                </div>
              )}

              <form onSubmit={handleChangeOwnPassword} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Current Password
                  </label>
                  <input
                    type="password"
                    maxLength={PASSWORD_LENGTH}
                    value={currentPasswordInput}
                    onChange={(e) => {
                      setCurrentPasswordInput(e.target.value);
                      setProfilePasswordError('');
                      setProfilePasswordSavedMsg('');
                    }}
                    placeholder="4 characters"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 select-text"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    maxLength={PASSWORD_LENGTH}
                    value={profileNewPassword}
                    onChange={(e) => {
                      setProfileNewPassword(e.target.value);
                      setProfilePasswordError('');
                      setProfilePasswordSavedMsg('');
                    }}
                    placeholder="4 characters"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 select-text"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    maxLength={PASSWORD_LENGTH}
                    value={profileConfirmPassword}
                    onChange={(e) => {
                      setProfileConfirmPassword(e.target.value);
                      setProfilePasswordError('');
                      setProfilePasswordSavedMsg('');
                    }}
                    placeholder="Re-enter 4 characters"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 select-text"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isUpdatingProfilePassword}
                  className="w-full rounded-xl bg-[#E65100] py-2.5 text-sm font-semibold text-white hover:bg-[#cc4700] disabled:opacity-60"
                >
                  {isUpdatingProfilePassword ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            </div>
          </section>
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelect={(tab) => {
          if (tab === 'admin') setAdminPasswordNotice('');
          setActiveTab(tab);
        }}
        isSuperAdmin={isSuperAdmin}
      />
    </div>
  );
}
