import { Router } from "express";

const router = Router();

router.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "UPT Life API đang hoạt động.",
    server: "Express",
    version: "1.0.0",
  });
});

export default router;