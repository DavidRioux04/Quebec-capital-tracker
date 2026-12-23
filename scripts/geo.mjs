/* Builds assets/geo.js from Natural Earth 1:10m data (public domain).
   Only needed to change the map outline:  node scripts/geo.mjs <folder with the geojson files>
   Projection: Lambert conformal conic, in kilometres. app.js uses the same formula. */
import fs from 'node:fs';
const dir = process.argv[2], rd = Math.PI / 180, p1 = 46 * rd, p2 = 60 * rd, l0 = -68.5 * rd, f0 = 44 * rd, T = f => Math.tan(Math.PI / 4 + f / 2);
const n = Math.log(Math.cos(p1) / Math.cos(p2)) / Math.log(T(p2) / T(p1)), F = Math.cos(p1) * T(p1) ** n / n, r0 = 6371 * F / T(f0) ** n;
const P = ([lo, la]) => { const r = 6371 * F / T(la * rd) ** n, t = n * (lo * rd - l0); return [r * Math.sin(t), r0 - r * Math.cos(t)].map((v, i) => i ? -v : v); };
const load = f => JSON.parse(fs.readFileSync(`${dir}/${f}.json`)).features.filter(f => f.geometry), box = [-84, 42.5, -53, 63.2];
const near = a => a.some(([x, y]) => x > box[0] && x < box[2] && y > box[1] && y < box[3]);
const simp = (p, e) => { if (p.length < 5) return p; const k = new Uint8Array(p.length); k[0] = k[p.length - 1] = 1; const st = [[0, p.length - 1]]; while (st.length) { const [a, b] = st.pop(), [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, L = dx * dx + dy * dy; let m = 0, mi = 0; for (let i = a + 1; i < b; i++) { let t = L ? ((p[i][0] - ax) * dx + (p[i][1] - ay) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); const d = (p[i][0] - ax - t * dx) ** 2 + (p[i][1] - ay - t * dy) ** 2; if (d > m) { m = d; mi = i; } } if (m > e * e) { k[mi] = 1; st.push([a, mi], [mi, b]); } } return p.filter((_, i) => k[i]); };
const area = p => Math.abs(p.reduce((s, [x, y], i) => { const q = p[(i + 1) % p.length]; return s + x * q[1] - q[0] * y; }, 0) / 2);
/* rings as delta-coded hectometres */
const enc = p => { let x = 0, y = 0; const o = []; for (const [a, b] of p) { const X = Math.round(a * 10), Y = Math.round(b * 10); o.push(X - x, Y - y); x = X; y = Y; } return o; };
const rings = g => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []).flat();
const lines = g => g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
const poly = (fs_, e, min) => fs_.flatMap(f => rings(f.geometry)).filter(near).map(r => simp(r.map(P), e)).filter(r => r.length > 3 && area(r) > min).map(enc);
const st = load('ne_10m_admin_1_states_provinces'), qc = st.filter(f => f.properties.iso_3166_2 === 'CA-QC'), rest = st.filter(f => ['CA', 'US'].includes(f.properties.iso_a2) && f.properties.iso_3166_2 !== 'CA-QC');
const lk = [...load('ne_10m_lakes'), ...load('ne_10m_lakes_north_america')], rv = [...load('ne_10m_rivers_lake_centerlines'), ...load('ne_10m_rivers_north_america')];
const out = { qc: poly(qc, .5, 2), rest: poly(rest, 1.2, 25), lakes: poly(lk, .5, 12), rivers: rv.flatMap(f => lines(f.geometry)).filter(near).map(r => simp(r.map(P), .7)).filter(r => r.length > 1).map(enc) };
fs.writeFileSync('assets/geo.js', 'window.GEO=' + JSON.stringify(out) + ';\n'); console.log(Object.entries(out).map(([k, v]) => k + ' ' + v.length + ' rings ' + v.flat().length / 2 + ' pts').join('; '), fs.statSync('assets/geo.js').size);
