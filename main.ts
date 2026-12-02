// Entry program for a make.fun boost-posts bounty (Node 22, standard library
// only). It reads POSTS.json from the repository root, checks every entry is
// an address of a post of your own on X, and writes the checked list to the
// grader's output directory. The entry itself is the posts: up to 4 posts of
// your own on X, all from one public account, each quoting or replying
// directly to a different one of make.fun's newest posts on x.com/makefunai,
// make.fun or @makefunai and your play code in each one's own words. The
// house reads POSTS.json from the repository and each post's reposts, quotes
// and likes from X; nothing this program writes is scored.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR
// stand in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// X post addresses this bounty accepts: x.com or twitter.com, with or
// without www./mobile., an optional query string, and a numeric status id.
const HOSTS = new Set([
  'x.com',
  'www.x.com',
  'mobile.x.com',
  'twitter.com',
  'www.twitter.com',
  'mobile.twitter.com',
]);

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function checkPosts(value: unknown): string[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail('POSTS.json must be an object like {"posts": [...]}');
  }
  const posts = (value as { posts?: unknown }).posts;
  if (!Array.isArray(posts)) {
    fail('POSTS.json must hold a "posts" list');
  }
  if (posts.length > 4) {
    fail(`POSTS.json holds ${posts.length} posts; at most 4 pass`);
  }
  const seen = new Set<string>();
  const seenIds = new Set<string>();
  const checked: string[] = [];
  for (const entry of posts) {
    if (typeof entry !== 'string') {
      fail('every post in POSTS.json must be a text address');
    }
    let url: URL;
    try {
      url = new URL(entry);
    } catch {
      fail(`not an address: ${entry}`);
    }
    if (url.protocol !== 'https:') {
      fail(`not an https address: ${entry}`);
    }
    if (!HOSTS.has(url.hostname.toLowerCase())) {
      fail(`not an X address: ${entry}`);
    }
    const parts = url.pathname.split('/').filter((part) => part.length > 0);
    if (parts.length !== 3 || parts[1] !== 'status' || !/^\d+$/.test(parts[2])) {
      fail(`not a post address of the form /<handle>/status/<id>: ${entry}`);
    }
    const canonical = `https://x.com/${parts[0]}/status/${parts[2]}`;
    if (seen.has(canonical)) {
      fail(`the same post is listed twice: ${canonical}`);
    }
    if (seenIds.has(parts[2])) {
      // The same status id under another handle spelling is the same post:
      // the house ties each post to one pool post, so it still counts once.
      fail(`the same post id is listed twice: ${parts[2]}`);
    }
    seen.add(canonical);
    seenIds.add(parts[2]);
    checked.push(canonical);
  }
  return checked;
}

const raw = (() => {
  try {
    return readFileSync(join(BOT_DIR, 'POSTS.json'), 'utf8');
  } catch (err) {
    fail(`POSTS.json could not be read from ${BOT_DIR}: ${(err as Error).message}`);
  }
})();

let parsed: unknown;
try {
  parsed = JSON.parse(raw as string);
} catch (err) {
  fail(`POSTS.json is not valid JSON: ${(err as Error).message}`);
}

const posts = checkPosts(parsed);

mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(
  join(OUTPUT_DIR, 'POSTS.json'),
  `${JSON.stringify({ posts }, null, 2)}\n`,
  'utf8',
);
