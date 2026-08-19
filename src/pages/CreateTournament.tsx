import { useMemo, useState } from "react";

import {
  createTournament,
  updateTournament,
} from "../services/tournamentService";

import { randomizeGroups } from "../logic/groups";
import { generateAllGroupFixtures } from "../logic/fixtures";
import { calculateStandings } from "../logic/standings";

import {
  canStartKnockouts,
  canStartFinals,
  createFinalMatches,
  createSemifinalMatches,
  drawSemifinals,
  getKnockoutWinner,
} from "../logic/knockout";

import type {
  Match,
  Player,
  Tournament,
  TournamentPlayer,
} from "../types/tournament";

// ========================================
// EMPTY PLAYERS
// ========================================

const createEmptyPlayers = (): Player[] =>
  Array.from({ length: 6 }, (_, index) => ({
    id: crypto.randomUUID(),
    name: `Player ${index + 1}`,
  }));

// ========================================
// COMPONENT
// ========================================

function CreateTournament() {
  // ========================================
  // STATE
  // ========================================

  const [tournamentName, setTournamentName] = useState(
    "eFootball Championship #1"
  );

  const [players, setPlayers] = useState<Player[]>(
    createEmptyPlayers()
  );

  const [groups, setGroups] = useState<{
    A: Player[];
    B: Player[];
  } | null>(null);

  const [matches, setMatches] = useState<Match[]>([]);

  const [semifinalsDrawn, setSemifinalsDrawn] =
    useState(false);

  const [finalsCreated, setFinalsCreated] =
    useState(false);

  // Firebase state
  const [savingTournament, setSavingTournament] =
    useState(false);

  const [tournamentId, setTournamentId] =
    useState<string | null>(null);

  // Keep the original creation date instead of
  // generating a new one every time the tournament
  // is updated.
  const [createdAt, setCreatedAt] = useState(
    () => new Date().toISOString()
  );

  // ========================================
  // STANDINGS
  // ========================================

  const standingsA = useMemo(() => {
    if (!groups) return [];

    return calculateStandings(
      groups.A,
      matches
    );
  }, [groups, matches]);

  const standingsB = useMemo(() => {
    if (!groups) return [];

    return calculateStandings(
      groups.B,
      matches
    );
  }, [groups, matches]);

  // ========================================
  // MATCH FILTERS
  // ========================================

  const groupMatches = matches.filter(
    (match) => match.stage === "group"
  );

  const semifinalMatches = matches.filter(
    (match) => match.stage === "semifinal"
  );

  const finalMatches = matches.filter(
    (match) =>
      match.stage === "final" ||
      match.stage === "third_place"
  );

  const finalMatch = matches.find(
    (match) => match.stage === "final"
  );

  const thirdPlaceMatch = matches.find(
    (match) => match.stage === "third_place"
  );

  // ========================================
  // TOURNAMENT STATUS
  // ========================================

  const groupStageComplete =
    canStartKnockouts(matches);

  const finalsReady =
    canStartFinals(matches);

  // ========================================
  // KNOCKOUT WINNER HELPERS
  // ========================================

  function hasKnockoutWinner(
    match: Match | undefined
  ) {
    if (!match) return false;

    if (
      match.status !== "completed" ||
      match.score1 === null ||
      match.score2 === null
    ) {
      return false;
    }

    // Normal-time winner
    if (match.score1 !== match.score2) {
      return true;
    }

    // Penalty winner
    return (
      match.penaltyScore1 !== null &&
      match.penaltyScore2 !== null &&
      match.penaltyScore1 !==
        match.penaltyScore2
    );
  }

  const finalHasWinner =
    finalsCreated &&
    hasKnockoutWinner(finalMatch);

  const thirdPlaceHasWinner =
    finalsCreated &&
    hasKnockoutWinner(thirdPlaceMatch);

  const championId =
    finalHasWinner && finalMatch
      ? getKnockoutWinner(finalMatch)
      : null;

  const runnerUpId =
    finalHasWinner && finalMatch
      ? championId === finalMatch.player1Id
        ? finalMatch.player2Id
        : finalMatch.player1Id
      : null;

  const thirdPlaceId =
    thirdPlaceHasWinner && thirdPlaceMatch
      ? getKnockoutWinner(thirdPlaceMatch)
      : null;

  const tournamentComplete =
    finalHasWinner &&
    thirdPlaceHasWinner;

  // ========================================
  // PLAYER FUNCTIONS
  // ========================================

  function updatePlayer(
    index: number,
    name: string
  ) {
    setPlayers((current) =>
      current.map((player, playerIndex) =>
        playerIndex === index
          ? {
              ...player,
              name,
            }
          : player
      )
    );
  }

  function getPlayerName(
    playerId: string
  ) {
    return (
      players.find(
        (player) =>
          player.id === playerId
      )?.name.trim() || "Unknown Player"
    );
  }

  // ========================================
  // RANDOMIZE GROUPS
  // ========================================

  function handleRandomize() {
    if (
      players.some(
        (player) => !player.name.trim()
      )
    ) {
      alert(
        "Please enter all 6 player names."
      );
      return;
    }

    const normalizedNames = players.map(
      (player) =>
        player.name
          .trim()
          .toLowerCase()
    );

    if (
      new Set(normalizedNames).size !==
      players.length
    ) {
      alert(
        "Player names must be unique."
      );
      return;
    }

    const randomizedGroups =
      randomizeGroups(players);

    const generatedMatches =
      generateAllGroupFixtures(
        randomizedGroups.A,
        randomizedGroups.B
      );

    setGroups(randomizedGroups);

    setMatches(generatedMatches);

    setSemifinalsDrawn(false);

    setFinalsCreated(false);

    // Randomizing creates a new tournament.
    setTournamentId(null);

    setCreatedAt(
      new Date().toISOString()
    );
  }

  // ========================================
  // SCORE UPDATE
  // ========================================

  function updateScore(
    matchId: string,
    player: 1 | 2,
    value: string
  ) {
    const score =
      value === "" ? null : Number(value);

    if (
      score !== null &&
      (!Number.isInteger(score) ||
        score < 0)
    ) {
      return;
    }

    setMatches((current) =>
      current.map((match) => {
        if (match.id !== matchId) {
          return match;
        }

        const updatedMatch = {
          ...match,
          [player === 1
            ? "score1"
            : "score2"]: score,
        };

        // Clear penalties if the knockout
        // match is no longer tied.
        if (match.stage !== "group") {
          const newScore1 =
            player === 1
              ? score
              : match.score1;

          const newScore2 =
            player === 2
              ? score
              : match.score2;

          if (
            newScore1 !== null &&
            newScore2 !== null &&
            newScore1 !== newScore2
          ) {
            updatedMatch.penaltyScore1 =
              null;

            updatedMatch.penaltyScore2 =
              null;
          }
        }

        return updatedMatch;
      })
    );
  }

  // ========================================
  // PENALTY UPDATE
  // ========================================

  function updatePenaltyScore(
    matchId: string,
    player: 1 | 2,
    value: string
  ) {
    const penaltyScore =
      value === "" ? null : Number(value);

    if (
      penaltyScore !== null &&
      (!Number.isInteger(
        penaltyScore
      ) ||
        penaltyScore < 0)
    ) {
      return;
    }

    setMatches((current) =>
      current.map((match) => {
        if (match.id !== matchId) {
          return match;
        }

        return {
          ...match,
          [player === 1
            ? "penaltyScore1"
            : "penaltyScore2"]:
            penaltyScore,
        };
      })
    );
  }

  // ========================================
  // SAVE MATCH RESULT
  // ========================================

  function saveResult(matchId: string) {
    const match = matches.find(
      (currentMatch) =>
        currentMatch.id === matchId
    );

    if (!match) return;

    if (
      match.score1 === null ||
      match.score2 === null
    ) {
      alert(
        "Please enter both match scores."
      );
      return;
    }

    // GROUP MATCH
    if (match.stage === "group") {
      setMatches((current) =>
        current.map((currentMatch) =>
          currentMatch.id === matchId
            ? {
                ...currentMatch,
                status: "completed",
              }
            : currentMatch
        )
      );

      return;
    }

    // KNOCKOUT MATCH
    const isDraw =
      match.score1 === match.score2;

    if (isDraw) {
      if (
        match.penaltyScore1 === null ||
        match.penaltyScore2 === null
      ) {
        alert(
          "The match is tied. Enter the penalty shootout score."
        );
        return;
      }

      if (
        match.penaltyScore1 ===
        match.penaltyScore2
      ) {
        alert(
          "Penalty scores cannot be tied."
        );
        return;
      }
    }

    setMatches((current) =>
      current.map((currentMatch) =>
        currentMatch.id === matchId
          ? {
              ...currentMatch,
              status: "completed",
            }
          : currentMatch
      )
    );
  }

  // ========================================
  // RESET MATCH RESULT
  // ========================================

  function resetResult(
    matchId: string
  ) {
    setMatches((current) =>
      current.map((match) =>
        match.id === matchId
          ? {
              ...match,
              score1: null,
              score2: null,
              penaltyScore1: null,
              penaltyScore2: null,
              status: "scheduled",
            }
          : match
      )
    );
  }

  // ========================================
  // DRAW SEMIFINALS
  // ========================================

  function handleDrawSemifinals() {
    if (!groupStageComplete) {
      alert(
        "Complete all group matches first."
      );
      return;
    }

    if (semifinalsDrawn) {
      return;
    }

    const draw = drawSemifinals(
      standingsA,
      standingsB
    );

    const newSemifinals =
      createSemifinalMatches(draw);

    setMatches((current) => [
      ...current,
      ...newSemifinals,
    ]);

    setSemifinalsDrawn(true);
  }

  // ========================================
  // CREATE FINAL + THIRD PLACE
  // ========================================

  function handleCreateFinals() {
    if (!finalsReady) {
      alert(
        "Complete both semifinals with a winner first."
      );
      return;
    }

    if (finalsCreated) {
      return;
    }

    const newFinalMatches =
      createFinalMatches(
        semifinalMatches
      );

    setMatches((current) => [
      ...current,
      ...newFinalMatches,
    ]);

    setFinalsCreated(true);
  }

  // ========================================
  // BUILD TOURNAMENT OBJECT
  // ========================================

  function buildTournament(): Tournament {
    if (!groups) {
      throw new Error(
        "Tournament groups have not been created."
      );
    }

    const tournamentPlayers:
      TournamentPlayer[] = [
        ...groups.A.map((player) => ({
          playerId: player.id,
          group: "A" as const,
        })),

        ...groups.B.map((player) => ({
          playerId: player.id,
          group: "B" as const,
        })),
      ];

    let status: Tournament["status"] =
      "group_stage";

    if (tournamentComplete) {
      status = "completed";
    } else if (finalsCreated) {
      status = "final";
    } else if (semifinalsDrawn) {
      status = "semifinals";
    }

    // IMPORTANT:
    // Keep the player names in the tournament
    // so the dashboard/details page can resolve
    // player IDs even after the page reloads.

    const playerNames: Record<
      string,
      string
    > = {};

    players.forEach((player) => {
      playerNames[player.id] =
        player.name.trim();
    });

    const id =
      tournamentId ??
      crypto.randomUUID();

    return {
      id,

      name:
        tournamentName.trim() ||
        "eFootball Tournament",

      createdAt,

      status,

      players:
        tournamentPlayers,

      matches,

      playerNames,

      ...(championId
        ? { championId }
        : {}),

      ...(runnerUpId
        ? { runnerUpId }
        : {}),

      ...(thirdPlaceId
        ? { thirdPlaceId }
        : {}),
    };
  }

  // ========================================
  // SAVE TO FIREBASE
  // ========================================

  async function handleSaveTournament() {
    if (!groups) {
      alert(
        "Create the tournament groups first."
      );
      return;
    }

    if (
      players.some(
        (player) => !player.name.trim()
      )
    ) {
      alert(
        "Please enter all 6 player names."
      );
      return;
    }

    const normalizedNames =
      players.map((player) =>
        player.name
          .trim()
          .toLowerCase()
      );

    if (
      new Set(normalizedNames).size !==
      players.length
    ) {
      alert(
        "Player names must be unique."
      );
      return;
    }

    try {
      setSavingTournament(true);

      const tournament =
        buildTournament();

      /*
       * FIRST SAVE
       *
       * No tournamentId means this is a
       * brand-new tournament.
       */
      if (!tournamentId) {
        const id =
          await createTournament(
            tournament
          );

        setTournamentId(id);
      }

      /*
       * EVERY SAVE AFTER THAT
       *
       * Use updateTournament so Firestore
       * updates the existing document instead
       * of creating another one.
       */
      else {
        await updateTournament(
          tournamentId,
          tournament
        );
      }

      alert(
        "Tournament saved successfully!"
      );
    } catch (error) {
      console.error(
        "Failed to save tournament:",
        error
      );

      alert(
        "Failed to save tournament. Check the console."
      );
    } finally {
      setSavingTournament(false);
    }
  }

  // ========================================
  // STANDINGS
  // ========================================

  function renderStandings(
    title: string,
    standings: ReturnType<
      typeof calculateStandings
    >
  ) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-5">
          <p className="text-xs uppercase tracking-[0.2em] text-white/30">
            Group Stage
          </p>

          <h3 className="mt-1 text-xl font-semibold">
            {title}
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-white/30">
                <th className="px-3 py-3 text-left">
                  #
                </th>

                <th className="px-3 py-3 text-left">
                  Player
                </th>

                <th className="px-3 py-3">
                  P
                </th>

                <th className="px-3 py-3">
                  W
                </th>

                <th className="px-3 py-3">
                  D
                </th>

                <th className="px-3 py-3">
                  L
                </th>

                <th className="px-3 py-3">
                  GF
                </th>

                <th className="px-3 py-3">
                  GA
                </th>

                <th className="px-3 py-3">
                  GD
                </th>

                <th className="px-3 py-3">
                  Pts
                </th>
              </tr>
            </thead>

            <tbody>
              {standings.map(
                (standing, index) => (
                  <tr
                    key={
                      standing.playerId ||
                      `standing-${title}-${index}`
                    }
                    className="border-b border-white/5 last:border-0"
                  >
                    <td className="px-3 py-4 text-white/30">
                      {index + 1}
                    </td>

                    <td className="px-3 py-4 font-medium">
                      {
                        standing.playerName
                      }
                    </td>

                    <td className="px-3 py-4 text-center">
                      {
                        standing.played
                      }
                    </td>

                    <td className="px-3 py-4 text-center">
                      {standing.wins}
                    </td>

                    <td className="px-3 py-4 text-center">
                      {standing.draws}
                    </td>

                    <td className="px-3 py-4 text-center">
                      {standing.losses}
                    </td>

                    <td className="px-3 py-4 text-center">
                      {
                        standing.goalsFor
                      }
                    </td>

                    <td className="px-3 py-4 text-center">
                      {
                        standing.goalsAgainst
                      }
                    </td>

                    <td className="px-3 py-4 text-center">
                      {standing.goalDifference >
                      0
                        ? `+${standing.goalDifference}`
                        : standing.goalDifference}
                    </td>

                    <td className="px-3 py-4 text-center font-bold">
                      {
                        standing.points
                      }
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ========================================
  // MATCH CARD
  // ========================================

  function renderMatch(
    match: Match,
    index: number
  ) {
    const player1 =
      getPlayerName(
        match.player1Id
      );

    const player2 =
      getPlayerName(
        match.player2Id
      );

    const isKnockout =
      match.stage !== "group";

    const isTied =
      isKnockout &&
      match.score1 !== null &&
      match.score2 !== null &&
      match.score1 ===
        match.score2;

    const hasPenaltyWinner =
      match.penaltyScore1 !== null &&
      match.penaltyScore2 !== null &&
      match.penaltyScore1 !==
        match.penaltyScore2;

    return (
      <div
        key={
          match.id ||
          `${match.stage}-match-${index}`
        }
        className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
      >
        {/* HEADER */}

        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.06] text-xs text-white/40">
              {index + 1}
            </span>

            {match.stage === "group" && (
              <span className="rounded-full border border-white/10 px-3 py-1 text-[10px] uppercase tracking-wider text-white/40">
                Group {match.group}
              </span>
            )}

            {match.stage ===
              "semifinal" && (
              <span className="rounded-full border border-white/10 px-3 py-1 text-[10px] uppercase tracking-wider text-white/40">
                Semi Final
              </span>
            )}

            {match.stage === "final" && (
              <span className="rounded-full border border-white/10 px-3 py-1 text-[10px] uppercase tracking-wider text-white/40">
                Final
              </span>
            )}

            {match.stage ===
              "third_place" && (
              <span className="rounded-full border border-white/10 px-3 py-1 text-[10px] uppercase tracking-wider text-white/40">
                Third Place
              </span>
            )}
          </div>

          <span className="text-xs uppercase tracking-wider text-white/20">
            {match.status ===
            "completed"
              ? "Completed"
              : "Scheduled"}
          </span>
        </div>

        {/* SCORES */}

        <div className="flex flex-col items-center gap-5">
          <div className="flex w-full items-center justify-center gap-4 sm:gap-8">
            <div className="min-w-0 flex-1 text-right">
              <span className="break-words font-semibold">
                {player1}
              </span>
            </div>

            <input
              type="number"
              min="0"
              value={
                match.score1 ?? ""
              }
              disabled={
                match.status ===
                "completed"
              }
              onChange={(event) =>
                updateScore(
                  match.id,
                  1,
                  event.target.value
                )
              }
              className="h-12 w-14 rounded-xl border border-white/10 bg-white/[0.05] text-center text-lg font-bold outline-none focus:border-white/30 disabled:opacity-60"
            />

            <span className="text-white/30">
              -
            </span>

            <input
              type="number"
              min="0"
              value={
                match.score2 ?? ""
              }
              disabled={
                match.status ===
                "completed"
              }
              onChange={(event) =>
                updateScore(
                  match.id,
                  2,
                  event.target.value
                )
              }
              className="h-12 w-14 rounded-xl border border-white/10 bg-white/[0.05] text-center text-lg font-bold outline-none focus:border-white/30 disabled:opacity-60"
            />

            <div className="min-w-0 flex-1 text-left">
              <span className="break-words font-semibold">
                {player2}
              </span>
            </div>
          </div>

          {/* PENALTIES */}

          {isTied && (
            <div className="w-full max-w-md rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-4 text-center">
                <p className="text-xs uppercase tracking-[0.2em] text-white/40">
                  Penalty Shootout
                </p>

                <p className="mt-1 text-xs text-white/20">
                  Required because the match
                  is tied
                </p>
              </div>

              <div className="flex items-center justify-center gap-4">
                <input
                  type="number"
                  min="0"
                  value={
                    match.penaltyScore1 ??
                    ""
                  }
                  disabled={
                    match.status ===
                    "completed"
                  }
                  onChange={(event) =>
                    updatePenaltyScore(
                      match.id,
                      1,
                      event.target.value
                    )
                  }
                  className="h-11 w-16 rounded-lg border border-white/10 bg-white/[0.05] text-center text-lg font-bold outline-none focus:border-white/30 disabled:opacity-60"
                />

                <span className="text-sm text-white/30">
                  pens
                </span>

                <input
                  type="number"
                  min="0"
                  value={
                    match.penaltyScore2 ??
                    ""
                  }
                  disabled={
                    match.status ===
                    "completed"
                  }
                  onChange={(event) =>
                    updatePenaltyScore(
                      match.id,
                      2,
                      event.target.value
                    )
                  }
                  className="h-11 w-16 rounded-lg border border-white/10 bg-white/[0.05] text-center text-lg font-bold outline-none focus:border-white/30 disabled:opacity-60"
                />
              </div>
            </div>
          )}

          {/* RESULT */}

          <div className="w-full">
            {match.status ===
            "completed" ? (
              <div className="text-center">
                {isTied &&
                  hasPenaltyWinner && (
                    <p className="mb-2 text-sm font-semibold">
                      Penalties:{" "}
                      {
                        match.penaltyScore1
                      }{" "}
                      -{" "}
                      {
                        match.penaltyScore2
                      }
                    </p>
                  )}

                <p className="text-xs uppercase tracking-wider text-white/30">
                  Result recorded
                </p>

                <button
                  onClick={() =>
                    resetResult(
                      match.id
                    )
                  }
                  className="mt-3 rounded-lg border border-white/10 px-4 py-2 text-sm text-white/50 transition hover:bg-white/[0.05] hover:text-white"
                >
                  Edit Result
                </button>
              </div>
            ) : (
              <button
                onClick={() =>
                  saveResult(
                    match.id
                  )
                }
                className="w-full rounded-xl bg-white px-5 py-3 font-semibold text-black transition hover:bg-white/80"
              >
                Save Result
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ========================================
  // PAGE
  // ========================================

  return (
    <main className="min-h-screen bg-[#0b0b0b] px-6 py-10 text-white">
      <div className="mx-auto max-w-6xl">

        {/* HEADER */}

        <div className="mb-10">
          <p className="text-sm uppercase tracking-[0.2em] text-white/40">
            Tournament Setup
          </p>

          <h1 className="mt-2 text-4xl font-bold tracking-tight">
            Create Tournament
          </h1>

          <p className="mt-3 text-white/40">
            Set up your six players and
            generate the tournament.
          </p>
        </div>

        <div className="space-y-10">

          {/* TOURNAMENT NAME */}

          <section>
            <label className="mb-2 block text-sm font-medium text-white/50">
              Tournament Name
            </label>

            <input
              value={tournamentName}
              onChange={(event) =>
                setTournamentName(
                  event.target.value
                )
              }
              placeholder="eFootball Championship #1"
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white outline-none transition placeholder:text-white/20 focus:border-white/30"
            />
          </section>

          {/* PLAYERS */}

          <section>
            <div className="mb-4">
              <h2 className="text-xl font-semibold">
                Players
              </h2>

              <p className="mt-1 text-sm text-white/40">
                Enter exactly six players.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {players.map(
                (player, index) => (
                  <div
                    key={
                      player.id ||
                      `player-${index}`
                    }
                  >
                    <label className="mb-1.5 block text-xs uppercase tracking-wider text-white/30">
                      Player {index + 1}
                    </label>

                    <input
                      value={player.name}
                      onChange={(event) =>
                        updatePlayer(
                          index,
                          event.target.value
                        )
                      }
                      className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-white outline-none transition focus:border-white/30"
                    />
                  </div>
                )
              )}
            </div>
          </section>

          {/* ACTIONS */}

          <div className="flex flex-wrap gap-3">
            <button
              onClick={
                handleRandomize
              }
              className="rounded-xl bg-white px-6 py-3 font-semibold text-black transition hover:bg-white/80 active:scale-[0.98]"
            >
              🎲 Randomize Groups
            </button>

            {groups && (
              <button
                onClick={
                  handleSaveTournament
                }
                disabled={
                  savingTournament
                }
                className="rounded-xl border border-white/10 bg-white/[0.05] px-6 py-3 font-semibold text-white transition hover:bg-white/[0.1] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingTournament
                  ? "Saving..."
                  : tournamentId
                    ? "💾 Update Tournament"
                    : "💾 Save Tournament"}
              </button>
            )}
          </div>

          {/* SAVED INDICATOR */}

          {tournamentId && (
            <p className="-mt-6 text-xs text-white/30">
              Tournament saved to Firebase.
              <br />
              ID: {tournamentId}
            </p>
          )}

          {/* GROUPS */}

          {groups && (
            <section>
              <div className="mb-5">
                <p className="text-sm uppercase tracking-[0.2em] text-white/40">
                  Group Stage
                </p>

                <h2 className="mt-1 text-2xl font-semibold">
                  Groups
                </h2>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                {(
                  ["A", "B"] as const
                ).map(
                  (groupName) => (
                    <div
                      key={
                        groupName
                      }
                      className="rounded-2xl border border-white/10 bg-white/[0.03] p-6"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold">
                          Group{" "}
                          {groupName}
                        </h3>

                        <span className="text-xs text-white/30">
                          3 Players
                        </span>
                      </div>

                      <div className="mt-5 space-y-3">
                        {groups[
                          groupName
                        ].map(
                          (
                            player,
                            index
                          ) => (
                            <div
                              key={
                                player.id ||
                                `group-player-${groupName}-${index}`
                              }
                              className="flex items-center gap-4 rounded-xl bg-white/[0.05] px-4 py-3"
                            >
                              <span className="text-sm text-white/30">
                                {index +
                                  1}
                              </span>

                              <span className="font-medium">
                                {
                                  player.name
                                }
                              </span>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>
            </section>
          )}

          {/* GROUP MATCHES */}

          {groupMatches.length >
            0 && (
            <section>
              <div className="mb-5">
                <p className="text-sm uppercase tracking-[0.2em] text-white/40">
                  Group Stage
                </p>

                <h2 className="mt-1 text-2xl font-semibold">
                  Fixtures & Results
                </h2>
              </div>

              <div className="space-y-3">
                {groupMatches.map(
                  (
                    match,
                    index
                  ) =>
                    renderMatch(
                      match,
                      index
                    )
                )}
              </div>
            </section>
          )}

          {/* STANDINGS */}

          {groups && (
            <section>
              <div className="mb-5">
                <p className="text-sm uppercase tracking-[0.2em] text-white/40">
                  Live Rankings
                </p>

                <h2 className="mt-1 text-2xl font-semibold">
                  Standings
                </h2>
              </div>

              <div className="space-y-6">
                {renderStandings(
                  "Group A",
                  standingsA
                )}

                {renderStandings(
                  "Group B",
                  standingsB
                )}
              </div>
            </section>
          )}

          {/* SEMIFINAL DRAW */}

          {groupStageComplete &&
            !semifinalsDrawn && (
              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <p className="text-sm uppercase tracking-[0.2em] text-white/40">
                  Group Stage Complete
                </p>

                <h2 className="mt-2 text-2xl font-bold">
                  Semifinalists
                </h2>

                <div className="mt-6 grid gap-4 md:grid-cols-2">

                  {/* GROUP A */}

                  <div className="rounded-xl bg-white/[0.04] p-5">
                    <p className="text-xs uppercase tracking-wider text-white/30">
                      Group A
                    </p>

                    <div className="mt-4 space-y-3">
                      {standingsA
                        .slice(0, 2)
                        .map(
                          (
                            player,
                            index
                          ) => (
                            <div
                              key={
                                player.playerId ||
                                `group-a-semifinalist-${index}`
                              }
                              className="flex items-center justify-between"
                            >
                              <span>
                                {index ===
                                0
                                  ? "🥇"
                                  : "🥈"}{" "}
                                {
                                  player.playerName
                                }
                              </span>

                              <span className="text-sm text-white/40">
                                {
                                  player.points
                                }{" "}
                                pts
                              </span>
                            </div>
                          )
                        )}
                    </div>
                  </div>

                  {/* GROUP B */}

                  <div className="rounded-xl bg-white/[0.04] p-5">
                    <p className="text-xs uppercase tracking-wider text-white/30">
                      Group B
                    </p>

                    <div className="mt-4 space-y-3">
                      {standingsB
                        .slice(0, 2)
                        .map(
                          (
                            player,
                            index
                          ) => (
                            <div
                              key={
                                player.playerId ||
                                `group-b-semifinalist-${index}`
                              }
                              className="flex items-center justify-between"
                            >
                              <span>
                                {index ===
                                0
                                  ? "🥇"
                                  : "🥈"}{" "}
                                {
                                  player.playerName
                                }
                              </span>

                              <span className="text-sm text-white/40">
                                {
                                  player.points
                                }{" "}
                                pts
                              </span>
                            </div>
                          )
                        )}
                    </div>
                  </div>
                </div>

                <button
                  onClick={
                    handleDrawSemifinals
                  }
                  className="mt-6 w-full rounded-xl bg-white px-6 py-4 font-bold text-black transition hover:bg-white/80"
                >
                  🎲 Draw Semifinals
                </button>
              </section>
            )}

          {/* SEMIFINALS */}

          {semifinalsDrawn && (
            <section>
              <div className="mb-6">
                <p className="text-sm uppercase tracking-[0.2em] text-white/40">
                  Knockout Stage
                </p>

                <h2 className="mt-1 text-3xl font-bold">
                  Semifinals
                </h2>
              </div>

              <div className="space-y-3">
                {semifinalMatches.map(
                  (
                    match,
                    index
                  ) =>
                    renderMatch(
                      match,
                      index
                    )
                )}
              </div>
            </section>
          )}

          {/* CREATE FINAL */}

          {finalsReady &&
            !finalsCreated && (
              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <p className="text-sm uppercase tracking-[0.2em] text-white/40">
                  Semifinals Complete
                </p>

                <h2 className="mt-2 text-2xl font-bold">
                  Finalists Decided
                </h2>

                <p className="mt-2 text-sm text-white/40">
                  The semifinal winners
                  will play for the
                  championship. The
                  losers will play for
                  third place.
                </p>

                <button
                  onClick={
                    handleCreateFinals
                  }
                  className="mt-6 w-full rounded-xl bg-white px-6 py-4 font-bold text-black transition hover:bg-white/80"
                >
                  Create Final & Third
                  Place Match
                </button>
              </section>
            )}

          {/* FINAL + THIRD PLACE */}

          {finalsCreated && (
            <section>
              <div className="mb-6">
                <p className="text-sm uppercase tracking-[0.2em] text-white/40">
                  Championship Stage
                </p>

                <h2 className="mt-1 text-3xl font-bold">
                  Final & Third Place
                </h2>
              </div>

              <div className="space-y-3">
                {finalMatches.map(
                  (
                    match,
                    index
                  ) =>
                    renderMatch(
                      match,
                      index
                    )
                )}
              </div>
            </section>
          )}

          {/* TOURNAMENT COMPLETE */}

          {finalHasWinner && (
            <section className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center">

              <p className="text-sm uppercase tracking-[0.3em] text-white/40">
                {tournamentName}
              </p>

              <h2 className="mt-3 text-4xl font-black">
                🏆 Champion
              </h2>

              {championId && (
                <p className="mt-6 text-4xl font-bold">
                  {getPlayerName(
                    championId
                  )}
                </p>
              )}

              <div className="mx-auto mt-10 grid max-w-xl gap-4 sm:grid-cols-2">

                {/* RUNNER UP */}

                <div className="rounded-2xl bg-white/[0.05] p-5">
                  <p className="text-xs uppercase tracking-wider text-white/30">
                    🥈 Runner-up
                  </p>

                  <p className="mt-2 text-xl font-semibold">
                    {runnerUpId
                      ? getPlayerName(
                          runnerUpId
                        )
                      : "—"}
                  </p>
                </div>

                {/* THIRD PLACE */}

                <div className="rounded-2xl bg-white/[0.05] p-5">
                  <p className="text-xs uppercase tracking-wider text-white/30">
                    🥉 Third Place
                  </p>

                  <p className="mt-2 text-xl font-semibold">
                    {thirdPlaceId
                      ? getPlayerName(
                          thirdPlaceId
                        )
                      : "—"}
                  </p>
                </div>
              </div>

              <div className="mt-8">
                <button
                  onClick={
                    handleSaveTournament
                  }
                  disabled={
                    savingTournament
                  }
                  className="rounded-xl bg-white px-8 py-3 font-bold text-black transition hover:bg-white/80 disabled:opacity-50"
                >
                  {savingTournament
                    ? "Saving..."
                    : tournamentId
                      ? "💾 Update Tournament"
                      : "💾 Save Tournament"}
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

export default CreateTournament;