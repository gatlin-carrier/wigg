import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.56.1";

// Tells someone that they were followed or that their WIGG was liked.
//
// The browser only says what happened. This function checks that it did happen, that the
// signed-in caller did it, and writes the words itself. Nothing the caller types is sent.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SITE_URL = 'https://wigg.app';
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Supabase's new secret key when the project has one, otherwise the old service role key.
function serverKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    if (keys.default) return keys.default;
  } catch {
    // Fall back to the old key
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVER_KEY = serverKey();
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';

if (!SUPABASE_URL || !SERVER_KEY) {
  throw new Error('Missing SUPABASE_URL or a server key');
}

const supabase = createClient(SUPABASE_URL, SERVER_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

type Message = { title: string; body: string; path: string; email: boolean };

const reply = (status: number, content: unknown) =>
  new Response(JSON.stringify(content), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

// Names and titles are typed by people, so keep them short and on one line.
const tidy = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 80);

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function signedInUserId(req: Request): Promise<string | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  return error ? null : data.user?.id ?? null;
}

async function nameOf(userId: string): Promise<string> {
  const { data } = await supabase.from('profiles').select('username').eq('id', userId).maybeSingle();
  return tidy(data?.username ?? '') || 'Someone';
}

async function followMessage(callerId: string, targetId: string): Promise<Message | null> {
  const { data } = await supabase
    .from('user_follows')
    .select('id')
    .eq('follower_id', callerId)
    .eq('following_id', targetId)
    .maybeSingle();
  if (!data) return null;

  return {
    title: `${await nameOf(callerId)} is now following you`,
    body: 'Visit their profile to follow back or see their latest WIGGs.',
    path: `/profile/${callerId}`,
    email: true,
  };
}

async function likeMessage(callerId: string, targetId: string, pointId: string): Promise<Message | null> {
  const { data: like } = await supabase
    .from('wigg_point_likes')
    .select('id')
    .eq('point_id', pointId)
    .eq('user_id', callerId)
    .maybeSingle();
  if (!like) return null;

  const { data: point } = await supabase
    .from('wigg_points')
    .select('user_id, media_id')
    .eq('id', pointId)
    .maybeSingle();
  if (point?.user_id !== targetId) return null;

  const { data: media } = await supabase.from('media').select('title').eq('id', point.media_id).maybeSingle();
  const name = await nameOf(callerId);
  return {
    title: `${name} appreciated your WIGG`,
    body: media?.title ? `${name} liked your WIGG for ${tidy(media.title)}.` : `${name} liked one of your WIGG points.`,
    path: `/wigg/${pointId}`,
    email: false,
  };
}

async function sendEmail(userId: string, message: Message): Promise<Record<string, unknown>> {
  if (!RESEND_API_KEY) return { error: 'Email is not set up' };

  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error || !data?.user?.email) return { error: 'User email not found' };

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'WIGG Notifications <notify@wigg.app>',
      to: data.user.email,
      subject: message.title,
      html: `<p>${escapeHtml(message.body)}</p><p><a href="${SITE_URL}${message.path}">Open WIGG</a></p>`,
    }),
  });
  if (!response.ok) {
    console.error('[notifications-dispatch] Email send failed', response.status);
    return { error: 'Failed to send email' };
  }
  return { success: true };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });

  const callerId = await signedInUserId(req);
  if (!callerId) return reply(401, { error: 'Sign in first' });

  const payload = await req.json().catch(() => null);
  const targetId = String(payload?.userId ?? '').toLowerCase();
  // The app says what happened with the link it wants the notification to open
  const path = String(payload?.data?.url ?? '').toLowerCase();
  if (!new RegExp(`^${UUID}$`).test(targetId)) return reply(400, { error: 'userId is required' });
  if (targetId === callerId) return reply(400, { error: 'You can only notify someone else' });

  const likedPoint = path.match(new RegExp(`^/wigg/(${UUID})$`))?.[1];
  const message = path === `/profile/${callerId}`
    ? await followMessage(callerId, targetId)
    : likedPoint
      ? await likeMessage(callerId, targetId, likedPoint)
      : null;
  if (!message) return reply(403, { error: 'Nothing to notify them about' });

  // Following and unfollowing over and over shouldn't fill someone's inbox
  const { data: recent, error: recentError } = await supabase
    .from('notifications')
    .select('id')
    .eq('user_id', targetId)
    .eq('data->>actorId', callerId)
    .eq('data->>url', message.path)
    .gte('created_at', new Date(Date.now() - ONE_DAY_MS).toISOString())
    .limit(1);
  if (recentError) return reply(500, { error: 'Could not send the notification' });
  if (recent?.length) return reply(200, { skipped: 'Already notified today' });

  const { error } = await supabase.from('notifications').insert({
    user_id: targetId,
    type: 'in_app',
    title: message.title,
    body: message.body,
    data: { url: message.path, actorId: callerId },
  });
  if (error) {
    console.error('[notifications-dispatch] Failed to insert in-app notification', error);
    return reply(500, { error: 'Could not send the notification' });
  }

  const results: Record<string, unknown> = { in_app: { success: true }, push: { queued: true } };
  if (message.email) results.email = await sendEmail(targetId, message);
  return reply(200, results);
});
