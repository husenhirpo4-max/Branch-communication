import { supabase } from './supabase.js';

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

export async function loadUsersFromSupabase() {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('bf_users')
      .select('username,password,full_name,branch_name,contact,position,role,active')
      .eq('active', true);
    if (error || !Array.isArray(data) || data.length === 0) return null;
    return data.map((row) => ({
      username: row.username,
      password: row.password,
      fullName: row.full_name || row.username,
      branch: row.branch_name || 'Arsi Negele',
      contact: row.contact || '',
      position: row.position || 'Branch Staff',
      role: row.role || 'user',
      active: row.active !== false,
    }));
  } catch {
    return null;
  }
}

export async function upsertUserToSupabase(user) {
  if (!supabase) return { synced: false };
  try {
    const row = {
      username: user.username,
      password: user.password,
      full_name: user.fullName || user.username,
      branch_name: user.branch || 'Arsi Negele',
      contact: user.contact || '',
      position: user.position || 'Branch Staff',
      role: user.role || 'user',
      active: true,
    };
    const { error } = await supabase.from('bf_users').upsert(row, { onConflict: 'username' });
    return { synced: !error, error };
  } catch (error) {
    return { synced: false, error };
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
    return data.map((row) => {
      const snap = row.author_snapshot || {};
      const direction =
        row.bank_direction === 'Outgoing' || row.rtgs_type === 'Outgoing Rtgs'
          ? 'Outgoing'
          : 'Incoming';
      return {
        id: row.id,
        type: row.category || 'Announcements',
        rtgsDirection: row.category === 'Rtgs' ? direction : null,
        bankName: row.bank_name || '',
        amount: row.amount || '',
        author: row.author_username || 'hussienh',
        body: row.content || '',
        createdAt: row.inserted_at ? new Date(row.inserted_at).getTime() : Date.now(),
        expiresAt: row.expires_at ? new Date(row.expires_at).getTime() : Date.now() + 7 * 24 * 3600 * 1000,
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
    });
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
      author_snapshot: { viewers: post.viewers || [] },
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
        author_snapshot: { viewers: post.viewers || [] },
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
