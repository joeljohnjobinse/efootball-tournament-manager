import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Trophy } from "lucide-react";

import { getTournaments } from "../services/tournamentService";
import type { Tournament } from "../types/tournament";

type DashboardProps = {
  onNewTournament: () => void;
  onOpenTournament: (tournament: Tournament) => void;
};

function formatStatus(status: Tournament["status"]) {
  return status.replaceAll("_", " ").toUpperCase();
}

export default function Dashboard({
  onNewTournament,
  onOpenTournament,
}: DashboardProps) {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadTournaments() {
    try {
      setLoading(true);
      setError("");

      const data = await getTournaments();

      setTournaments(data);
    } catch (err) {
      console.error("Failed to load tournaments:", err);
      setError("Failed to load tournament data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTournaments();
  }, []);

  const completedTournaments = useMemo(
    () =>
      tournaments.filter(
        (tournament) => tournament.status === "completed"
      ),
    [tournaments]
  );

  const latestCompletedTournament =
    completedTournaments[0] ?? null;

  const allPlayers = useMemo(() => {
    const players = new Set<string>();

    tournaments.forEach((tournament) => {
      Object.values(tournament.playerNames ?? {}).forEach(
        (name) => {
          if (name?.trim()) {
            players.add(name.trim());
          }
        }
      );
    });

    return players;
  }, [tournaments]);

  const playerRecords = useMemo(() => {
    const records: Record<
      string,
      {
        id: string;
        name: string;
        titles: number;
        finals: number;
        thirdPlaces: number;
      }
    > = {};

    tournaments.forEach((tournament) => {
      Object.entries(tournament.playerNames ?? {}).forEach(
        ([playerId, playerName]) => {
          if (!playerName?.trim()) return;

          const name = playerName.trim();

          if (!records[playerId]) {
            records[playerId] = {
              id: playerId,
              name,
              titles: 0,
              finals: 0,
              thirdPlaces: 0,
            };
          }

          if (tournament.championId === playerId) {
            records[playerId].titles += 1;
            records[playerId].finals += 1;
          }

          if (tournament.runnerUpId === playerId) {
            records[playerId].finals += 1;
          }

          if (tournament.thirdPlaceId === playerId) {
            records[playerId].thirdPlaces += 1;
          }
        }
      );
    });

    return Object.values(records).sort(
      (a, b) =>
        b.titles - a.titles ||
        b.finals - a.finals ||
        b.thirdPlaces - a.thirdPlaces ||
        a.name.localeCompare(b.name)
    );
  }, [tournaments]);

  const championName = latestCompletedTournament?.championId
    ? latestCompletedTournament.playerNames?.[
        latestCompletedTournament.championId
      ]
    : null;

  const runnerUpName = latestCompletedTournament?.runnerUpId
    ? latestCompletedTournament.playerNames?.[
        latestCompletedTournament.runnerUpId
      ]
    : null;

  const thirdPlaceName = latestCompletedTournament?.thirdPlaceId
    ? latestCompletedTournament.playerNames?.[
        latestCompletedTournament.thirdPlaceId
      ]
    : null;

  return (
    <main className="min-h-screen bg-zinc-950 px-5 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-7xl">
        {/* HEADER */}

        <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-zinc-500">
              eFootball
            </p>

            <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">
              Tournament Manager
            </h1>

            <p className="mt-3 max-w-xl text-zinc-400">
              Manage tournaments, track champions and keep a
              complete record of your matches.
            </p>
          </div>

          <button
            type="button"
            onClick={onNewTournament}
            className="rounded-xl bg-yellow-400 px-5 py-3 font-bold text-black transition hover:bg-yellow-300"
          >
            + New Tournament
          </button>
        </section>

        {/* LOADING */}

        {loading && (
          <div className="mt-12 rounded-2xl border border-zinc-800 bg-zinc-900 p-10 text-center text-zinc-400">
            Loading tournaments...
          </div>
        )}

        {/* ERROR */}

        {!loading && error && (
          <div className="mt-12 rounded-2xl border border-red-900 bg-red-950/30 p-8">
            <p className="font-semibold text-red-300">
              {error}
            </p>

            <button
              type="button"
              onClick={() => void loadTournaments()}
              className="mt-4 rounded-lg bg-white px-4 py-2 font-semibold text-black"
            >
              Try Again
            </button>
          </div>
        )}

        {/* CONTENT */}

        {!loading && !error && (
          <>
            {/* CHAMPION */}

            <section className="mt-8 overflow-hidden rounded-3xl border border-yellow-900/40 bg-gradient-to-br from-yellow-950/50 via-zinc-900 to-zinc-950">
              <div className="p-7 sm:p-10">
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-yellow-500">
                  Current Champion
                </p>

                {championName ? (
                  <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
                    <div>
                      <div className="text-6xl">
                        🏆
                      </div>

                      <h2 className="mt-3 text-4xl font-black sm:text-5xl">
                        {championName}
                      </h2>

                      <p className="mt-2 text-zinc-400">
                        {latestCompletedTournament?.name}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <div className="rounded-2xl border border-zinc-800 bg-black/20 p-4">
                        <p className="text-xs uppercase text-zinc-500">
                          Runner-up
                        </p>

                        <p className="mt-2 font-bold">
                          {runnerUpName || "—"}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-zinc-800 bg-black/20 p-4">
                        <p className="text-xs uppercase text-zinc-500">
                          Third
                        </p>

                        <p className="mt-2 font-bold">
                          {thirdPlaceName || "—"}
                        </p>
                      </div>

                      <div className="col-span-2 rounded-2xl border border-zinc-800 bg-black/20 p-4 sm:col-span-1">
                        <p className="text-xs uppercase text-zinc-500">
                          Completed
                        </p>

                        <p className="mt-2 font-bold">
                          {completedTournaments.length}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-6">
                    <h2 className="text-3xl font-black">
                      No champion yet
                    </h2>

                    <p className="mt-2 text-zinc-500">
                      Complete your first tournament to crown a
                      champion.
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* STATS */}

            <section className="mt-6 grid gap-4 sm:grid-cols-3">
              <Stat
                label="Total Tournaments"
                value={tournaments.length}
              />

              <Stat
                label="Completed"
                value={completedTournaments.length}
              />

              <Stat
                label="Players"
                value={allPlayers.size}
              />
            </section>

            {/* PLAYER RECORDS */}

            <section className="mt-10">
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-zinc-500">
                All-time
              </p>

              <h2 className="mt-1 text-2xl font-black">
                Player Records
              </h2>

              <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
                {playerRecords.length === 0 ? (
                  <div className="p-8 text-center text-zinc-500">
                    No player records yet.
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-800">
                    {playerRecords.map((player, index) => (
                      <div
                        key={
                          player.id ||
                          `player-record-${index}`
                        }
                        className="grid grid-cols-[40px_1fr_auto] items-center gap-3 px-5 py-4"
                      >
                        <span className="text-sm font-bold text-zinc-600">
                          {index + 1}
                        </span>

                        <span className="font-semibold">
                          {player.name}
                        </span>

                        <div className="flex items-center gap-4 text-xs text-zinc-400 sm:gap-6 sm:text-sm">
                          <span>
                            <b className="text-white">
                              {player.titles}
                            </b>{" "}
                            titles
                          </span>

                          <span>
                            <b className="text-white">
                              {player.finals}
                            </b>{" "}
                            finals
                          </span>

                          <span className="hidden sm:inline">
                            <b className="text-white">
                              {player.thirdPlaces}
                            </b>{" "}
                            thirds
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* TOURNAMENT HISTORY */}

            <section className="mt-10 pb-12">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.25em] text-zinc-500">
                    History
                  </p>

                  <h2 className="mt-1 text-2xl font-black">
                    Recent Tournaments
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => void loadTournaments()}
                  className="text-sm font-medium text-zinc-500 transition hover:text-white"
                >
                  Refresh
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {tournaments.length === 0 ? (
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center text-zinc-500">
                    No tournaments yet.
                  </div>
                ) : (
                  tournaments.slice(0, 10).map(
                    (tournament, index) => {
                      const winner =
                        tournament.championId
                          ? tournament.playerNames?.[
                              tournament.championId
                            ]
                          : null;

                      return (
                        <button
                          key={
                            tournament.id ||
                            `tournament-${index}`
                          }
                          type="button"
                          onClick={() =>
                            onOpenTournament(tournament)
                          }
                          className="group w-full rounded-2xl border border-zinc-800 bg-zinc-900 p-5 text-left transition hover:-translate-y-0.5 hover:border-yellow-700/50 hover:bg-zinc-900/90 hover:shadow-lg hover:shadow-yellow-950/20 focus:outline-none focus:ring-2 focus:ring-yellow-400/60"
                        >
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 items-center gap-4">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-yellow-400/10 text-yellow-400">
                                <Trophy size={19} />
                              </div>

                              <div className="min-w-0">
                                <h3 className="truncate font-bold">
                                  {tournament.name ||
                                    "Untitled Tournament"}
                                </h3>

                                <p className="mt-1 truncate text-sm text-zinc-500">
                                  {winner
                                    ? `🏆 ${winner}`
                                    : "Tournament in progress"}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <span
                                className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${
                                  tournament.status ===
                                  "completed"
                                    ? "bg-green-950 text-green-400"
                                    : "bg-yellow-950 text-yellow-400"
                                }`}
                              >
                                {formatStatus(
                                  tournament.status
                                )}
                              </span>

                              <ChevronRight
                                size={18}
                                className="text-zinc-600 transition group-hover:translate-x-1 group-hover:text-yellow-400"
                              />
                            </div>
                          </div>
                        </button>
                      );
                    }
                  )
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
      <p className="text-sm text-zinc-500">{label}</p>

      <p className="mt-2 text-3xl font-black">
        {value}
      </p>
    </div>
  );
}