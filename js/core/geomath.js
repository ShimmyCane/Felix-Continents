/* Felix Continents: rotations on a sphere (classic script, sets FC.math; also works in Node via require).
 * Conventions (everything in the app uses these):
 *   - A place is [lon, lat] in degrees. lon runs -180..180 (east positive), lat -90..90 (north positive).
 *   - A unit vector is [x, y, z] with x = cos(lat)cos(lon), y = cos(lat)sin(lon), z = sin(lat). Right-handed, z up.
 *   - A rotation is a unit quaternion [w, x, y, z]. qRotateVec(q, v) turns v about the quaternion's axis by its angle
 *     (right-hand rule: positive angle = counter-clockwise when looking down at the axis from outside the sphere).
 *   - qMul(a, b) means "turn by b first, then by a" (same as matrix product a*b applied to a vector).
 *   - Moving a continent: a plate's pose is the rotation that takes a point of TODAY to where it was in the past.
 *     Position then = qRotateLonLat(pose, todayLonLat). The identity quaternion [1,0,0,0] means "in today's place".
 */
(function (root) {
  var RAD = Math.PI / 180, DEG = 180 / Math.PI;

  function toVec(lon, lat) {
    var a = lon * RAD, b = lat * RAD, c = Math.cos(b);
    return [c * Math.cos(a), c * Math.sin(a), Math.sin(b)];
  }
  function toLonLat(v) {
    var n = Math.hypot(v[0], v[1], v[2]) || 1;
    return [Math.atan2(v[1], v[0]) * DEG, Math.asin(Math.max(-1, Math.min(1, v[2] / n))) * DEG];
  }
  function normalizeLon(lon) { return ((lon + 540) % 360) - 180; }

  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(v) { var n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; }

  function qIdentity() { return [1, 0, 0, 0]; }
  function qNormalize(q) {
    var n = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
  }
  function qMul(a, b) {
    return [
      a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
      a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
      a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
      a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
    ];
  }
  function qInv(q) { return [q[0], -q[1], -q[2], -q[3]]; }          // unit quaternions only
  function qFromAxisAngle(axis, angleRad) {
    var a = norm(axis), s = Math.sin(angleRad / 2);
    return [Math.cos(angleRad / 2), a[0] * s, a[1] * s, a[2] * s];
  }
  /* Spin about the pole at (poleLat, poleLon) by angleDeg: the usual way plate motions are written (an Euler pole). */
  function qFromEuler(poleLat, poleLon, angleDeg) { return qFromAxisAngle(toVec(poleLon, poleLat), angleDeg * RAD); }
  /* Shortest turn that takes unit vector a to unit vector b. */
  function qFromTwoVecs(a, b) {
    var d = dot(a, b);
    if (d > 0.999999999) return qIdentity();
    if (d < -0.999999999) {                                           // opposite: turn half way round any perpendicular axis
      var p = Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]);
      return qFromAxisAngle(p, Math.PI);
    }
    var c = cross(a, b);
    return qNormalize([1 + d, c[0], c[1], c[2]]);
  }
  function qSlerp(a, b, t) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], bb = b;
    if (d < 0) { d = -d; bb = [-b[0], -b[1], -b[2], -b[3]]; }          // take the short way round
    if (d > 0.9995) {
      return qNormalize([a[0] + (bb[0] - a[0]) * t, a[1] + (bb[1] - a[1]) * t, a[2] + (bb[2] - a[2]) * t, a[3] + (bb[3] - a[3]) * t]);
    }
    var th = Math.acos(Math.min(1, d)), s = Math.sin(th), w1 = Math.sin((1 - t) * th) / s, w2 = Math.sin(t * th) / s;
    return [a[0] * w1 + bb[0] * w2, a[1] * w1 + bb[1] * w2, a[2] * w1 + bb[2] * w2, a[3] * w1 + bb[3] * w2];
  }
  function qRotateVec(q, v) {
    var x = v[0], y = v[1], z = v[2], qw = q[0], qx = q[1], qy = q[2], qz = q[3];
    var tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    return [x + qw * tx + (qy * tz - qz * ty), y + qw * ty + (qz * tx - qx * tz), z + qw * tz + (qx * ty - qy * tx)];
  }
  function qRotateLonLat(q, ll) { return toLonLat(qRotateVec(q, toVec(ll[0], ll[1]))); }
  function qToAxisAngle(q) {
    var w = Math.max(-1, Math.min(1, q[0])), ang = 2 * Math.acos(w), s = Math.sqrt(1 - w * w);
    return { axis: s < 1e-9 ? [0, 0, 1] : [q[1] / s, q[2] / s, q[3] / s], angleDeg: ang * DEG };
  }
  /* Euler pole form of a quaternion: { lat, lon, angle } with angle in degrees (0..360). */
  function qToEuler(q) {
    var aa = qToAxisAngle(q), ll = toLonLat(aa.axis);
    return { lat: ll[1], lon: ll[0], angle: aa.angleDeg };
  }
  /* Great-circle distance in degrees between two [lon, lat] places. */
  function distance(a, b) {
    var d = dot(toVec(a[0], a[1]), toVec(b[0], b[1]));
    return Math.acos(Math.max(-1, Math.min(1, d))) * DEG;
  }
  /* The rotation that drags the point `from` to the point `to` along the sphere (both [lon, lat]). Used for dragging a continent. */
  function qDrag(from, to) { return qFromTwoVecs(toVec(from[0], from[1]), toVec(to[0], to[1])); }

  var api = {
    RAD: RAD, DEG: DEG,
    toVec: toVec, toLonLat: toLonLat, normalizeLon: normalizeLon, dot: dot, cross: cross, norm: norm,
    qIdentity: qIdentity, qNormalize: qNormalize, qMul: qMul, qInv: qInv, qFromAxisAngle: qFromAxisAngle, qFromEuler: qFromEuler,
    qFromTwoVecs: qFromTwoVecs, qSlerp: qSlerp, qRotateVec: qRotateVec, qRotateLonLat: qRotateLonLat,
    qToAxisAngle: qToAxisAngle, qToEuler: qToEuler, distance: distance, qDrag: qDrag
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  var FC = (root.FC = root.FC || {});
  FC.math = api;
})(typeof window !== 'undefined' ? window : globalThis);
