import csv
import json
from pathlib import Path
from typing import Dict

with open(Path("Assets/mnist_train.csv"), newline="") as csvfile:
    spamreader = csv.reader(csvfile, delimiter="\n")

    cnt = 0
    dct: Dict[str, int] = {}
    for row in spamreader:
        val = list(map(lambda x: int(x), "".join(row).split(",")))[0]
        dct.update({f"Assets/samples/sample_{cnt}.png": val})
        cnt += 1

    with open("Assets/samples/sample_data.json", "w", encoding="utf-8") as json_file:
        json.dump(dct, json_file, ensure_ascii=False, indent=4)
