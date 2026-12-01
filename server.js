'use strict';
/* NCP/MIS – Nyamirambo Catholic Parish Management Information System
   Seriveri idakeneye ibindi (Node.js 14+). Amakuru abikwa muri data/db.json
   Ijambobanga rihindurwamo hash (scrypt). Uburenganzira bugenzurwa hano muri seriveri. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const DEMO = process.argv.includes('--demo'), RESET = process.argv.includes('--reset-admin');
const PORT = +process.env.PORT || 3000, DIR = __dirname, DDIR = path.join(DIR, 'data');
const DBF = path.join(DDIR, DEMO ? 'demo-db.json' : 'db.json');
fs.mkdirSync(DDIR, { recursive: true });

const S_OK = 'Yemejwe', S_SUB = 'Yoherejwe', S_PEN = 'Ategereje', S_REJ = 'Yanzwe', S_COR = 'Asabwa gukosora', S_DEA = 'Yahagaritswe';
const EDU = ['Ntiyize', 'Amashuri abanza', 'Amashuri yisumbuye', 'Amashuri y’imyuga', 'A1', 'A0', 'Master’s degree', 'Doctorate (PhD)', 'Ibindi'];
const OCC = ['Umukozi wa Leta', 'Umukozi ukorera abikorera', 'Uwikorera / Umunyemari', 'Udafite akazi gahoraho', 'Ibindi'];
const HHC = ['Urugo rw’abahawe isakaramentu ry’ugushyingirwa', 'Urugo rw’ababana batarahawe isakaramentu ryo gushyingirwa', 'Urugo rw’umupfakazi', 'Urugo rw’ingararagu', 'Urugo rw’uwatandukanye n’uwo bashyingiranwe'];
const GRP = ['Légion de Marie', 'Choeur', 'Jeunesse Ouvrière Catholique', 'Caritas', 'Abakurikiye Yezu'], RSP = ['Catechist', 'Lector', 'Choir leader', 'Sacristan', 'Ushers'];
const DR = ['Kwitaba Imana', 'Kwimuka', 'Guhindura idini', 'Nta mpamvu izwi'], SACK = ['bap', 'fc', 'conf', 'mar'];
const APPR = { clerk: 'admin', treasurer: 'admin', central: 'admin', imp: 'central', umur: 'imp', head: 'umur' };
const LOCLV = { clerk: 0, treasurer: 0, central: 1, imp: 2, umur: 3, head: 3 };
const MS = ['Ingaragu', 'Arubatse', 'Umupfakazi', 'Yatandukanye'];
const RANK = { admin: 0, clerk: 1, treasurer: 1, central: 1, imp: 2, umur: 3, head: 4 };
const pad = n => String(n).padStart(2, '0');
const inS = (id, sc) => id === sc || id.startsWith(sc + '/');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const okDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(new Date(d)) && d >= '1900-01-01' && d <= today();
const t = (v, n = 80) => String(v == null ? '' : v).trim().slice(0, n);
const E = (c, m) => { const e = new Error(m); e.c = c; return e; };
const newPw = () => String(crypto.randomInt(10000, 100000));
const mkHash = (pw, salt = crypto.randomBytes(16).toString('hex')) => ({ salt, hash: crypto.scryptSync(pw, salt, 32).toString('hex') });
const checkPw = (u, pw) => { const h = crypto.scryptSync(String(pw), u.salt, 32), g = Buffer.from(u.hash, 'hex'); return h.length === g.length && crypto.timingSafeEqual(h, g); };

let DB, lastBak = 0;
function save() {
  if (fs.existsSync(DBF) && Date.now() - lastBak > 600000) { try { fs.copyFileSync(DBF, DBF + '.bak'); lastBak = Date.now(); } catch (e) {} }
  const tmp = DBF + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(DB)); fs.renameSync(tmp, DBF);
}
function aud(u, a) { DB.AUD.unshift({ t: new Date().toISOString().slice(0, 16).replace('T', ' '), w: u ? u.name : 'Sisitemu', a }); if (DB.AUD.length > 500) DB.AUD.length = 500; }
function uname(c, f) {
  const b = (c + f).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '') || 'umukoresha';
  let u = b, n = 0; while (DB.USERS.some(x => x.u === u)) u = b + (++n); return u;
}
function nextId(par) {
  const d = par.split('/').length + 1; let m = 0;
  for (const x of DB.ST.map(s => s.id).concat(DB.HH.map(h => h.id))) if (x.startsWith(par + '/') && x.split('/').length === d) m = Math.max(m, +x.split('/')[d - 1]);
  return par + '/' + pad(m + 1);
}
function newP(o) {
  const p = Object.assign({ id: 'P-' + String(++DB.PID).padStart(4, '0'), cn: '', fn: '', dob: '', g: 'Gabo', hh: '', rel: 'Member', ms: '', done: false, edu: EDU[0], occ: OCC[3], dis: false, tel: '', grp: [], rsp: [], sac: { bap: null, fc: null, conf: null, mar: null }, st: S_OK, cm: 0, pay: [] }, o);
  DB.P.push(p); return p;
}

/* ---------- gutangira / amakuru y’igerageza ---------- */
function seedDemo() {
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const CN = ['Jean', 'Marie', 'Pierre', 'Claudine', 'Emmanuel', 'Immaculée', 'Joseph', 'Vestine', 'Anastase', 'Béatrice', 'Eric', 'Alphonsine'], FN = ['Niyonzima', 'Uwimana', 'Habimana', 'Mukamana', 'Nsengiyumva', 'Ingabire', 'Ndayisaba', 'Uwase'];
  const NM = ['Yozefu', 'Mariya', 'Petero', 'Paulo', 'Fransisko', 'Anna', 'Yohani', 'Mikayeli', 'Antoni', 'Tereza', 'Lawurenti', 'Monika', 'Benedigito', 'Agata'], PA = ['Nyamirambo', 'Kimisagara', 'Sainte Famille', 'Rugunga'];
  const sac = (Y, a, pr) => rnd() < pr && Y + a <= 2025 ? { d: (Y + a) + '-0' + (1 + Math.floor(rnd() * 8)) + '-1' + Math.floor(rnd() * 9), p: pick(PA) } : null;
  const mk = (hh, rel, age, g, fam) => { const Y = 2026 - age, cm = pick([5000, 10000, 20000, 30000]), r = rnd();
    newP({ cn: pick(CN), fn: fam, dob: Y + '-0' + (1 + Math.floor(rnd() * 8)) + '-1' + Math.floor(rnd() * 9), g, hh, rel, edu: age < 7 ? EDU[0] : pick(EDU.slice(0, 8)), occ: age < 18 ? OCC[3] : pick(OCC.slice(0, 4)), dis: rnd() < .05, tel: age > 17 ? '07' + Math.floor(20000000 + rnd() * 79999999) : '', grp: rnd() < .4 ? [pick(GRP)] : [], rsp: rnd() < .2 ? [pick(RSP)] : [], ms: rel === 'Child' ? 'Ingaragu' : 'Arubatse', done: true, sac: { bap: sac(Y, 0, .95), fc: sac(Y, 9, .8), conf: sac(Y, 15, .6), mar: rel === 'Child' ? null : sac(Y, 24, .55) }, cm, pay: r < .3 ? [] : [{ a: r < .6 ? cm / 2 : cm, d: '2025-0' + (1 + Math.floor(rnd() * 8)) + '-15', ref: 'MoMo-' + Math.floor(1000 + rnd() * 8999) }] }); };
  const addHH = id => { const fam = pick(FN), sp = rnd() < .8; mk(id, 'Head', 30 + Math.floor(rnd() * 35), rnd() < .5 ? 'Gabo' : 'Gore', fam); if (sp) mk(id, 'Spouse', 28 + Math.floor(rnd() * 35), DB.P[DB.P.length - 1].g === 'Gabo' ? 'Gore' : 'Gabo', fam); for (let k = Math.floor(rnd() * 3) + 1; k > 0; k--) mk(id, 'Child', 2 + Math.floor(rnd() * 22), rnd() < .5 ? 'Gabo' : 'Gore', fam); DB.HH.push({ id, cat: sp ? HHC[rnd() < .7 ? 0 : 1] : HHC[2], head: DB.P.find(p => p.hh === id && p.rel === 'Head').id }); };
  let ni = 0;
  for (let c = 1; c <= 2; c++) { const ci = '1/' + pad(c); DB.ST.push({ id: ci, name: 'Central ' + NM[ni++], lvl: 1 });
    for (let i = 1; i <= 2; i++) { const ii = ci + '/' + pad(i); DB.ST.push({ id: ii, name: 'Impuzamiryango ' + NM[ni++], lvl: 2 });
      for (let u = 1; u <= 2; u++) { const ui = ii + '/' + pad(u); DB.ST.push({ id: ui, name: 'Umuryango ' + NM[ni++], lvl: 3 }); for (let h = 1; h <= 2; h++) addHH(ui + '/' + pad(h)); } } }
  DB.P.find(p => p.id === DB.HH[0].head).done = false; DB.P[4].st = S_SUB; DB.P[9].st = S_SUB;
  const hd = DB.P.find(p => p.id === DB.HH[0].head), h5 = mkHash('12345');
  [['umukarani', 'clerk', '1', 'Umukarani'], ['umucungamutungo', 'treasurer', '1', 'Umucungamutungo'], ['centralleader', 'central', '1/01', 'Umuyobozi wa Santarali'], ['impleader', 'imp', '1/01/01', 'Umuyobozi w’Impuzamiryango'], ['umuryangoleader', 'umur', '1/01/01/01', 'Umuyobozi w’Umuryango'], ['head', 'head', '1/01/01/01/01', hd.cn + ' ' + hd.fn]]
    .forEach(x => DB.USERS.push(Object.assign({ u: x[0], role: x[1], name: x[3], scope: x[2], on: true, mustChange: false }, mkHash('12345'))));
  [['Claudine', 'Mukamana', 'central', '1/02'], ['Eric', 'Habimana', 'clerk', '1'], ['Théogène', 'Uwase', 'imp', '1/01/02'], ['Vestine', 'Ingabire', 'umur', '1/01/01/02'], ['Anastase', 'Nsengiyumva', 'head', '1/01/01/01']]
    .forEach(a => DB.APP.push({ id: 'A' + (++DB.AID), cn: a[0], fn: a[1], role: a[2], loc: a[3], status: S_PEN, cat: 0, tel: '0788000000', dob: '1985-05-10', g: 'Gabo' }));
}
function init() {
  if (fs.existsSync(DBF)) { DB = JSON.parse(fs.readFileSync(DBF, 'utf8')); }
  else {
    DB = { ST: [{ id: '1', name: 'Nyamirambo Catholic Parish', lvl: 0 }], P: [], HH: [], APP: [], USERS: [], AUD: [], PID: 0, AID: 0, LISTS: { rsp: RSP.slice() } };
    if (DEMO) { seedDemo(); DB.USERS.unshift(Object.assign({ u: 'admin', role: 'admin', name: 'Umuyobozi mukuru', scope: '1', on: true, mustChange: false }, mkHash('12345'))); console.log('\n  DEMO: konti zose zifite ijambobanga 12345 (admin, umukarani, umucungamutungo, centralleader, impleader, umuryangoleader, head)\n'); }
    else { const pw = newPw(); DB.USERS.push(Object.assign({ u: 'admin', role: 'admin', name: 'Umuyobozi mukuru', scope: '1', on: true, mustChange: true }, mkHash(pw))); console.log('\n  KONTI Y’UMUYOBOZI MUKURU YAREMWE\n  Izina: admin   Ijambobanga rya mbere: ' + pw + '\n  (uzasabwa kurihindura winjiye bwa mbere)\n'); }
    save();
  }
  for (const k of ['AUD', 'APP', 'USERS', 'P', 'HH', 'ST']) DB[k] = DB[k] || []; DB.LISTS = DB.LISTS || {}; if (!Array.isArray(DB.LISTS.rsp)) DB.LISTS.rsp = RSP.slice(); delete DB.LISTS.grp; if (!DB.GROUPS) { DB.GROUPS = GRP.map((n, i) => ({ id: 'G' + (i + 1), name: n })); DB.GID = DB.GROUPS.length; save(); }
  DB.PID = DB.PID || 0; DB.P.forEach(p => { if (p.ms === undefined) p.ms = ''; }); DB.AID = DB.AID || 0;
}
init();
if (RESET) {
  let a = DB.USERS.find(u => u.role === 'admin'); const pw = newPw();
  if (!a) { a = { u: 'admin', role: 'admin', name: 'Umuyobozi mukuru', scope: '1', on: true }; DB.USERS.push(a); }
  Object.assign(a, mkHash(pw), { mustChange: true, on: true }); aud(null, 'Ijambobanga ry’umuyobozi mukuru ryasubijwe'); save();
  console.log('\n  Izina: ' + a.u + '   Ijambobanga rishya: ' + pw + '\n'); process.exit(0);
}

