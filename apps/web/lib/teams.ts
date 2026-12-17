import type { Team, TeamRole } from "@sanbong/shared";
import { fetchService } from "./services";

export type MyTeam = Team & { myRole: TeamRole };
export const getMyTeams = (token: string) => fetchService<MyTeam[]>("team", "/me/teams", { token }).catch(() => [] as MyTeam[]);
