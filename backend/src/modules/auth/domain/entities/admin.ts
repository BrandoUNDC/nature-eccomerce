export interface AdminEntity {
  id: number;
  email: string;
  passwordHash: string;
  name: string;
  createdAt: Date;
}

export interface AdminPublicProfile {
  id: number;
  email: string;
  name: string;
}
