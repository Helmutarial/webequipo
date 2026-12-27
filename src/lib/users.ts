import { Role } from "@/lib/team";

export type UserStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";

export type TeamUser = {
  id: string;
  email: string;
  name: string;
  playerId: string;
  playerName?: string;
  emailVerified?:number;
  lastEntry?: string | null;
  role: Role;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
};

