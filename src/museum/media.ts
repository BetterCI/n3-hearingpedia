import { speechIDs, type ID } from './catalog.ts';
import { fs, type Input } from './sound.ts';

export type Language = 'zh' | 'en';
export type Source = { key: string; input?: Input; face?: HTMLImageElement };
export type LocalSet = {
  code: string;
  language: Language;
  clip: Float32Array;
  faces: [HTMLImageElement, HTMLImageElement];
};
export function material(id: ID, language: Language, alternate = false) {
  if (id === 'mcgurk') return language === 'en' ? 'syllable' : alternate ? 'listening/pa' : 'listening/ba';
  if (!speechIDs.includes(id)) return '';
  // Independent texts in the primary battery. The vocabulary of set II overlaps across items.
  const parallel = id === 'phantom' ? alternate : !alternate;
  return parallel ? 'listening/' + id + '-' + language : language;
}
export function pcm(bytes: ArrayBuffer) {
  const v = new DataView(bytes);
  if (
    v.byteLength < 44 ||
    v.getUint32(0) !== 0x52494646 ||
    v.getUint32(8) !== 0x57415645 ||
    v.getUint32(12) !== 0x666d7420 ||
    v.getUint16(20, true) !== 1 ||
    v.getUint32(24, true) !== fs ||
    v.getUint16(22, true) !== 1 ||
    v.getUint16(34, true) !== 16
  )
    throw Error('Expected PCM16 mono 16 kHz');
  for (let off = 12; off + 8 <= bytes.byteLength;) {
    const length = v.getUint32(off + 4, true);
    if (off + 8 + length > bytes.byteLength) throw Error('Invalid WAV length');
    if (v.getUint32(off) === 0x64617461) {
      if (!length || length % 2 || length > fs * 20) throw Error('Invalid PCM');
      return Float32Array.from({ length: length / 2 }, (_, i) => v.getInt16(off + 8 + 2 * i, true) / 32768);
    }
    off += 8 + length + (length % 2);
  }
  throw Error('Missing PCM');
}
const clips = new Map<string, Input>();
const images = new Map<string, HTMLImageElement>();
async function request(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw Error('Media unavailable');
  return response;
}
async function face(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  if (img.naturalWidth !== 3200 || img.naturalHeight !== 2880) throw Error('Invalid film size');
  return img;
}
export async function loadSet(file: File): Promise<LocalSet> {
  if (file.size > 5000000) throw Error('File too large');
  const d = JSON.parse(await file.text());
  if (
    d.version !== 1 ||
    typeof d.code !== 'string' ||
    !/^[A-Z][0-9]{2,4}$/.test(d.code) ||
    !['en', 'zh'].includes(d.language) ||
    !Array.isArray(d.faces) ||
    d.faces.length !== 2
  )
    throw Error('Invalid pack');
  const clip = pcm(Uint8Array.from(atob(d.pcm), (ch) => ch.charCodeAt(0)).buffer);
  if (clip.length !== 76800 || !clip.some((v) => Math.abs(v) > 0.01)) throw Error('Invalid sound');
  const decode = (v: string) => {
    if (typeof v !== 'string' || !v.startsWith('UklGR') || !/^[a-zA-Z0-9+/=]+$/.test(v))
      throw Error('Invalid film');
    return face('data:image/webp;base64,' + v);
  };
  return {
    code: d.code,
    language: d.language,
    clip,
    faces: [await decode(d.faces[0]), await decode(d.faces[1])],
  };
}
export async function loadSpeech(base: string, key: string, language: Language, tracks: boolean) {
  const cacheKey = base + key;
  if (!clips.has(cacheKey)) {
    const clip = pcm(await (await request(cacheKey + '.wav')).arrayBuffer());
    clips.set(cacheKey, { clip, en: language === 'en', parallel: key.startsWith('listening/') });
  }
  const input = clips.get(cacheKey)!;
  if (tracks && !input.tracks) input.tracks = await (await request(cacheKey + '.json')).json();
  return input;
}
export async function source(
  base: string,
  id: ID,
  language: Language,
  alternate: boolean,
  m: number,
  local?: LocalSet,
): Promise<Source> {
  const key = material(id, language, alternate);
  if (!key) return { key: 'synth' };
  const index = m === 1 ? 0 : 1;
  if (local && id === 'mcgurk') {
    if (local.language !== language) throw Error('Language mismatch');
    return {
      key: 'local/' + local.code,
      input: { clip: local.clip, en: language === 'en' },
      face: m === 2 ? undefined : local.faces[index],
    };
  }
  const input = await loadSpeech(base, key, language, id === 'sine');
  if (id !== 'mcgurk' || m === 2) return { key, input };
  const url = base + (language === 'en' ? 'lips' + index : index ? 'listening/ka' : key) + '.webp';
  if (!images.has(url)) images.set(url, await face(url));
  return { key, input, face: images.get(url) };
}
