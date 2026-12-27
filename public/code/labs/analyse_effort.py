"""复算虚拟听觉努力实验室的行为记录或模拟瞳孔轨迹。仅需 Python 3 标准库。"""
import csv
import sys
from pathlib import Path
from statistics import mean, median


def ratio(count, n):
    return f"{count}/{n} ({100 * count / n:.1f}%)" if n else "—"


def pupil(rows):
    for side in ("a", "b"):
        key = side + "_mm"
        base = mean(float(r[key]) for r in rows if r["baseline_window"] == "1" and r[key])
        samples = [(float(r[key]) - base, r["time_s"]) for r in rows
                   if r["analysis_window"] == "1" and r[key]]
        peak, t = max(samples, key=lambda x: x[0])
        print(f"{side.upper()}  基线 {base:.2f} mm  有效点 {len(samples)}  "
              f"平均变化 {mean(x for x, _ in samples):.3f} mm  峰值 {peak:.3f} mm @ {t} s")


def behavior(rows):
    baseline = None
    task = rows[0]["task"]
    print(rows[0]["source"], task, "种子", rows[0]["seed"])
    for condition, role in [("", "visual"), ("A", "speech"), ("A", "both"),
                            ("B", "speech"), ("B", "both")]:
        block = [r for r in rows if r["condition"] == condition and r["role"] == role]
        if not block:
            continue
        print(condition or "基线", role, len(block), "组")
        if role != "visual":
            hits = [sum(r[f"t{i}"] == r[f"a{i}"] for i in range(1, 4)) for r in block]
            print("逐字正确", ratio(sum(hits), 3 * len(block)), "整组正确", ratio(hits.count(3), len(block)))
        if task == "rating":
            score = mean(int(r["rating_0_10"]) for r in block)
            print(f"平均费力评分 {score:.1f}")
        if task == "recall":
            eligible = [r for r in block if r["a3"] == r["t3"]]
            for name, sample in [("回忆正确", block), ("听对后回忆正确", eligible)]:
                print(name, ratio(sum(r["recall"] == r["t3"] for r in sample), len(sample)))
        if role == "speech":
            continue
        times = []
        early = wrong = miss = 0
        for r in block:
            if not r["button"] or (r["rt_ms"] and float(r["rt_ms"]) > 1200):
                miss += 1
            elif not r["rt_ms"] or float(r["rt_ms"]) < 100:
                early += 1
            elif r["button"] != r["arrow"]:
                wrong += 1
            else:
                times.append(float(r["rt_ms"]))
        rt = median(times) if times else None
        print("视觉正确", ratio(len(times), len(block)), f"抢答/错/漏 {early}/{wrong}/{miss}",
              "中位数", f"{rt:.1f} ms" if rt is not None else "—")
        if role == "visual":
            baseline = rt
        else:
            print("相对成本", f"{100 * (rt - baseline) / baseline:+.1f}%" if baseline and rt else "—")


def analyse(path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    print(path)
    if not rows:
        print("没有已提交的记录")
    elif rows[0]["source"] == "synthetic":
        pupil(rows)
    else:
        behavior(rows)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("用法  python analyse_effort.py 记录.csv [更多记录.csv ...]")
    for name in sys.argv[1:]:
        analyse(Path(name))
