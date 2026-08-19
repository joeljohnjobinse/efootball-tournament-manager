import type { Group, Player } from "../types/tournament";

export function randomizeGroups(players: Player[]) {
  if (players.length !== 6) {
    throw new Error("A tournament requires exactly 6 players.");
  }

  const shuffled = [...players].sort(() => Math.random() - 0.5);

  const groupA = shuffled.slice(0, 3);
  const groupB = shuffled.slice(3, 6);

  return {
    A: groupA,
    B: groupB,
  } satisfies Record<Group, Player[]>;
}