"""
Spatial clustering of report locations (DBSCAN on a local metric projection, with a grid index so ~5,000 points
cluster in well under a second without numpy/scikit-learn).

At city scale (< ~100 km) an equirectangular projection is accurate to well under 1 %, which is plenty for
"where do reports concentrate" questions. Not suitable for points spread across continents or the antimeridian.
"""

from __future__ import annotations

import math
from collections import Counter, defaultdict
from dataclasses import dataclass

M_PER_DEG = 111_320.0


@dataclass
class Pt:
    lat: float
    lng: float
    weight: float = 1.0
    category: str | None = None
    type: str | None = None


def cluster(points: list[Pt], eps_m: float = 500.0, min_points: int = 3) -> list[dict]:
    n = len(points)
    if n == 0:
        return []

    lat0 = sum(p.lat for p in points) / n
    kx = M_PER_DEG * math.cos(math.radians(lat0))
    xy = [(p.lng * kx, p.lat * M_PER_DEG) for p in points]

    grid: dict[tuple[int, int], list[int]] = defaultdict(list)
    for i, (x, y) in enumerate(xy):
        grid[(math.floor(x / eps_m), math.floor(y / eps_m))].append(i)

    eps2 = eps_m * eps_m

    def neighbours(i: int) -> list[int]:
        x, y = xy[i]
        cx, cy = math.floor(x / eps_m), math.floor(y / eps_m)
        out = []
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for j in grid.get((cx + dx, cy + dy), ()):
                    jx, jy = xy[j]
                    if (jx - x) ** 2 + (jy - y) ** 2 <= eps2:
                        out.append(j)
        return out

    NOISE = -1
    labels: list[int | None] = [None] * n
    cid = 0
    for i in range(n):
        if labels[i] is not None:
            continue
        nb = neighbours(i)
        if len(nb) < min_points:
            labels[i] = NOISE
            continue
        labels[i] = cid
        queue = [j for j in nb if j != i]
        while queue:
            j = queue.pop()
            if labels[j] == NOISE:
                labels[j] = cid  # border point
            if labels[j] is not None:
                continue
            labels[j] = cid
            nbj = neighbours(j)
            if len(nbj) >= min_points:
                queue.extend(nbj)
        cid += 1

    members: dict[int, list[int]] = defaultdict(list)
    for i, lab in enumerate(labels):
        if lab is not None and lab >= 0:
            members[lab].append(i)

    clusters = []
    for idx in members.values():
        w = sum(points[i].weight for i in idx) or 1.0
        clat = sum(points[i].lat * points[i].weight for i in idx) / w
        clng = sum(points[i].lng * points[i].weight for i in idx) / w
        cx, cy = clng * kx, clat * M_PER_DEG
        radius = max(math.hypot(xy[i][0] - cx, xy[i][1] - cy) for i in idx)
        cats = Counter(points[i].category for i in idx if points[i].category)
        clusters.append(
            {
                "lat": round(clat, 6),
                "lng": round(clng, 6),
                "count": len(idx),
                "weight": round(sum(points[i].weight for i in idx), 2),
                "radius_m": round(max(radius, 50.0), 1),
                "emergencies": sum(1 for i in idx if points[i].type == "EMERGENCY"),
                "categories": dict(cats.most_common()),
            }
        )
    clusters.sort(key=lambda c: (c["weight"], c["count"]), reverse=True)
    return clusters
