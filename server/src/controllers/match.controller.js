
import {
  getAllMatches,
  getMatchById,
  createMatch,
} from "../services/match.service.js";

const validStatuses = [
  "upcoming",
  "live",
  "completed",
  "abandoned",
];

const validMatchTypes = [
  "T20",
  "ODI",
  "TEST",
  "OTHER",
];

export const listMatches = async (req, res) => {
  try {
    const { status } = req.query;

    const limit = Number(req.query.limit ?? 20);
    const offset = Number(req.query.offset ?? 0);

    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        error: "Invalid match status",
      });
    }

    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !Number.isInteger(offset) ||
      offset < 0
    ) {
      return res.status(400).json({
        error: "Invalid pagination parameters",
      });
    }

    const matches = await getAllMatches({
      status,
      limit,
      offset,
    });

    return res.status(200).json({
      count: matches.length,
      limit,
      offset,
      matches,
    });
  } catch (error) {
    console.error("List matches error:", error);

    return res.status(500).json({
      error: "Failed to retrieve matches",
    });
  }
};

export const getMatchDetails = async (req, res) => {
  try {
    const matchId = req.params.id;

    if (!/^[1-9]\d*$/.test(matchId)) {
      return res.status(400).json({
        error: "Invalid match ID",
      });
    }

    const match = await getMatchById(matchId);

    if (!match) {
      return res.status(404).json({
        error: "Match not found",
      });
    }

    return res.status(200).json({
      match,
    });
  } catch (error) {
    console.error("Get match error:", error);

    return res.status(500).json({
      error: "Failed to retrieve match",
    });
  }
};

export const addMatch = async (req, res) => {
  try {
    const {
      externalId,
      teamA,
      teamB,
      venue,
      matchType,
      status,
    } = req.body;

    if (
      typeof teamA !== "string" ||
      typeof teamB !== "string" ||
      !teamA.trim() ||
      !teamB.trim()
    ) {
      return res.status(400).json({
        error: "Both team names are required",
      });
    }

    if (
      teamA.trim().length > 100 ||
      teamB.trim().length > 100 ||
      teamA.trim().toLowerCase() === teamB.trim().toLowerCase()
    ) {
      return res.status(400).json({
        error: "Invalid team names",
      });
    }

    if (!validMatchTypes.includes(matchType)) {
      return res.status(400).json({
        error: "Invalid match type",
      });
    }

    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        error: "Invalid match status",
      });
    }

    if (
      externalId !== undefined &&
      externalId !== null &&
      (
        typeof externalId !== "string" ||
        !externalId.trim() ||
        externalId.trim().length > 255
      )
    ) {
      return res.status(400).json({
        error: "Invalid external ID",
      });
    }

    if (
      venue !== undefined &&
      venue !== null &&
      (
        typeof venue !== "string" ||
        venue.trim().length > 255
      )
    ) {
      return res.status(400).json({
        error: "Invalid venue",
      });
    }

    const match = await createMatch({
      externalId: externalId?.trim(),
      teamA: teamA.trim(),
      teamB: teamB.trim(),
      venue: venue?.trim(),
      matchType,
      status,
    });

    return res.status(201).json({
      message: "Match created successfully",
      match,
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        error: "A match with this external ID already exists",
      });
    }

    console.error("Create match error:", error);

    return res.status(500).json({
      error: "Failed to create match",
    });
  }
};
