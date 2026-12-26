export async function readJsonBody(request) {
  try {
    const body = await request.json();
    return { ok: true, body: body && typeof body === 'object' ? body : {} };
  } catch {
    return { ok: false, error: 'Invalid JSON body' };
  }
}
