import { audiometry } from './audiometry.ts';
import { casebook } from './casebook.ts';
import { ciMap } from './ci-map.ts';
import { hearingAid } from './hearing-aid.ts';
import { people, roster, type Person } from './hospital.ts';
import { realEar } from './real-ear.ts';
import { bilateralLab, speechInNoise } from './research-labs.ts';

// The first concepts relate to the conversation. The remaining ones follow the
// readings of the linked instrument, including its actual tab or case number.
const stations = {
  zhao: [realEar, ['real-ear-measurement', 'hearing-aid-prescription', 'speech-intelligibility']],
  xiuxia: [audiometry, ['pure-tone-audiometry', 'audiometric-calibration', 'masking']],
  li: [casebook, ['hearing-loss', 'speech-audiometry', 'listening-effort']],
  wei: [ciMap, ['cochlear-implant', 'cochlear-implant-coding-strategies', 'dynamic-range']],
  chen: [hearingAid, ['hearing-aid', 'auditory-plasticity', 'auditory-brainstem-response', 'room-acoustics']],
  zhou: [speechInNoise, ['speech-intelligibility', 'masking', 'auditory-scene-analysis']],
  xiaolu: [bilateralLab, ['binaural-integration', 'spatial-hearing', 'artificial-hearing']],
} as const;

export function stationLinks(key: Person) {
  const [lab, first] = stations[key];
  if (people[key].lab !== lab.id) throw new Error('Inconsistent clinic lab ' + key);
  const targets = new Map<string, string>();
  for (const slug of first) targets.set(slug, '');
  for (const reading of lab.readings) {
    const anchor =
      'view' in reading
        ? '#' + reading.view
        : 'caseId' in reading
          ? '#case-' + reading.caseId
          : key === 'xiuxia' && reading.slug === 'masking'
            ? '#masking'
            : '';
    targets.set(reading.slug, anchor);
  }
  return Array.from(targets, ([slug, anchor]) => ({ slug, anchor }));
}

export const clinicLinks = roster.map((key) => ({ key, topics: stationLinks(key) }));
export function clinicFor(slug: string) {
  return clinicLinks
    .filter((station) => station.topics.some((t) => t.slug === slug))
    .sort((a, b) => a.topics.findIndex((t) => t.slug === slug) - b.topics.findIndex((t) => t.slug === slug));
}
