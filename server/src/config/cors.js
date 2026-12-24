const getAllowedOrigins = () => {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  const origins = raw
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (origins.length === 0) {
    return 'http://localhost:5173';
  }

  return origins.length === 1 ? origins[0] : origins;
};

module.exports = { getAllowedOrigins };
