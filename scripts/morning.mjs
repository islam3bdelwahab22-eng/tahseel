// تذكير الصبح: شيكات النهارده وبكرة والمتأخرة، وتحقيق فوركاست الشهر. بيبعت إشعار ntfy للمدير.
import admin from 'firebase-admin';

if (!process.env.FIREBASE_SA) { console.log('FIREBASE_SA secret is missing'); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
const db = admin.firestore();

const ymd = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const today = ymd(new Date());
const tomorrow = ymd(new Date(Date.now() + 864e5));
const month = today.slice(0, 7);
const day = Number(today.slice(8));
const money = n => Math.round(Number(n) || 0).toLocaleString('en-US');
const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

const [setS, cusS, chqS, payS, fcS] = await Promise.all([
  db.doc('settings/app').get(),
  db.collection('customers').get(),
  db.collection('cheques').get(),
  db.collection('payments').get(),
  db.collection('forecasts').where('month', '==', month).get(),
]);
const topic = setS.exists && setS.data().ntfy;
if (!topic) { console.log('no ntfy topic yet'); process.exit(0); }

const name = {}; cusS.forEach(d => { name[d.id] = d.data().name; });
const cheques = chqS.docs.map(d => d.data());
const pending = cheques.filter(x => x.status === 'pending');
const line = x => `• ${name[x.cid] || 'عميل'}: ${money(x.amount)} (شيك ${x.no || ''}${x.bank ? ' · ' + x.bank : ''})`;
const block = (title, list) => list.length ? [`${title} (${list.length} · ${money(list.reduce((s, x) => s + (Number(x.amount) || 0), 0))} ج.م)`, ...list.slice(0, 8).map(line), ...(list.length > 8 ? [`… و${list.length - 8} كمان`] : [])].join('\n') : '';

const dueToday = pending.filter(x => x.due === today);
const dueTomorrow = pending.filter(x => x.due === tomorrow);
const late = pending.filter(x => x.due && x.due < today);

// تحقيق الفوركاست: النقدي بتاريخه، والشيك بتاريخ استلامه، والمرتجع مش محسوب
const recvOf = x => x.recvDate || (x.imported ? '' : (x.at ? ymd(new Date(x.at)) : x.due));
const fc = fcS.docs.map(d => d.data());
const fcCids = new Set(fc.map(f => f.cid));
const orig = f => f.origCash != null ? (Number(f.origCash) || 0) + (Number(f.origCheques) || 0) : (Number(f.cash) || 0) + (Number(f.cheques) || 0);
const goal = fc.reduce((s, f) => s + orig(f), 0);
let got = 0;
payS.forEach(d => { const p = d.data(); if (fcCids.has(p.cid) && String(p.date).startsWith(month)) got += Number(p.amount) || 0; });
cheques.forEach(x => { if (fcCids.has(x.cid) && x.status !== 'bounced' && String(recvOf(x)).startsWith(month)) got += Number(x.amount) || 0; });
const dim = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
const proposed = fc.filter(f => f.status !== 'approved').length;

const parts = [];
if (goal) parts.push(`فوركاست ${MONTHS[Number(month.slice(5)) - 1]}: ${Math.round(got / goal * 100)}% (${money(got)} من ${money(goal)})\nالمفروض لحد النهارده ${money(goal * day / dim)}`);
else if (day <= 5) parts.push(`لسه مفيش فوركاست للشهر ده. خلّي المناديب يقترحوا أرقام عملائهم.`);
if (proposed) parts.push(`${proposed} عميل فوركاستهم مقترح ومستني موافقتك.`);
for (const b of [block('شيكات مستحقة النهارده', dueToday), block('شيكات مستحقة بكرة', dueTomorrow), block('شيكات متأخرة لسه ما اتعلّمتش اتصرفت', late)]) if (b) parts.push(b);

if (!dueToday.length && !dueTomorrow.length && !late.length && !goal && !proposed && day > 5) { console.log('nothing to send'); process.exit(0); }

const r = await fetch('https://ntfy.sh/', { method: 'POST', body: JSON.stringify({ topic, title: 'تحصيل المنطقة · صباح الخير', message: parts.join('\n\n').slice(0, 3900), tags: ['sunrise'] }) });
console.log('ntfy status', r.status, '| today', dueToday.length, '| tomorrow', dueTomorrow.length, '| late', late.length);
