"""复算虚拟双模与双侧人工耳蜗实验室的逐组记录。仅使用标准库。"""
import csv
import sys
from pathlib import Path
from collections import defaultdict

LABELS = {"ci": "单侧 CI", "ha": "单侧助听器", "bimodal": "双模", "bilateral": "双侧 CI"}


def analyse(path):
    scores = defaultdict(list)
    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    if not rows:
        print(path, "没有已提交的记录")
        return
    print(path, rows[0]["source"], "随机种子", rows[0]["seed"])
    for row in rows:
        hits = sum(row[f"t{i}"] == row[f"a{i}"] for i in range(1, 4))
        if hits != int(row["hits"]) or int(hits == 3) != int(row["triplet_correct"]):
            raise ValueError("计分不一致，组号 " + row["trial"])
        scores[row["path"]].append(hits)
    rates = {key: sum(vals) * 100 / (3 * len(vals)) for key, vals in scores.items()}
    for key, name in LABELS.items():
        if key not in scores:
            continue
        values = scores[key]
        n = len(values)
        diff = ""
        if key != "ci" and "ci" in rates:
            diff = f" 相对单侧 CI {rates[key]-rates['ci']:+.1f} 个百分点"
        print(f"{name} 逐字 {sum(values)}/{3*n} ({rates[key]:.1f}%)"
              f" 整组 {values.count(3)}/{n} ({values.count(3)*100/n:.1f}%){diff}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("用法  python analyse_bimodal.py 记录.csv [更多记录.csv ...]")
    for name in sys.argv[1:]:
        analyse(Path(name))