/* ---------- sessions & kwinjira ---------- */
const SESS = new Map(), FAILS = new Map(), TTL = 8 * 3600e3;
const authUser = req => { const k = req.headers['x-token'], s = k && SESS.get(k); if (!s || s.exp < Date.now()) { if (s) SESS.delete(k); return null; } const u = DB.USERS.find(x => x.u === s.u); if (!u || !u.on) return null; s.exp = Date.now() + TTL; return u; };
const killSess = un => { for (const [k, s] of SESS) if (s.u === un) SESS.delete(k); };
const headDone = u => { const h = DB.HH.find(x => x.id === u.scope), p = h && DB.P.find(x => x.id === h.head); return !p || !!p.done; };
const me = u => ({ u: u.u, role: u.role, name: u.name, scope: u.scope, mustChange: !!u.mustChange, needProfile: u.role === 'head' && !headDone(u) });

function stateFor(u) {
  const sc = u.scope, r = u.role;
  let P = DB.P.filter(p => inS(p.hh, sc));
  if (r === 'treasurer') P = P.map(p => ({ id: p.id, cn: p.cn, fn: p.fn, dob: p.dob, g: p.g, hh: p.hh, rel: p.rel, edu: '', occ: '', dis: false, ms: '', tel: '', grp: [], rsp: [], sac: { bap: null, fc: null, conf: null, mar: null }, st: p.st, cm: p.cm, pay: p.pay }));
  const users = ['admin', 'central', 'imp', 'umur'].includes(r) ? DB.USERS.filter(x => x.u !== u.u && inS(x.scope, sc) && RANK[r] < RANK[x.role]).map(x => ({ u: x.u, role: x.role, name: x.name, scope: x.scope, on: x.on })) : [];
  return { me: me(u), ST: DB.ST, P, HH: DB.HH.filter(h => inS(h.id, sc)), APP: DB.APP.filter(a => a.status === S_PEN && APPR[a.role] === r && inS(a.loc, sc)), GROUPS: DB.GROUPS, USERS: users, AUD: r === 'admin' ? DB.AUD.slice(0, 50) : [], LISTS: DB.LISTS };
}
const canManagePerson = (u, p) => ['admin', 'central', 'imp', 'umur'].includes(u.role) && inS(p.hh, u.scope);
const needPerson = (u, id, own) => { const p = DB.P.find(x => x.id === id); if (!p || !inS(p.hh, u.scope)) throw E(404, 'Umukristu ntabonetse.'); return p; };
const need = (u, roles) => { if (!roles.includes(u.role)) throw E(403, 'Nta bubasha ufite.'); };

