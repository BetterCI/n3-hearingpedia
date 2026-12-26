"""python analyse_trials.py my-trials.csv  (standard library only)"""
import csv
import statistics
import sys
from collections import defaultdict

with open(sys.argv[1], encoding="utf-8-sig", newline="") as stream:
    rows = list(csv.DictReader(stream))
print(rows[0]["task"], len(rows), "trials")
if rows[0]["task"] == "loudness-match":
    print("Mean level difference, dB:", statistics.mean(float(r["value"]) for r in rows))
elif rows[0]["choices"] == "1":
    z = statistics.NormalDist().inv_cdf
    rates = []
    for present in ("1", "0"):
        subset = [r for r in rows if r["target"] == present]
        if not subset:
            sys.exit("Need both target-present and target-absent trials")
        rates.append((sum(int(r["response"]) for r in subset) + .5) / (len(subset) + 1))
    hit, false_alarm = map(z, rates)
    print("d-prime", hit - false_alarm, "criterion", -(hit + false_alarm) / 2)
else:
    by_level = defaultdict(list)
    for row in rows:
        by_level[float(row["value"])].append(int(row["correct"]))
    for level, values in sorted(by_level.items()):
        print(level, rows[0]["unit"], "n =", len(values), "correct =", statistics.mean(values))
