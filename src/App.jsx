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

const STORAGE_KEY = 'branchfeed_v3_state';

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
  { name: "Zemen Bank S.C.", logo: "/banks/zemen-bank.png" }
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
  const dims = size === 'sm' ? 'w-20 h-20' : 'w-28 h-28';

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
        className={`${dims} shrink-0 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-[11px] font-extrabold text-brandNavy tracking-tight`}
        title={bankName}
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      className={`${dims} shrink-0 rounded-xl border border-slate-200 bg-white p-1.5 flex items-center justify-center overflow-hidden shadow-xs`}
      title={bankName}
    >
      <img
        src={src}
        alt={`${bankName} logo`}
        className="w-full h-full object-contain"
        onError={() => setIdx((prev) => prev + 1)}
      />
    </div>
  );
}

const INITIAL_USERS = [
  {
    id: 'u-super-1',
    fullName: 'Hussien Hirpo',
    branchName: 'Arsi Negele Branch',
    contact: '+251 960889933',
    position: 'Branch Manager',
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
    authorId: 'u-super-1',
    authorSnapshot: {
      fullName: 'Hussien Hirpo',
      branchName: 'Arsi Negele Branch',
      contact: '+251 960889933',
      position: 'Branch Manager',
    },
    pinned: true,
    createdAt: '20:38',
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
  const [tab, setTab] = useState('feed');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [toast, setToast] = useState('');

  // Compose state
  const [whatCategory, setWhatCategory] = useState('RTGS');
  const [rtgsType, setRtgsType] = useState('Incoming Rtgs');
  const [bankDirection, setBankDirection] = useState('From Bank');
  const [selectedBank, setSelectedBank] = useState('Dashen Bank S.C.');
  const [rtgsAmount, setRtgsAmount] = useState('');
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
    if (rtgsType === 'Incoming Rtgs') {
      setBankDirection('From Bank');
    } else if (rtgsType === 'Outgoing Rtgs') {
      setBankDirection('To Bank');
    }
  }, [rtgsType]);

  const isSuperAdmin = currentUser?.role === 'super_admin';

  const openCategories = useMemo(() => {
    const openTitles = state.topics.filter((t) => t.isOpen).map((t) => t.title);
    const defaults = ['RTGS', 'Announcements', 'Commitments', 'Others'];
    return openTitles.length ? openTitles : defaults;
  }, [state.topics]);

  useEffect(() => {
    if (!openCategories.includes(whatCategory) && openCategories.length > 0) {
      setWhatCategory(openCategories[0]);
    }
  }, [openCategories, whatCategory]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  }

  function handleCreatePost(e) {
    e.preventDefault();
    if (!openCategories.includes(whatCategory)) {
      return notify('Selected category is currently closed by Super Admin.');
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
      amount: whatCategory === 'RTGS' ? rtgsAmount.trim() : '',
      content: composeText.trim(),
      authorId: currentUser.id,
      authorSnapshot: {
        fullName: currentUser.fullName,
        branchName: currentUser.branchName,
        contact: currentUser.contact,
        position: currentUser.position,
      },
      pinned: false,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setState((prev) => ({ ...prev, posts: [post, ...prev.posts] }));
    setRtgsAmount('');
    setComposeText('');
    setSelectedCategory('all');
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
    setWhatCategory(title);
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
    }));
    notify('Topic removed.');
  }

  function handleAddUser(e) {
    e.preventDefault();
    if (!isSuperAdmin) return notify('Only Super Admin can add users.');
    if (
      !newUser.fullName.trim() ||
      !newUser.branchName.trim() ||
      !newUser.contact.trim() ||
      !newUser.position.trim()
    ) {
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

  const filterCategories = useMemo(() => {
    const names = new Set(['RTGS', 'Announcements', 'Commitments', 'Others']);
    state.topics.forEach((t) => names.add(t.title));
    return Array.from(names);
  }, [state.topics]);

  const visiblePosts = useMemo(() => {
    const filtered =
      selectedCategory === 'all'
        ? state.posts
        : state.posts.filter((p) => p.category === selectedCategory);
    return [...filtered].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [state.posts, selectedCategory]);

  const isRtgsActive = whatCategory === 'RTGS';
  const showBankFields = isRtgsActive && (rtgsType === 'Incoming Rtgs' || rtgsType === 'Outgoing Rtgs');
  const bankLabelPrefix = bankDirection === 'To Bank' ? 'To' : 'From';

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
                {filterCategories.map((cat) => (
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
                    const isRtgsPost = post.category === 'RTGS' && post.rtgsType;
                    const isIncoming = post.rtgsType === 'Incoming Rtgs';
                    const rtgsColorClass = isIncoming
                      ? 'text-emerald-600 font-bold'
                      : 'text-red-600 font-bold';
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
                                <span className="font-semibold">Branch:</span> {post.authorSnapshot.branchName}
                              </p>
                              <p>
                                <span className="font-semibold">Contact:</span> {post.authorSnapshot.contact}
                              </p>
                              <p>
                                <span className="font-semibold">Manager:</span> {post.authorSnapshot.fullName}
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
                                <span className="font-semibold">Branch:</span> {post.authorSnapshot.branchName}
                              </p>
                              <p>
                                <span className="font-semibold">Contact:</span> {post.authorSnapshot.contact}
                              </p>
                              <p>
                                <span className="font-semibold">Manager:</span> {post.authorSnapshot.fullName}
                              </p>
                            </div>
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
                  Select what you are posting and share your update with the branch channel.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">What?</label>
                <select
                  value={whatCategory}
                  onChange={(e) => setWhatCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brandNavy"
                >
                  {openCategories.map((cat) => (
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
                          onChange={(e) => setRtgsAmount(e.target.value)}
                          placeholder="e.g., 1,500,000.00"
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
                            <span className="font-semibold">Amount:</span> {rtgsAmount || '—'}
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

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  {isRtgsActive ? 'Additional Note (Optional)' : 'Your Post'}
                </label>
                <textarea
                  rows={isRtgsActive ? 2 : 5}
                  value={composeText}
                  onChange={(e) => setComposeText(e.target.value)}
                  placeholder={
                    isRtgsActive
                      ? 'Optional reference or remark...'
                      : `Write your ${whatCategory.toLowerCase()} update...`
                  }
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-brandNavy"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-brandOrange text-white font-semibold text-sm shadow active:scale-[0.99] transition"
              >
                Post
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
                    Standard users can view posts, post inside prepared categories, and edit their own profile.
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
                            <button
                              type="button"
                              onClick={() => deleteTopic(t.id)}
                              className="p-1 text-rose-600"
                              title="Delete category"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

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
