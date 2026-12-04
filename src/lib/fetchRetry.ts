/** Browser fetch that quietly retries once when the server or AI is momentarily busy. */
export async function fetchRetry(url: string, init: RequestInit): Promise<Response> {
  const res = await fetch(url, init);
  if (![502, 503, 504].includes(res.status)) return res;
  await new Promise((r) => setTimeout(r, 4000));
  return fetch(url, init);
}