const H = {};
H['GET /api/structures'] = () => DB.ST.filter(s => s.lvl >= 1 && s.lvl <= 3).map(s => ({ id: s.id, name: s.name, lvl: s.lvl }));
H['POST /api/login'] = (_, b, req) => {
  const k = t(b.u, 60).toLowerCase(), f = FAILS.get(k);
  if (f && f.until > Date.now()) throw E(429, 'Wagerageje kenshi. Ongera ugerageze nyuma y’iminota 5.');
  const u = DB.USERS.find(x => x.u === k), ok = u ? checkPw(u, b.p) : (mkHash('x'), false);
  if (!ok) { const n = (f && f.n || 0) + 1; FAILS.set(k, { n, until: n >= 5 ? Date.now() + 300e3 : 0 }); throw E(401, 'Izina rikoreshwa cyangwa ijambobanga si byo.'); }
  if (!u.on) throw E(403, 'Iyi konti yahagaritswe.');
  FAILS.delete(k); const tk = crypto.randomBytes(24).toString('hex'); SESS.set(tk, { u: u.u, exp: Date.now() + TTL }); aud(u, 'Yinjiye'); save();
  return { token: tk };
};
H['POST /api/logout'] = (u, b, req) => { SESS.delete(req.headers['x-token']); return { ok: 1 }; };
H['GET /api/state'] = u => stateFor(u);
H['POST /api/register'] = (_, b) => {
  const role = b.role; if (!APPR[role]) throw E(400, 'Inshingano si yo.');
  const cn = t(b.cn, 40), fn = t(b.fn, 40); if (!cn || !fn) throw E(400, 'Andika amazina yombi.');
  if (!okDate(b.dob)) throw E(400, 'Itariki y’amavuko si yo.');
  const lv = LOCLV[role], loc = lv === 0 ? '1' : t(b.loc, 40);
  if (lv && !DB.ST.some(s => s.id === loc && s.lvl === lv)) throw E(400, 'Aho ukorera si ho.');
  const g = b.g === 'Gore' ? 'Gore' : 'Gabo', cat = Math.max(0, Math.min(4, +b.cat || 0));
  if (DB.APP.some(a => a.status === S_PEN && a.role === role && a.loc === loc && a.cn.toLowerCase() === cn.toLowerCase() && a.fn.toLowerCase() === fn.toLowerCase())) throw E(409, 'Ubu busabe bwamaze koherezwa.');
  DB.APP.push({ id: 'A' + (++DB.AID), cn, fn, role, loc, dob: b.dob, g, tel: t(b.tel, 20), cat, status: S_PEN, at: today() });
  aud(null, `Ubusabe bushya: ${cn} ${fn} (${role})`); save(); return { u: uname(cn, fn) };
};
H['POST /api/approve'] = (u, b) => {
  const a = DB.APP.find(x => x.id === b.id); if (!a || a.status !== S_PEN) throw E(404, 'Ubusabe ntibuboneka.');
  if (APPR[a.role] !== u.role || !inS(a.loc, u.scope)) throw E(403, 'Nta bubasha ufite bwo kwemeza ubu busabe.');
  const un = uname(a.cn, a.fn), pw = newPw(); let scope = a.loc, hid = null;
  if (a.role === 'head') { hid = nextId(a.loc); const hh = { id: hid, cat: HHC[a.cat] || HHC[0], head: '' }; DB.HH.push(hh); hh.head = newP({ cn: a.cn, fn: a.fn, dob: a.dob, g: a.g || 'Gabo', hh: hid, rel: 'Head', tel: a.tel }).id; scope = hid; }
  a.status = S_OK; a.by = u.u;
  DB.USERS.push(Object.assign({ u: un, role: a.role, name: a.cn + ' ' + a.fn, scope, on: true, mustChange: true }, mkHash(pw)));
  aud(u, `Yemeje ${a.role}: ${un}`); save(); return { u: un, pw, hid };
};
H['POST /api/reject'] = (u, b) => {
  const s = b.s, z = t(b.z, 300); if (![S_REJ, S_COR].includes(s)) throw E(400, 'Imimerere si yo.'); if (!z) throw E(400, 'Impamvu iba ngombwa.');
  if (b.kind === 'a') { const a = DB.APP.find(x => x.id === b.id); if (!a || a.status !== S_PEN || APPR[a.role] !== u.role || !inS(a.loc, u.scope)) throw E(403, 'Nta bubasha ufite.'); a.status = s; a.note = z; aud(u, `${s}: ${a.cn} ${a.fn} — ${z}`); }
  else if (b.kind === 'c') { need(u, ['umur']); const p = needPerson(u, b.id); if (!p.pend) throw E(400, 'Nta mpinduka zitegereje.'); delete p.pend; p.note = (s === S_REJ ? 'Impinduka zanzwe: ' : 'Gukosora byasabwe: ') + z; aud(u, `${s}: impinduka za ${p.id} — ${z}`); }
  else { need(u, ['umur']); const p = needPerson(u, b.id); if (p.st !== S_SUB) throw E(400, 'Ntibitegereje kwemezwa.'); p.st = s; p.note = z; aud(u, `${s}: ${p.id} — ${z}`); }
  save(); return { ok: 1 };
};
H['POST /api/member/approve'] = (u, b) => { need(u, ['umur']); const p = needPerson(u, b.id); if (p.st !== S_SUB) throw E(400, 'Ntibitegereje kwemezwa.'); p.st = S_OK; delete p.note; aud(u, `Yemeje umunyamuryango ${p.id}`); save(); return { ok: 1 }; };
H['POST /api/structure'] = (u, b) => {
  const par = t(b.par, 40), name = t(b.name, 80), d = { admin: 1, central: 2, imp: 3 }[u.role];
  if (!d) throw E(403, 'Nta bubasha ufite.'); if (par !== u.scope || par.split('/').length !== d || !DB.ST.some(s => s.id === par)) throw E(403, 'Ntushobora kwandika aha hantu.');
  if (!name) throw E(400, 'Andika izina.'); const id = nextId(par); DB.ST.push({ id, name, lvl: d }); aud(u, `Yanditse ${id} ${name}`); save(); return { id };
};
function clean(b) {
  const cn = t(b.cn, 40), fn = t(b.fn, 40); if (!cn || !fn) throw E(400, 'Andika amazina yombi.'); if (!okDate(b.dob)) throw E(400, 'Itariki y’amavuko si yo.');
  if (!['Gabo', 'Gore'].includes(b.g)) throw E(400, 'Igitsina si cyo.'); if (!MS.includes(b.ms)) throw E(400, 'Hitamo irangamimerere.');
  const edu = t(b.edu, 90), occ = t(b.occ, 90), ok = (v, L) => L.includes(v) || (v.startsWith('Ibindi: ') && v.length > 8);
  if (!ok(edu, EDU) || !ok(occ, OCC)) throw E(400, 'Amashuri cyangwa akazi si byo.');
  const sac = {}; for (const k of SACK) { const x = b.sac && b.sac[k]; if (!x) { sac[k] = null; continue; } if (!okDate(x.d) || !t(x.p, 60)) throw E(400, 'Isakramentu: itariki na paruwasi biba ngombwa kandi itariki ntiba mu gihe kizaza.'); sac[k] = { d: x.d, p: t(x.p, 60) }; }
  const arr = (v, L) => (Array.isArray(v) ? v : []).filter(x => L.includes(x));
  return { cn, fn, dob: b.dob, g: b.g, ms: b.ms, tel: t(b.tel, 20), edu, occ, dis: !!b.dis, grp: arr(b.grp, DB.GROUPS.map(g => g.name)), rsp: arr(b.rsp, DB.LISTS.rsp), sac };
}
H['POST /api/member'] = (u, b) => {
  need(u, ['head', 'umur']); const hh = DB.HH.find(h => h.id === b.hh); if (!hh || (u.role === 'head' ? hh.id !== u.scope : !inS(hh.id, u.scope))) throw E(403, 'Urugo si urwawe.');
  if (u.role === 'head' && !headDone(u)) throw E(403, 'Banza wuzuze amakuru yawe mbere yo kongeraho abandi.');
  const f = clean(b), cm = Math.round(+b.cm || 0); if (cm < 0 || cm > 1e9) throw E(400, 'Ituro si ryo.');
  const p = newP(Object.assign(f, { hh: hh.id, cm, done: true, st: u.role === 'head' ? S_SUB : S_OK }));
  aud(u, 'Yongeyeho umunyamuryango ' + p.id); save(); return { id: p.id };
};
H['POST /api/person/edit'] = (u, b) => {
  need(u, ['head', 'umur']); const p = needPerson(u, b.id); if (u.role === 'head' && p.hh !== u.scope) throw E(403, 'Urugo si urwawe.');
  if ([S_DEA, S_REJ].includes(p.st)) throw E(400, 'Uyu munyamuryango ntashobora gukosorwa.');
  const f = clean(b), own = p.rel === 'Head', hh = DB.HH.find(h => h.id === p.hh);
  const cat = own && b.cat !== undefined && b.cat !== null ? Math.max(0, Math.min(4, +b.cat || 0)) : undefined;
  if (u.role === 'umur' || [S_SUB, S_COR].includes(p.st)) { Object.assign(p, f); delete p.pend; delete p.note; if (p.st === S_COR) p.st = S_SUB; if (cat !== undefined && hh && u.role === 'umur') hh.cat = HHC[cat]; }
  else { p.pend = { f, cat, by: u.u, at: today() }; delete p.note; }
  if (own && u.role === 'head') p.done = true;
  aud(u, `Yakosoye amakuru ya ${p.id}${p.pend ? ' (ategereje kwemezwa)' : ''}`); save(); return { ok: 1 };
};
H['POST /api/change/approve'] = (u, b) => {
  need(u, ['umur']); const p = needPerson(u, b.id); if (!p.pend) throw E(400, 'Nta mpinduka zitegereje.');
  Object.assign(p, p.pend.f); if (p.pend.cat !== undefined && p.rel === 'Head') { const h = DB.HH.find(x => x.id === p.hh); if (h) h.cat = HHC[p.pend.cat]; }
  delete p.pend; delete p.note; aud(u, `Yemeje impinduka za ${p.id}`); save(); return { ok: 1 };
};
H['POST /api/deactivate'] = (u, b) => {
  const p = needPerson(u, b.id); if (!canManagePerson(u, p)) throw E(403, 'Nta bubasha ufite.'); if (!DR.includes(b.r)) throw E(400, 'Impamvu si yo.');
  const d = okDate(b.d) ? b.d : today(); p.st = S_DEA; p.deact = { r: b.r, c: t(b.c, 200), d }; aud(u, `Yahagaritse ${p.id}: ${b.r}`); save(); return { ok: 1 };
};
H['POST /api/reactivate'] = (u, b) => { const p = needPerson(u, b.id); if (!canManagePerson(u, p) || p.st !== S_DEA) throw E(403, 'Nta bubasha ufite.'); p.st = S_OK; delete p.deact; aud(u, `Yongeye gukora ${p.id}`); save(); return { ok: 1 }; };
H['POST /api/commit'] = (u, b) => { need(u, ['head', 'umur']); const p = needPerson(u, b.id), cm = Math.round(+b.cm); if (!(cm >= 0 && cm <= 1e9)) throw E(400, 'Ituro si ryo.'); p.cm = cm; aud(u, `Ituro rya Kiliziya rya ${p.id}: ${cm}`); save(); return { ok: 1 }; };
H['POST /api/payment'] = (u, b) => {
  need(u, ['treasurer']); const p = needPerson(u, b.id), a = Math.round(+b.a); if (p.st !== S_OK) throw E(400, 'Umukristu ntakora.');
  if (!(a > 0 && a <= 1e9)) throw E(400, 'Amafaranga si yo.'); if (!okDate(b.d)) throw E(400, 'Itariki si yo.');
  p.pay.push({ a, d: b.d, ref: t(b.ref, 60) || '—', by: u.u }); aud(u, `Yemeje ubwishyu ${a} bwa ${p.id}`); save(); return { ok: 1 };
};
const target = (u, un) => { need(u, ['admin', 'central', 'imp', 'umur']); const x = DB.USERS.find(v => v.u === un); if (!x || x.u === u.u || !inS(x.scope, u.scope) || RANK[u.role] >= RANK[x.role]) throw E(403, 'Nta bubasha ufite kuri uyu mukoresha.'); return x; };
H['POST /api/user/reset'] = (u, b) => { const x = target(u, b.u), pw = newPw(); Object.assign(x, mkHash(pw), { mustChange: true }); killSess(x.u); aud(u, 'Yahinduye ijambobanga rya ' + x.u); save(); return { pw }; };
H['POST /api/user/toggle'] = (u, b) => { const x = target(u, b.u); x.on = !x.on; if (!x.on) killSess(x.u); aud(u, (x.on ? 'Yongeye gukora ' : 'Yahagaritse ') + x.u); save(); return { ok: 1 }; };
const LK = k => { if (k !== 'rsp') throw E(400, 'Urutonde si rwo.'); return DB.LISTS.rsp; };
const usedBy = (k, n) => DB.P.filter(p => (p[k] || []).includes(n) || (p.pend && (p.pend.f[k] || []).includes(n))).length;
H['POST /api/list/add'] = (u, b) => {
  need(u, ['admin']); const L = LK(b.k), n = t(b.name, 60); if (!n) throw E(400, 'Andika izina.');
  if (L.some(x => x.toLowerCase() === n.toLowerCase())) throw E(409, 'Iri zina risanzwe ku rutonde.');
  L.push(n); aud(u, `Yongeye ku rutonde (${b.k}): ${n}`); save(); return { ok: 1 };
};
H['POST /api/list/rename'] = (u, b) => {
  need(u, ['admin']); const L = LK(b.k), i = L.indexOf(b.old), n = t(b.name, 60); if (i < 0) throw E(404, 'Ntibonetse ku rutonde.'); if (!n) throw E(400, 'Andika izina.');
  if (L.some((x, j) => j !== i && x.toLowerCase() === n.toLowerCase())) throw E(409, 'Iri zina risanzwe ku rutonde.');
  const rn = a => a.map(x => x === b.old ? n : x);
  DB.P.forEach(p => { if (p[b.k]) p[b.k] = rn(p[b.k]); if (p.pend && p.pend.f[b.k]) p.pend.f[b.k] = rn(p.pend.f[b.k]); });
  L[i] = n; aud(u, `Yahinduye izina (${b.k}): ${b.old} → ${n}`); save(); return { ok: 1 };
};
H['POST /api/list/delete'] = (u, b) => {
  need(u, ['admin']); const L = LK(b.k), i = L.indexOf(b.name); if (i < 0) throw E(404, 'Ntibonetse ku rutonde.');
  const c = usedBy(b.k, b.name); if (c && !b.force) throw E(409, `Uyu murimo urimo abakristu ${c}. Emeza gusiba kugira ngo bawukurwemo.`);
  const rm = a => (Array.isArray(a) ? a.filter(x => x !== b.name) : a);
  DB.P.forEach(p => { p.rsp = rm(p.rsp); if (p.pend && p.pend.f) p.pend.f.rsp = rm(p.pend.f.rsp); });
  L.splice(i, 1); aud(u, `Yakuye ku rutonde (${b.k}): ${b.name}`); save(); return { ok: 1 };
};
H['POST /api/password'] = (u, b) => {
  if (!checkPw(u, b.old)) throw E(400, 'Ijambobanga rya kera si ryo.'); const n = String(b.new || '');
  if (n.length < 6 || n.length > 64) throw E(400, 'Ijambobanga rishya rigomba kuba rifite nibura inyuguti 6.'); if (n === String(b.old)) throw E(400, 'Hitamo ijambobanga ritandukanye na rya kera.');
  Object.assign(u, mkHash(n), { mustChange: false }); aud(u, 'Yahinduye ijambobanga ryayo'); save(); return { ok: 1 };
};
const gname = v => { const n = t(v, 60); if (n.length < 2) throw E(400, 'Andika izina (inyuguti 2 cyangwa zirenga).'); return n; };
const gUsed = n => DB.P.filter(p => (p.grp || []).includes(n) || (p.pend && p.pend.f && (p.pend.f.grp || []).includes(n))).length;
H['POST /api/group'] = (u, b) => {
  need(u, ['admin']); const n = gname(b.name); if (DB.GROUPS.some(g => g.name.toLowerCase() === n.toLowerCase())) throw E(409, 'Uyu muryango usanzwe uri ku rutonde.');
  const g = { id: 'G' + (++DB.GID), name: n }; DB.GROUPS.push(g); aud(u, 'Yongeyeho umuryango w’Agisiyo Gatolika: ' + n); save(); return g;
};
H['POST /api/group/edit'] = (u, b) => {
  need(u, ['admin']); const g = DB.GROUPS.find(x => x.id === b.id); if (!g) throw E(404, 'Umuryango ntuboneka.'); const n = gname(b.name);
  if (DB.GROUPS.some(x => x.id !== g.id && x.name.toLowerCase() === n.toLowerCase())) throw E(409, 'Uyu muryango usanzwe uri ku rutonde.');
  const old = g.name, ren = a => (Array.isArray(a) ? a.map(x => (x === old ? n : x)) : a);
  DB.P.forEach(p => { p.grp = ren(p.grp); if (p.pend && p.pend.f) p.pend.f.grp = ren(p.pend.f.grp); });
  g.name = n; aud(u, `Yahinduye umuryango w’Agisiyo: ${old} → ${n}`); save(); return { ok: 1 };
};
H['POST /api/group/delete'] = (u, b) => {
  need(u, ['admin']); const g = DB.GROUPS.find(x => x.id === b.id); if (!g) throw E(404, 'Umuryango ntuboneka.');
  const used = gUsed(g.name); if (used && !b.force) throw E(409, `Uyu muryango urimo abakristu ${used}. Emeza gusiba kugira ngo bawukurwemo.`);
  const rm = a => (Array.isArray(a) ? a.filter(x => x !== g.name) : a);
  DB.P.forEach(p => { p.grp = rm(p.grp); if (p.pend && p.pend.f) p.pend.f.grp = rm(p.pend.f.grp); });
  DB.GROUPS = DB.GROUPS.filter(x => x.id !== g.id); aud(u, `Yasibye umuryango w’Agisiyo: ${g.name} (abakristu ${used})`); save(); return { ok: 1 };
};
const PUBLIC = ['GET /api/structures', 'POST /api/login', 'POST /api/register'];

