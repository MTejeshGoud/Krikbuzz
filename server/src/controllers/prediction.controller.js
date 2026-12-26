
import {
  createPrediction,
  getPredictionDistribution,
  getMyPredictions,
} from "../services/prediction.service.js";

const isPositiveInteger = (value) =>
  /^\d+$/.test(String(value)) &&
  Number.isSafeInteger(Number(value)) &&
  Number(value) > 0;

const isNonNegativeInteger = (value) =>
  /^\d+$/.test(String(value)) &&
  Number.isSafeInteger(Number(value)) &&
  Number(value) >= 0;

export const submitPrediction = async (req, res) => {
  try {
    const { matchId } = req.params;
    // Accept the published contract names and legacy client names.
    const inningsNumber = req.body.innings ?? req.body.inningsNumber;
    const overNumber = req.body.over ?? req.body.overNumber;
    const predictedBucket = req.body.bucket ?? req.body.predictedBucket;

    if (!isPositiveInteger(matchId)) {
      return res.status(400).json({
        error: "Invalid match ID",
      });
    }

    if (
      !isPositiveInteger(inningsNumber) ||
      Number(inningsNumber) > 4
    ) {
      return res.status(400).json({
        error: "Invalid innings number",
      });
    }

    if (!isNonNegativeInteger(overNumber)) {
      return res.status(400).json({
        error: "Invalid over number",
      });
    }

    if (!["0-5", "6-10", "11+"].includes(predictedBucket)) {
      return res.status(400).json({
        error: "predictedBucket must be 0-5, 6-10, or 11+",
      });
    }

    const prediction = await createPrediction({
      userId: req.user.id,
      matchId: Number(matchId),
      inningsNumber: Number(inningsNumber),
      overNumber: Number(overNumber),
      predictedBucket,
    });

    return res.status(201).json({
      message: "Prediction submitted successfully",
      prediction,
    });
  } catch (error) {
    console.error("Prediction submission error:", error);

    return res.status(error.statusCode || 500).json({
      error: error.message || "Failed to submit prediction",
    });
  }
};

export const fetchPredictionDistribution = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { inningsNumber, overNumber } = req.query;

    if (
      !isPositiveInteger(matchId) ||
      !isPositiveInteger(inningsNumber) ||
      Number(inningsNumber) > 4 ||
      !isNonNegativeInteger(overNumber)
    ) {
      return res.status(400).json({
        error: "Valid matchId, inningsNumber and overNumber are required",
      });
    }

    const distribution = await getPredictionDistribution({
      matchId: Number(matchId),
      inningsNumber: Number(inningsNumber),
      overNumber: Number(overNumber),
    });

    return res.status(200).json(distribution);
  } catch (error) {
    console.error("Prediction distribution error:", error);

    return res.status(500).json({
      error: "Failed to fetch prediction distribution",
    });
  }
};


export const fetchMyPredictions = async (req, res) => {
  try {
    const { matchId } = req.params;
    if (!isPositiveInteger(matchId)) {
      return res.status(400).json({ error: "Invalid match ID" });
    }
    const predictions = await getMyPredictions({
      userId: req.user.id,
      matchId: Number(matchId),
    });
    return res.status(200).json({ matchId: Number(matchId), predictions });
  } catch (error) {
    console.error("Fetch my predictions error:", error);
    return res.status(500).json({ error: "Failed to fetch your predictions" });
  }
};
