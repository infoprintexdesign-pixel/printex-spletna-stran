// Printex Design – pošiljanje povpraševanja s pravimi priponkami (brez zunanjih knjižnic).
// Stran pošlje obrazec (FormData) na /api/povprasevanje, ta funkcija pa ga po e-pošti
// (SMTP nabiralnika info@printexdesign.si) pošlje naprej z vsemi datotekami kot priponkami.
//
// Nastavitve (Netlify → Project configuration → Environment variables):
//   SMTP_HOST  strežnik za odhodno pošto (npr. mail.printexdesign.si)
//   SMTP_PORT  465 (SSL) ali 587 (STARTTLS); privzeto 465
//   SMTP_SECURE neobvezno: true = SSL od začetka (privzeto pri 465), false = STARTTLS
//   SMTP_USER  uporabniško ime (običajno info@printexdesign.si)
//   SMTP_PASS  geslo nabiralnika
//   MAIL_TO    kam gredo povpraševanja (lahko več, ločeno z vejico); privzeto info.printexdesign@gmail.com
//   MAIL_FROM  pošiljatelj; privzeto SMTP_USER
import net from 'node:net';
import tls from 'node:tls';

export const config = { path: '/api/povprasevanje' };

const MAX_TOTAL = 5.5 * 1024 * 1024; // varnostna meja (Netlify sprejme do ~6 MB na zahtevek)
const MAX_FILES = 15;

const env = (k, d = '') => {
  try { if (globalThis.Netlify && Netlify.env) { const v = Netlify.env.get(k); if (v) return v; } } catch (e) {}
  return process.env[k] || d;
};

const json = (status, obj) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

export default async (req) => {
  if (req.method !== 'POST') return json(405, { ok: false, error: 'method' });
  const cfg = {
    host: env('SMTP_HOST'), port: parseInt(env('SMTP_PORT', '465'), 10) || 465,
    user: env('SMTP_USER'), pass: env('SMTP_PASS')
  };
  cfg.secure = /^(1|true|da|ssl)$/i.test(env('SMTP_SECURE', cfg.port === 465 ? 'true' : 'false'));
  if (!cfg.host || !cfg.user || !cfg.pass) return json(503, { ok: false, error: 'not-configured' });
  const to = env('MAIL_TO', 'info.printexdesign@gmail.com').split(',').map(s => s.trim()).filter(Boolean);
  const from = env('MAIL_FROM', cfg.user);

  let fd;
  try { fd = await req.formData(); } catch (e) { return json(400, { ok: false, error: 'form' }); }
  // past za robote
  if (String(fd.get('botcheck') || '') === 'true' || String(fd.get('bot-field') || '')) return json(200, { ok: true });

  const clean = (v, n) => String(v || '').replace(/\r/g, '').slice(0, n);
  const ime = clean(fd.get('ime'), 200).replace(/\n/g, ' ').trim();
  const email = clean(fd.get('email'), 200).replace(/\s/g, '');
  const sporocilo = clean(fd.get('sporocilo'), 20000);
  if (!ime || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) return json(400, { ok: false, error: 'fields' });

  const files = [];
  let total = 0;
  for (const [field, val] of fd.entries()) {
    if (typeof val === 'string' || !val || !val.size) continue;
    if (files.length >= MAX_FILES) break;
    total += val.size;
    if (total > MAX_TOTAL) return json(413, { ok: false, error: 'too-large' });
    files.push({ field, name: val.name || field, type: val.type || guessType(val.name), data: Buffer.from(await val.arrayBuffer()) });
  }

  const subject = 'Novo povpraševanje – ' + ime;
  let text = 'Novo povpraševanje s spletne strani printexdesign.si\n\n'
    + 'Ime: ' + ime + '\n'
    + 'E-pošta: ' + email + '\n\n'
    + (sporocilo || '(brez opisa)') + '\n';
  if (files.length) text += '\nPriponke (' + files.length + '): ' + files.map(f => f.name).join(', ') + '\n';
  text += '\n— Odgovor na to sporočilo gre naravnost stranki (' + email + ').\n';

  const mime = buildMime({ from, to, replyTo: email, subject, text, files });
  try {
    await smtpSend(cfg, from, to, mime);
  } catch (e) {
    console.error('SMTP napaka:', e && e.message);
    // kratek opis napake (brez gesla) – pomaga pri nastavitvi
    return json(502, { ok: false, error: 'smtp', detail: String(e && e.message || e).slice(0, 200) });
  }
  return json(200, { ok: true, files: files.length });
};

/* ---------- MIME ---------- */
function guessType(n) {
  const ext = String(n || '').toLowerCase().split('.').pop();
  return ({ pdf: 'application/pdf', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
    heic: 'image/heic', tif: 'image/tiff', tiff: 'image/tiff', ai: 'application/postscript', eps: 'application/postscript' })[ext] || 'application/octet-stream';
}
const b64lines = (buf) => buf.toString('base64').replace(/.{1,76}/g, '$&\r\n');
const encWord = (s) => /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + Buffer.from(s, 'utf8').toString('base64') + '?=';

