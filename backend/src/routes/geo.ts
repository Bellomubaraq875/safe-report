import { Router } from "express";
import { z } from "zod";
import { geoLimiter } from "../middleware/rateLimit.js";
import { reversePlace, searchPlaces } from "../services/geo.js";
import { asyncHandler } from "../utils/errors.js";

const router = Router();
router.use(geoLimiter);

router.get(
  "/search",
  asyncHandler(async (req, res) => {
    const { q } = z.object({ q: z.string().trim().min(3, "Type at least 3 characters").max(120) }).parse(req.query);
    res.json({ items: await searchPlaces(q) });
  }),
);

router.get(
  "/reverse",
  asyncHandler(async (req, res) => {
    const { lat, lng } = z
      .object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) })
      .parse(req.query);
    res.json(await reversePlace(lat, lng));
  }),
);

export default router;
