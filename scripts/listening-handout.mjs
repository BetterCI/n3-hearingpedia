// Generate a printable offline copy from the same prompts and controls as the session runner.
import { writeFileSync, readFileSync } from 'node:fs';
import { collection, devices } from '../src/museum/catalog.ts';
import { protocol, tasks } from '../src/museum/protocol.ts';
const file = 'public/museum/listening/protocol.html';
const table = collection
  .map((e) => {
    const task = tasks[e.id],
      pair = (xs) => xs.join('<br>');
    return (
      '<tr><td><b>' +
      pair(e.name) +
      '</b><br>' +
      pair(devices[e.device]) +
      '</td><td>' +
      pair(task.prompt) +
      '</td><td>' +
      pair(e.conditions[0]) +
      '<hr>' +
      task.control +
      ' · ' +
      pair(e.conditions[task.control]) +
      '</td><td>' +
      task.metric +
      '</td></tr>'
    );
  })
  .join('');
const html = `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>聆听与观察 · 主持手册及记录单 | Listening study</title>
<style>
*{box-sizing:border-box}body{font:16px/1.65 system-ui,sans-serif;color:#112c3e;background:#f5f8f8;max-width:1100px;margin:0 auto;padding:32px 4%}
nav{display:flex;align-items:center;gap:16px;flex-wrap:wrap;border-top:1px solid #adc7ce;padding-top:16px}
a{color:#00576a}button{font:inherit;color:white;background:#084959;border:0;border-radius:24px;padding:10px 20px;cursor:pointer}
small{letter-spacing:.09em;color:#216876}h1,h2{font-family:Georgia,serif;line-height:1.25}h1{font-size:clamp(28px,5vw,52px);font-weight:400;margin:10px 0 28px}
h2{margin-top:38px}p{max-width:78ch}p[lang]{color:#3e5965;margin-top:4px}
li{margin:14px 0}section{margin-top:40px;border-top:1px solid #96b9bb}table{border-collapse:collapse;width:100%;font-size:14px;text-align:left;table-layout:fixed}
td,th{border:1px solid #8da3ac;padding:9px;vertical-align:top;overflow-wrap:anywhere}th{background:#e3efef}hr{border:none;border-top:1px solid #bbcdcd}
#form td{height:13mm}.scroll{overflow:auto}.scroll table{min-width:700px}tr{break-inside:avoid}
@page{size:A4 portrait;margin:13mm}
@media print{body{padding:0;background:white;font-size:10pt;line-height:1.35}h1{font-size:19pt}h2{font-size:14pt;margin:10px 0}nav,button{display:none}
body:not(.manual) article,body.manual #form{display:none}section{margin:0;border:0}.scroll{overflow:visible}.scroll table{min-width:0}td,th{font-size:8.6pt;padding:4px}#form td{height:14mm}#form h2{font-size:15pt}.key{break-before:page}}
</style></head><body data-pagefind-ignore>
<nav><a href="../study/">← 盲测 / Session</a><a href="records.xlsx">工作簿 / Workbook</a><a href="../credits.txt">许可 / Credits</a>
<button id="blank">打印空表 / Blank form</button><button id="guide">打印手册 / Manual</button></nav>
<article><p><small>n³ HEARINGPEDIA　/　${protocol}　/　FACILITATOR</small></p>
<h1>主持人手册<br>Listening study</h1>
<b>内部使用。交接前收起本页和工作簿。只把空白记录单交给参与者。</b>
<p lang="en">Keep this guide and the workbook out of view. Hand out only the blank response form.</p>
<ol>
<li>预先确定问题、停止规则、排除标准与数据保存期限。按机构要求完成伦理审查、知情同意及未成年人授权。网页勾选仅表达试测意愿。每人一个随机场次号，不填姓名。<p lang="en">Define hypotheses, stopping, exclusions and retention before recruitment. Follow institutional review, consent and minor assent/guardian procedures. The checkbox records willingness only. Assign one anonymous code per session.</p></li>
<li>首轮设计适合初次知觉。单语全馆 23 次，双语全馆 29 次。语言专项只含五种语音任务。视听专项把单一普通话说话人的两组材料和英语演示分开。分轮对照有学习效应。按入组递增表号，其他设置保持一致，保留随机种子。<p lang="en">Use the first block for first exposures. All tasks take 23 trials in one language or 29 in both. Speech has five tasks. AV separates two sets from one Mandarin speaker and the English demo. Increment lists within each design. Retain the seed. Treat later blocks as potentially primed.</p></li>
<li>用安静房间、有线立体声耳机和同一屏幕。关闭单声道、空间音效和降噪增强。请参与者背对设置页试听两侧，从低音量调到舒适。幻影词另开双音箱场次。记录设备型号、浏览器、距离、房间、显示刷新率与异常。<p lang="en">Use a quiet room, wired stereo and the same display. Turn off mono, spatial effects and enhancements. Keep setup hidden while the participant checks both channels at a comfortable low level. Run phantom words separately with spaced speakers. Document hardware, browser, distance, room, refresh and disruptions.</p></li>
<li>口令为“请看中央，每段结束后按自己的感觉作答。没有标准答案，可以不确定、跳过或退出。” 不示范、不纠正、不解释题意之外的信息。每十次及换轮可休息。中途不适立即停止。<p lang="en">Say “Look at the centre. After each clip, describe what you noticed. There are no right answers. You can be unsure, skip or withdraw.” Avoid examples, feedback or hints. Pause every ten trials or between blocks. Stop for discomfort.</p></li>
<li>先锁定原话，再记录把握程度。纸笔辅助时，按屏幕题号逐字抄入原话，注明代录。提交后才能进入下一题。结束后请参与者交回屏幕，下载 JSON 和 CSV 核对条数并清除。退出删除时不保存。<p lang="en">Lock the free report before ratings. If a scribe is needed, transcribe paper responses exactly in trial order and flag assistance. Take the screen back at the end. Save JSON and CSV, verify counts and reset. Discard on withdrawal.</p></li>
</ol>
<section><h2>记录与复核 / Coding</h2>
<p>从 2.1 版起，parameter 记录该条件实际使用的参数。长延迟为 115 ms，慢速跳跃为 240 ms，同频的频差为 0 Hz。参数不适用时留空。运动适应各条件改用同一探针。比较旧记录时请按版本分组。</p>
<p lang="en">From version 2.1, parameter gives the setting used by the condition. Long lag is 115 ms, slow clicks are 240 ms apart and the same-tone difference is 0 Hz. A blank means the parameter does not apply. Motion conditions now share one probe. Separate protocol versions when comparing records.</p>
<p>保留原始 JSON。CSV 按 UTF-8 文本导入 Trials。另下载盲编码表，只含场次、序号和原话，交给两位独立编码员。先分别编码，后合并到 Coding，再揭盲比较条件。保留其他、不确定、中断、跳过及分歧。按参与者汇总，分开报告首轮、设备、语言与说话人。</p>
<p lang="en">Keep JSON as the master. Import CSV into Trials as UTF-8 text. Download Masked reports for independent coders. Only session, trial and verbatim response are included. Merge into Coding before revealing conditions. Keep other, unsure, interrupted, skipped and disputed cases separate. Summarise per listener by block, device, language and speaker.</p>
<p>麦格克专项每个材料有四种条件。0 为声音配 B 口型，1 配 A 原口型，2 纯听，3 只看 B。按每次发音转写，先核实纯听是否可辨，再比较原口型和重组口型。保留原音、视觉一致、候选融合、组合、其他与无法判断。只看时单列，不把所有偏离当融合。英语 B 未标定。两种语言不可直接作因果比较。</p>
<p lang="en">For AV, 0 pairs sound with mouth B, 1 with original A, 2 is audio alone, 3 is silent B. Transcribe each token. Check audio recognition first. Compare original and recombined reports. Distinguish auditory, visual-consistent, possible fusion, combination, other and ambiguous responses. Code visual-only separately. English B lacks a certified label. Avoid causal comparisons across languages.</p>
<p>音素恢复分开记词义推断与听见的辅音。语音变歌在原话锁定后记录首尾 1–5 分，1 为说话，5 为歌唱，? 单列。正弦语音只把从未听过原话的报告作为无提示基线。幻影词和言语转换保留新读音与顺序，词义变淡另记。</p>
<p lang="en">Separate inferred words from heard consonants. After the free report, rate first and last copies from 1 speech to 5 song, keeping ? separate. Sine replicas count as uncued only before exposure to the original. Record new pronunciations and their order separately from loss of meaning.</p>
<p>结束后再介绍展品和研究目的。任何听法都不用于评价听力或智力。</p><p lang="en">Explain the exhibits and study purpose only after completion. No hearing or intelligence score is derived.</p>
</section>
<section class="key"><h2>23 项主持索引 / Facilitator key</h2>
<p>每组第一项为条件 0，下一项为对照，实际顺序见导出表。指标供编码参考。<br>Mode 0 appears above its comparator. Use the exported order. Codes are suggestions.</p>
<div class="scroll"><table><thead><tr><th>项目与设备<br>Task &amp; device</th><th>提问 / Prompt</th><th>条件 / Conditions</th><th>记录维度 / Code</th></tr></thead><tbody>${table}</tbody></table></div></section></article>
<section id="form"><h2>聆听与观察 / Listening notes</h2>
<p>场次代号 Session _____________　页 Page ____　${protocol}</p>
<p>按屏幕序号记录自己的感受。可以写不确定或跳过。请勿填写姓名。<br>Use the number on screen. Describe your experience. Unsure or skipped is fine. No names.</p>
<table><thead><tr><th style="width:12%">序号<br>Trial</th><th>原话 / Your report</th><th style="width:19%">把握 1 低 – 5 高<br>Confidence</th><th style="width:20%">备注 / Notes</th></tr></thead>
<tbody>${'<tr><td></td><td></td><td></td><td></td></tr>'.repeat(12)}</tbody></table>
<p>如有不适请停止。可随时退出。 Stop for discomfort. You can withdraw at any time.</p></section>
<script>
for(const id of ['blank','guide'])document.getElementById(id).onclick=()=>{document.body.classList.toggle('manual',id==='guide');window.print()};
window.addEventListener('afterprint',()=>document.body.classList.remove('manual'));
</script></body></html>
`;
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8').replaceAll('\r\n', '\n') !== html)
    throw Error('Run node scripts/listening-handout.mjs');
} else writeFileSync(file, html);
