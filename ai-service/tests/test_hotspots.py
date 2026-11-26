import random
import time

from app.hotspots import Pt, cluster

LAGOS = (6.5244, 3.3792)
IBADAN = (7.3775, 3.9470)


def around(centre, n, spread=0.002, **kw):
    rnd = random.Random(1)
    return [Pt(centre[0] + rnd.uniform(-spread, spread), centre[1] + rnd.uniform(-spread, spread), **kw) for _ in range(n)]


def test_empty():
    assert cluster([]) == []


def test_two_separate_cities_make_two_clusters_and_noise_is_dropped():
    pts = around(LAGOS, 8) + around(IBADAN, 5) + [Pt(9.0, 7.5)]  # lone point in Abuja-ish
    out = cluster(pts, eps_m=500, min_points=3)
    assert len(out) == 2
    assert [c["count"] for c in out] == [8, 5]  # sorted by weight
    assert abs(out[0]["lat"] - LAGOS[0]) < 0.01 and abs(out[1]["lat"] - IBADAN[0]) < 0.01


def test_min_points_is_respected():
    pts = around(LAGOS, 2)
    assert cluster(pts, min_points=3) == []
    assert len(cluster(pts, min_points=2)) == 1


def test_eps_controls_merging():
    a = [Pt(6.5000, 3.3000) for _ in range(3)]
    b = [Pt(6.5000 + 0.009, 3.3000) for _ in range(3)]  # ~1 km north
    assert len(cluster(a + b, eps_m=300, min_points=3)) == 2
    assert len(cluster(a + b, eps_m=1500, min_points=3)) == 1


def test_weights_and_metadata_are_aggregated():
    pts = around(LAGOS, 4, weight=3.0, category="ROBBERY", type="EMERGENCY") + around(LAGOS, 2, weight=1.0, category="THEFT", type="NON_EMERGENCY")
    (c,) = cluster(pts, min_points=3)
    assert c["count"] == 6
    assert c["weight"] == 14.0
    assert c["emergencies"] == 4
    assert c["categories"] == {"ROBBERY": 4, "THEFT": 2}
    assert c["radius_m"] >= 50


def test_negative_coordinates_and_cell_edges():
    pts = [Pt(-33.9249 + i * 0.0001, 18.4241) for i in range(5)]  # southern/eastern hemisphere mix
    assert len(cluster(pts, min_points=3)) == 1


def test_5000_points_cluster_quickly():
    rnd = random.Random(7)
    pts = []
    for centre in (LAGOS, IBADAN, (9.0765, 7.3986), (4.8156, 7.0498)):
        pts += [Pt(centre[0] + rnd.gauss(0, 0.01), centre[1] + rnd.gauss(0, 0.01)) for _ in range(1000)]
    pts += [Pt(rnd.uniform(4, 13), rnd.uniform(3, 14)) for _ in range(1000)]
    start = time.perf_counter()
    out = cluster(pts, eps_m=500, min_points=5)
    assert time.perf_counter() - start < 5
    assert len(out) >= 4
