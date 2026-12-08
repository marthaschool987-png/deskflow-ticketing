export function createApi(fetcher = fetch, timeoutMs = 15000) {
  return async (path, method = 'GET', body) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const uncertain = method === 'GET' ? '' : ' The change may have reached the server. Check the ticket before submitting again.';
    try {
      let response;
      try {
        response = await fetcher(`/api${path}`, {
          method, signal: controller.signal,
          headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body)
        });
      } catch {
        throw new Error((controller.signal.aborted ? 'The request timed out.' : 'Cannot reach the server. Check your connection and that the server is running.') + uncertain);
      }
      let result;
      try { result = await response.json(); }
      catch { throw new Error('The server returned an unreadable response. Please try refreshing.' + uncertain); }
      if (!response.ok) {
        const error = new Error(result.error || `Request failed (${response.status}).`);
        error.status = response.status;
        throw error;
      }
      return result;
    } finally { clearTimeout(timeout); }
  };
}
export const api = createApi();
