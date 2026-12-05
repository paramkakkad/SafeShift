import type { QueryExecutor } from "@/lib/db/pool";

export interface LifecycleCleanupSummary {
  expiredReportsCount: number;
  revokedTokensCount: number;
  deletedLocationsCount: number;
  deletedPresenceCount: number;
}

export interface UserDeletionSummary {
  deletedLocationsCount: number;
  deletedTokensCount: number;
  deletedPhotosCount: number;
  deletedTripsCount: number;
  deletedContactsCount: number;
  deletedProfileCount: number;
}

/**
 * Runs expiration and minimal-retention cleanup across reports, tokens,
 * trip location updates, and coarse presence cells.
 */
export async function runDatabaseLifecycleCleanup(
  db: QueryExecutor
): Promise<LifecycleCleanupSummary> {
  const expiredReports = await db.query(
    `UPDATE hazard_reports
     SET status = 'expired', updated_at = NOW()
     WHERE expires_at <= NOW()
       AND status IN ('submitted', 'under_review', 'verified')`
  );

  const revokedTokens = await db.query(
    `UPDATE trip_sharing_tokens
     SET revoked_at = NOW()
     WHERE expires_at <= NOW()
       AND revoked_at IS NULL`
  );

  const deletedLocations = await db.query(
    `DELETE FROM trip_location_updates
     WHERE expires_at <= NOW()`
  );

  const deletedPresence = await db.query(
    `DELETE FROM aggregate_community_presence
     WHERE expires_at <= NOW()`
  );

  return {
    expiredReportsCount: expiredReports.rowCount ?? 0,
    revokedTokensCount: revokedTokens.rowCount ?? 0,
    deletedLocationsCount: deletedLocations.rowCount ?? 0,
    deletedPresenceCount: deletedPresence.rowCount ?? 0,
  };
}

/**
 * Deletes short-lived trip telemetry immediately on demand or expiration.
 */
export async function deleteUserTripLocations(
  db: QueryExecutor,
  userId: string
): Promise<number> {
  const res = await db.query(
    `DELETE FROM trip_location_updates WHERE user_id = $1`,
    [userId]
  );
  return res.rowCount ?? 0;
}

/**
 * User-controlled deletion of all private personal data (locations, sharing tokens,
 * private photos, trips, trusted contacts, profile) while anonymizing community
 * record links.
 */
export async function deleteUserPersonalData(
  db: QueryExecutor,
  userId: string
): Promise<UserDeletionSummary> {
  const locRes = await db.query(
    `DELETE FROM trip_location_updates WHERE user_id = $1`,
    [userId]
  );
  const tokRes = await db.query(
    `DELETE FROM trip_sharing_tokens WHERE user_id = $1`,
    [userId]
  );
  const photoRes = await db.query(
    `DELETE FROM user_private_photos WHERE user_id = $1`,
    [userId]
  );
  const tripRes = await db.query(`DELETE FROM trips WHERE user_id = $1`, [
    userId,
  ]);
  const contactRes = await db.query(
    `DELETE FROM trusted_contacts WHERE user_id = $1`,
    [userId]
  );

  // Strip user attribution from any remaining community records before removing profile
  await db.query(
    `UPDATE hazard_reports SET reporter_user_id = NULL WHERE reporter_user_id = $1`,
    [userId]
  );
  await db.query(
    `UPDATE facility_contributions SET contributor_user_id = NULL WHERE contributor_user_id = $1`,
    [userId]
  );

  const profileRes = await db.query(
    `DELETE FROM user_profiles WHERE id = $1`,
    [userId]
  );

  return {
    deletedLocationsCount: locRes.rowCount ?? 0,
    deletedTokensCount: tokRes.rowCount ?? 0,
    deletedPhotosCount: photoRes.rowCount ?? 0,
    deletedTripsCount: tripRes.rowCount ?? 0,
    deletedContactsCount: contactRes.rowCount ?? 0,
    deletedProfileCount: profileRes.rowCount ?? 0,
  };
}
