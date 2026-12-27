"""复算噪声下言语感知实验的单轮记录。仅用 Python 3 标准库。
运行 python analyse_speech_in_noise.py mandarin-bild-real-2026.csv
也可以一次传入多份文件。各自分析，不合并本人和模拟数据。
"""
import csv
import sys
from collections import Counter, defaultdict
from statistics import mean


def analyse(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    if not rows:
        raise ValueError("未发现试次")
    info = rows[0]
    mode = info["protocol"]
    items = "0123456789" if info["material"] == "digits" else "鼠牛虎兔龙蛇马羊猴鸡狗猪"
    keys = ("source", "protocol", "material", "seed", "start_db", "planned_max")
    print(path, *(info[k] for k in keys[:4]))
    matrix, buckets, ratings = Counter(), defaultdict(list), []
    steps = defaultdict(list)
    groups = hits = 0
    for i, row in enumerate(rows, 1):
        if int(row["trial"]) != i or any(row[k] != info[k] for k in keys):
            raise ValueError("需要按原顺序导出的单轮记录")
        pairs = [(row[f"target_{j}"], row[f"answer_{j}"]) for j in (1, 2, 3)]
        n = sum(a == b for a, b in pairs)
        if n != int(row["hits"]) or int(n == 3) != int(row["all_correct"]):
            raise ValueError(f"第 {i} 组计分不一致")
        hits += n
        groups += n == 3
        matrix.update(pairs)
        if row["perceived"]:
            ratings.append((int(row["perceived"]), n))
        phase, snr = row["phase"], int(row["snr_db"])
        if mode in ("srt", "bild"):
            steps[phase].append((snr, n == 3))
        else:
            buckets[(row["noise"], phase, snr)].append(n == 3)
    print(f"整组 {groups}/{len(rows)} = {groups/len(rows):.1%}，逐词 {hits}/{3*len(rows)} = {hits/(3*len(rows)):.1%}")
    if ratings:
        rated, actual = zip(*ratings)
        print(f"有自评的 {len(ratings)} 组，平均估计 {mean(rated):.2f} 项，实际 {mean(actual):.2f} 项")
    for (noise, phase, snr), scores in sorted(buckets.items()):
        print(f"{noise} {phase} {snr:+d} dB，整组 {sum(scores)}/{len(scores)} = {mean(scores):.1%}")

    # 各条件独立重建阶梯，夹在边界未移动时不改变上次方向。
    thresholds = {}
    for phase, series in steps.items():
        level, previous, turns = int(info["start_db"]), 0, []
        for snr, correct in series:
            if snr != level:
                raise ValueError("阶梯级别与作答不一致")
            direction = -1 if correct else 1
            if previous and direction != previous:
                turns.append(snr)
            step = 2 if len(turns) >= 2 else 4
            level = min(16, max(-24, level + direction * step))
            if level != snr:
                previous = direction
        print(phase, "转折点", turns)
        if len(turns) == 6:
            thresholds[phase] = mean(turns[-4:])
            print(f"SRT = {thresholds[phase]:.1f} dB SNR")
        else:
            print("未完成六次转折，不估计阈值")
    if mode == "bild" and len(thresholds) == 2:
        print(f"BILD = {thresholds['N0S0'] - thresholds['N0Spi']:.1f} dB")
    print("目标/作答", *items, sep="\t")
    for a in items:
        print(a, *(matrix[a, b] for b in items), sep="\t")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for filename in sys.argv[1:]:
        analyse(filename)
