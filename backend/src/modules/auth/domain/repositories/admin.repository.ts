import { AdminEntity } from '../entities/admin';

export interface AdminRepository {
  findByEmail(email: string): Promise<AdminEntity | null>;
  findById(id: number): Promise<AdminEntity | null>;
  updatePasswordHash(id: number, passwordHash: string): Promise<void>;
}

export interface PasswordHasher {
  compare(plain: string, hash: string): Promise<boolean>;
  hash(plain: string): Promise<string>;
}

export interface TokenSigner {
  sign(payload: { sub: number; email: string; name: string }): string;
}
