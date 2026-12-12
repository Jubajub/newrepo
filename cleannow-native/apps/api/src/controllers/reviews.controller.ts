import type { Request, Response } from "express";
import { createReviewSchema } from "@cleannow/shared";
import { getAuth } from "../middleware/auth";
import { parseWith } from "../middleware/validate";
import * as reviewsService from "../services/reviews.service";

export async function create(req: Request, res: Response): Promise<void> {
  res.status(201).json(await reviewsService.createReview(getAuth(req).id, parseWith(createReviewSchema, req.body)));
}
