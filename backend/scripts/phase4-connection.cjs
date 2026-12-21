const dns = require('node:dns');

function targetUri(uri) {
  const parsed = new URL(uri);
  if (!['mongodb:', 'mongodb+srv:'].includes(parsed.protocol)) throw new Error('Unsupported database URI.');
  if (parsed.pathname && parsed.pathname !== '/' && parsed.pathname !== '/EchoClassDB') throw new Error('Unexpected explicit database target; refusing configuration repair.');
  parsed.pathname = '/EchoClassDB';
  return parsed.toString();
}

async function databaseToolsUri(uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== 'mongodb+srv:') return uri;
  // Go database tools do not inherit Node's process-local resolver. Resolve SRV
  // and TXT through that resolver and use equivalent TLS seeds only in memory.
  const records = await dns.promises.resolveSrv(`_mongodb._tcp.${parsed.hostname}`);
  if (!records.length || records.some(row => !row.name.endsWith('.' + parsed.hostname.split('.').slice(1).join('.')))) throw new Error('Unexpected MongoDB SRV records.');
  const txt = await dns.promises.resolveTxt(parsed.hostname);
  const options = new URLSearchParams(txt.map(parts => parts.join('')).join('&'));
  for (const [key, value] of parsed.searchParams) options.set(key, value);
  if (!options.has('authSource')) options.set('authSource', 'admin');
  if (!options.has('tls') && !options.has('ssl')) options.set('tls', 'true');
  const credentials = parsed.username ? `${parsed.username}:${parsed.password}@` : '';
  return `mongodb://${credentials}${records.map(row => `${row.name}:${row.port}`).join(',')}${parsed.pathname}?${options}`;
}

module.exports = { targetUri, databaseToolsUri };
