module.exports = function handler(_req, res) {
  res.status(200).json({
    stripeDeviceLink: 'placeholder',
    activation: false,
    liveCharge: false,
    secretKeysExposed: false,
  });
};
