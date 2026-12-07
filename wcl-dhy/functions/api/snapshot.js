/**
 * Cloudflare Pages Function：服务端代理读取公开快照
 *
 * 作用：浏览器只请求本域名的 /api/snapshot，由 Cloudflare 服务端去取 Gist，
 *      这样 DHY 的浏览器（含开发者工具 Network 面板）看不到 Gist 地址和 GitHub 用户名。
 *
 * 部署要求：
 *   1. Cloudflare Pages 项目根目录设为 fund-ledger
 *   2. 在 Pages 项目 Settings → Environment variables 里配置：
 *        SNAPSHOT_OWNER    = GitHub 用户名
 *        SNAPSHOT_GIST_ID  = 公开 Gist 的 ID
 *   3. 重新部署后访问 /api/snapshot 应返回 JSON
 */

const FILE = 'fund_ledger_public.json';

export async function onRequestGet(context) {
  const { env } = context;
  const owner = env.SNAPSHOT_OWNER;
  const gistId = env.SNAPSHOT_GIST_ID;

  if (!owner || !gistId) {
    return json({ error: '未配置 SNAPSHOT_OWNER / SNAPSHOT_GIST_ID' }, 500);
  }

  const target = `https://gist.githubusercontent.com/${owner}/${gistId}/raw/${FILE}`;

  try {
    const r = await fetch(target, {
      headers: { 'User-Agent': 'fund-ledger-proxy' },
      cf: { cacheTtl: 30, cacheEverything: true }
    });
    if (!r.ok) return json({ error: '快照读取失败 ' + r.status }, 502);
    const body = await r.text();
    // 校验是合法 JSON，避免把 HTML 错误页透传给前端
    JSON.parse(body);
    return new Response(body, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=30',
        'Access-Control-Allow-Origin': '*'
      }
    });
  } catch (e) {
    return json({ error: '代理异常：' + (e && e.message ? e.message : 'unknown') }, 502);
  }
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}
