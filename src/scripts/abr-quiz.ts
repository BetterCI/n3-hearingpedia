const questions = [
  {
    kind: 'delay',
    topic: '波间期',
    prompt: 'I 波在 2.50 ms，V 波在 6.30 ms。I–V 间期是多少？',
    options: ['2.50 ms', '3.80 ms', '6.30 ms'],
    answer: 1,
    reason: '用 V 波潜伏期减去 I 波潜伏期。共同延迟的 0.80 ms 在相减后抵消。',
  },
  {
    kind: 'missing',
    topic: '缺失标记',
    prompt: '这条记录里 I 波不清。哪些波间期仍有足够的标记可供计算？',
    options: ['I–III 和 I–V', '只算 I–V', '只算 III–V'],
    answer: 2,
    reason: 'III 和 V 都可以标记。不能用另一条波形的 I 波位置补出本次记录的间期。',
  },
  {
    kind: 'noise',
    topic: '残余噪声',
    prompt: '20 dB nHL 时的两次记录如图。本练习将半差均方根上限设为 0.040 μV，该怎样记录？',
    options: ['不确定，增加平均次数再看', '直接记为未检出', '选最大的波峰作为 V 波'],
    answer: 0,
    reason: '两次记录的差异过大。质量不足时既不能认定未检出，也不能凭单次起伏标为响应。',
  },
  {
    kind: 'threshold',
    topic: '限制阈值范围',
    prompt: '30 dB nHL 有可重复响应，另一次在 20 dB nHL 的记录质量足够且未检出。哪种写法保留了测量精度？',
    options: ['阈值恰为 25 dB nHL', '阈值在 (20, 30] dB nHL', '行为听阈为 30 dB HL'],
    answer: 1,
    reason: '记录只将响应阈值限定在两个测试声级之间。没有测量中点，也没有获得行为听阈。',
  },
  {
    kind: 'artifact',
    topic: '极性与对照',
    prompt: '阻断模拟声路后，半差仍有早期振荡。哪一种解释与图中现象相符？',
    options: ['一定来自听神经', '一定来自耳蜗微音器电位', '仍可能是随极性反转的设备伪迹'],
    answer: 2,
    reason: '阻断声路不一定切断电磁耦合。设备伪迹也能随刺激反转，在半差中保留下来。',
  },
  {
    kind: 'scale',
    topic: '声级标度',
    prompt: '图中短声刺激使用 dB nHL。能否扣掉一个固定值，得到所有频率的行为听阈？',
    options: ['不能，需要相应刺激与程序的校正依据', '可以，统一扣 10 dB', '可以，dB nHL 可以直接当作 dB eHL'],
    answer: 0,
    reason: '参考零点和校正取决于具体条件。短声响应也不能代替一整张分频率的听力图。',
  },
] as const;
const get = (id: string) => document.getElementById(id)!;
export function createChallenge(plot: (kind: string) => void) {
  let step = 0;
  const answers: number[] = [];
  const next = get('advance') as HTMLButtonElement;
  function draw() {
    const done = step === questions.length;
    const q = questions[Math.min(step, questions.length - 1)];
    const chosen = answers[step],
      score = answers.filter((a, i) => a === questions[i].answer).length;
    plot(q.kind);
    get('topic').textContent = q.topic;
    get('round').textContent = done ? '本轮完成' : `第 ${step + 1} / ${questions.length} 题`;
    get('score').textContent = `答对 ${score} / ${questions.length}`;
    get('question').textContent = done ? '下方列出了每题的判读依据。' : q.prompt;
    next.disabled = chosen === undefined;
    next.hidden = done;
    next.textContent = step === questions.length - 1 ? '查看回顾' : '下一题';
    get('review').hidden = !done;
    get('options').replaceChildren();
    if (done) {
      get('feedback').textContent = `本轮答对 ${score} 题。可以切换回其他实验验证答案。`;
      get('review-list').innerHTML = questions
        .map(
          (item, i) =>
            `<li><b>${answers[i] === item.answer ? '正确' : '需复习'} · ${item.topic}</b>　${item.prompt}<p>你的选择「${item.options[answers[i]]}」 · 答案「${item.options[item.answer]}」</p><p>${item.reason}</p></li>`,
        )
        .join('');
      return;
    }
    get('feedback').textContent =
      chosen === undefined
        ? '选择一项，提交后查看解析。'
        : (chosen === q.answer ? '答对了。' : '再看一下。正确答案是「' + q.options[q.answer] + '」。') +
          q.reason;
    q.options.forEach((text, i) => {
      const b = document.createElement('button');
      b.disabled = chosen !== undefined;
      const mark = b.disabled ? (q.answer === i ? '✓ ' : i === chosen ? '× ' : '') : '';
      b.textContent = mark + String.fromCharCode(65 + i) + '　' + text;
      if (mark) b.className = q.answer === i ? 'ok' : 'over';
      b.onclick = () => {
        answers[step] = i;
        draw();
        next.focus({ preventScroll: true });
      };
      get('options').append(b);
    });
  }
  get('restart').onclick = () => {
    answers.length = 0;
    step = 0;
    draw();
  };
  next.onclick = () => {
    if (next.disabled) return;
    step++;
    draw();
    if (step === questions.length) get('review').scrollIntoView({ block: 'nearest' });
    else get('options').querySelector('button')?.focus({ preventScroll: true });
  };
  return draw;
}
