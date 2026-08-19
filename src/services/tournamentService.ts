import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";

import { db } from "../firebase";

import type { Tournament } from "../types/tournament";

const tournamentsCollection = collection(
  db,
  "tournaments"
);

// ========================================
// CREATE TOURNAMENT
// ========================================

export async function createTournament(
  tournament: Tournament
) {
  /*
   * First create the Firestore document.
   * Firestore generates the permanent document ID.
   */
  const docRef = await addDoc(
    tournamentsCollection,
    {
      ...tournament,
      createdAt: serverTimestamp(),
    }
  );

  /*
   * Store that Firestore ID inside the
   * tournament document as the tournament ID.
   *
   * This makes the Firestore ID and tournament.id
   * identical.
   */
  await updateDoc(docRef, {
    id: docRef.id,
  });

  return docRef.id;
}

// ========================================
// UPDATE TOURNAMENT
// ========================================

export async function updateTournament(
  tournamentId: string,
  tournament: Partial<Tournament>
) {
  if (!tournamentId) {
    throw new Error(
      "Cannot update tournament: tournament ID is missing."
    );
  }

  const tournamentRef = doc(
    db,
    "tournaments",
    tournamentId
  );

  await updateDoc(tournamentRef, {
    ...tournament,
    updatedAt: serverTimestamp(),
  });
}

// ========================================
// GET TOURNAMENT
// ========================================

export async function getTournament(
  tournamentId: string
) {
  if (!tournamentId) {
    return null;
  }

  const tournamentRef = doc(
    db,
    "tournaments",
    tournamentId
  );

  const snapshot = await getDoc(
    tournamentRef
  );

  if (!snapshot.exists()) {
    return null;
  }

  return {
    id: snapshot.id,
    ...snapshot.data(),
  } as Tournament;
}

// ========================================
// GET ALL TOURNAMENTS
// ========================================

export async function getTournaments() {
  const tournamentsQuery = query(
    tournamentsCollection,
    orderBy("createdAt", "desc")
  );

  const snapshot = await getDocs(
    tournamentsQuery
  );

  return snapshot.docs.map(
    (document) =>
      ({
        id: document.id,
        ...document.data(),
      }) as Tournament
  );
}