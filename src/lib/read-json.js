const MAX_JSON_BYTES = 64 * 1024;

export async function readJsonBody(request) {
  try {
    const declared = Number(request.headers.get('content-length') || 0);
    if (Number.isFinite(declared) && declared > MAX_JSON_BYTES) {
      return { ok: false, error: 'Request body is too large' };
    }

    const raw = await request.text();
    if (raw.length > MAX_JSON_BYTES) {
      return { ok: false, error: 'Request body is too large' };
    }
    if (!raw.trim()) {
      return { ok: true, body: {} };
    }

    const body = JSON.parse(raw);
    return { ok: true, body: body && typeof body === 'object' ? body : {} };
  } catch {
    return { ok: false, error: 'Invalid JSON body' };
  }
}
