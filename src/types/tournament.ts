export type Player = {
  id: string;
  name: string;
};

export type MatchStage =
  | "group"
  | "semifinal"
  | "final"
  | "third_place";

export type MatchStatus =
  | "scheduled"
  | "completed";

export type Match = {
  id: string;
  stage: MatchStage;

  // Only used for group-stage matches.
  group?: "A" | "B";

  player1Id: string;
  player2Id: string;

  score1: number | null;
  score2: number | null;

  // Only used for knockout matches
  // when the normal score is tied.
  penaltyScore1: number | null;
  penaltyScore2: number | null;

  status: MatchStatus;
};

export type Group = "A" | "B";

export type TournamentPlayer = {
  playerId: string;
  group: Group;
};

export type TournamentStatus =
  | "setup"
  | "group_stage"
  | "semifinals"
  | "final"
  | "completed";

export type Tournament = {
  id: string;
  name: string;
  createdAt: string;
  status: TournamentStatus;

  players: TournamentPlayer[];
  matches: Match[];

  // Maps each player ID to their name.
  // This allows saved tournaments to display
  // player names even after the tournament page
  // has been closed or refreshed.
  playerNames: Record<string, string>;

  championId?: string;
  runnerUpId?: string;
  thirdPlaceId?: string;
};