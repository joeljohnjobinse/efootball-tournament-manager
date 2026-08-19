import type { Match } from "../types/tournament";
import type { Standing } from "./standings";

export type SemifinalDraw = {
  semifinal1: {
    player1Id: string;
    player2Id: string;
  };

  semifinal2: {
    player1Id: string;
    player2Id: string;
  };
};

// ----------------------------------------
// GROUP STAGE
// ----------------------------------------

export function canStartKnockouts(
  matches: Match[]
): boolean {
  const groupMatches = matches.filter(
    (match) => match.stage === "group"
  );

  return (
    groupMatches.length === 6 &&
    groupMatches.every(
      (match) => match.status === "completed"
    )
  );
}

// ----------------------------------------
// QUALIFICATION
// ----------------------------------------

export function getQualifiedPlayers(
  standingsA: Standing[],
  standingsB: Standing[]
) {
  return {
    groupAFirst: standingsA[0],
    groupASecond: standingsA[1],
    groupBFirst: standingsB[0],
    groupBSecond: standingsB[1],
  };
}

// ----------------------------------------
// SEMIFINAL DRAW
// ----------------------------------------

export function drawSemifinals(
  standingsA: Standing[],
  standingsB: Standing[]
): SemifinalDraw {
  const {
    groupAFirst,
    groupASecond,
    groupBFirst,
    groupBSecond,
  } = getQualifiedPlayers(
    standingsA,
    standingsB
  );

  if (
    !groupAFirst ||
    !groupASecond ||
    !groupBFirst ||
    !groupBSecond
  ) {
    throw new Error(
      "Not enough qualified players for semifinals."
    );
  }

  return {
    semifinal1: {
      player1Id: groupAFirst.playerId,
      player2Id: groupBSecond.playerId,
    },

    semifinal2: {
      player1Id: groupBFirst.playerId,
      player2Id: groupASecond.playerId,
    },
  };
}

// ----------------------------------------
// CREATE SEMIFINAL MATCHES
// ----------------------------------------

export function createSemifinalMatches(
  draw: SemifinalDraw
): Match[] {
  return [
    {
      id: crypto.randomUUID(),
      stage: "semifinal",

      player1Id: draw.semifinal1.player1Id,
      player2Id: draw.semifinal1.player2Id,

      score1: null,
      score2: null,

      penaltyScore1: null,
      penaltyScore2: null,

      status: "scheduled",
    },

    {
      id: crypto.randomUUID(),
      stage: "semifinal",

      player1Id: draw.semifinal2.player1Id,
      player2Id: draw.semifinal2.player2Id,

      score1: null,
      score2: null,

      penaltyScore1: null,
      penaltyScore2: null,

      status: "scheduled",
    },
  ];
}

// ----------------------------------------
// KNOCKOUT RESULT VALIDATION
// ----------------------------------------

export function isKnockoutMatchReady(
  match: Match
): boolean {
  if (
    match.score1 === null ||
    match.score2 === null
  ) {
    return false;
  }

  // Normal win
  if (match.score1 !== match.score2) {
    return true;
  }

  // Draw after normal time/match
  // requires penalty scores.
  if (
    match.penaltyScore1 === null ||
    match.penaltyScore2 === null
  ) {
    return false;
  }

  // Penalties also cannot be tied.
  return (
    match.penaltyScore1 !==
    match.penaltyScore2
  );
}

// ----------------------------------------
// CAN START FINALS
// ----------------------------------------

export function canStartFinals(
  matches: Match[]
): boolean {
  const semifinalMatches = matches.filter(
    (match) => match.stage === "semifinal"
  );

  return (
    semifinalMatches.length === 2 &&
    semifinalMatches.every(
      (match) =>
        match.status === "completed"
    ) &&
    semifinalMatches.every(
      (match) =>
        isKnockoutMatchReady(match)
    )
  );
}

// ----------------------------------------
// GET WINNER
// ----------------------------------------

export function getKnockoutWinner(
  match: Match
): string | null {
  if (
    match.status !== "completed" ||
    match.score1 === null ||
    match.score2 === null
  ) {
    return null;
  }

  // Normal win
  if (match.score1 > match.score2) {
    return match.player1Id;
  }

  if (match.score2 > match.score1) {
    return match.player2Id;
  }

  // Match was tied.
  // Decide using penalties.
  if (
    match.penaltyScore1 === null ||
    match.penaltyScore2 === null
  ) {
    return null;
  }

  if (
    match.penaltyScore1 >
    match.penaltyScore2
  ) {
    return match.player1Id;
  }

  if (
    match.penaltyScore2 >
    match.penaltyScore1
  ) {
    return match.player2Id;
  }

  return null;
}

// ----------------------------------------
// GET LOSER
// ----------------------------------------

export function getKnockoutLoser(
  match: Match
): string | null {
  const winner = getKnockoutWinner(match);

  if (!winner) {
    return null;
  }

  return winner === match.player1Id
    ? match.player2Id
    : match.player1Id;
}

// ----------------------------------------
// CREATE FINAL + THIRD PLACE
// ----------------------------------------

export function createFinalMatches(
  semifinalMatches: Match[]
): Match[] {
  if (semifinalMatches.length !== 2) {
    throw new Error(
      "Two semifinal matches are required."
    );
  }

  const semifinal1 = semifinalMatches[0];
  const semifinal2 = semifinalMatches[1];

  const finalPlayer1 =
    getKnockoutWinner(semifinal1);

  const finalPlayer2 =
    getKnockoutWinner(semifinal2);

  const thirdPlayer1 =
    getKnockoutLoser(semifinal1);

  const thirdPlayer2 =
    getKnockoutLoser(semifinal2);

  if (
    !finalPlayer1 ||
    !finalPlayer2 ||
    !thirdPlayer1 ||
    !thirdPlayer2
  ) {
    throw new Error(
      "Semifinal winners and losers could not be determined."
    );
  }

  return [
    {
      id: crypto.randomUUID(),
      stage: "final",

      player1Id: finalPlayer1,
      player2Id: finalPlayer2,

      score1: null,
      score2: null,

      penaltyScore1: null,
      penaltyScore2: null,

      status: "scheduled",
    },

    {
      id: crypto.randomUUID(),
      stage: "third_place",

      player1Id: thirdPlayer1,
      player2Id: thirdPlayer2,

      score1: null,
      score2: null,

      penaltyScore1: null,
      penaltyScore2: null,

      status: "scheduled",
    },
  ];
}