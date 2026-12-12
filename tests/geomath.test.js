/* Unit tests for js/core/geomath.js (pure Node, no browser):  node tests/geomath.test.js */
const M = require('../js/core/geomath.js');
const { reporter } = require('./helpers.js');
const R = reporter('geomath');
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const nearLL = (a, b, e = 1e-6) => near(a[1], b[1], e) && (near(M.normalizeLon(a[0] - b[0]), 0, e) || Math.abs(a[1]) > 89.999999);

// lon/lat <-> vector round trip
[[0, 0], [10, 50], [-120, -33], [179.5, 12], [-179.5, -80]].forEach(p => R.ok('roundtrip ' + p, nearLL(M.toLonLat(M.toVec(p[0], p[1])), p)));
// identity does nothing
R.ok('identity', nearLL(M.qRotateLonLat(M.qIdentity(), [30, 40]), [30, 40]));
// 90 degrees about the north pole moves lon 0 to lon 90 (east, counter-clockwise from above)
R.ok('spin about north pole', nearLL(M.qRotateLonLat(M.qFromEuler(90, 0, 90), [0, 0]), [90, 0]), JSON.stringify(M.qRotateLonLat(M.qFromEuler(90, 0, 90), [0, 0])));
// qMul order: b first, then a
const a = M.qFromEuler(90, 0, 90), b = M.qFromEuler(0, 90, 90);   // b: spin about the lon-90 equator point
const v = [20, 10];
R.ok('qMul order', nearLL(M.qRotateLonLat(M.qMul(a, b), v), M.qRotateLonLat(a, M.qRotateLonLat(b, v))));
// inverse
R.ok('qInv', nearLL(M.qRotateLonLat(M.qInv(a), M.qRotateLonLat(a, v)), v));
// slerp end points and midpoint angle
R.ok('slerp t=0', nearLL(M.qRotateLonLat(M.qSlerp(M.qIdentity(), a, 0), [0, 0]), [0, 0]));
R.ok('slerp t=1', nearLL(M.qRotateLonLat(M.qSlerp(M.qIdentity(), a, 1), [0, 0]), [90, 0]));
R.ok('slerp t=.5 is 45 degrees', nearLL(M.qRotateLonLat(M.qSlerp(M.qIdentity(), a, 0.5), [0, 0]), [45, 0]));
// the short way round
const neg = a.map(x => -x);
R.ok('slerp with negated quaternion still short way', nearLL(M.qRotateLonLat(M.qSlerp(M.qIdentity(), neg, 0.5), [0, 0]), [45, 0]));
// drag: rotation that carries one place onto another
const d = M.qDrag([10, 20], [70, -30]);
R.ok('qDrag carries from to to', nearLL(M.qRotateLonLat(d, [10, 20]), [70, -30]));
R.ok('qDrag opposite points', nearLL(M.qRotateLonLat(M.qDrag([0, 0], [180, 0]), [0, 0]), [180, 0]));
// distance
R.ok('distance quarter turn', near(M.distance([0, 0], [90, 0]), 90, 1e-6));
R.ok('distance pole to pole', near(M.distance([0, 90], [123, -90]), 180, 1e-6));
// euler round trip
const e = M.qToEuler(M.qFromEuler(44, -30.6, 57));
R.ok('qToEuler round trip', near(e.lat, 44, 1e-6) && near(e.lon, -30.6, 1e-6) && near(e.angle, 57, 1e-6), JSON.stringify(e));
R.done();
