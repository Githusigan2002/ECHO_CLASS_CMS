const http = require('node:http');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// A physical phone only needs to reach Metro over Wi-Fi. The API stays on the PC.
config.server.enhanceMiddleware = (metroMiddleware) => (req, res, next) => {
  if (!req.url?.startsWith('/api/')) {
    return metroMiddleware(req, res, next);
  }

  const backend = http.request({
    hostname: '127.0.0.1',
    port: 5000,
    path: req.url,
    method: req.method,
    headers: { ...req.headers, host: '127.0.0.1:5000' },
  }, (response) => {
    res.writeHead(response.statusCode, response.headers);
    response.on('error', (error) => res.destroy(error));
    response.pipe(res);
  });

  backend.on('error', () => {
    if (res.headersSent) return res.destroy();
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Start the local ECHO CLASS backend on port 5000.' }));
  });
  res.on('close', () => backend.destroy());
  req.pipe(backend);
};

module.exports = config;
