import type {
  Group,
  Match,
  Player,
} from "../types/tournament";

export function generateGroupFixtures(
  group: Player[],
  groupName: Group
): Match[] {
  const matches: Match[] = [];

  for (let i = 0; i < group.length; i++) {
    for (let j = i + 1; j < group.length; j++) {
      const player1 = group[i];
      const player2 = group[j];

      matches.push({
        id: crypto.randomUUID(),

        stage: "group",

        group: groupName,

        player1Id: player1.id,
        player2Id: player2.id,

        score1: null,
        score2: null,

        // Penalties are not used in group stage
        penaltyScore1: null,
        penaltyScore2: null,

        status: "scheduled",
      });
    }
  }

  return matches;
}

export function generateAllGroupFixtures(
  groupA: Player[],
  groupB: Player[]
): Match[] {
  return [
    ...generateGroupFixtures(groupA, "A"),
    ...generateGroupFixtures(groupB, "B"),
  ];
}