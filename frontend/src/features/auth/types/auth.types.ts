export interface AdminProfile {
  id: number;
  email: string;
  name: string;
}

export interface LoginResponse {
  token: string;
  admin: AdminProfile;
}
