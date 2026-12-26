const questions = [
  {
    kind: 'snr',
    index: 4,
    topic: '读懂噪声底',
    prompt: '4 kHz 处响应级为 −12 dB SPL，噪声底为 −15 dB SPL。信噪比是多少？',
    options: ['−27 dB', '3 dB', '12 dB'],
    correct: 1,
    explain: '响应级减去噪声底，−12 − (−15) = 3 dB。声压级为负，仍然可以高于噪声底。',
  },
  {
    kind: 'dp',
    index: 2,
    topic: '标点与提取',
    prompt: 'f₂ 为 2 kHz，频率比为 1.20。图上这个点的响应是在哪个频率提取的？',
    options: ['约 1.67 kHz', '2 kHz', '约 1.33 kHz'],
    correct: 2,
    explain: '先用 2 ÷ 1.20 得到 f₁ 约 1.67 kHz，再计算 2f₁−f₂，得 1.33 kHz。横轴标的是 f₂。',
  },
  {
    kind: 'phase',
    index: 1,
    topic: '两源干涉',
    prompt: '其他条件不变，两源相位差从 0° 调至 180°。为什么图中的响应变弱了？',
    options: ['两源相互抵消了一部分', '噪声底自动升高', '平均次数降到了原来的一半'],
    correct: 0,
    explain: '本例两源的相对幅度为 1 和 0.8。同相合成是 1.8，反相时只剩 0.2。一次低响应不能直接确定病因。',
  },
  {
    kind: 'te',
    index: 0,
    topic: '平均与差分',
    prompt: '保持图中的分析窗不变。按理想随机噪声模型，将 64 次平均增加到 256 次，差分噪声会怎样变化？',
    options: ['噪声底降低约 3 dB', '噪声底降低约 6 dB', '噪声底不变'],
    correct: 1,
    explain: '次数变为四倍，随机噪声的均方根幅度约减半。20 log₁₀(0.5) 约为 −6.02 dB。',
  },
  {
    kind: 'screen',
    index: 2,
    topic: '记录质量',
    prompt: '图中右耳有多个频点信噪比较高，但采集时探头不稳。按本练习的规则，该怎样处理？',
    options: ['直接记作通过', '直接记作未通过', '稳定探头后重新采集'],
    correct: 2,
    explain: '先检查记录质量。增大平均次数不能替代探头稳定性检查，本次标为「先复测」。',
  },
  {
    kind: 'dp',
    index: 1,
    topic: '解释边界',
    prompt: '如果双耳均获得符合本题通过条件的记录，可以从中得出什么结论？',
    options: ['两耳记录均满足本次模拟方案的判据', '两耳所有频率的听阈都正常', '可以排除听神经功能异常'],
    correct: 0,
    explain:
      'OAE 反映耳蜗机械活动，记录还受耳道和中耳传输影响。通过不能给出纯音听阈，也不能排除听神经功能异常。',
  },
] as const;

const get = (id: string) => document.getElementById(id)!;
export function createQuiz(plot: (kind: string, index: number) => void) {
  let current = 0;
  const answers: number[] = [];
  const next = get('advance') as HTMLButtonElement;
  function draw() {
    const done = current === questions.length;
    const q = questions[Math.min(current, questions.length - 1)];
    const chosen = answers[current];
    const score = answers.filter((a, i) => a === questions[i].correct).length;
    plot(q.kind === 'snr' && chosen !== undefined ? 'dp' : q.kind, q.index);
    get('topic').textContent = q.topic;
    get('round').textContent = done ? '本轮完成' : `第 ${current + 1} / ${questions.length} 题`;
    get('score').textContent = `答对 ${score} / ${questions.length}`;
    get('prompt').textContent = done ? '下方可回顾每题的答案和依据。' : q.prompt;
    get('review').hidden = !done;
    get('options').replaceChildren();
    next.hidden = done;
    next.disabled = chosen === undefined;
    next.textContent = current === questions.length - 1 ? '查看回顾' : '下一题';
    get('explain').textContent = done
      ? `共答对 ${score} 题。可切换到其他实验验证你的判断。`
      : chosen === undefined
        ? '根据图中的数据选择一项，提交后查看解析。'
        : (chosen === q.correct ? '答对了。' : '再看一下。正确答案是「' + q.options[q.correct] + '」。') +
          q.explain;
    if (done) {
      get('review-list').innerHTML = questions
        .map(
          (item, i) =>
            `<li><b>${answers[i] === item.correct ? '正确' : '需复习'} · ${item.topic}</b>　${item.prompt}<p>你的选择「${item.options[answers[i]]}」 · 答案「${item.options[item.correct]}」</p><p>${item.explain}</p></li>`,
        )
        .join('');
      return;
    }
    q.options.forEach((option, i) => {
      const b = document.createElement('button');
      b.disabled = chosen !== undefined;
      const mark = b.disabled ? (i === q.correct ? '✓ ' : i === chosen ? '× ' : '') : '';
      if (mark) b.className = i === q.correct ? 'ok' : 'over';
      b.textContent = mark + String.fromCharCode(65 + i) + '　' + option;
      b.onclick = () => {
        answers[current] = i;
        draw();
        next.focus({ preventScroll: true });
      };
      get('options').append(b);
    });
  }
  next.onclick = () => {
    if (next.disabled) return;
    current++;
    draw();
    if (current === questions.length) get('review').scrollIntoView({ block: 'nearest' });
    else get('options').querySelector('button')?.focus({ preventScroll: true });
  };
  get('restart').onclick = () => {
    current = 0;
    answers.length = 0;
    draw();
  };
  return draw;
}
