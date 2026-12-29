import { modelPath, models } from '../../lib/history-instruments/models';
import type { APIRoute } from 'astro';
import { pieces, pair } from '../../data/history/catalog';
import { halls, future, recordings, debates } from '../../data/history/guide';
import { tasks } from '../../data/history/tasks';
import { methods } from '../../data/history/methods';
import {
  additions,
  devices,
  evidence,
  kinds,
  recordPath,
  studies,
  labPath,
  studyPath,
} from '../../data/history/archive';
import { notes, notePath } from '../../data/history/chronology';

export const getStaticPaths = () => ['history', 'future'].map((scope) => ({ params: { scope } }));
export const GET: APIRoute = ({ params }) => {
  const records =
    params.scope === 'future'
      ? [
          ...future.map((f) => ({
            path: 'future/#f' + f.id,
            title: f.text[0],
            body: [f.year, ...f.text.flat()].join(' '),
          })),
          {
            path: 'future/#last',
            title: ['人类最后一双天然的耳朵', 'The last pair of natural human ears'],
            body: recordings.flatMap((r) => [...r.title, ...r.caption]).join(' '),
          },
        ]
      : [
          ...pieces.map((p) => ({
            path: 'exhibit/' + p.id + '/',
            title: p.title,
            body: [
              p.id,
              ...p.date,
              ...p.people,
              ...p.question,
              ...p.observation,
              ...p.result,
              ...p.limit,
              tasks[+p.id][0],
              ...methods[+p.id - 1],
            ].join(' '),
          })),
          ...notes.map((m) => ({
            path: notePath(m),
            title: m.title,
            body: [...m.date, ...m.people, ...m.observation].join(' '),
          })),
          ...halls.map((h) => ({
            path: 'hall/' + h.id + '/',
            title: h.title,
            body: [...h.story, ...h.sub].join(' '),
          })),
          ...additions.map((m) => ({
            path: recordPath(m),
            title: m.title,
            body: [
              ...m.date,
              ...m.people,
              ...m.observation,
              ...kinds[m.kind],
              m.original,
              m.authors,
              ...evidence[m.access],
            ].join(' '),
          })),
          ...models.map((m) => {
            const d = devices.find((item) => item.key === 'device-' + m.key)!;
            return {
              path: modelPath(m.key) + '/',
              title: ['三维模型 · ' + d.title[0], '3D model · ' + d.title[1]],
              body: ['三维模型 3D', d.version, d.referenceYear, ...m.parts, m.knob, m.result].join(' '),
            };
          }),
          ...devices.map((d) => ({
            path: studyPath(d.key),
            title: d.title,
            body: [d.version, d.referenceYear, ...d.observation, d.collection].join(' '),
          })),
          ...studies.map((m) => ({
            path: studyPath(m.experiment.key),
            title: ['实验 · ' + m.title[0], 'Experiment · ' + m.title[1]],
            body: [m.year, ...m.people, ...m.observation, ...m.experiment.method, ...m.experiment.limit].join(
              ' ',
            ),
          })),
          ...studies.map((m) => ({
            path: labPath(m.experiment.key) + '/',
            title: ['实时仿真 · ' + m.title[0], 'Live simulation · ' + m.title[1]],
            body: [m.year, ...m.people, m.authors, ...m.experiment.method, m.doi].join(' '),
          })),
          ...debates.map((d, i) => ({
            path: 'debates/#d' + i,
            title: pair(d[1]),
            body: d.slice(2, 5).join(' '),
          })),
        ];
  return Response.json(records);
};
