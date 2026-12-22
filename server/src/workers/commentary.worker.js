
import { eventBus } from "../realtime/eventBus.js";

import {
  generateCommentary,
  classifyCommentaryType,
} from "../services/commentary-ai.service.js";

import {
  saveCommentary,
} from "../services/commentary.service.js";

const MAX_CONCURRENT_JOBS = 3;

let activeJobs = 0;
const pendingJobs = [];

const processBallEvent = async (event) => {
  const { ball, innings, matchId, seq } = event;

  try {
    const commentary = await generateCommentary(ball, innings);

    const commentaryType = classifyCommentaryType(ball);

    const saved = await saveCommentary({
      matchId,
      inningsId: ball.innings_id,
      ballSeq: seq,
      commentary,
      commentaryType,
    });

    if (saved) {
      console.log(
        `Commentary generated for match ${matchId}, ball ${seq}`
      );
    }
  } catch (error) {
    console.error(
      `Commentary generation failed for match ${matchId}, ball ${seq}:`,
      error.message
    );
  }
};

const runNextJob = () => {
  if (
    activeJobs >= MAX_CONCURRENT_JOBS ||
    pendingJobs.length === 0
  ) {
    return;
  }

  const event = pendingJobs.shift();

  activeJobs++;

  processBallEvent(event)
    .finally(() => {
      activeJobs--;
      runNextJob();
    });

  // Fill remaining available worker slots.
  runNextJob();
};

const handleBallRecorded = (event) => {
  pendingJobs.push(event);
  runNextJob();
};

export const startCommentaryWorker = () => {
  eventBus.on("ball:recorded", handleBallRecorded);

  console.log("AI commentary worker started");
};

export const stopCommentaryWorker = () => {
  eventBus.off("ball:recorded", handleBallRecorded);
  pendingJobs.length = 0;

  console.log("AI commentary worker stopped");
};