/* ---------- HTTP ---------- */
const INDEX = path.join(DIR, 'index.html');
const send = (res, c, o, type) => { const body = type ? o : JSON.stringify(o); res.writeHead(c, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' }); res.end(body); };
http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (req.method === 'GET' && (url === '/' || url === '/index.html')) { try { return send(res, 200, fs.readFileSync(INDEX), 'text/html; charset=utf-8'); } catch (e) { return send(res, 500, 'index.html ntiboneka muri iyi folder.', 'text/plain; charset=utf-8'); } }
  const key = req.method + ' ' + url, h = H[key];
  if (!h) return send(res, 404, { error: 'Ntibonetse.' });
  let raw = ''; req.on('data', c => { raw += c; if (raw.length > 1e6) req.destroy(); });
  req.on('end', () => {
    try {
      let b = {}; if (raw) { try { b = JSON.parse(raw); } catch (e) { throw E(400, 'Amakuru atoherejwe neza.'); } }
      const u = PUBLIC.includes(key) ? null : authUser(req); if (!PUBLIC.includes(key) && !u) throw E(401, 'Winjire mbere.');
      send(res, 200, h(u, b, req));
    } catch (e) { if (!e.c) console.error(e); send(res, e.c || 500, { error: e.c ? e.message : 'Habaye ikosa muri seriveri.' }); }
  });
}).listen(PORT, '0.0.0.0', () => {
  console.log('==============================================\n  NCP/MIS – Paruwasi Mutagatifu Karoli Lwanga' + (DEMO ? '  [IGERAGEZA]' : '') + '\n==============================================');
  console.log('  Kuri iyi mudasobwa:  http://localhost:' + PORT);
  for (const l of Object.values(os.networkInterfaces())) for (const a of l) if (a.family === 'IPv4' && !a.internal) console.log('  Ku zindi mudasobwa:  http://' + a.address + ':' + PORT);
  console.log('  Amakuru abikwa muri: ' + DBF + '\n  Kuzimya: funga iyi idirishya cyangwa ukande Ctrl+C\n');
});
