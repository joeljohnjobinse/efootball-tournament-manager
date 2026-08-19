import type { Match, Player } from "../types/tournament";

export type Standing = {
  playerId: string;
  playerName: string;

  played: number;
  wins: number;
  draws: number;
  losses: number;

  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;

  points: number;
};

export function calculateStandings(
  players: Player[],
  matches: Match[]
): Standing[] {
  const standings: Standing[] = players.map((player) => ({
    playerId: player.id,
    playerName: player.name,

    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,

    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,

    points: 0,
  }));

  const standingMap = new Map(
    standings.map((standing) => [
      standing.playerId,
      standing,
    ])
  );

  for (const match of matches) {
    if (
      match.status !== "completed" ||
      match.score1 === null ||
      match.score2 === null
    ) {
      continue;
    }

    const player1 = standingMap.get(match.player1Id);
    const player2 = standingMap.get(match.player2Id);

    if (!player1 || !player2) {
      continue;
    }

    player1.played += 1;
    player2.played += 1;

    player1.goalsFor += match.score1;
    player1.goalsAgainst += match.score2;

    player2.goalsFor += match.score2;
    player2.goalsAgainst += match.score1;

    if (match.score1 > match.score2) {
      player1.wins += 1;
      player1.points += 3;

      player2.losses += 1;
    } else if (match.score2 > match.score1) {
      player2.wins += 1;
      player2.points += 3;

      player1.losses += 1;
    } else {
      player1.draws += 1;
      player2.draws += 1;

      player1.points += 1;
      player2.points += 1;
    }
  }

  for (const standing of standings) {
    standing.goalDifference =
      standing.goalsFor - standing.goalsAgainst;
  }

  standings.sort((a, b) => {
    if (b.points !== a.points) {
      return b.points - a.points;
    }

    if (b.goalDifference !== a.goalDifference) {
      return b.goalDifference - a.goalDifference;
    }

    if (b.goalsFor !== a.goalsFor) {
      return b.goalsFor - a.goalsFor;
    }

    return a.playerName.localeCompare(b.playerName);
  });

  return standings;
}