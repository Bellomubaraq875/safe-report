import { Router } from "express";
import { z } from "zod";
import { CATEGORIES, PRIORITIES, REPORT_STATUSES, REPORT_TYPES } from "../constants.js";
import { requireAuth } from "../middleware/auth.js";
import { Report } from "../models/Report.js";
import { getHotspots } from "../services/aiClient.js";
import { asyncHandler } from "../utils/errors.js";

const router = Router();
router.use(requireAuth);

const zeroFill = <K extends string>(keys: readonly K[], rows: { _id: K; count: number }[]) =>
  Object.fromEntries(keys.map((k) => [k, rows.find((r) => r._id === k)?.count ?? 0])) as Record<K, number>;

const group = (field: string) => [{ $group: { _id: `$${field}`, count: { $sum: 1 } } }];

router.get(
  "/summary",
  asyncHandler(async (_req, res) => {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const [facets] = await Report.aggregate([
      {
        $facet: {
          total: [{ $count: "n" }],
          byStatus: group("status"),
          byType: group("type"),
          byCategory: group("category"),
          byPriority: group("priority"),
          daily: [
            { $match: { createdAt: { $gte: since } } },
            { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
            { $sort: { _id: 1 } },
          ],
          resolution: [
            { $match: { resolvedAt: { $ne: null } } },
            { $group: { _id: null, avgMs: { $avg: { $subtract: ["$resolvedAt", "$createdAt"] } }, n: { $sum: 1 } } },
          ],
        },
      },
    ]);

    const openEmergencies = await Report.countDocuments({ type: "EMERGENCY", status: { $in: ["PENDING", "IN_PROGRESS"] } });
    const unassignedOpen = await Report.countDocuments({ assignedTo: null, status: { $in: ["PENDING", "IN_PROGRESS"] } });

    // Fill every day in the 30-day window so the chart has no gaps.
    const dailyMap = new Map<string, number>((facets.daily as { _id: string; count: number }[]).map((d) => [d._id, d.count]));
    const daily: { date: string; count: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const date = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
      daily.push({ date, count: dailyMap.get(date) ?? 0 });
    }

    const res0 = facets.resolution?.[0] as { avgMs: number; n: number } | undefined;
    res.json({
      total: (facets.total?.[0]?.n as number | undefined) ?? 0,
      openEmergencies,
      unassignedOpen,
      avgResolutionHours: res0 ? Math.round((res0.avgMs / 3_600_000) * 10) / 10 : null,
      byStatus: zeroFill(REPORT_STATUSES, facets.byStatus),
      byType: zeroFill(REPORT_TYPES, facets.byType),
      byCategory: zeroFill(CATEGORIES, facets.byCategory),
      byPriority: zeroFill(PRIORITIES, facets.byPriority),
      daily,
    });
  }),
);

const hotspotQuery = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
  radius: z.coerce.number().int().min(100).max(5000).default(500),
  minPoints: z.coerce.number().int().min(2).max(50).default(3),
});

router.get(
  "/hotspots",
  asyncHandler(async (req, res) => {
    const q = hotspotQuery.parse(req.query);
    const since = new Date(Date.now() - q.days * 86_400_000);
    const docs = await Report.find({ geo: { $exists: true }, createdAt: { $gte: since } })
      .select("geo category type priorityRank")
      .limit(5000)
      .lean();

    const points = docs.map((d) => ({
      lng: d.geo!.coordinates[0]!,
      lat: d.geo!.coordinates[1]!,
      weight: 1 + (d.priorityRank ?? 1), // more urgent reports pull a hotspot's weight up
      category: d.category,
      type: d.type,
    }));

    const { clusters, source } = await getHotspots(points, { radiusMeters: q.radius, minPoints: q.minPoints });
    res.json({ clusters: clusters.slice(0, 25), analysedReports: points.length, days: q.days, source });
  }),
);

export default router;
