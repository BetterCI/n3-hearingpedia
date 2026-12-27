"""复算虚拟双耳与空间听觉实验室的 CSV。仅依赖 Python 3 标准库。
运行 python analyse_spatial.py spatial-locate-real-2026.csv
多份文件按轮分别计算，不混合本人和模拟作答。
"""
import csv
import sys
from collections import defaultdict
from statistics import mean


def analyse(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    if not rows:
        raise ValueError("空记录")
    first = rows[0]
    locate = first["task"] == "locate"
    print(path, first["source"], first["task"], "seed", first["seed"])
    errors, sides, words, hits = (defaultdict(list) for _ in range(4))
    for n, row in enumerate(rows, 1):
        if int(row["trial"]) != n or any(row[k] != first[k] for k in ("source", "seed", "task", "repeats")):
            raise ValueError("需要单轮原始顺序的记录")
        c = row["condition"]
        if locate:
            a, b = int(row["source_deg"]), int(row["answer_deg"])
            delta = abs((b - a + 180) % 360 - 180)
            errors[c].append(delta)
            hits[c].append(delta == 0)
            if 90 not in (abs(a), abs(b)):
                sides[c].append((abs(a) < 90) != (abs(b) < 90))
        else:
            score = sum(row[f"target{i}"] == row[f"answer{i}"] for i in range(1, 4))
            words[c].append(score / 3)
            hits[c].append(score == 3)
        if int(row["correct"]) != hits[c][-1]:
            raise ValueError(f"第 {n} 次计分不一致")
    for key, items in hits.items():
        print(f"{key}，正确 {sum(items)}/{len(items)} = {mean(items):.1%}")
        if locate:
            print(f"平均绝对误差 {mean(errors[key]):.1f}°")
            if sides[key]:
                print(f"前后混淆 {sum(sides[key])}/{len(sides[key])}")
        else:
            print(f"逐词正确率 {mean(words[key]):.1%}")
    if not locate and all(len(hits[c]) == int(first["repeats"]) for c in ("同向", "分开")):
        print(f"分开减同向（百分点） {100*(mean(hits['分开'])-mean(hits['同向'])):+.1f}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for filename in sys.argv[1:]:
        analyse(filename)
