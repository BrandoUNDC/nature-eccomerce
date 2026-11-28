import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { RowDataPacket } from 'mysql2/promise';
import { env } from '../../../config/env';
import { getPool } from '../../../database/pool';
import { JWT_ISSUER } from '../../../shared/middlewares/auth.middleware';
import { AdminEntity } from '../domain/entities/admin';
import { AdminRepository, PasswordHasher, TokenSigner } from '../domain/repositories/admin.repository';

interface AdminRow extends RowDataPacket {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  created_at: Date;
}

export class MysqlAdminRepository implements AdminRepository {
  async findByEmail(email: string): Promise<AdminEntity | null> {
    const [rows] = await getPool().query<AdminRow[]>(
      'SELECT id, email, password_hash, name, created_at FROM admins WHERE email = ? LIMIT 1',
      [email]
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      passwordHash: row.password_hash,
      name: row.name,
      createdAt: row.created_at,
    };
  }

  async findById(id: number): Promise<AdminEntity | null> {
    const [rows] = await getPool().query<AdminRow[]>(
      'SELECT id, email, password_hash, name, created_at FROM admins WHERE id = ? LIMIT 1',
      [id]
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      passwordHash: row.password_hash,
      name: row.name,
      createdAt: row.created_at,
    };
  }

  async updatePasswordHash(id: number, passwordHash: string): Promise<void> {
    await getPool().query('UPDATE admins SET password_hash = ? WHERE id = ?', [passwordHash, id]);
  }
}

export class BcryptPasswordHasher implements PasswordHasher {
  async compare(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }

  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, 12);
  }
}

export class JwtTokenSigner implements TokenSigner {
  sign(payload: { sub: number; email: string; name: string }): string {
    return jwt.sign(payload, env.JWT_SECRET, {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      expiresIn: '8h',
    });
  }
}
