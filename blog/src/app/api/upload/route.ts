import { NextRequest, NextResponse } from 'next/server';

import { fmt } from '@/i18n/format';
import { getT } from '@/i18n/server';
import { apiUser, jsonError, rateLimitedResponse, rejectCrossOrigin } from '@/lib/api';
import { optimizeImage } from '@/lib/image-optimization';
import { detectImageType, IMAGE_MIME, MAX_IMAGE_BYTES, parseImageKind } from '@/lib/image-type';
import { LIMITS, rulesFor } from '@/lib/rate-limit';
import { storageConfigured, uploadImage } from '@/lib/storage';

const mb = (bytes: number) => `${Math.round(bytes / (1024 * 1024))} MB`;

/**
 * Sube una imagen (multipart: `file` y `kind` = cover | avatar | inline) y
 * devuelve su URL pública. El tipo se verifica por los bytes, no por lo que
 * declare el navegador.
 */
export async function POST(request: NextRequest) {
  const crossOrigin = await rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const user = await apiUser();
  if (user instanceof NextResponse) return user;
  const limited = await rateLimitedResponse(rulesFor('upload', LIMITS.upload, { userId: user.id }));
  if (limited) return limited;

  const { t } = await getT();
  const e = t.editor.api;

  if (!storageConfigured()) return jsonError(e.uploadUnavailable, 503);

  // Corta antes de leer el cuerpo si ya declara más de lo permitido.
  const declared = Number(request.headers.get('content-length'));
  const hardCap = Math.max(...Object.values(MAX_IMAGE_BYTES)) + 64 * 1024;
  if (declared > hardCap) return jsonError(fmt(e.tooHeavy, { max: mb(MAX_IMAGE_BYTES.cover) }), 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(e.unreadable, 400);
  }

  const kind = parseImageKind(form.get('kind'));
  if (!kind) return jsonError(e.invalidKind, 400);
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return jsonError(e.chooseImage, 400);
  if (file.size > MAX_IMAGE_BYTES[kind]) {
    return jsonError(fmt(e.tooHeavy, { max: mb(MAX_IMAGE_BYTES[kind]) }), 413);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) return jsonError(e.wrongType, 415);

  try {
    const optimized = await optimizeImage(bytes, type, kind);
    const url = await uploadImage(user.id, kind, optimized.bytes, optimized.type);
    return NextResponse.json({ url, contentType: IMAGE_MIME[optimized.type] }, { status: 201 });
  } catch (error) {
    console.error('[upload] no se pudo subir la imagen', error);
    return jsonError(e.storeFailed, 502);
  }
}
