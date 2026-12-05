import { isDatabaseConfigured } from "@/lib/db/pool";
import { demoSafeHavenProvider } from "@/lib/services/safe-havens/demo-provider";
import { postgresSafeHavenProvider } from "@/lib/services/safe-havens/postgres-provider";
import type { SafeHavenProvider } from "@/lib/services/safe-havens/provider";

export type {
  SafeHavenFacilityFilter,
  SafeHavenProvider,
  SafeHavenQueryParams,
  SafeHavenQueryResult,
  SafeHavenSpatialFilterInfo,
} from "@/lib/services/safe-havens/provider";

/**
 * Returns the active Safe Haven data provider.
 * Uses PostgreSQL/PostGIS when DATABASE_URL is configured and falls back cleanly
 * to the explicit Pune demo dataset otherwise.
 */
export function getSafeHavenProvider(): SafeHavenProvider {
  if (isDatabaseConfigured()) {
    return postgresSafeHavenProvider;
  }
  return demoSafeHavenProvider;
}