function buildMime({ from, to, replyTo, subject, text, files }) {
  const b = 'pxb_' + Date.now().toString(36) + Math.random().toString(36).slice(2);
  const domain = String(from).split('@')[1] || 'printexdesign.si';
  const h = [
    'From: ' + encWord('Printex Design – spletna stran') + ' <' + from + '>',
    'To: ' + to.join(', '),
    'Reply-To: <' + replyTo + '>',
    'Subject: ' + encWord(subject),
    'Date: ' + new Date().toUTCString().replace('GMT', '+0000'),
    'Message-ID: <' + Date.now() + '.' + Math.random().toString(36).slice(2) + '@' + domain + '>',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="' + b + '"'
  ].join('\r\n');
  let out = h + '\r\n\r\n'
    + '--' + b + '\r\n'
    + 'Content-Type: text/plain; charset=UTF-8\r\n'
    + 'Content-Transfer-Encoding: base64\r\n\r\n'
    + b64lines(Buffer.from(text, 'utf8'));
  for (const f of files) {
    const ascii = /^[\x20-\x7e]*$/.test(f.name) && !/["\\]/.test(f.name);
    const star = encodeURIComponent(f.name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
    const nameParam = ascii ? 'name="' + f.name + '"' : 'name="' + encWord(f.name) + '"';
    const fileParam = ascii ? 'filename="' + f.name + '"' : 'filename*=UTF-8\'\'' + star;
    out += '--' + b + '\r\n'
      + 'Content-Type: ' + String(f.type).replace(/[\r\n";]/g, '') + '; ' + nameParam + '\r\n'
      + 'Content-Disposition: attachment; ' + fileParam + '\r\n'
      + 'Content-Transfer-Encoding: base64\r\n\r\n'
      + b64lines(f.data);
  }
  return out + '--' + b + '--\r\n';
}

/* ---------- SMTP (465 SSL ali 587 STARTTLS) ---------- */
function smtpSend(cfg, from, to, data) {
  return new Promise((resolve, reject) => {
    let sock, buf = '', waiter = null, finished = false;
    const timer = setTimeout(() => fail(new Error('timeout')), 20000);
    const fail = (e) => { if (finished) return; finished = true; clearTimeout(timer); try { sock && sock.destroy(); } catch (x) {} reject(e); };
    const onData = (d) => {
      buf += d.toString('utf8');
      // celoten odgovor: zadnja vrstica oblike "250 ..." (brez pomišljaja)
      const m = buf.match(/(?:^|\r\n)(\d{3}) [^\r\n]*\r\n$/);
      if (m && waiter) { const all = buf; buf = ''; const w = waiter; waiter = null; w(parseInt(m[1], 10), all); }
    };
    const attach = (s) => { sock = s; s.on('data', onData); s.on('error', fail); s.on('close', () => { if (!finished) fail(new Error('closed')); }); };
    const read = () => new Promise((res) => { waiter = (code, txt) => res({ code, txt }); });
    const cmd = async (line, ok) => {
      const p = read(); sock.write(line + '\r\n'); const r = await p;
      if (!ok.includes(r.code)) throw new Error('SMTP ' + line.split(' ')[0] + ' → ' + r.txt.trim().slice(0, 200));
      return r;
    };
    const run = async () => {
      let r = await read();
      if (r.code !== 220) throw new Error('greeting ' + r.txt);
      r = await cmd('EHLO printexdesign.si', [250]);
      if (!cfg.secure) {
        if (!/STARTTLS/i.test(r.txt)) throw new Error('no STARTTLS');
        await cmd('STARTTLS', [220]);
        await new Promise((res, rej) => {
          const plain = sock; plain.removeAllListeners('data'); plain.removeAllListeners('close');
          const t = tls.connect({ socket: plain, servername: cfg.host }, res);
          t.on('error', rej); attach(t);
        });
        r = await cmd('EHLO printexdesign.si', [250]);
      }
      if (/AUTH[ =][^\r\n]*PLAIN/i.test(r.txt)) {
        await cmd('AUTH PLAIN ' + Buffer.from('\u0000' + cfg.user + '\u0000' + cfg.pass, 'utf8').toString('base64'), [235]);
      } else {
        await cmd('AUTH LOGIN', [334]);
        await cmd(Buffer.from(cfg.user, 'utf8').toString('base64'), [334]);
        await cmd(Buffer.from(cfg.pass, 'utf8').toString('base64'), [235]);
      }
      await cmd('MAIL FROM:<' + from + '>', [250]);
      for (const t of to) await cmd('RCPT TO:<' + t + '>', [250, 251]);
      await cmd('DATA', [354]);
      const body = data.replace(/\r?\n/g, '\r\n').replace(/(^|\r\n)\./g, '$1..');
      const p = read(); sock.write(body + (body.endsWith('\r\n') ? '' : '\r\n') + '.\r\n'); const rr = await p;
      if (rr.code !== 250) throw new Error('DATA → ' + rr.txt.trim().slice(0, 200));
      try { sock.write('QUIT\r\n'); } catch (e) {}
      finished = true; clearTimeout(timer); try { sock.end(); } catch (e) {}
      resolve();
    };
    const s = cfg.secure
      ? tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host })
      : net.connect({ host: cfg.host, port: cfg.port });
    attach(s);
    run().catch(fail);
  });
}

// za lokalni preizkus
export const _test = { buildMime, smtpSend };
