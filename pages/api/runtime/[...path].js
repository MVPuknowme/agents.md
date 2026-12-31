import runtime from '@/api/runtime';

export default function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  // Use only the matched path and the quote amount. Never forward a caller URL.
  const path = req.query.path.join('/');
  const route = path === 'manifest' ? '/' : '/' + path;
  const amount = typeof req.query.amount === 'string' ? '?amount=' + encodeURIComponent(req.query.amount) : '';
  return runtime({ url: route + amount }, res);
}
