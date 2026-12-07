export async function api(path, { method = 'GET', body, signal } = {}) {
  const sendsJson = method === 'POST' || method === 'PUT';
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      headers: sendsJson ? { 'Content-Type': 'application/json' } : undefined,
      body: sendsJson ? JSON.stringify(body ?? {}) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Could not connect to Sweety. Check your connection and try again.');
  }

  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error ?? 'Sweety could not complete your request. Try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}
