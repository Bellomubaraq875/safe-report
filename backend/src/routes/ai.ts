import { Router } from "express";
import { aiLimiter } from "../middleware/rateLimit.js";
import { singleImageUpload } from "../middleware/upload.js";
import { analyzeImage } from "../services/aiClient.js";
import { asyncHandler, HttpError } from "../utils/errors.js";
import { sanitizeImage } from "../utils/images.js";

const router = Router();

/** Optional helper: suggests a title/category/description from a photo. The reporter always reviews and edits the result. */
router.post(
  "/analyze-image",
  aiLimiter,
  singleImageUpload,
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, "Attach a photo to analyse.");
    // Strip EXIF (GPS, device info) *before* the image is forwarded to the AI service and, from there, a third-party model.
    const clean = await sanitizeImage(req.file.buffer);
    const result = await analyzeImage(clean.data);
    res.json({
      title: result.title,
      category: result.category,
      description: result.description,
      looksLikeEmergency: result.looks_like_emergency,
    });
  }),
);

export default router;
