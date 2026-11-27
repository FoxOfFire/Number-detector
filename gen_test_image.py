import json
from random import shuffle
from typing import Dict, List

import pygame

with open("Assets/samples/sample_data.json", "r", encoding="utf-8") as json_file:
    data: Dict[str, int] = json.load(json_file)
    buckets: List[List[str]] = []
    for _ in range(10):
        buckets.append([])

    pygame.display.init()
    pygame.display.set_mode((28 * 50, 28 * 20))
    for k in range(10):
        for fname, num in data.items():
            buckets[num].append(fname)

        for i in range(10):
            shuffle(buckets[i])

        res_img = pygame.Surface((28 * 50, 28 * 20), flags=pygame.SRCALPHA)

        for i in range(10):
            for j in range(100):
                img = pygame.image.load(buckets[i][j]).convert_alpha()
                res_img.blit(img, ((j % 50) * 28, (i * 2 + j // 50) * 28))
        pygame.image.save(res_img, f"Assets/samples{k}.png")
