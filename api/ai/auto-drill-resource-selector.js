const { selectAutoDrillResource } = require('../../src/aps/auto-drill-selector.ts');

module.exports = function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  try {
    const result = selectAutoDrillResource(req.body ?? {});
    return res.status(200).json(result);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return res.status(400).json({ error: 'invalid_request' });
  }
};
