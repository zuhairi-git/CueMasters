export function allowsOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    const url = new URL(origin);
    if (['http:', 'https:'].includes(url.protocol) && url.host === request.headers.host) return true;
  } catch {
    return false;
  }
  return (process.env.CUE_ALLOWED_ORIGINS ?? '').split(',').some(entry => entry.trim() === origin);
}
