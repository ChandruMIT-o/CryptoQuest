export const LOOP_DURATION_SEC = 20.0;
export const SPEED_OF_LIGHT_LS_PER_SEC = 1.0;

export interface StarCatalogEntry {
  readonly id: string;
  readonly x_ls: number;
  readonly y_ls: number;
  readonly z_ls: number;
  readonly t_obs_s: number;
}

export interface ConstellationStroke {
  readonly u1: number;
  readonly v1: number;
  readonly u2: number;
  readonly v2: number;
}

/** Clean public JSON payload exported when player downloads catalog.json */
export function buildCatalogJsonString(
  stars: readonly StarCatalogEntry[],
): string {
  const payload = {
    catalog: 'CQ-AFTERGLOW-08',
    units: {
      position:
        'light-seconds (observer at origin [0, 0, 0], looking along +z)',
      time: 'seconds (20.0s observation cycle)',
      c_light_seconds_per_second: SPEED_OF_LIGHT_LS_PER_SEC,
    },
    star_count: stars.length,
    stars: stars.map((s) => ({
      id: s.id,
      x_ls: s.x_ls,
      y_ls: s.y_ls,
      z_ls: s.z_ls,
      t_obs_s: s.t_obs_s,
    })),
  };
  return JSON.stringify(payload, null, 2);
}
