// A reverse proxy is trusted only when explicitly configured on this host.
// Keep development origins out of production browser access policy.
export function httpConfiguration(env: NodeJS.ProcessEnv = process.env) {
  const production = env.NODE_ENV === 'production';
  const configured = env.CORS_ORIGIN || (production ? '' : 'http://localhost:5173');
  if (production) {
    let origin: URL;
    try { origin = new URL(configured); } catch { throw new Error('Production requires a valid HTTPS CORS_ORIGIN.'); }
    if (origin.protocol !== 'https:' || origin.origin !== configured || origin.username || origin.password) throw new Error('Production CORS_ORIGIN must be one HTTPS origin without a path.');
  }
  if (env.TRUST_PROXY_LOOPBACK && !['true', 'false'].includes(env.TRUST_PROXY_LOOPBACK)) throw new Error('TRUST_PROXY_LOOPBACK must be true or false.');
  return {
    origins: production ? [configured] : [...new Set([configured, 'http://localhost:5173', 'http://localhost:3000', 'http://localhost:8081'])],
    trustLoopbackProxy: env.TRUST_PROXY_LOOPBACK === 'true',
  };
}
