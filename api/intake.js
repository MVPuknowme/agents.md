module.exports = function handler(_req, res) {
  res.status(200).json({
    intake: 'operator-reviewed',
    activation: 'disabled',
    privateKeysAccepted: false,
  });
};
