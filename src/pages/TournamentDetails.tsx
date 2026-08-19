import { useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Crown,
  Medal,
  Trophy,
  Swords,
  Save,
  Loader2,
} from "lucide-react";

import { calculateStandings } from "../logic/standings";
import { updateTournament } from "../services/tournamentService";

import type { Match, Tournament } from "../types/tournament";

type Props = {
  tournament: Tournament;
  onBack: () => void;
};

type ScoreState = {
  score1: string;
  score2: string;
  penaltyScore1: string;
  penaltyScore2: string;
};

function winnerId(match: Match) {
  if (
    match.status !== "completed" ||
    match.score1 === null ||
    match.score2 === null
  ) {
    return null;
  }

  if (match.score1 > match.score2) {
    return match.player1Id;
  }

  if (match.score2 > match.score1) {
    return match.player2Id;
  }

  if (
    match.penaltyScore1 !== null &&
    match.penaltyScore2 !== null
  ) {
    return match.penaltyScore1 > match.penaltyScore2
      ? match.player1Id
      : match.player2Id;
  }

  return null;
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function initialScoreState(match: Match): ScoreState {
  return {
    score1:
      match.score1 === null ? "" : String(match.score1),

    score2:
      match.score2 === null ? "" : String(match.score2),

    penaltyScore1:
      match.penaltyScore1 === null
        ? ""
        : String(match.penaltyScore1),

    penaltyScore2:
      match.penaltyScore2 === null
        ? ""
        : String(match.penaltyScore2),
  };
}

export default function TournamentDetails({
  tournament,
  onBack,
}: Props) {
  const [localTournament, setLocalTournament] =
    useState<Tournament>(tournament);

  const [scores, setScores] = useState<
    Record<string, ScoreState>
  >(() => {
    const initial: Record<string, ScoreState> = {};

    tournament.matches.forEach((match) => {
      initial[match.id] = initialScoreState(match);
    });

    return initial;
  });

  const [savingMatchId, setSavingMatchId] =
    useState<string | null>(null);

  const [saveError, setSaveError] = useState("");

  const [saveSuccess, setSaveSuccess] =
    useState<string | null>(null);

  const nameFor = (id: string) =>
    localTournament.playerNames?.[id] || "Unknown Player";

  const groupPlayers = useMemo(() => {
    const groups = {
      A: [] as string[],
      B: [] as string[],
    };

    localTournament.players.forEach((player) => {
      if (player.group === "A") {
        groups.A.push(player.playerId);
      } else {
        groups.B.push(player.playerId);
      }
    });

    return groups;
  }, [localTournament.players]);

  const standingsA = useMemo(
    () =>
      calculateStandings(
        groupPlayers.A.map((id) => ({
          id,
          name: nameFor(id),
        })),
        localTournament.matches
      ),
    [groupPlayers.A, localTournament.matches]
  );

  const standingsB = useMemo(
    () =>
      calculateStandings(
        groupPlayers.B.map((id) => ({
          id,
          name: nameFor(id),
        })),
        localTournament.matches
      ),
    [groupPlayers.B, localTournament.matches]
  );

  const groupMatches = localTournament.matches.filter(
    (match) => match.stage === "group"
  );

  const semifinals = localTournament.matches.filter(
    (match) => match.stage === "semifinal"
  );

  const final = localTournament.matches.find(
    (match) => match.stage === "final"
  );

  const thirdPlace = localTournament.matches.find(
    (match) => match.stage === "third_place"
  );

  const completedMatches =
    localTournament.matches.filter(
      (match) => match.status === "completed"
    ).length;

  const statusText = localTournament.status
    .replaceAll("_", " ")
    .toUpperCase();

  function updateScore(
    matchId: string,
    field: keyof ScoreState,
    value: string
  ) {
    if (!/^\d*$/.test(value)) {
      return;
    }

    setScores((previous) => ({
      ...previous,
      [matchId]: {
        ...(previous[matchId] ?? {
          score1: "",
          score2: "",
          penaltyScore1: "",
          penaltyScore2: "",
        }),
        [field]: value,
      },
    }));

    setSaveSuccess(null);
    setSaveError("");
  }

  async function saveMatch(match: Match) {
    const score = scores[match.id] ?? initialScoreState(match);

    if (score.score1 === "" || score.score2 === "") {
      setSaveError(
        "Enter both normal scores before saving."
      );
      return;
    }

    const score1 = Number(score.score1);
    const score2 = Number(score.score2);

    if (
      !Number.isInteger(score1) ||
      !Number.isInteger(score2) ||
      score1 < 0 ||
      score2 < 0
    ) {
      setSaveError("Scores must be valid positive numbers.");
      return;
    }

    const isKnockout = match.stage !== "group";
    const tied = score1 === score2;

    let penaltyScore1: number | null = null;
    let penaltyScore2: number | null = null;

    if (isKnockout && tied) {
      if (
        score.penaltyScore1 === "" ||
        score.penaltyScore2 === ""
      ) {
        setSaveError(
          "A tied knockout match requires penalty scores."
        );
        return;
      }

      penaltyScore1 = Number(score.penaltyScore1);
      penaltyScore2 = Number(score.penaltyScore2);

      if (
        !Number.isInteger(penaltyScore1) ||
        !Number.isInteger(penaltyScore2) ||
        penaltyScore1 < 0 ||
        penaltyScore2 < 0
      ) {
        setSaveError(
          "Penalty scores must be valid positive numbers."
        );
        return;
      }

      if (penaltyScore1 === penaltyScore2) {
        setSaveError(
          "Penalty scores cannot be tied."
        );
        return;
      }
    }

    setSavingMatchId(match.id);
    setSaveError("");
    setSaveSuccess(null);

    try {
      const updatedMatches = localTournament.matches.map(
        (currentMatch) => {
          if (currentMatch.id !== match.id) {
            return currentMatch;
          }

          return {
            ...currentMatch,
            score1,
            score2,
            penaltyScore1,
            penaltyScore2,
            status: "completed" as const,
          };
        }
      );

      const updatedTournament: Tournament = {
        ...localTournament,
        matches: updatedMatches,
      };

      const knockoutMatches = updatedMatches.filter(
        (item) => item.stage !== "group"
      );

      const updatedFinal = knockoutMatches.find(
        (item) => item.stage === "final"
      );

      const updatedThirdPlace = knockoutMatches.find(
        (item) => item.stage === "third_place"
      );

      /*
       * Update podium automatically when the relevant
       * knockout results have been completed.
       */

      if (
        updatedFinal &&
        updatedFinal.status === "completed"
      ) {
        const champion = winnerId(updatedFinal);

        if (champion) {
          updatedTournament.championId = champion;

          const runnerUp =
            champion === updatedFinal.player1Id
              ? updatedFinal.player2Id
              : updatedFinal.player1Id;

          updatedTournament.runnerUpId = runnerUp;
        }
      }

      if (
        updatedThirdPlace &&
        updatedThirdPlace.status === "completed"
      ) {
        const third = winnerId(updatedThirdPlace);

        if (third) {
          updatedTournament.thirdPlaceId = third;
        }
      }

      const allKnockoutsComplete =
        updatedMatches
          .filter((item) => item.stage !== "group")
          .length > 0 &&
        updatedMatches
          .filter((item) => item.stage !== "group")
          .every(
            (item) => item.status === "completed"
          );

      if (
        allKnockoutsComplete &&
        updatedTournament.championId
      ) {
        updatedTournament.status = "completed";
      }

      await updateTournament(  updatedTournament.id,  updatedTournament);

      setLocalTournament(updatedTournament);

      setSaveSuccess(match.id);
    } catch (error) {
      console.error(
        "Failed to save match:",
        error
      );

      setSaveError(
        "Failed to save the result. Check Firebase permissions and the console."
      );
    } finally {
      setSavingMatchId(null);
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#07090b] text-white">
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute -right-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-yellow-400/[0.07] blur-[130px]" />

        <div className="absolute -left-40 top-1/2 h-[26rem] w-[26rem] rounded-full bg-cyan-400/[0.03] blur-[130px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 py-6 sm:px-8 lg:px-10">
        {/* HEADER */}

        <header className="border-b border-white/[0.07] pb-7">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-white/35 transition hover:text-white"
          >
            <ArrowLeft size={15} />
            Back to Arena
          </button>

          <div className="mt-7 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.28em] text-yellow-400">
                <Swords size={13} />
                Tournament
              </div>

              <h1 className="mt-2 break-words text-4xl font-black tracking-[-0.045em] sm:text-6xl">
                {localTournament.name}
              </h1>

              <p className="mt-2 text-sm text-white/30">
                {formatDate(localTournament.createdAt)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-[10px] font-black uppercase tracking-wider text-white/55">
                {statusText}
              </span>

              <span className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-[10px] font-black uppercase tracking-wider text-white/55">
                {localTournament.players.length} Players
              </span>

              <span className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-[10px] font-black uppercase tracking-wider text-white/55">
                {completedMatches}/
                {localTournament.matches.length} Matches
              </span>
            </div>
          </div>
        </header>

        {/* SAVE MESSAGE */}

        {(saveError || saveSuccess) && (
          <div
            className={`mt-5 rounded-xl border px-4 py-3 text-sm font-semibold ${
              saveError
                ? "border-red-500/20 bg-red-500/5 text-red-400"
                : "border-green-500/20 bg-green-500/5 text-green-400"
            }`}
          >
            {saveError ||
              "Match result saved successfully."}
          </div>
        )}

        {/* PODIUM */}

        {(localTournament.championId ||
          localTournament.runnerUpId ||
          localTournament.thirdPlaceId) && (
          <section className="mt-7 overflow-hidden rounded-[2rem] border border-yellow-400/15 bg-gradient-to-r from-yellow-400/[0.11] to-white/[0.025]">
            <div className="flex flex-col gap-6 p-7 sm:flex-row sm:items-center sm:justify-between sm:p-9">
              <div>
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-yellow-400">
                  <Crown size={14} />
                  Champion
                </div>

                <h2 className="mt-2 text-4xl font-black tracking-[-0.04em] sm:text-5xl">
                  {localTournament.championId
                    ? nameFor(localTournament.championId)
                    : "TBD"}
                </h2>

                <p className="mt-2 text-sm text-white/30">
                  Tournament winner
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <PodiumCard
                  label="Champion"
                  name={
                    localTournament.championId
                      ? nameFor(
                          localTournament.championId
                        )
                      : "TBD"
                  }
                  icon={<Trophy size={18} />}
                  accent="gold"
                />

                <PodiumCard
                  label="Runner-up"
                  name={
                    localTournament.runnerUpId
                      ? nameFor(
                          localTournament.runnerUpId
                        )
                      : "TBD"
                  }
                  icon={<Medal size={18} />}
                />

                <PodiumCard
                  label="Third"
                  name={
                    localTournament.thirdPlaceId
                      ? nameFor(
                          localTournament.thirdPlaceId
                        )
                      : "TBD"
                  }
                  icon={<Medal size={18} />}
                />
              </div>
            </div>
          </section>
        )}

        {/* STANDINGS */}

        <section className="mt-9">
          <SectionTitle
            eyebrow="Group Stage"
            title="Standings"
          />

          <div className="grid gap-5 lg:grid-cols-2">
            <StandingsCard
              title="Group A"
              standings={standingsA}
            />

            <StandingsCard
              title="Group B"
              standings={standingsB}
            />
          </div>
        </section>

        {/* GROUP MATCHES */}

        <section className="mt-10">
          <SectionTitle
            eyebrow="Matchday"
            title="Group Matches"
          />

          <div className="grid gap-3 lg:grid-cols-2">
            {groupMatches.length === 0 ? (
              <EmptyState text="No group matches available." />
            ) : (
              groupMatches.map((match, index) => (
                <EditableMatch
                  key={
                    match.id ||
                    `group-match-${index}`
                  }
                  match={match}
                  nameFor={nameFor}
                  score={
                    scores[match.id] ??
                    initialScoreState(match)
                  }
                  saving={
                    savingMatchId === match.id
                  }
                  saved={
                    saveSuccess === match.id
                  }
                  onScoreChange={updateScore}
                  onSave={() => saveMatch(match)}
                />
              ))
            )}
          </div>
        </section>

        {/* KNOCKOUT */}

        <section className="mt-10 pb-14">
          <SectionTitle
            eyebrow="Road to the Trophy"
            title="Knockout Stage"
          />

          <div className="rounded-[2rem] border border-white/[0.07] bg-white/[0.025] p-5 sm:p-7">
            <div className="grid gap-7 xl:grid-cols-[0.8fr_1fr_0.8fr] xl:items-center">
              {/* SEMIFINALS */}

              <div>
                <p className="mb-3 text-[9px] font-black uppercase tracking-[0.25em] text-white/25">
                  Semi-finals
                </p>

                <div className="space-y-3">
                  {semifinals.length === 0 ? (
                    <EmptyState text="Not drawn yet." />
                  ) : (
                    semifinals.map((match, index) => (
                      <EditableKnockoutMatch
                        key={
                          match.id ||
                          `semi-${index}`
                        }
                        match={match}
                        nameFor={nameFor}
                        score={
                          scores[match.id] ??
                          initialScoreState(match)
                        }
                        saving={
                          savingMatchId === match.id
                        }
                        saved={
                          saveSuccess === match.id
                        }
                        onScoreChange={updateScore}
                        onSave={() => saveMatch(match)}
                      />
                    ))
                  )}
                </div>
              </div>

              {/* FINAL */}

              <div className="space-y-5">
                <KnockoutHeroEditable
                  title="FINAL"
                  match={final}
                  nameFor={nameFor}
                  score={
                    final
                      ? scores[final.id] ??
                        initialScoreState(final)
                      : undefined
                  }
                  saving={
                    final
                      ? savingMatchId === final.id
                      : false
                  }
                  saved={
                    final
                      ? saveSuccess === final.id
                      : false
                  }
                  onScoreChange={updateScore}
                  onSave={
                    final
                      ? () => saveMatch(final)
                      : undefined
                  }
                  championId={
                    localTournament.championId
                  }
                />

                {/* THIRD PLACE */}

                <KnockoutHeroEditable
                  title="THIRD PLACE"
                  match={thirdPlace}
                  nameFor={nameFor}
                  score={
                    thirdPlace
                      ? scores[thirdPlace.id] ??
                        initialScoreState(thirdPlace)
                      : undefined
                  }
                  saving={
                    thirdPlace
                      ? savingMatchId ===
                        thirdPlace.id
                      : false
                  }
                  saved={
                    thirdPlace
                      ? saveSuccess ===
                        thirdPlace.id
                      : false
                  }
                  onScoreChange={updateScore}
                  onSave={
                    thirdPlace
                      ? () => saveMatch(thirdPlace)
                      : undefined
                  }
                  small
                />
              </div>

              {/* PODIUM */}

              <div className="hidden xl:block">
                <div className="rounded-2xl border border-yellow-400/10 bg-yellow-400/[0.035] p-6">
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.25em] text-yellow-400">
                    <Trophy size={14} />
                    Podium
                  </div>

                  <div className="mt-6 space-y-3">
                    <PodiumLine
                      position="1"
                      name={
                        localTournament.championId
                          ? nameFor(
                              localTournament.championId
                            )
                          : "TBD"
                      }
                      winner
                    />

                    <PodiumLine
                      position="2"
                      name={
                        localTournament.runnerUpId
                          ? nameFor(
                              localTournament.runnerUpId
                            )
                          : "TBD"
                      }
                    />

                    <PodiumLine
                      position="3"
                      name={
                        localTournament.thirdPlaceId
                          ? nameFor(
                              localTournament.thirdPlaceId
                            )
                          : "TBD"
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

/* =====================================================
   EDITABLE MATCH
===================================================== */

function EditableMatch({
  match,
  nameFor,
  score,
  saving,
  saved,
  onScoreChange,
  onSave,
}: {
  match: Match;
  nameFor: (id: string) => string;
  score: ScoreState;
  saving: boolean;
  saved: boolean;
  onScoreChange: (
    matchId: string,
    field: keyof ScoreState,
    value: string
  ) => void;
  onSave: () => void;
}) {
  const complete = match.status === "completed";
  const winner = winnerId(match);

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1 text-right">
          <p
            className={`truncate font-bold ${
              winner === match.player1Id
                ? "text-white"
                : "text-white/55"
            }`}
          >
            {nameFor(match.player1Id)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ScoreInput
            value={score.score1}
            onChange={(value) =>
              onScoreChange(
                match.id,
                "score1",
                value
              )
            }
          />

          <span className="text-white/20">
            —
          </span>

          <ScoreInput
            value={score.score2}
            onChange={(value) =>
              onScoreChange(
                match.id,
                "score2",
                value
              )
            }
          />
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={`truncate font-bold ${
              winner === match.player2Id
                ? "text-white"
                : "text-white/55"
            }`}
          >
            {nameFor(match.player2Id)}
          </p>
        </div>

        {complete ? (
          <CheckCircle2
            size={15}
            className="shrink-0 text-green-400"
          />
        ) : (
          <Circle
            size={15}
            className="shrink-0 text-white/15"
          />
        )}
      </div>

      <div className="mt-4 flex justify-end">
        <SaveButton
          saving={saving}
          saved={saved}
          onClick={onSave}
        />
      </div>
    </div>
  );
}

/* =====================================================
   EDITABLE KNOCKOUT MATCH
===================================================== */

function EditableKnockoutMatch({
  match,
  nameFor,
  score,
  saving,
  saved,
  onScoreChange,
  onSave,
}: {
  match: Match;
  nameFor: (id: string) => string;
  score: ScoreState;
  saving: boolean;
  saved: boolean;
  onScoreChange: (
    matchId: string,
    field: keyof ScoreState,
    value: string
  ) => void;
  onSave: () => void;
}) {
  const tied =
    score.score1 !== "" &&
    score.score2 !== "" &&
    score.score1 === score.score2;

  const winner = winnerId(match);

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-black/20 p-4">
      <MiniPlayer
        name={nameFor(match.player1Id)}
        active={winner === match.player1Id}
      />

      <div className="my-3 flex items-center justify-center gap-3">
        <ScoreInput
          value={score.score1}
          onChange={(value) =>
            onScoreChange(
              match.id,
              "score1",
              value
            )
          }
        />

        <span className="text-white/20">
          —
        </span>

        <ScoreInput
          value={score.score2}
          onChange={(value) =>
            onScoreChange(
              match.id,
              "score2",
              value
            )
          }
        />
      </div>

      <MiniPlayer
        name={nameFor(match.player2Id)}
        active={winner === match.player2Id}
      />

      {tied && (
        <div className="mt-4 rounded-xl border border-yellow-400/10 bg-yellow-400/[0.035] p-3">
          <p className="text-center text-[9px] font-black uppercase tracking-[0.2em] text-yellow-400">
            Penalty Shootout
          </p>

          <div className="mt-3 flex items-center justify-center gap-3">
            <PenaltyInput
              value={score.penaltyScore1}
              onChange={(value) =>
                onScoreChange(
                  match.id,
                  "penaltyScore1",
                  value
                )
              }
            />

            <span className="text-xs text-white/20">
              —
            </span>

            <PenaltyInput
              value={score.penaltyScore2}
              onChange={(value) =>
                onScoreChange(
                  match.id,
                  "penaltyScore2",
                  value
                )
              }
            />
          </div>
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <SaveButton
          saving={saving}
          saved={saved}
          onClick={onSave}
        />
      </div>
    </div>
  );
}

/* =====================================================
   FINAL / THIRD PLACE
===================================================== */

function KnockoutHeroEditable({
  title,
  match,
  nameFor,
  score,
  saving,
  saved,
  onScoreChange,
  onSave,
  championId,
  small,
}: {
  title: string;
  match?: Match;
  nameFor: (id: string) => string;
  score?: ScoreState;
  saving: boolean;
  saved: boolean;
  onScoreChange: (
    matchId: string,
    field: keyof ScoreState,
    value: string
  ) => void;
  onSave?: () => void;
  championId?: string;
  small?: boolean;
}) {
  if (!match || !score) {
    return (
      <div
        className={`rounded-2xl border border-white/[0.07] bg-black/20 ${
          small ? "p-4" : "p-6"
        }`}
      >
        <p className="text-[9px] font-black uppercase tracking-[0.25em] text-white/20">
          {title}
        </p>

        <p className="mt-4 text-sm font-bold text-white/20">
          Not created yet.
        </p>
      </div>
    );
  }

  const tied =
    score.score1 !== "" &&
    score.score2 !== "" &&
    score.score1 === score.score2;

  const winner = winnerId(match);

  return (
    <div
      className={`rounded-2xl border ${
        title === "FINAL"
          ? "border-yellow-400/15 bg-yellow-400/[0.045]"
          : "border-white/[0.07] bg-black/20"
      } ${small ? "p-4" : "p-6"}`}
    >
      <div className="flex items-center justify-between">
        <p className="text-[9px] font-black uppercase tracking-[0.25em] text-white/25">
          {title}
        </p>

        {title === "FINAL" && (
          <Trophy
            size={15}
            className="text-yellow-400"
          />
        )}
      </div>

      <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="min-w-0">
          <p
            className={`truncate text-right font-black ${
              winner === match.player1Id
                ? "text-white"
                : "text-white/50"
            }`}
          >
            {nameFor(match.player1Id)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ScoreInput
            value={score.score1}
            onChange={(value) =>
              onScoreChange(
                match.id,
                "score1",
                value
              )
            }
          />

          <span className="text-white/20">
            —
          </span>

          <ScoreInput
            value={score.score2}
            onChange={(value) =>
              onScoreChange(
                match.id,
                "score2",
                value
              )
            }
          />
        </div>

        <div className="min-w-0">
          <p
            className={`truncate font-black ${
              winner === match.player2Id
                ? "text-white"
                : "text-white/50"
            }`}
          >
            {nameFor(match.player2Id)}
          </p>
        </div>
      </div>

      {tied && (
        <div className="mt-4 rounded-xl border border-yellow-400/10 bg-yellow-400/[0.035] p-3">
          <p className="text-center text-[9px] font-black uppercase tracking-[0.2em] text-yellow-400">
            Penalty Shootout
          </p>

          <div className="mt-3 flex items-center justify-center gap-3">
            <PenaltyInput
              value={score.penaltyScore1}
              onChange={(value) =>
                onScoreChange(
                  match.id,
                  "penaltyScore1",
                  value
                )
              }
            />

            <span className="text-xs text-white/20">
              —
            </span>

            <PenaltyInput
              value={score.penaltyScore2}
              onChange={(value) =>
                onScoreChange(
                  match.id,
                  "penaltyScore2",
                  value
                )
              }
            />
          </div>
        </div>
      )}

      {championId &&
        winner === championId &&
        title === "FINAL" && (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-yellow-400/10 py-2 text-[9px] font-black uppercase tracking-widest text-yellow-400">
            <Crown size={13} />
            Champion
          </div>
        )}

      {onSave && (
        <div className="mt-4 flex justify-end">
          <SaveButton
            saving={saving}
            saved={saved}
            onClick={onSave}
          />
        </div>
      )}
    </div>
  );
}

/* =====================================================
   INPUTS
===================================================== */

function ScoreInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      type="text"
      inputMode="numeric"
      value={value}
      onChange={(event) =>
        onChange(event.target.value)
      }
      placeholder="0"
      maxLength={2}
      className="h-9 w-10 rounded-lg border border-white/10 bg-black/40 text-center text-sm font-black text-white outline-none transition placeholder:text-white/15 focus:border-yellow-400/50 focus:bg-black/60"
    />
  );
}

function PenaltyInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      type="text"
      inputMode="numeric"
      value={value}
      onChange={(event) =>
        onChange(event.target.value)
      }
      placeholder="0"
      maxLength={2}
      className="h-8 w-10 rounded-lg border border-yellow-400/10 bg-black/40 text-center text-xs font-black text-yellow-400 outline-none transition placeholder:text-yellow-400/20 focus:border-yellow-400/50"
    />
  );
}

function SaveButton({
  saving,
  saved,
  onClick,
}: {
  saving: boolean;
  saved: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={saving}
      className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[10px] font-black uppercase tracking-wider transition ${
        saved
          ? "bg-green-400/10 text-green-400"
          : "bg-yellow-400 text-black hover:bg-yellow-300"
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {saving ? (
        <>
          <Loader2
            size={13}
            className="animate-spin"
          />
          Saving
        </>
      ) : saved ? (
        <>
          <CheckCircle2 size={13} />
          Saved
        </>
      ) : (
        <>
          <Save size={13} />
          Save Result
        </>
      )}
    </button>
  );
}

/* =====================================================
   STANDINGS
===================================================== */

function SectionTitle({
  eyebrow,
  title,
}: {
  eyebrow: string;
  title: string;
}) {
  return (
    <div className="mb-4">
      <p className="text-[10px] font-black uppercase tracking-[0.28em] text-yellow-400">
        {eyebrow}
      </p>

      <h2 className="mt-1 text-2xl font-black">
        {title}
      </h2>
    </div>
  );
}

function PodiumCard({
  label,
  name,
  icon,
  accent,
}: {
  label: string;
  name: string;
  icon: React.ReactNode;
  accent?: "gold";
}) {
  return (
    <div
      className={`min-w-[120px] rounded-2xl border p-4 ${
        accent === "gold"
          ? "border-yellow-400/15 bg-yellow-400/[0.06]"
          : "border-white/[0.07] bg-black/20"
      }`}
    >
      <div
        className={
          accent === "gold"
            ? "text-yellow-400"
            : "text-white/35"
        }
      >
        {icon}
      </div>

      <p className="mt-3 text-[9px] font-black uppercase tracking-widest text-white/25">
        {label}
      </p>

      <p className="mt-1 truncate text-sm font-black">
        {name}
      </p>
    </div>
  );
}

function StandingsCard({
  title,
  standings,
}: {
  title: string;
  standings: Array<{
    playerId: string;
    playerName: string;
    played: number;
    wins: number;
    draws: number;
    losses: number;
    goalDifference: number;
    points: number;
  }>;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.025]">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
        <h3 className="font-black">{title}</h3>

        <span className="text-[9px] font-black uppercase tracking-widest text-white/20">
          Table
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead>
            <tr className="border-b border-white/[0.05] text-[9px] font-black uppercase tracking-widest text-white/20">
              <th className="px-4 py-3 text-left">
                #
              </th>

              <th className="px-4 py-3 text-left">
                Player
              </th>

              <th className="px-2 py-3">P</th>
              <th className="px-2 py-3">W</th>
              <th className="px-2 py-3">D</th>
              <th className="px-2 py-3">L</th>
              <th className="px-2 py-3">GD</th>

              <th className="px-4 py-3">
                Pts
              </th>
            </tr>
          </thead>

          <tbody>
            {standings.map((standing, index) => (
              <tr
                key={
                  standing.playerId ||
                  `standing-${index}`
                }
                className="border-b border-white/[0.04] last:border-0"
              >
                <td className="px-4 py-4">
                  <span
                    className={`font-black ${
                      index < 2
                        ? "text-yellow-400"
                        : "text-white/20"
                    }`}
                  >
                    {index + 1}
                  </span>
                </td>

                <td className="max-w-[180px] truncate px-4 py-4 font-bold">
                  {standing.playerName}
                </td>

                <td className="px-2 py-4 text-center text-white/45">
                  {standing.played}
                </td>

                <td className="px-2 py-4 text-center">
                  {standing.wins}
                </td>

                <td className="px-2 py-4 text-center text-white/45">
                  {standing.draws}
                </td>

                <td className="px-2 py-4 text-center text-white/45">
                  {standing.losses}
                </td>

                <td
                  className={`px-2 py-4 text-center font-bold ${
                    standing.goalDifference > 0
                      ? "text-green-400"
                      : standing.goalDifference <
                        0
                      ? "text-red-400"
                      : "text-white/40"
                  }`}
                >
                  {standing.goalDifference > 0
                    ? "+"
                    : ""}
                  {standing.goalDifference}
                </td>

                <td className="px-4 py-4 text-center font-black">
                  {standing.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* =====================================================
   PODIUM
===================================================== */

function MiniPlayer({
  name,
  active,
}: {
  name: string;
  active: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span
        className={`truncate text-sm font-bold ${
          active
            ? "text-white"
            : "text-white/55"
        }`}
      >
        {name}
      </span>

      {active && (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-yellow-400" />
      )}
    </div>
  );
}

function PodiumLine({
  position,
  name,
  winner,
}: {
  position: string;
  name: string;
  winner?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl p-3 ${
        winner
          ? "bg-yellow-400/10"
          : "bg-white/[0.025]"
      }`}
    >
      <span
        className={`w-5 text-center text-xs font-black ${
          winner
            ? "text-yellow-400"
            : "text-white/25"
        }`}
      >
        {position}
      </span>

      <span className="truncate text-sm font-bold">
        {name}
      </span>
    </div>
  );
}

function EmptyState({
  text,
}: {
  text: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.015] p-5 text-center text-xs text-white/20">
      {text}
    </div>
  );
}