import csv
from pathlib import Path
from typing import List

import pygame


def itc(val: int) -> pygame.Color:
    return pygame.Color(val, val, val, val)


with open(Path("Assets/mnist_train.csv"), newline="") as csvfile:
    spamreader = csv.reader(csvfile, delimiter="\n")

    num_avgL: List[List[int]] = []
    num_cnt: List[int] = []
    for i in range(10):
        num_avgL.append([])
        num_cnt.append(0)
        for _ in range(28 * 28):
            num_avgL[i].append(0)

    for row in spamreader:
        num = 0
        rowvals = list(map(lambda x: int(x), "".join(row).split(",")))
        for i in range(len(rowvals)):
            if i == 0:
                num = rowvals[i]
                num_cnt[num] += 1
            else:
                num_avgL[num][i - 1] += rowvals[i]

    surf = pygame.Surface((280, 28), flags=pygame.SRCALPHA)
    surf.fill(itc(0))
    for i in range(10):
        numcnt = 0
        for num in map(lambda x: x / num_cnt[i], num_avgL[i]):
            surf.set_at((numcnt % 28 + 28*i, numcnt // 28), itc(num))
            numcnt += 1
    pygame.image.save(surf, f"Assets/avgs/avg_sample.png")
