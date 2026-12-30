import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  ChevronRight,
  Edit3,
  FolderPlus,
  Home,
  KeyRound,
  Lock,
  LogOut,
  MessageSquarePlus,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import { generateAnnouncementFromIdea } from './lib/ai';

const STORAGE_KEY = 'branchfeed_v19_state';
const DEFAULT_CATEGORIES = ['RTGS', 'Announcements', 'Commitments', 'Others'];
const DISCUSSION_CATEGORIES = new Set(['Announcements', 'Commitments', 'Others']);
const REACTION_EMOJIS = ['👍', '✅', '👏', '❤️'];
const EXPIRY_OPTIONS = [
  { label: 'No Expiry', minutes: 0 },
  { label: '15 Minutes', minutes: 15 },
  { label: '30 Minutes', minutes: 30 },
  { label: '1 Hour', minutes: 60 },
  { label: '2 Hours', minutes: 120 },
  { label: '4 Hours', minutes: 240 },
  { label: '8 Hours', minutes: 480 },
  { label: '24 Hours', minutes: 1440 },
  { label: 'Custom', minutes: -1 },
];

function formatAmountInput(raw) {
  const cleaned = String(raw || '').replace(/[^0-9.]/g, '');
  if (!cleaned) return '';
  const parts = cleaned.split('.');
  const intPart = parts[0].replace(/^0+(?=\d)/, '') || '0';
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (parts.length > 1) {
    const decPart = parts.slice(1).join('').slice(0, 2);
    return `${formattedInt}.${decPart}`;
  }
  return formattedInt;
}


function isPostExpired(post) {
  if (!post?.expiresAt) return false;
  const expMs = new Date(post.expiresAt).getTime();
  if (Number.isNaN(expMs)) return false;
  return Date.now() >= expMs;
}

function getExpiryTimestamp(minutes, customMinutes) {
  const mins = Number(minutes) === -1 ? Number(customMinutes) : Number(minutes);
  if (!mins || Number.isNaN(mins) || mins <= 0) return null;
  return new Date(Date.now() + mins * 60 * 1000).toISOString();
}

