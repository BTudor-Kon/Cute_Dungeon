"""Calculeaza sansa de imblanzire (egalitate = pierde jucatorul).

Rulare: python3 tools/odds.py
"""
import numpy as np


def die(faces):
    a = np.zeros(max(faces) + 1)
    for f in faces:
        a[f] += 1 / 6
    return a


def pw(d, n):
    r = np.array([1.0])
    for _ in range(n):
        r = np.convolve(r, d)
    return r


PET = die([1, 1, 1, 0, 0, 0])
CLASSES = {
    "A": (die([3, 2, 1, 1, 0, 0]), 1),
    "B": (die([2, 1, 1, 1, 0, 0]), 2),
    "C": (die([1, 1, 1, 1, 0, 0]), 3),
}
MAX_DICE = 6


def win(cls, pets, bonus, fixed, monster_dice):
    c, n = CLASSES[cls]
    extra = max(n + pets - MAX_DICE, 0)
    p = np.convolve(pw(c, n), pw(PET, min(pets, MAX_DICE - n)))
    q = pw(PET, monster_dice)
    b = bonus + extra
    return sum(p[i] * q[j] for i in range(len(p)) for j in range(len(q)) if i + b > j + fixed)


if __name__ == "__main__":
    zones = [(1, 0, [1, 2, 3, 4], 0), (2, 2, [1, 2, 3, 4], 1), (3, 4, [2, 3, 4, 5], 3)]
    for zone, fixed, ms, bonus in zones:
        print(f"Zona {zone}: monstru fix {fixed}, zaruri {ms}")
        for cls in "ABC":
            for pets in (1, 3, 6):
                row = [round(100 * win(cls, pets, bonus, fixed, m)) for m in ms]
                print(f"  {cls} cu {pets} animale: {row}")
