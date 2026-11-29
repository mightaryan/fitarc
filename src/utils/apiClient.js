export async function apiRequest(url, options = {}) {
  const { method = 'GET', body = undefined, headers = {} } = options;
  try {
    const resp = await fetch(url, {
      method,
      credentials: 'include',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await resp.json().catch(() => ({}));
    return {
      ok: resp.ok && data?.ok !== false,
      status: resp.status,
      ...data,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err?.message || 'Unable to reach backend API server.',
    };
  }
}
