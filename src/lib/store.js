import { supabase } from './supabase.js';

export { supabase };

export const KEYS = {
  users: 'bc_v30_users',
  posts: 'bc_v30_posts',
  logs: 'bc_v30_logs',
  session: 'bc_v30_session',
};

export function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function normalizePostRow(row = {}) {
  const snap = row.author_snapshot || {};
  const category = row.category || row.type || 'Announcements';
  const direction =
    row.bank_direction === 'Outgoing' || row.rtgs_type === 'Outgoing Rtgs'
      ? 'Outgoing'
      : 'Incoming';
  const tsSource = row.inserted_at || row.created_at;

  return {
    id: row.id,
    type: category,
    subject: row.subject || snap.subject || '',
    rtgsDirection: category === 'Rtgs' ? direction : null,
    bankName: row.bank_name || '',
    amount: row.amount || '',
    author: row.author_username || row.author || 'hussienh',
    body: row.content || row.body || '',
    createdAt: tsSource ? new Date(tsSource).getTime() : Date.now(),
    expiresAt: row.expires_at
      ? new Date(row.expires_at).getTime()
      : Date.now() + 7 * 24 * 3600 * 1000,
    reactions:
      row.reactions && typeof row.reactions === 'object'
        ? {
            like: Array.isArray(row.reactions.like) ? row.reactions.like : [],
            love: Array.isArray(row.reactions.love) ? row.reactions.love : [],
          }
        : { like: [], love: [] },
    replies: Array.isArray(row.replies) ? row.replies : [],
    viewers: Array.isArray(snap.viewers) ? snap.viewers : [],
  };
}

export async function loadUsersFromSupabase() {
  if (!supabase) return null;
  try {
    let data = null;
    let error = null;

    const primary = await supabase
      .from('bf_users')
      .select(
        'username,password,full_name,branch_name,contact,position,role,active,must_change_password'
      )
      .eq('active', true);

    if (primary.error) {
      const fallback = await supabase
        .from('bf_users')
        .select('username,password,full_name,branch_name,contact,position,role,active')
        .eq('active', true);
      data = fallback.data;
      error = fallback.error;
    } else {
      data = primary.data;
      error = primary.error;
    }

    if (error || !Array.isArray(data) || data.length === 0) return null;
    return data.map((row) => {
      const username = String(row.username || '').trim().toLowerCase();
      const role = row.role || 'user';
      const isAdmin = role === 'super_admin' || username === 'hussienh';
      return {
        username,
        password: String(row.password ?? '').trim(),
        fullName: row.full_name || username,
        branch: row.branch_name || 'Arsi Negele',
        contact: row.contact || '',
        position: row.position || 'Branch Staff',
        role,
        active: row.active !== false,
        mustChangePassword: isAdmin ? false : Boolean(row.must_change_password),
      };
    });
  } catch {
    return null;
  }
}

export async function upsertUserToSupabase(user) {
  if (!supabase) {
    return { synced: false, data: null, error: new Error('Supabase client not initialized') };
  }

  const username = String(user?.username || '').trim().toLowerCase();
  if (!username) {
    return { synced: false, data: null, error: new Error('Username is required') };
  }

  const role = user.role === 'super_admin' ? 'super_admin' : 'user';
  const isAdmin = role === 'super_admin' || username === 'hussienh';
  const rawMustChange = user.mustChangePassword ?? user.must_change_password;
  const mustChangePassword = isAdmin ? false : Boolean(rawMustChange);
  const active = user.active !== false;

  const baseRow = {
    username,
    password: String(user.password ?? '').trim(),
    full_name: (user.fullName ?? user.full_name ?? username).trim() || username,
    branch_name: (user.branch ?? user.branch_name ?? 'Arsi Negele').trim() || 'Arsi Negele',
    contact: String(user.contact ?? '').trim(),
    position: (user.position ?? 'Branch Staff').trim() || 'Branch Staff',
    role,
    active,
  };

  try {
    const primary = await supabase
      .from('bf_users')
      .upsert(
        { ...baseRow, must_change_password: mustChangePassword },
        { onConflict: 'username' }
      )
      .select();

    if (!primary.error) {
      return { synced: true, data: primary.data, error: null };
    }

    // Fallback if the `must_change_password` column has not been added to `bf_users` yet
    const retry = await supabase
      .from('bf_users')
      .upsert(baseRow, { onConflict: 'username' })
      .select();

    if (retry.error) {
      console.error('upsertUserToSupabase failed:', retry.error);
      return { synced: false, data: null, error: retry.error };
    }
    return { synced: true, data: retry.data, error: null };
  } catch (error) {
    console.error('upsertUserToSupabase threw:', error);
    return { synced: false, data: null, error };
  }
}

export async function loadPostsFromSupabase() {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('bf_posts')
      .select('*')
      .order('inserted_at', { ascending: false })
      .limit(150);
    if (error || !Array.isArray(data)) return null;
    return data.map(normalizePostRow);
  } catch {
    return null;
  }
}

export async function insertPostToSupabase(post) {
  if (!supabase) return { synced: false };
  try {
    const payload = {
      category: post.type,
      rtgs_type: post.type === 'Rtgs' ? `${post.rtgsDirection || 'Incoming'} Rtgs` : '',
      bank_direction: post.type === 'Rtgs' ? post.rtgsDirection || 'Incoming' : '',
      bank_name: post.bankName || '',
      amount: post.amount || '',
      content: post.body || '',
      author_username: post.author || 'hussienh',
      author_snapshot: {
        viewers: post.viewers || [],
        subject: post.subject || '',
      },
      expires_at: post.expiresAt ? new Date(post.expiresAt).toISOString() : null,
      reactions: post.reactions || { like: [], love: [] },
      replies: post.replies || [],
      created_at: new Date(post.createdAt || Date.now()).toISOString(),
    };
    const { data, error } = await supabase.from('bf_posts').insert(payload).select('*').single();
    return { synced: !error, data, error };
  } catch (error) {
    return { synced: false, error };
  }
}

export async function updatePostInSupabase(post) {
  if (!supabase || !post?.id) return { synced: false };
  try {
    const { error } = await supabase
      .from('bf_posts')
      .update({
        content: post.body,
        reactions: post.reactions || { like: [], love: [] },
        replies: post.replies || [],
        author_snapshot: {
          viewers: post.viewers || [],
          subject: post.subject || '',
        },
      })
      .eq('id', post.id);
    return { synced: !error, error };
  } catch (error) {
    return { synced: false, error };
  }
}

export async function deletePostFromSupabase(postId) {
  if (!supabase || !postId) return { synced: false };
  try {
    const { error } = await supabase.from('bf_posts').delete().eq('id', postId);
    return { synced: !error, error };
  } catch (error) {
    return { synced: false, error };
  }
}
