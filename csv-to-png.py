import csv
from pathlib import Path
from typing import List

import pygame


def itc(val: int) -> pygame.Color:
    return pygame.Color(val, val, val, val)


with open(Path("mnist_train.csv"), newline="") as csvfile:
    spamreader = csv.reader(csvfile, delimiter="\n")

    cnt = 0
    for row in spamreader:
        numcnt = -1
        surf = pygame.Surface((28, 28), flags=pygame.SRCALPHA)
        surf.fill(itc(0))
        for num in map(lambda x: int(x), "".join(row).split(",")):
            if numcnt < 0:
                nums = True
            else:
                surf.set_at((numcnt % 28, numcnt // 28), itc(num))
            numcnt += 1
        pygame.image.save(surf, f"samples/sample_{cnt}.png")
        cnt += 1
