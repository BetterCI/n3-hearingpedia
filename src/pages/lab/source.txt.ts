import type { APIRoute } from 'astro';

export const prerender = true;
const source = import.meta.glob<string>(
  [
    '../../lib/studio/*.ts',
    '../../scripts/studio-*.ts',
    '../../components/Study*.astro',
    '../../styles/studio.css',
    '../../styles/experiment.css',
    '../../data/studies.ts',
  ],
  { eager: true, query: '?raw', import: 'default' },
);

export const GET: APIRoute = () => {
  const notes = [
    'n³ Hearingpedia · Labs 教学模型源码',
    '各文件按项目路径分隔。计算部分可脱离浏览器运行，界面部分需要原项目中的 Astro 布局与资源。',
    '按分隔行恢复 src/lib/studio 中的 .ts 文件后，在项目根目录运行 Node.js 24。',
    '示例可保存为 example.mjs，再执行 node example.mjs。',
    "import {models} from './src/lib/studio/index.ts';",
    "import {initial,defaults} from './src/lib/studio/core.ts';",
    "const id='abr', spec=models[id];",
    'console.log(spec.run(defaults(spec),initial(id)));',
    '需语音输入的模型使用 16 kHz 单声道 Float32Array，state.a 和 state.b 各 48,000 点。素材未包含在此文件中。',
    '心理声学试次的生成与分析见 trials.ts。参数 JSON 记录控件、种子和编辑内容，不含本地音频。',
    '简化模型不能用作临床、诊断、设备编程或精密计时工具。',
  ];
  return new Response(
    [
      ...notes,
      ...Object.entries(source).map(([file, body]) => '\n===== src/' + file.slice(6) + ' =====\n' + body),
    ].join('\n'),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
};
