import { randomBytes, createHash } from 'node:crypto';
import { get, put, del, list } from '@vercel/blob';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';

const origin = 'https://shaddy.net';
const rpID = 'shaddy.net';
const random = () => randomBytes(16).toString('hex');
const hash = s => createHash('sha256').update(s).digest('hex');
const write = (path, value, opts = {}) => put(path, JSON.stringify(value), { access: 'private', addRandomSuffix: false, ...opts });
async function read(path) {
  const file = await get(path, { access: 'private', useCache: false });
  return file ? new Response(file.stream).json() : null;
}
const cookie = (key, value, seconds) => '__Host-' + key + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + seconds;
const token = (req, key) => req.headers.cookie?.split('; ').find(c => c.startsWith('__Host-' + key + '='))?.split('=')[1];

export function validDraft(d) {
  return d && typeof d.title === 'string' && d.title.length <= 150 && typeof d.code === 'string' && d.code.length > 0
    && Array.isArray(d.tex) && d.tex.length <= 12 && d.tex.every(v => typeof v === 'string' && /^[a-zA-Z0-9 -]{1,32}$/.test(v) && !['file','webcam'].includes(v))
    && d.layout && typeof d.layout === 'object' && !Array.isArray(d.layout)
    && Object.entries(d.layout).every(([k,v]) => k.includes('/') && Number.isFinite(v?.x) && Number.isFinite(v?.y))
    && Buffer.byteLength(JSON.stringify(d)) <= 128 * 1024;
}

export function readable(record, now = Date.now()) {
  return !!record && (record.expires === null || now < record.expires);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const fail = (status, error) => res.status(status).json({ error });
  try {
    if (req.method !== 'POST' || req.headers.origin !== origin || !req.headers['content-type']?.startsWith('application/json')) return fail(403, 'Use shaddy.net.');
    const { action, id, draft, response } = req.body ?? {};
    if (action === 'register' || action === 'login') {
      const nonce = Date.now() + '-' + random();
      const challenge = Buffer.from(hash(nonce), 'hex');
      const options = action === 'register'
        ? await generateRegistrationOptions({ challenge, rpID, rpName: 'Shaddy', userName: 'Artist ' + hash(nonce).slice(0,8),
          authenticatorSelection: { residentKey: 'required', userVerification: 'required' } })
        : await generateAuthenticationOptions({ challenge, rpID, userVerification: 'required' });
      res.setHeader('Set-Cookie', cookie(action, nonce, 300));
      return res.json(options);
    }
    if (action === 'signup' || action === 'signin') {
      const signup = action === 'signup';
      const key = signup ? 'register' : 'login';
      const nonce = token(req, key);
      const issued = Number(nonce?.split('-')[0]);
      if (!nonce || !(issued <= Date.now() && Date.now() - issued < 300000) || !response?.id) return fail(401, 'Please try signing in again.');
      const expectedChallenge = Buffer.from(hash(nonce), 'hex').toString('base64url');
      const verify = { expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, response, requireUserVerification: true };
      const account = 'keys/' + hash(response.id);
      let credential = signup ? null : await read(account);
      if (!signup && !credential) return fail(401, 'Passkey not found.');
      let result;
      try {
        result = signup ? await verifyRegistrationResponse(verify) : await verifyAuthenticationResponse({ ...verify,
          credential: { ...credential, publicKey: Buffer.from(credential.publicKey, 'base64') } });
      } catch { return fail(401, 'Passkey verification failed.'); }
      if (!result.verified) return fail(401, 'Passkey verification failed.');
      if (signup) {
        const c = result.registrationInfo.credential;
        if (c.id !== response.id) return fail(401, 'Invalid credential.');
        credential = { id: c.id, counter: c.counter, publicKey: Buffer.from(c.publicKey).toString('base64'), user: hash(nonce).slice(0,32) };
        await write(account, credential);
      } else if (result.authenticationInfo.newCounter > credential.counter) {
        await write(account, { ...credential, counter: result.authenticationInfo.newCounter }, { allowOverwrite: true });
      }
      const sid = random();
      await write('sessions/' + hash(sid), { user: credential.user, expires: Date.now() + 30 * 86400000 }, { ttlDays: 30 });
      res.setHeader('Set-Cookie', [cookie(key, '', 0), cookie('session', sid, 2592000)]);
      return res.json({ user: credential.user });
    }
    const sid = token(req, 'session');
    const session = sid && await read('sessions/' + hash(sid));
    const user = readable(session) ? session.user : null;
    if (action === 'session') return res.json({ user });
    if (action === 'logout') {
      if (sid) await del('sessions/' + hash(sid));
      res.setHeader('Set-Cookie', cookie('session', '', 0));
      return res.json({ user: null });
    }
    if (action === 'library') {
      const { blobs } = await list({ prefix: 'links/p-', limit: 12 });
      const items = await Promise.all(blobs.map(async b => {
        const record = await read(b.pathname);
        return record && { id: b.pathname.slice(6), title: record.draft.title, author: 'Artist ' + record.owner.slice(0,8) };
      }));
      return res.json(items.filter(Boolean));
    }
    if (id !== undefined && (typeof id !== 'string' || !/^(t-|p-\d{13}-)[a-f0-9]{32}$/.test(id))) return fail(400, 'Invalid link.');
    const record = id ? await read('links/' + id) : null;
    if (action === 'open') {
      if (!readable(record)) return fail(410, 'This link expired or was removed.');
      return res.json({ ...record.draft, owner: record.owner, expires: record.expires });
    }
    if (!['share','publish','remove'].includes(action)) return fail(400, 'Unknown action.');
    const temp = action === 'share';
    if (!temp && !user) return fail(401, 'Sign in to publish.');
    if (id && (temp || !record || record.owner !== user || record.expires !== null)) return fail(403, 'Only the author can change this shader.');
    if (action === 'remove') {
      if (!id) return fail(400, 'Missing shader.');
      await del('links/' + id);
      return res.json({});
    }
    if (!validDraft(draft)) return fail(400, 'Invalid shader or larger than 128 KB.');
    const link = id || (temp ? 't-' : 'p-' + (9999999999999 - Date.now()) + '-') + random();
    const expires = temp ? Date.now() + 7200000 : null;
    const { title, code, tex, layout } = draft;
    await write('links/' + link, { draft: { title, code, tex, layout }, owner: temp ? null : user, expires },
      temp ? { ttlDays: 1 } : { allowOverwrite: !!id });
    return res.json({ id: link, expires });
  } catch (err) {
    console.error('Shader storage', err.name, err.statusCode);
    return fail(503, 'Storage unavailable. Try again shortly.');
  }
}
