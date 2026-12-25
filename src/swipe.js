export function swipeDirection(points) {
  if (!points || points.length < 2) return null;
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  const first = points[0];
  const last = points[points.length - 1];
  const dx = last[0] - first[0];
  const dy = last[1] - first[1];
  const dist = Math.hypot(dx, dy);
  if (dist < 48 || length < 48 || length > dist * 2.4) return null;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax > ay * 1.5) return dx > 0 ? 'right' : 'left';
  if (ay > ax * 1.5) return dy > 0 ? 'down' : 'up';
  return null;
}