function formatExpiryLabel(expiresAt) {
  if (!expiresAt) return '';
  const d = new Date(expiresAt);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function finalizeAmount(raw) {
  const cleaned = String(raw || '').replace(/,/g, '').trim();
  const num = Number(cleaned);
  if (!cleaned || Number.isNaN(num)) return String(raw || '').trim();
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const BANKS = [
  { name: "Abay Bank S.C.", logo: "/banks/abay-bank.png" },
  { name: "Addis Bank S.C.", logo: "/banks/addis-bank.png" },
  { name: "Ahadu Bank S.C.", logo: "/banks/ahadu-bank.png" },
  { name: "Amhara Bank S.C.", logo: "/banks/amhara-bank.png" },
  { name: "Anbesa Bank", logo: "/banks/anbesa-bank.png" },
  { name: "Awash Bank S.C.", logo: "/banks/awash-bank.png" },
  { name: "Bank of Abyssinia", logo: "/banks/bank-of-abyssinia.png" },
  { name: "Berhan Bank S.C.", logo: "/banks/berhan-bank.png" },
  { name: "Bunna Bank S.C.", logo: "/banks/bunna-bank.png" },
  { name: "CBE", logo: "/banks/cbe.png" },
  { name: "COOP", logo: "/banks/coop.png" },
  { name: "Dashen Bank S.C.", logo: "/banks/dashen-bank.png" },
  { name: "Enat Bank S.C.", logo: "/banks/enat-bank.png" },
  { name: "Gadaa Bank S.C.", logo: "/banks/gadaa-bank.png" },
  { name: "Global Bank S.C.", logo: "/banks/global-bank.png" },
  { name: "Goh Betoch Bank S.C.", logo: "/banks/goh-betoch-bank.png" },
  { name: "Hibret Bank S.C.", logo: "/banks/hibret-bank.png" },
  { name: "Hijra Bank S.C.", logo: "/banks/hijra-bank.png" },
  { name: "Nib International Bank S.C.", logo: "/banks/nib-bank.png" },
  { name: "Omo Bank S.C.", logo: "/banks/omo-bank.png" },
  { name: "Oromia Bank S.C.", logo: "/banks/oromia-bank.png" },
  { name: "Rammis Bank S.C.", logo: "/banks/rammis-bank.png" },
  { name: "Shabelle Bank S.C.", logo: "/banks/shabelle-bank.png" },
  { name: "Sidama Bank S.C.", logo: "/banks/sidama-bank.png" },
  { name: "Siinqee Bank S.C.", logo: "/banks/siinqee-bank.png" },
  { name: "Siket Bank S.C.", logo: "/banks/siket-bank.png" },
  { name: "Tsedey Bank S.C.", logo: "/banks/tsedey-bank.png" },
  { name: "Tsehay Bank S.C.", logo: "/banks/tsehay-bank.png" },
  { name: "Wegagen Bank S.C.", logo: "/banks/wegagen-bank.png" },
  { name: "ZamZam Bank S.C.", logo: "/banks/zamzam-bank.png" },
  { name: "Zemen Bank S.C.", logo: "/banks/zemen-bank.png" },
];

const BANK_CANDIDATES = {
  'Abay Bank S.C.': ['/banks/abay-bank.png', '/Banks/abay-bank.png'],
  'Addis Bank S.C.': ['/banks/addis-bank.png', '/Banks/addis-bank.png'],
  'Ahadu Bank S.C.': ['/banks/ahadu-bank.png', '/Banks/ahadu-bank.png'],
  'Amhara Bank S.C.': ['/banks/amhara-bank.png', '/Banks/amhara-bank.png'],
  'Anbesa Bank': ['/banks/anbesa-bank.png', '/Banks/anbesa-bank.png'],
  'Awash Bank S.C.': ['/banks/awash-bank.png', '/Banks/awash-bank.png'],
  'Bank of Abyssinia': ['/banks/bank-of-abyssinia.png', '/Banks/bank-of-abyssinia.png'],
  'Berhan Bank S.C.': ['/banks/berhan-bank.png', '/Banks/berhan-bank.png'],
  'Bunna Bank S.C.': ['/banks/bunna-bank.png', '/Banks/bunna-bank.png'],
  'CBE': ['/banks/CBE.png', '/banks/cbe.png', '/Banks/CBE.png', '/Banks/cbe.png'],
  'COOP': ['/banks/COOP.png', '/banks/coop.png', '/Banks/COOP.png', '/Banks/coop.png'],
  'Dashen Bank S.C.': ['/banks/dashen-bank.png', '/Banks/dashen-bank.png'],
  'Enat Bank S.C.': ['/banks/enat-bank.png', '/Banks/enat-bank.png'],
  'Gadaa Bank S.C.': ['/banks/gadaa-bank.png', '/Banks/gadaa-bank.png'],
  'Global Bank S.C.': ['/banks/global-bank.png', '/Banks/global-bank.png'],
  'Goh Betoch Bank S.C.': ['/banks/goh-betoch-bank.png', '/Banks/goh-betoch-bank.png'],
  'Hibret Bank S.C.': ['/banks/hibret-bank.png', '/Banks/hibret-bank.png'],
  'Hijra Bank S.C.': ['/banks/hijra-bank.png', '/Banks/hijra-bank.png'],
  'Nib International Bank S.C.': ['/banks/nib-bank.png', '/Banks/nib-bank.png'],
  'Omo Bank S.C.': ['/banks/omo-bank.png', '/Banks/omo-bank.png'],
  'Oromia Bank S.C.': ['/banks/oromia-bank.png', '/Banks/oromia-bank.png'],
  'Rammis Bank S.C.': ['/banks/rammis-bank.png', '/Banks/rammis-bank.png'],
  'Shabelle Bank S.C.': ['/banks/shabelle-bank.png', '/Banks/shabelle-bank.png'],
  'Sidama Bank S.C.': ['/banks/sidama-bank.png', '/Banks/sidama-bank.png'],
  'Siinqee Bank S.C.': ['/banks/siinqee-bank.png', '/Banks/siinqee-bank.png'],
  'Siket Bank S.C.': ['/banks/siket-bank.png', '/Banks/siket-bank.png'],
  'Tsedey Bank S.C.': ['/banks/tsedey-bank.png', '/Banks/tsedey-bank.png'],
  'Tsehay Bank S.C.': ['/banks/tsehay-bank.png', '/Banks/tsehay-bank.png'],
  'Wegagen Bank S.C.': ['/banks/wegagen-bank.png', '/Banks/wegagen-bank.png'],
  'ZamZam Bank S.C.': ['/banks/zamzam-bank.png', '/Banks/zamzam-bank.png'],
  'Zemen Bank S.C.': ['/banks/zemen-bank.png', '/Banks/zemen-bank.png'],
};

function BankLogo({ bankName, size = 'md' }) {
  const candidates = BANK_CANDIDATES[bankName] || [];
  const [idx, setIdx] = useState(0);
  const px = size === 'sm' ? 80 : 112;

  useEffect(() => {
    setIdx(0);
  }, [bankName]);

  const src = candidates[idx];

  if (!src) {
    const initials = (bankName || 'BK')
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
    return (
      <div
        style={{ width: px, height: px }}
        className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-sm font-extrabold text-brandNavy tracking-tight"
        title={bankName}
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      style={{ width: px, height: px }}
      className="shrink-0 rounded-xl border border-slate-200 bg-white p-0.5 flex items-center justify-center overflow-hidden shadow-xs"
      title={bankName}
    >
      <img
        src={src}
        alt={`${bankName} logo`}
        className="w-full h-full object-contain scale-110"
        onError={() => setIdx((prev) => prev + 1)}
      />
    </div>
  );
}


function AwashBrandBadge({ className = 'h-10 w-auto max-w-[140px]' }) {
  return (
    <div
      className={`${className} flex items-center justify-center shrink-0 overflow-hidden select-none`}
      title="Awash Bank — Nurturing Like The River"
    >
      <img
        src="/banks/awash-bank.png"
        alt="Awash Bank"
        className="h-full w-auto object-contain mix-blend-multiply contrast-125 brightness-110"
      />
    </div>
  );
}

const INITIAL_USERS = [
  {
    id: 'u-super-hussienh',
    username: 'hussienh',
    password: '4105',
    fullName: 'Hussien Hirpo',
    branchName: 'Arsi Negele Branch',
    contact: '+251 960889933',
    position: 'Branch Manager',
    role: 'super_admin',
    permissions: ['RTGS', 'Announcements', 'Commitments', 'Others'],
    active: true,
  },
  {
    id: 'u-staff-1',
    username: 'girma',
    password: '1111',
    fullName: 'Girma Deggefa',
    branchName: 'Arsi Negele Branch',
    contact: '+251 91 000 0002',
    position: 'Senior Teller',
    role: 'user',
    permissions: ['RTGS'],
    active: true,
  },
];

const INITIAL_TOPICS = [
  {
    id: 't-rtgs',
    title: 'RTGS',
    description: 'Select Incoming Rtgs or Outgoing Rtgs, bank direction, bank, and amount.',
    createdBy: 'Hussien Hirpo',
    isOpen: true,
  },
  {
    id: 't-announcements',
    title: 'Announcements',
    description: 'Official branch and regional announcements.',
    createdBy: 'Hussien Hirpo',
    isOpen: true,
  },
  {
    id: 't-commitments',
    title: 'Commitments',
    description: 'Daily deposit, mobilization, and team commitments.',
    createdBy: 'Hussien Hirpo',
    isOpen: true,
  },
  {
    id: 't-others',
    title: 'Others',
    description: 'General updates and operational notes.',
    createdBy: 'Hussien Hirpo',
    isOpen: true,
  },
];

const INITIAL_POSTS = [
  {
    id: 'p-101',
    category: 'RTGS',
    rtgsType: 'Incoming Rtgs',
    bankDirection: 'From Bank',
    bankName: 'Abay Bank S.C.',
    amount: '1,500,000',
    content: '',
    authorId: 'u-super-hussienh',
    authorSnapshot: {
      fullName: 'Hussien Hirpo',
      branchName: 'Arsi Negele Branch',
      contact: '+251 960889933',
      position: 'Branch Manager',
    },
    pinned: true,
    createdAt: '20:38',
  },
  {
    id: 'p-102',
    category: 'RTGS',
    rtgsType: 'Outgoing Rtgs',
    bankDirection: 'To Bank',
    bankName: 'Awash Bank S.C.',
    amount: '850,000',
    content: 'Settlement transfer',
    authorId: 'u-super-hussienh',
    authorSnapshot: {
      fullName: 'Hussien Hirpo',
      branchName: 'Arsi Negele Branch',
      contact: '+251 960889933',
      position: 'Branch Manager',
    },
    pinned: false,
    createdAt: '20:45',
  },
];

function normalizeUser(u) {
  const isSuper = u.role === 'super_admin' || u.username === 'hussienh';
  return {
    ...u,
    username: (u.username || '').trim().toLowerCase(),
    password: String(u.password ?? u.pin ?? '0000'),
    role: isSuper ? 'super_admin' : 'user',
    permissions: isSuper
      ? Array.from(new Set([...DEFAULT_CATEGORIES, ...(u.permissions || [])]))
      : Array.from(new Set(['RTGS', ...(Array.isArray(u.permissions) ? u.permissions : [])])),
    active: u.active !== false,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        users: INITIAL_USERS,
        topics: INITIAL_TOPICS,
        posts: INITIAL_POSTS,
        currentUserId: null,
      };
    }
    const parsed = JSON.parse(raw);
    const users =
      Array.isArray(parsed.users) && parsed.users.length
        ? parsed.users.map(normalizeUser)
        : INITIAL_USERS;
    const hasHussien = users.some((u) => u.username === 'hussienh');
    const finalUsers = hasHussien ? users : [INITIAL_USERS[0], ...users];

    return {
      users: finalUsers,
      topics: Array.isArray(parsed.topics) && parsed.topics.length ? parsed.topics : INITIAL_TOPICS,
      posts: Array.isArray(parsed.posts) ? parsed.posts : INITIAL_POSTS,
      currentUserId: parsed.currentUserId || null,
    };
  } catch {
    return {
      users: INITIAL_USERS,
      topics: INITIAL_TOPICS,
      posts: INITIAL_POSTS,
      currentUserId: null,
    };
  }
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [tab, setTab] = useState('feed');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [toast, setToast] = useState('');
  const [syncStatus, setSyncStatus] = useState(supabase ? 'connecting' : 'local');

  function mapDbUser(row) {
    return normalizeUser({
      id: row.id,
      username: row.username,
      password: row.password,
      fullName: row.full_name,
      branchName: row.branch_name,
      contact: row.contact,
      position: row.position,
      role: row.role,
      permissions: Array.isArray(row.permissions) ? row.permissions : ['RTGS'],
      active: row.active !== false,
    });
  }

  function mapDbTopic(row) {
    return {
      id: row.id,
      title: row.title,
      description: row.description || '',
      createdBy: row.created_by || 'hussienh',
      isOpen: row.is_open !== false,
    };
  }

  function mapDbPost(row) {
    return {
      id: row.id,
      category: row.category,
      rtgsType: row.rtgs_type || '',
      bankDirection: row.bank_direction || '',
      bankName: row.bank_name || '',
      amount: row.amount || '',
      content: row.content || '',
      authorId: row.author_id || null,
      authorUsername: row.author_username || '',
      authorSnapshot: row.author_snapshot || {
        fullName: 'Hussien Hirpo',
        branchName: 'Arsi Negele Branch',
        contact: '+251 960889933',
        position: 'Branch Manager',
      },
      pinned: Boolean(row.pinned),
      expiresAt: row.expires_at || null,
      reactions: row.reactions && typeof row.reactions === 'object' ? row.reactions : {},
      replies: Array.isArray(row.replies) ? row.replies : [],
      seenBy: Array.isArray(row.seen_by) ? row.seen_by : [],
      createdAt: row.created_at || '',
    };
  }

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    async function hydrateFromSupabase() {
      try {
        const [usersRes, topicsRes, postsRes] = await Promise.all([
          supabase.from('bf_users').select('*'),
          supabase.from('bf_topics').select('*'),
          supabase.from('bf_posts').select('*').order('inserted_at', { ascending: false }),
        ]);
        if (cancelled) return;
        if (usersRes.error || topicsRes.error || postsRes.error) {
          setSyncStatus('local');
          return;
        }
        const dbUsers = (usersRes.data || []).map(mapDbUser);
        const dbTopics = (topicsRes.data || []).map(mapDbTopic);
        const dbPosts = (postsRes.data || []).map(mapDbPost);
        setState((prev) => {
          const byUsername = new Map();
          for (const u of prev.users || []) byUsername.set(u.username, u);
          for (const u of dbUsers) byUsername.set(u.username, u);
          const mergedUsers = Array.from(byUsername.values());
          return {
            ...prev,
            users: mergedUsers.length ? mergedUsers : prev.users,
            topics: dbTopics.length ? dbTopics : prev.topics,
            posts: dbPosts.length ? dbPosts : prev.posts,
            currentUserId:
              prev.currentUserId && mergedUsers.some((u) => u.id === prev.currentUserId)
                ? prev.currentUserId
                : prev.currentUserId,
          };
        });
        setSyncStatus('synced');
      } catch {
        if (!cancelled) setSyncStatus('local');
      }
    }
    hydrateFromSupabase();
    return () => {
      cancelled = true;
    };
  }, []);

  // Login state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Compose state
  const [whatCategory, setWhatCategory] = useState('RTGS');
  const [rtgsType, setRtgsType] = useState('Incoming Rtgs');
  const [bankDirection, setBankDirection] = useState('From Bank');
  const [selectedBank, setSelectedBank] = useState('Dashen Bank S.C.');
  const [rtgsAmount, setRtgsAmount] = useState('');
  const [composeText, setComposeText] = useState('');
  const [expiryMinutes, setExpiryMinutes] = useState(60);
  const [customExpiryValue, setCustomExpiryValue] = useState('30');
  const [customExpiryUnit, setCustomExpiryUnit] = useState('minutes');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [aiIdea, setAiIdea] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [commitmentInputs, setCommitmentInputs] = useState({});
  const [showExpiredOnly, setShowExpiredOnly] = useState(false);
  const [dashFilter, setDashFilter] = useState('all');
  const [dashSearch, setDashSearch] = useState('');

  // Super Admin: Add topic
  const [topicTitle, setTopicTitle] = useState('');
  const [topicDesc, setTopicDesc] = useState('');

  // Super Admin: Add user
  const [newUser, setNewUser] = useState({
    username: '',
    password: '',
    fullName: '',
    branchName: 'Arsi Negele Branch',
    contact: '',
    position: '',
    role: 'user',
    permissions: ['RTGS'],
  });

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) || null,
    [state.users, state.currentUserId]
  );

  const [profileForm, setProfileForm] = useState({
    fullName: '',
    branchName: '',
    contact: '',
    position: '',
  });

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  }, [state]);



  useEffect(() => {
    if (rtgsType === 'Incoming Rtgs') {
      setBankDirection('From Bank');
    } else if (rtgsType === 'Outgoing Rtgs') {
      setBankDirection('To Bank');
    }
  }, [rtgsType]);

  const isSuperAdmin = currentUser?.role === 'super_admin' || currentUser?.username === 'hussienh';

  useEffect(() => {
    if (currentUser) {
      setProfileForm({
        fullName: currentUser.fullName,
        branchName: currentUser.branchName,
        contact: currentUser.contact,
        position: currentUser.position,
      });
      if (!isSuperAdmin && (tab === 'dashboard' || tab === 'admin')) {
        setTab('feed');
      }
    }
  }, [currentUser, isSuperAdmin, tab]);

  const allCategoryNames = useMemo(() => {
    const names = new Set(DEFAULT_CATEGORIES);
    state.topics.forEach((t) => names.add(t.title));
    return Array.from(names);
  }, [state.topics]);

  const feedCategories = useMemo(
    () => allCategoryNames.filter((cat) => cat !== 'RTGS'),
    [allCategoryNames]
  );

  const allowedCategories = useMemo(() => {
    if (!currentUser) return [];
    const openTitles = new Set(state.topics.filter((t) => t.isOpen).map((t) => t.title));
    if (isSuperAdmin) {
      return allCategoryNames.filter((cat) => openTitles.size === 0 || openTitles.has(cat) || DEFAULT_CATEGORIES.includes(cat));
    }
    const userPerms = new Set(['RTGS', ...(currentUser.permissions || [])]);
    return allCategoryNames.filter(
      (cat) => (cat === 'RTGS' || userPerms.has(cat)) && (openTitles.size === 0 || openTitles.has(cat) || cat === 'RTGS')
    );
  }, [currentUser, isSuperAdmin, state.topics, allCategoryNames]);

  useEffect(() => {
    if (allowedCategories.length > 0 && !allowedCategories.includes(whatCategory)) {
      setWhatCategory(allowedCategories[0]);
    }
  }, [allowedCategories, whatCategory]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  }

  function handleLogin(e) {
    e.preventDefault();
    const u = loginUsername.trim().toLowerCase();
    const p = loginPassword.trim();
    const matched = state.users.find(
      (user) => user.active !== false && user.username.toLowerCase() === u && String(user.password) === p
    );
    if (!matched) {
      setLoginError('Invalid username or password.');
      return;
    }
    setLoginError('');
    setLoginPassword('');
    setState((prev) => ({ ...prev, currentUserId: matched.id }));
    setTab('feed');
    setSelectedCategory('all');
    notify(`Signed in as ${matched.username}`);
  }

  function handleLogout() {
    setState((prev) => ({ ...prev, currentUserId: null }));
    setLoginUsername('');
    setLoginPassword('');
    notify('Signed out.');
  }

  function handleCreatePost(e) {
    e.preventDefault();
    if (!currentUser) return notify('Please sign in first.');

    const topicObj = state.topics.find((t) => t.title === whatCategory);
    if (topicObj && !topicObj.isOpen && !isSuperAdmin) {
      return notify('This category is currently closed by Super Admin.');
    }

    const hasPermission =
      isSuperAdmin ||
      whatCategory === 'RTGS' ||
      (Array.isArray(currentUser.permissions) && currentUser.permissions.includes(whatCategory));

    if (!hasPermission) {
      return notify(`You do not have access to post in ${whatCategory}.`);
    }

    if (whatCategory === 'RTGS') {
      if (!rtgsType) return notify('Select Incoming Rtgs or Outgoing Rtgs.');
      if (!bankDirection) return notify('Select From Bank or To Bank.');
      if (!selectedBank) return notify('Select a bank.');
      if (!rtgsAmount.trim()) return notify('Enter the RTGS amount.');
    } else if (!composeText.trim()) {
      return notify('Please write your post before submitting.');
    }

    const post = {
      id: `p-${Date.now()}`,
      category: whatCategory,
      rtgsType: whatCategory === 'RTGS' ? rtgsType : '',
      bankDirection: whatCategory === 'RTGS' ? bankDirection : '',
      bankName: whatCategory === 'RTGS' ? selectedBank : '',
      amount: whatCategory === 'RTGS' ? finalizeAmount(rtgsAmount) : '',
      content: composeText.trim(),
      authorId: currentUser.id,
      authorUsername: currentUser.username,
      authorSnapshot: {
        fullName: currentUser.fullName,
        branchName: currentUser.branchName,
        contact: currentUser.contact,
        position: currentUser.position,
      },
      pinned: false,
      expiresAt: (() => {
        const rawNum = Number(customExpiryValue) || 0;
        const customMins = customExpiryUnit === 'hours' ? rawNum * 60 : rawNum;
        return getExpiryTimestamp(expiryMinutes, customMins);
      })(),
      reactions: {},
      replies: [],
      seenBy: [currentUser.username],
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setState((prev) => ({ ...prev, posts: [post, ...prev.posts] }));
    if (supabase) {
      supabase.from('bf_posts').insert({
        category: post.category,
        rtgs_type: post.rtgsType,
        bank_direction: post.bankDirection,
        bank_name: post.bankName,
        amount: post.amount,
        content: post.content,
        author_username: post.authorUsername,
        author_snapshot: post.authorSnapshot,
        pinned: post.pinned,
        expires_at: post.expiresAt,
        reactions: post.reactions,
        replies: post.replies,
        seen_by: post.seenBy,
        created_at: post.createdAt,
      }).then(({ error }) => { if (error) notify('Saved locally (check Supabase table).'); });
    }
    setRtgsAmount('');
    setComposeText('');

    if (whatCategory === 'RTGS' && rtgsType === 'Incoming Rtgs') {
      setTab('incoming');
    } else if (whatCategory === 'RTGS' && rtgsType === 'Outgoing Rtgs') {
      setTab('outgoing');
    } else {
      setSelectedCategory('all');
      setTab('feed');
    }
    notify('Posted to channel.');
  }

  function handleAddTopic(e) {
    e.preventDefault();
    if (!isSuperAdmin) return notify('Only hussienh (Super Admin) can prepare topics.');
    const title = topicTitle.trim();
    if (!title) return notify('Topic title is required.');

    const topic = {
      id: `t-${Date.now()}`,
      title,
      description: topicDesc.trim() || 'Prepared by Super Admin.',
      createdBy: currentUser.username,
      isOpen: true,
    };

    setState((prev) => ({ ...prev, topics: [topic, ...prev.topics] }));
    if (supabase) {
      supabase.from('bf_topics').upsert({
        title: topic.title,
        description: topic.description,
        created_by: topic.createdBy,
        is_open: topic.isOpen,
      }, { onConflict: 'title' }).then(() => {});
    }
    setTopicTitle('');
    setTopicDesc('');
    notify('New category added.');
  }

  function toggleTopicOpen(topicId) {
    if (!isSuperAdmin) return;
    setState((prev) => ({
      ...prev,
      topics: prev.topics.map((t) => (t.id === topicId ? { ...t, isOpen: !t.isOpen } : t)),
    }));
    notify('Category status updated.');
  }

  function deleteTopic(topicId) {
    if (!isSuperAdmin) return;
    setState((prev) => ({
      ...prev,
      topics: prev.topics.filter((t) => t.id !== topicId),
    }));
    notify('Category removed.');
  }

  function toggleNewUserPermission(perm) {
    setNewUser((prev) => {
      const exists = prev.permissions.includes(perm);
      return {
        ...prev,
        permissions: exists ? prev.permissions.filter((p) => p !== perm) : [...prev.permissions, perm],
      };
    });
  }

  function handleAddUser(e) {
    e.preventDefault();
    if (!isSuperAdmin) return notify('Only hussienh (Super Admin) can create users.');
    const username = newUser.username.trim().toLowerCase();
    const password = newUser.password.trim();
    if (!username || !password) {
      return notify('Username and password are required.');
    }
    if (
      !newUser.fullName.trim() ||
      !newUser.branchName.trim() ||
      !newUser.contact.trim() ||
      !newUser.position.trim()
    ) {
      return notify('Complete Full Name, Branch Name, Contact, and Position.');
    }
    if (state.users.some((u) => u.username.toLowerCase() === username)) {
      return notify('That username already exists.');
    }

    const role = newUser.role === 'super_admin' ? 'super_admin' : 'user';
    const permissions =
      role === 'super_admin'
        ? Array.from(new Set([...allCategoryNames]))
        : Array.from(new Set(newUser.permissions));

    const user = {
      id: `u-${Date.now()}`,
      username,
      password,
      fullName: newUser.fullName.trim(),
      branchName: newUser.branchName.trim(),
      contact: newUser.contact.trim(),
      position: newUser.position.trim(),
      role,
      permissions,
      active: true,
    };

    setState((prev) => ({ ...prev, users: [user, ...prev.users] }));
    if (supabase) {
      supabase.from('bf_users').upsert({
        username: user.username,
        password: user.password,
        full_name: user.fullName,
        branch_name: user.branchName,
        contact: user.contact,
        position: user.position,
        role: user.role,
        permissions: user.permissions,
        active: user.active,
      }, { onConflict: 'username' }).then(() => {});
    }
    setNewUser({
      username: '',
      password: '',
      fullName: '',
      branchName: currentUser.branchName || 'Arsi Negele Branch',
      contact: '',
      position: '',
      role: 'user',
      permissions: ['RTGS'],
    });
    notify(`Created user ${username}`);
  }

  function toggleExistingUserPermission(userId, perm) {
    if (!isSuperAdmin) return;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => {
        if (u.id !== userId || u.role === 'super_admin' || u.username === 'hussienh') return u;
        const current = Array.isArray(u.permissions) ? u.permissions : [];
        const next = current.includes(perm) ? current.filter((p) => p !== perm) : [...current, perm];
        const updatedUser = { ...u, permissions: next };
        if (supabase) {
          supabase
            .from('bf_users')
            .upsert(
              {
                username: updatedUser.username,
                password: updatedUser.password,
                full_name: updatedUser.fullName,
                branch_name: updatedUser.branchName,
                contact: updatedUser.contact,
                position: updatedUser.position,
                role: updatedUser.role,
                permissions: updatedUser.permissions,
                active: updatedUser.active,
              },
              { onConflict: 'username' }
            )
            .then(() => {});
        }
        return updatedUser;
      }),
    }));
    notify('Access updated.');
  }

  function updateExistingUserPassword(userId, nextPassword) {
    if (!isSuperAdmin) return;
    const trimmed = nextPassword.trim();
    if (!trimmed) return notify('Password cannot be empty.');
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => {
        if (u.id !== userId) return u;
        const updatedUser = { ...u, password: trimmed };
        if (supabase) {
          supabase
            .from('bf_users')
            .upsert(
              {
                username: updatedUser.username,
                password: updatedUser.password,
                full_name: updatedUser.fullName,
                branch_name: updatedUser.branchName,
                contact: updatedUser.contact,
                position: updatedUser.position,
                role: updatedUser.role,
                permissions: updatedUser.permissions,
                active: updatedUser.active,
              },
              { onConflict: 'username' }
            )
            .then(() => {});
        }
        return updatedUser;
      }),
    }));
    notify('Password updated.');
  }

  function deleteUser(userId) {
    if (!isSuperAdmin) return;
    const target = state.users.find((u) => u.id === userId);
    if (!target || target.username === 'hussienh') return notify('Cannot delete hussienh.');
    setState((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== userId),
    }));
    if (supabase) {
      supabase.from('bf_users').delete().eq('username', target.username).then(() => {});
    }
    notify('User removed.');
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
    if (supabase) {
      supabase.from('bf_posts').delete().eq('id', postId).then(() => {});
    }
    notify('Post deleted.');
  }


  function handleToggleReaction(postId, emoji) {
    if (!currentUser) return;
    const actor = currentUser.username;
    let nextReactions = null;

    setState((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => {
        if (p.id !== postId) return p;
        const current = p.reactions && typeof p.reactions === 'object' ? { ...p.reactions } : {};
        const users = Array.isArray(current[emoji]) ? [...current[emoji]] : [];
        if (users.includes(actor)) {
          current[emoji] = users.filter((u) => u !== actor);
          if (current[emoji].length === 0) delete current[emoji];
        } else {
          current[emoji] = [...users, actor];
        }
        nextReactions = current;
        return { ...p, reactions: current };
      }),
    }));

    if (supabase && nextReactions) {
      supabase.from('bf_posts').update({ reactions: nextReactions }).eq('id', postId).then(() => {});
    }
  }

  function handleAddReply(postId, e) {
    e.preventDefault();
    if (!currentUser) return;
    const text = (replyDrafts[postId] || '').trim();
    if (!text) return;

    const reply = {
      id: `r-${Date.now()}`,
      authorUsername: currentUser.username,
      authorName: currentUser.fullName,
      branchName: currentUser.branchName,
      position: currentUser.position || '',
      text,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    let nextReplies = null;
    setState((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => {
        if (p.id !== postId) return p;
        const updated = [...(Array.isArray(p.replies) ? p.replies : []), reply];
        nextReplies = updated;
        return { ...p, replies: updated };
      }),
    }));

    setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
    if (supabase && nextReplies) {
      supabase.from('bf_posts').update({ replies: nextReplies }).eq('id', postId).then(() => {});
    }
  }

  async function handleGenerateAnnouncement() {
    if (!aiIdea.trim()) return notify('Enter an announcement idea first.');
    setAiGenerating(true);
    try {
      const result = await generateAnnouncementFromIdea({
        idea: aiIdea,
        branchName: currentUser?.branchName,
        managerName: currentUser?.fullName,
      });
      setComposeText(result.text);
      notify(
        result.source === 'gemini'
          ? 'Gemini AI generated the announcement.'
          : 'Drafted announcement (add VITE_GEMINI_API_KEY for live Gemini AI).'
      );
    } finally {
      setAiGenerating(false);
    }
  }

  function handleSaveCommitment(postId, e) {
    e.preventDefault();
    if (!currentUser) return;
    const draft = commitmentInputs[postId] || { ifb: '', conventional: '' };
    const ifbVal = finalizeAmount(draft.ifb || '0');
    const convVal = finalizeAmount(draft.conventional || '0');
    const entry = {
      username: currentUser.username,
      fullName: currentUser.fullName,
      branchName: currentUser.branchName,
      ifb: ifbVal,
      conventional: convVal,
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    let nextCommitments = null;
    setState((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => {
        if (p.id !== postId) return p;
        const existing = Array.isArray(p.commitments) ? p.commitments : [];
        const filtered = existing.filter((c) => c.username !== currentUser.username);
        const updated = [entry, ...filtered];
        nextCommitments = updated;
        return { ...p, commitments: updated };
      }),
    }));

    if (supabase && nextCommitments) {
      supabase
        .from('bf_posts')
        .update({ replies: undefined })
        .eq('id', postId)
        .then(() => {});
    }
    notify('Your IFB & Conventional commitment was saved.');
  }

  function handleSaveProfile(e) {
    e.preventDefault();
    if (!currentUser) return;
    if (
      !profileForm.fullName.trim() ||
      !profileForm.branchName.trim() ||
      !profileForm.contact.trim() ||
      !profileForm.position.trim()
    ) {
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

  const dashboardMetrics = useMemo(() => {
    const totalPosts = state.posts.length;
    const expiredPosts = state.posts.filter((p) => isPostExpired(p));
    const activePosts = totalPosts - expiredPosts.length;
    const incomingRtgs = state.posts.filter((p) => p.category === 'RTGS' && p.rtgsType === 'Incoming Rtgs');
    const outgoingRtgs = state.posts.filter((p) => p.category === 'RTGS' && p.rtgsType === 'Outgoing Rtgs');
    const parseAmt = (val) => {
      const n = Number(String(val || '').replace(/,/g, '').trim());
      return Number.isNaN(n) ? 0 : n;
    };
    const totalIncomingAmount = incomingRtgs.reduce((acc, p) => acc + parseAmt(p.amount), 0);
    const totalOutgoingAmount = outgoingRtgs.reduce((acc, p) => acc + parseAmt(p.amount), 0);
    const announcementsCount = state.posts.filter((p) => p.category === 'Announcements').length;
    const commitmentsCount = state.posts.filter((p) => p.category === 'Commitments').length;
    const activeUsersCount = state.users.filter((u) => u.active !== false).length;
    const openTopicsCount = state.topics.filter((t) => t.isOpen).length;
    return {
      totalPosts,
      activePosts,
      expiredCount: expiredPosts.length,
      expiredPosts,
      incomingCount: incomingRtgs.length,
      outgoingCount: outgoingRtgs.length,
      totalIncomingAmount,
      totalOutgoingAmount,
      announcementsCount,
      commitmentsCount,
      activeUsersCount,
      openTopicsCount,
    };
  }, [state.posts, state.users, state.topics]);

  const tracedExpiredPosts = useMemo(() => {
    const q = dashSearch.trim().toLowerCase();
    return dashboardMetrics.expiredPosts.filter((p) => {
      if (dashFilter !== 'all' && p.category !== dashFilter) return false;
      if (!q) return true;
      const hay = [
        p.category,
        p.rtgsType,
        p.bankName,
        p.amount,
        p.content,
        p.authorUsername,
        p.authorSnapshot?.fullName,
        p.authorSnapshot?.branchName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [dashboardMetrics.expiredPosts, dashFilter, dashSearch]);

  const visiblePoolPosts = useMemo(() => {
    return state.posts.filter((p) => {
      const expired = isPostExpired(p);
      if (!expired) return true;
      return isSuperAdmin;
    });
  }, [state.posts, isSuperAdmin]);

  const expiredRtgsCount = useMemo(
    () => state.posts.filter((p) => isPostExpired(p)).length,
    [state.posts]
  );

  const incomingPosts = useMemo(() => {
    const filtered = visiblePoolPosts.filter(
      (p) => p.category === 'RTGS' && p.rtgsType === 'Incoming Rtgs' && (!showExpiredOnly || isPostExpired(p))
    );
    return [...filtered].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [visiblePoolPosts, showExpiredOnly]);

  const outgoingPosts = useMemo(() => {
    const filtered = visiblePoolPosts.filter(
      (p) => p.category === 'RTGS' && p.rtgsType === 'Outgoing Rtgs' && (!showExpiredOnly || isPostExpired(p))
    );
    return [...filtered].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [visiblePoolPosts, showExpiredOnly]);

  const visiblePosts = useMemo(() => {
    const filtered = visiblePoolPosts.filter((p) => {
      if (p.category === 'RTGS') return false;
      if (showExpiredOnly && !isPostExpired(p)) return false;
      if (selectedCategory === 'all') return true;
      return p.category === selectedCategory;
    });
    return [...filtered].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [visiblePoolPosts, selectedCategory, showExpiredOnly]);

  const isRtgsActive = whatCategory === 'RTGS';
  const showBankFields = isRtgsActive && (rtgsType === 'Incoming Rtgs' || rtgsType === 'Outgoing Rtgs');
  const bankLabelPrefix = bankDirection === 'To Bank' ? 'To' : 'From';

  const userByUsername = useMemo(() => {
    const map = new Map();
    for (const u of state.users || []) {
      map.set((u.username || '').toLowerCase(), u);
    }
    return map;
  }, [state.users]);

  function renderPostCard(post) {
    const isRtgsPost = post.category === 'RTGS' && post.rtgsType;
    const isIncoming = post.rtgsType === 'Incoming Rtgs';
    const rtgsColorClass = isIncoming ? 'text-emerald-600 font-bold' : 'text-red-600 font-bold';
    const prefix = post.bankDirection === 'To Bank' ? 'To' : 'From';

    return (
      <article
        key={post.id}
        className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {post.pinned && (
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                Pinned
              </span>
            )}
            {!isRtgsPost && (
              <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-brandNavy">
                {post.category}
              </span>
            )}
          </div>
          <span className="text-[11px] text-slate-400 shrink-0">{post.createdAt}</span>
        </div>

        {isRtgsPost ? (
          <div className="flex items-start justify-between gap-3">
            <div className="text-sm text-slate-800 space-y-0.5 leading-snug min-w-0">
              <p className={`text-base ${rtgsColorClass}`}>{post.rtgsType}</p>
              <p>
                <span className="font-semibold">{prefix}:</span> {post.bankName}
              </p>
              <p>
                <span className="font-semibold">Amount:</span> {post.amount}
              </p>
              <p>
                <span className="font-semibold">Branch:</span> {(post.authorSnapshot?.branchName || '')}
              </p>
              <p>
                <span className="font-semibold">Contact:</span> {(post.authorSnapshot?.contact || '')}
              </p>
              <p>
                <span className="font-semibold">Manager:</span> {(post.authorSnapshot?.fullName || '')}
              </p>
              {post.content && (
                <p className="pt-1 text-slate-600 whitespace-pre-wrap">{post.content}</p>
              )}
            </div>
            <BankLogo bankName={post.bankName} size="md" />
          </div>
        ) : (
          <div className="text-sm text-slate-800 space-y-1">
            <p className="whitespace-pre-wrap leading-relaxed">{post.content}</p>
            <div className="text-xs text-slate-500 pt-1">
              <p>
                <span className="font-semibold">Branch:</span> {(post.authorSnapshot?.branchName || '')}
              </p>
              <p>
                <span className="font-semibold">Contact:</span> {(post.authorSnapshot?.contact || '')}
              </p>
              <p>
                <span className="font-semibold">Manager:</span> {(post.authorSnapshot?.fullName || '')}
              </p>
            </div>
          </div>
        )}

        {isRtgsPost && post.expiresAt && (
          <div className="text-[11px] text-slate-500 flex items-center justify-between pt-0.5">
            <span>
              {isPostExpired(post)
                ? `Expired at ${formatExpiryLabel(post.expiresAt)} (traced by hussienh)`
                : `Expires at ${formatExpiryLabel(post.expiresAt)}`}
            </span>
          </div>
        )}

        {post.category === 'Commitments' && (
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-brandNavy">
                Submit Your Commitment
              </p>
              <form
                onSubmit={(e) => handleSaveCommitment(post.id, e)}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    IFB Commitment
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={
                      commitmentInputs[post.id]?.ifb ??
                      (Array.isArray(post.commitments)
                        ? post.commitments.find((c) => c.username === currentUser.username)?.ifb || ''
                        : '')
                    }
                    onChange={(e) => {
                      const val = formatAmountInput(e.target.value);
                      setCommitmentInputs((prev) => ({
                        ...prev,
                        [post.id]: {
                          ifb: val,
                          conventional:
                            prev[post.id]?.conventional ??
                            (Array.isArray(post.commitments)
                              ? post.commitments.find((c) => c.username === currentUser.username)?.conventional || ''
                              : ''),
                        },
                      }));
                    }}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-brandNavy"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Conventional Commitment
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={
                      commitmentInputs[post.id]?.conventional ??
                      (Array.isArray(post.commitments)
                        ? post.commitments.find((c) => c.username === currentUser.username)?.conventional || ''
                        : '')
                    }
                    onChange={(e) => {
                      const val = formatAmountInput(e.target.value);
                      setCommitmentInputs((prev) => ({
                        ...prev,
                        [post.id]: {
                          ifb:
                            prev[post.id]?.ifb ??
                            (Array.isArray(post.commitments)
                              ? post.commitments.find((c) => c.username === currentUser.username)?.ifb || ''
                              : ''),
                          conventional: val,
                        },
                      }));
                    }}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-brandNavy"
                  />
                </div>
                <button
                  type="submit"
                  className="sm:col-span-2 w-full py-2 rounded-xl bg-brandOrange text-white text-xs font-semibold shadow-xs"
                >
                  Save My Commitment
                </button>
              </form>

              {(() => {
                const list = Array.isArray(post.commitments) ? post.commitments : [];
                const visibleList = isSuperAdmin
                  ? list
                  : list.filter((c) => c.username === currentUser.username);
                if (visibleList.length === 0) return null;
                return (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-semibold text-slate-500">
                      {isSuperAdmin ? `All Commitments (${visibleList.length})` : 'Your Saved Commitment'}
                    </p>
                    {visibleList.map((c) => (
                      <div
                        key={c.username}
                        className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">
                            {c.fullName} {isSuperAdmin ? `(@${c.username})` : ''}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            IFB: <strong className="text-emerald-700">{c.ifb}</strong> · Conventional:{' '}
                            <strong className="text-brandNavy">{c.conventional}</strong>
                          </p>
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0">{c.updatedAt}</span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {DISCUSSION_CATEGORIES.has(post.category) && (
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              {REACTION_EMOJIS.map((emoji) => {
                const users = Array.isArray(post.reactions?.[emoji]) ? post.reactions[emoji] : [];
                const reacted = users.includes(currentUser.username);
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleToggleReaction(post.id, emoji)}
                    className={`px-2.5 py-1 rounded-full text-xs tracking-normal border transition ${
                      reacted
                        ? 'bg-brandNavy/10 border-brandNavy text-brandNavy font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {emoji} {isSuperAdmin && users.length > 0 ? users.length : ''}
                  </button>
                );
              })}
            </div>

            {isSuperAdmin && post.reactions && Object.keys(post.reactions).length > 0 && (
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs text-slate-700 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-brandNavy">
                  Reactions Audit (hussienh only)
                </p>
                {Object.entries(post.reactions).map(([emoji, usernames]) => {
                  if (!Array.isArray(usernames) || usernames.length === 0) return null;
                  const labels = usernames.map((uname) => {
                    const u = userByUsername.get(String(uname).toLowerCase());
                    return u ? `${u.fullName} (@${u.username})` : `@${uname}`;
                  });
                  return (
                    <p key={emoji} className="leading-relaxed">
                      <span className="font-semibold">{emoji}:</span> {labels.join(', ')}
                    </p>
                  );
                })}
              </div>
            )}

            {Array.isArray(post.replies) && post.replies.length > 0 && (
              <div className="space-y-1.5 pl-2.5 border-l-2 border-brandOrange/50">
                {post.replies.map((r) => {
                  const u = userByUsername.get(String(r.authorUsername || '').toLowerCase());
                  const displayName = isSuperAdmin
                    ? `${r.authorName || r.authorUsername}${r.authorUsername ? ` (@${r.authorUsername})` : ''}`
                    : (r.authorName || 'Branch Member');
                  return (
                    <div key={r.id} className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-brandNavy">
                          {displayName}
                          {isSuperAdmin && (r.branchName || u?.branchName) ? (
                            <span className="font-normal text-slate-500">
                              {' '}· {r.branchName || u?.branchName}
                            </span>
                          ) : null}
                        </span>
                        <span className="text-[11px] text-slate-400">{r.createdAt}</span>
                      </div>
                      <p className="text-slate-700 mt-0.5 whitespace-pre-wrap leading-relaxed">{r.text}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={(e) => handleAddReply(post.id, e)} className="flex items-center gap-2">
              <input
                type="text"
                value={replyDrafts[post.id] || ''}
                onChange={(e) =>
                  setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                }
                placeholder={`Reply to ${post.category.toLowerCase()}...`}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-brandNavy"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-brandNavy text-white text-xs font-semibold shrink-0"
              >
                Reply
              </button>
            </form>
          </div>
        )}

        {isSuperAdmin && (
          <div className="rounded-xl bg-blue-50/60 border border-blue-100 px-3 py-2 text-xs text-slate-700">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brandNavy mb-0.5">
              Seen By ({Array.isArray(post.seenBy) ? post.seenBy.length : 0}) · hussienh only
            </p>
            <p className="leading-relaxed">
              {Array.isArray(post.seenBy) && post.seenBy.length > 0
                ? post.seenBy
                    .map((uname) => {
                      const u = userByUsername.get(String(uname).toLowerCase());
                      return u ? `${u.fullName} (@${u.username})` : `@${uname}`;
                    })
                    .join(', ')
                : 'No views recorded yet.'}
            </p>
          </div>
        )}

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
  }

  if (!currentUser) {
    return (
      <div className="h-[100dvh] w-full overflow-hidden bg-white flex flex-col justify-between max-w-md mx-auto">
        <div className="flex-1 flex flex-col">
          <div className="bg-gradient-to-r from-[#1C245C] via-[#232d73] to-[#F37E22] text-white px-5 pt-8 pb-7 space-y-3">
            <div className="flex items-center gap-3">
              <AwashBrandBadge className="h-11 w-auto max-w-[136px]" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-orange-200 shrink-0" />
                  <h1 className="text-lg font-bold tracking-tight leading-snug truncate">
                    Branch Communications
                  </h1>
                </div>
              </div>
            </div>
          </div>

          <form onSubmit={handleLogin} className="p-5 sm:p-6 space-y-4 flex-1 flex flex-col justify-center">
            {loginError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
                {loginError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Username</label>
              <input
                type="text"
                autoComplete="username"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brandNavy"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <input
                type="password"
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brandNavy"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-brandOrange text-white font-semibold text-sm shadow-md hover:opacity-95 active:scale-[0.99] transition"
            >
              Sign In
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-slate-100 flex justify-center touch-pan-y">
      <div className="w-full max-w-md h-[100dvh] bg-white shadow-xl flex flex-col relative overflow-hidden">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-gradient-to-r from-[#1C245C] via-[#232d73] to-[#F37E22] text-white px-4 py-3.5 flex items-center justify-between shadow">
          <div className="flex items-center gap-2.5 min-w-0">
            <AwashBrandBadge className="w-9 h-9" />
            <div className="min-w-0">
              <span className="block font-bold text-base leading-tight tracking-tight truncate">
                Branch Communications
              </span>
              <p className="text-xs text-blue-50 truncate max-w-[235px]">
                {currentUser.fullName}, {currentUser.branchName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('profile')}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
              title="Profile"
            >
              <Users className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Toast */}
        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toast}</span>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 pb-24 space-y-4 touch-pan-y">
          {tab === 'feed' && (
            <>
              {isSuperAdmin && expiredRtgsCount > 0 && (
                <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                  <span>Expired items trace archive ({expiredRtgsCount})</span>
                  <button
                    type="button"
                    onClick={() => setShowExpiredOnly((v) => !v)}
                    className="font-bold underline"
                  >
                    {showExpiredOnly ? 'Show All' : 'View Expired'}
                  </button>
                </div>
              )}
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                    selectedCategory === 'all'
                      ? 'bg-brandOrange text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  All
                </button>
                {feedCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                      selectedCategory === cat
                        ? 'bg-brandOrange text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {visiblePosts.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <Bell className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                  <p className="text-sm font-medium text-slate-600">No posts in this category yet</p>
                  {allowedCategories.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('compose')}
                      className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brandNavy text-white text-xs font-semibold"
                    >
                      <Plus className="w-4 h-4" /> Create a Post
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">{visiblePosts.map(renderPostCard)}</div>
              )}
            </>
          )}

          {tab === 'incoming' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                  <ArrowDownLeft className="w-4 h-4" /> Incoming RTGS
                </div>
                <span className="text-xs font-semibold text-emerald-700">
                  {incomingPosts.length} entries
                </span>
              </div>
              {incomingPosts.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-sm text-slate-500">
                  No Incoming RTGS posts yet.
                </div>
              ) : (
                <div className="space-y-3">{incomingPosts.map(renderPostCard)}</div>
              )}
            </div>
          )}

          {tab === 'outgoing' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
                  <ArrowUpRight className="w-4 h-4" /> Outgoing RTGS
                </div>
                <span className="text-xs font-semibold text-red-600">
                  {outgoingPosts.length} entries
                </span>
              </div>
              {outgoingPosts.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-sm text-slate-500">
                  No Outgoing RTGS posts yet.
                </div>
              ) : (
                <div className="space-y-3">{outgoingPosts.map(renderPostCard)}</div>
              )}
            </div>
          )}

          {tab === 'compose' && (
            <form onSubmit={handleCreatePost} className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Post to Channel</h2>
                <p className="text-xs text-slate-500">
                  {isSuperAdmin
                    ? 'Super Admin full posting access. Posts cannot be undone by standard users.'
                    : 'Only categories granted by hussienh are available. Posts cannot be deleted or undone.'}
                </p>
              </div>

              {allowedCategories.length === 0 ? (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
                  You have not been granted posting access yet. Ask <strong>hussienh</strong> to assign access in Admin.
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">What?</label>
                    <select
                      value={whatCategory}
                      onChange={(e) => setWhatCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brandNavy"
                    >
                      {allowedCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  {isRtgsActive && (
                    <div className="rounded-2xl border border-blue-100 bg-blue-50/40 p-3.5 space-y-3">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-700">RTGS Type</label>
                        <select
                          value={rtgsType}
                          onChange={(e) => setRtgsType(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brandNavy"
                        >
                          <option value="Incoming Rtgs">Incoming Rtgs</option>
                          <option value="Outgoing Rtgs">Outgoing Rtgs</option>
                        </select>
                      </div>

                      {showBankFields && (
                        <>
                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-slate-700">Direction</label>
                            <select
                              value={bankDirection}
                              onChange={(e) => setBankDirection(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brandNavy"
                            >
                              <option value="From Bank">From Bank</option>
                              <option value="To Bank">To Bank</option>
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-slate-700">{bankDirection}</label>
                            <div className="flex items-center gap-2.5">
                              <select
                                value={selectedBank}
                                onChange={(e) => setSelectedBank(e.target.value)}
                                className="flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brandNavy"
                              >
                                {BANKS.map((bank) => (
                                  <option key={bank.name} value={bank.name}>
                                    {bank.name}
                                  </option>
                                ))}
                              </select>
                              <BankLogo bankName={selectedBank} size="sm" />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-slate-700">
                              Amount ({rtgsType === 'Incoming Rtgs' ? 'Incoming' : 'Outgoing'})
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={rtgsAmount}
                              onChange={(e) => setRtgsAmount(formatAmountInput(e.target.value))}
                              onBlur={() => setRtgsAmount((prev) => (prev ? finalizeAmount(prev) : ''))}
                              placeholder="e.g., 1,000.00"
                              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brandNavy"
                            />
                          </div>



                          <div className="rounded-xl bg-white border border-slate-200 p-3 flex items-start justify-between gap-3 text-xs text-slate-700">
                            <div className="space-y-0.5 min-w-0">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                Feed Format Preview
                              </p>
                              <p
                                className={`text-sm ${
                                  rtgsType === 'Incoming Rtgs'
                                    ? 'text-emerald-600 font-bold'
                                    : 'text-red-600 font-bold'
                                }`}
                              >
                                {rtgsType}
                              </p>
                              <p>
                                <span className="font-semibold">{bankLabelPrefix}:</span> {selectedBank}
                              </p>
                              <p>
                                <span className="font-semibold">Amount:</span> {rtgsAmount ? finalizeAmount(rtgsAmount) : '—'}
                              </p>
                              <p>
                                <span className="font-semibold">Branch:</span> {currentUser.branchName}
                              </p>
                              <p>
                                <span className="font-semibold">Contact:</span> {currentUser.contact}
                              </p>
                              <p>
                                <span className="font-semibold">Manager:</span> {currentUser.fullName}
                              </p>
                            </div>
                            <BankLogo bankName={selectedBank} size="md" />
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {whatCategory === 'Announcements' && isSuperAdmin && (
                    <div className="rounded-2xl border border-brandNavy/20 bg-blue-50/50 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-brandNavy">
                          Gemini AI Announcement Idea
                        </label>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-brandNavy text-white">
                          AI Draft
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        value={aiIdea}
                        onChange={(e) => setAiIdea(e.target.value)}
                        placeholder="Write your raw idea (e.g., remind staff to finish IFB deposit target before 3 PM)..."
                        className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-brandNavy"
                      />
                      <button
                        type="button"
                        disabled={aiGenerating}
                        onClick={handleGenerateAnnouncement}
                        className="w-full py-2 rounded-xl bg-brandNavy text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 transition"
                      >
                        {aiGenerating ? 'Generating with Gemini AI...' : 'Generate Announcement with Gemini AI'}
                      </button>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      {isRtgsActive
                        ? 'Additional Note (Optional)'
                        : whatCategory === 'Others'
                        ? 'Custom Post'
                        : 'Your Post'}
                    </label>
                    <textarea
                      rows={isRtgsActive ? 2 : 5}
                      value={composeText}
                      onChange={(e) => setComposeText(e.target.value)}
                      placeholder={
                        isRtgsActive
                          ? 'Optional reference or remark...'
                          : whatCategory === 'Others'
                          ? 'Write your custom post...'
                          : `Write your ${whatCategory.toLowerCase()} update...`
                      }
                      className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-brandNavy"
                    />
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      Expire Time (All Posts)
                    </label>
                    <select
                      value={expiryMinutes}
                      onChange={(e) => setExpiryMinutes(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brandNavy"
                    >
                      {EXPIRY_OPTIONS.map((opt) => (
                        <option key={opt.minutes} value={opt.minutes}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {Number(expiryMinutes) === -1 && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <input
                          type="number"
                          min="1"
                          value={customExpiryValue}
                          onChange={(e) => setCustomExpiryValue(e.target.value)}
                          placeholder="Duration"
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                        />
                        <select
                          value={customExpiryUnit}
                          onChange={(e) => setCustomExpiryUnit(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                        >
                          <option value="minutes">Minutes</option>
                          <option value="hours">Hours</option>
                        </select>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-500">
                      After expiry, RTGS, Announcements, Commitments, and other items are hidden from standard users and remain traceable by hussienh.
                    </p>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-brandOrange text-white font-semibold text-sm shadow active:scale-[0.99] transition"
                  >
                    Post
                  </button>
                </>
              )}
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
                    Only <strong>hussienh</strong> can create users, assign posting access, or delete/pin posts.
                  </p>
                </div>
              ) : (
                <>
                  <section className="rounded-2xl border border-slate-200 p-3.5 space-y-3">
                    <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                      <FolderPlus className="w-4 h-4 text-brandNavy" /> Manage Posting Categories
                    </div>
                    <form onSubmit={handleAddTopic} className="space-y-2.5">
                      <input
                        type="text"
                        value={topicTitle}
                        onChange={(e) => setTopicTitle(e.target.value)}
                        placeholder="Category title (e.g., Clearing)"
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
                        Add Category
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
                            {!DEFAULT_CATEGORIES.includes(t.title) && (
                              <button
                                type="button"
                                onClick={() => deleteTopic(t.id)}
                                className="p-1 text-rose-600"
                                title="Delete category"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-slate-200 p-3.5 space-y-3">
                    <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                      <UserPlus className="w-4 h-4 text-brandOrange" /> Create User & Assign Access
                    </div>
                    <form onSubmit={handleAddUser} className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={newUser.username}
                          onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                          placeholder="Username"
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                        <input
                          type="text"
                          value={newUser.password}
                          onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                          placeholder="Password"
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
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
                        <option value="user">Standard User (Post only, no delete/undo)</option>
                        <option value="super_admin">Super Admin (Full Control)</option>
                      </select>

                      {newUser.role === 'user' && (
                        <div className="space-y-1.5 pt-1">
                          <p className="text-xs font-semibold text-slate-700">Posting Access:</p>
                          <div className="grid grid-cols-2 gap-1.5">
                            {allCategoryNames.map((perm) => {
                              const isRtgsPerm = perm === 'RTGS';
                              const checked = isRtgsPerm || newUser.permissions.includes(perm);
                              return (
                                <label
                                  key={perm}
                                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs cursor-pointer bg-slate-50"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={isRtgsPerm}
                                    onChange={() => toggleNewUserPermission(perm)}
                                  />
                                  <span className="truncate">{perm}{isRtgsPerm ? ' (Default)' : ''}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-xl bg-brandOrange text-white text-xs font-semibold"
                      >
                        Create User
                      </button>
                    </form>
                  </section>

                  <section className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Users & Access ({state.users.length})
                    </h3>
                    {state.users.map((u) => {
                      const isUserSuper = u.role === 'super_admin' || u.username === 'hussienh';
                      return (
                        <div
                          key={u.id}
                          className="rounded-xl border border-slate-200 p-3 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {u.username}{' '}
                                <span className="text-[11px] font-normal text-slate-500">
                                  ({u.fullName})
                                </span>
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {u.position} · {u.branchName}
                              </p>
                              <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                                <KeyRound className="w-3 h-3" /> Password: {u.password}
                              </p>
                            </div>
                            {!isUserSuper && (
                              <button
                                type="button"
                                onClick={() => deleteUser(u.id)}
                                className="p-1.5 text-rose-600 rounded-lg hover:bg-rose-50"
                                title="Remove user"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          {!isUserSuper ? (
                            <div className="space-y-2 pt-1 border-t border-slate-100">
                              <div className="grid grid-cols-2 gap-1.5">
                                {allCategoryNames.map((perm) => {
                                  const isRtgsPerm = perm === 'RTGS';
                                  const active = isRtgsPerm || (u.permissions || []).includes(perm);
                                  return (
                                    <button
                                      key={perm}
                                      type="button"
                                      disabled={isRtgsPerm}
                                      onClick={() => toggleExistingUserPermission(u.id, perm)}
                                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold border text-left ${
                                        active
                                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                          : 'bg-slate-50 border-slate-200 text-slate-500'
                                      } ${isRtgsPerm ? 'opacity-80 cursor-default' : ''}`}
                                    >
                                      {isRtgsPerm ? '✓ ' : active ? '✓ ' : '+ '}
                                      {perm}{isRtgsPerm ? ' (Default)' : ''}
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  defaultValue={u.password}
                                  id={`pwd-${u.id}`}
                                  className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                                  placeholder="New password"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const el = document.getElementById(`pwd-${u.id}`);
                                    if (el) updateExistingUserPassword(u.id, el.value);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  Set Pass <ChevronRight className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-[11px] font-semibold text-brandNavy">
                              Super Admin — Full Access (RTGS, Announcements, Commitments, Others & Moderation)
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </section>
                </>
              )}
            </div>
          )}

          {tab === 'dashboard' && (
            <div className="space-y-4">
              {!isSuperAdmin ? (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
                  <div className="flex items-center gap-2 font-semibold mb-1">
                    <Shield className="w-4 h-4" /> Super Admin Dashboard
                  </div>
                  <p className="text-xs">
                    The executive command dashboard and expired-item trace log are restricted to <strong>hussienh</strong>.
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl bg-gradient-to-r from-[#1C245C] to-[#2c3b8e] text-white p-4 space-y-1 shadow">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] uppercase tracking-wider text-orange-200 font-bold">
                        Command Center
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/15">
                        hussienh
                      </span>
                    </div>
                    <h2 className="text-base font-bold">Branch Communications Dashboard</h2>
                    <p className="text-xs text-blue-100">
                      Real-time RTGS volume, permanent user roster, category controls, and expired-item trace.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
                      <p className="text-[11px] font-semibold text-emerald-700">Incoming RTGS</p>
                      <p className="text-lg font-extrabold text-emerald-900 mt-0.5">
                        {dashboardMetrics.totalIncomingAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                      <p className="text-[11px] text-emerald-700">{dashboardMetrics.incomingCount} entries</p>
                    </div>
                    <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3">
                      <p className="text-[11px] font-semibold text-rose-700">Outgoing RTGS</p>
                      <p className="text-lg font-extrabold text-rose-900 mt-0.5">
                        {dashboardMetrics.totalOutgoingAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                      <p className="text-[11px] text-rose-700">{dashboardMetrics.outgoingCount} entries</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-3">
                      <p className="text-[11px] font-semibold text-slate-500">Announcements & Commitments</p>
                      <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                        {dashboardMetrics.announcementsCount + dashboardMetrics.commitmentsCount}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {dashboardMetrics.announcementsCount} ann · {dashboardMetrics.commitmentsCount} com
                      </p>
                    </div>
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3">
                      <p className="text-[11px] font-semibold text-amber-800">Expired / Traced Items</p>
                      <p className="text-lg font-extrabold text-amber-950 mt-0.5">
                        {dashboardMetrics.expiredCount}
                      </p>
                      <p className="text-[11px] text-amber-700">
                        {dashboardMetrics.activeUsersCount} users · {dashboardMetrics.openTopicsCount} open cats
                      </p>
                    </div>
                  </div>

                  <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">Quick Category Controls</h3>
                      <button
                        type="button"
                        onClick={() => setTab('admin')}
                        className="text-xs font-semibold text-brandNavy underline"
                      >
                        Manage Users
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {state.topics.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleTopicOpen(t.id)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                            t.isOpen
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-slate-100 border-slate-300 text-slate-600'
                          }`}
                        >
                          {t.title}: {t.isOpen ? 'Open' : 'Closed'}
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">
                        Expired Items Trace Log ({tracedExpiredPosts.length})
                      </h3>
                    </div>
                    <input
                      type="text"
                      value={dashSearch}
                      onChange={(e) => setDashSearch(e.target.value)}
                      placeholder="Trace by bank, amount, user, branch, or note..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {['all', ...allCategoryNames].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setDashFilter(cat)}
                          className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            dashFilter === cat
                              ? 'bg-brandNavy text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {cat === 'all' ? 'All Expired' : cat}
                        </button>
                      ))}
                    </div>
                    {tracedExpiredPosts.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        No expired items match this trace filter.
                      </p>
                    ) : (
                      <div className="space-y-2">{tracedExpiredPosts.map(renderPostCard)}</div>
                    )}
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
                    {currentUser.username}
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

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-600">
                  <span className="font-semibold">Assigned Posting Access: </span>
                  {isSuperAdmin
                    ? 'All Categories (Full Control)'
                    : (currentUser.permissions || []).join(', ') || 'None'}
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-brandNavy text-white text-sm font-semibold"
                >
                  Save My Profile
                </button>
              </form>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-sm font-semibold flex items-center justify-center gap-2"
              >
                <UserCheck className="w-4 h-4" /> Sign Out
              </button>
            </div>
          )}
        </main>

        {/* Bottom Navigation */}
        <nav
          className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-slate-200 px-1 py-2 grid ${
            isSuperAdmin ? 'grid-cols-7' : 'grid-cols-5'
          } gap-0.5 z-30`}
        >
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setTab('dashboard')}
              className={`flex flex-col items-center py-1 rounded-xl text-[9px] font-semibold ${
                tab === 'dashboard' ? 'text-brandOrange bg-orange-50' : 'text-slate-500'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 mb-0.5" />
              Dash
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('feed')}
            className={`flex flex-col items-center py-1 rounded-xl text-[10px] font-semibold ${
              tab === 'feed' ? 'text-brandNavy bg-blue-50' : 'text-slate-500'
            }`}
          >
            <Home className="w-4 h-4 mb-0.5" />
            Feed
          </button>
          <button
            type="button"
            onClick={() => setTab('incoming')}
            className={`flex flex-col items-center py-1 rounded-xl text-[10px] font-semibold ${
              tab === 'incoming' ? 'text-emerald-700 bg-emerald-50' : 'text-slate-500'
            }`}
          >
            <ArrowDownLeft className="w-4 h-4 mb-0.5" />
            Incoming
          </button>
          <button
            type="button"
            onClick={() => setTab('outgoing')}
            className={`flex flex-col items-center py-1 rounded-xl text-[10px] font-semibold ${
              tab === 'outgoing' ? 'text-red-700 bg-red-50' : 'text-slate-500'
            }`}
          >
            <ArrowUpRight className="w-4 h-4 mb-0.5" />
            Outgoing
          </button>
          <button
            type="button"
            onClick={() => setTab('compose')}
            className={`flex flex-col items-center py-1 rounded-xl text-[10px] font-semibold ${
              tab === 'compose' ? 'text-brandOrange bg-orange-50' : 'text-slate-500'
            }`}
          >
            <MessageSquarePlus className="w-4 h-4 mb-0.5" />
            Post
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setTab('admin')}
              className={`flex flex-col items-center py-1 rounded-xl text-[10px] font-semibold ${
                tab === 'admin' ? 'text-brandNavy bg-blue-50' : 'text-slate-500'
              }`}
            >
              <Shield className="w-4 h-4 mb-0.5" />
              Admin
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`flex flex-col items-center py-1 rounded-xl text-[10px] font-semibold ${
              tab === 'profile' ? 'text-brandNavy bg-blue-50' : 'text-slate-500'
            }`}
          >
            <Users className="w-4 h-4 mb-0.5" />
            Profile
          </button>
        </nav>
      </div>
    </div>
  );
}
