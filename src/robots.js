// A small robots.txt reader following RFC 9309. No network here.

export function parseRobots(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const i = line.indexOf(':');
    if (i < 1) continue;
    const key = line.slice(0, i).trim().toLowerCase();
    const value = line.slice(i + 1).trim();
    if (key === 'user-agent') {
      if (!lastWasAgent) groups.push((current = { agents: [], rules: [] }));
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if ((key === 'allow' || key === 'disallow') && current) {
      current.rules.push({ allow: key === 'allow', path: value });
      lastWasAgent = false;
    } else {
      lastWasAgent = false;
    }
  }
  return groups;
}

// Rules for one crawler: every group naming it, or else every "*" group.
export function rulesFor(groups, token) {
  const t = token.toLowerCase();
  const named = groups.filter((g) => g.agents.includes(t));
  const use = named.length ? named : groups.filter((g) => g.agents.includes('*'));
  return { rules: use.flatMap((g) => g.rules), named: named.length > 0 };
}

function toRegex(pattern) {
  const anchored = pattern.endsWith('$');
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
  return new RegExp('^' + body + (anchored ? '$' : ''));
}

// Longest matching rule wins; on a tie, allow wins. An empty Disallow matches nothing.
export function isAllowed(rules, path = '/') {
  let best = null;
  for (const r of rules) {
    if (r.path === '') continue;
    if (!toRegex(r.path).test(path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return best ? best.allow : true;
}
