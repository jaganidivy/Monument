export type UserRole = "buyer" | "agent" | "owner" | "admin";
export type AgentStatus = "pending" | "approved" | "rejected";

export interface Profile {
  id: string;
  role: UserRole;
  displayName: string | null;
  email: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Agency {
  id: string;
  name: string;
  city: string;
  reraNumber: string | null;
  createdAt: string;
}

export interface AgentApplication {
  id: string;
  userId: string;
  agencyId: string;
  agencyName: string;
  city: string;
  reraNumber: string | null;
  status: AgentStatus;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSessionState {
  userId: string | null;
  email: string | null;
  isEmailVerified: boolean;
  profile: Profile | null;
  agentApplication: AgentApplication | null;
}
