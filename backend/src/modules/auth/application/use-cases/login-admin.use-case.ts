import { AppError } from '../../../../shared/kernel/app-error';
import { AdminPublicProfile } from '../../domain/entities/admin';
import { AdminRepository, PasswordHasher, TokenSigner } from '../../domain/repositories/admin.repository';

export class LoginAdminUseCase {
  constructor(
    private readonly adminRepo: AdminRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenSigner: TokenSigner
  ) {}

  async execute(email: string, password: string): Promise<{ token: string; admin: AdminPublicProfile }> {
    const normalizedEmail = email.trim().toLowerCase();
    const admin = await this.adminRepo.findByEmail(normalizedEmail);

    if (!admin) {
      throw AppError.unauthorized('Credenciales incorrectas.');
    }

    const isValid = await this.passwordHasher.compare(password, admin.passwordHash);
    if (!isValid) {
      throw AppError.unauthorized('Credenciales incorrectas.');
    }

    const token = this.tokenSigner.sign({
      sub: admin.id,
      email: admin.email,
      name: admin.name,
    });

    return {
      token,
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
      },
    };
  }
}

export class ChangeAdminPasswordUseCase {
  constructor(
    private readonly adminRepo: AdminRepository,
    private readonly passwordHasher: PasswordHasher
  ) {}

  async execute(adminId: number, currentPassword: string, newPassword: string): Promise<void> {
    if (newPassword.length < 8) {
      throw new AppError('La nueva contraseña debe tener al menos 8 caracteres.', 400, 'WEAK_PASSWORD');
    }
    if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      throw new AppError(
        'La nueva contraseña debe combinar al menos letras y números.',
        400,
        'WEAK_PASSWORD'
      );
    }
    if (currentPassword === newPassword) {
      throw new AppError('La nueva contraseña debe ser diferente a la actual.', 400);
    }

    const admin = await this.adminRepo.findById(adminId);
    if (!admin) {
      throw AppError.unauthorized('Administrador no encontrado.');
    }

    const matches = await this.passwordHasher.compare(currentPassword, admin.passwordHash);
    if (!matches) {
      throw new AppError('La contraseña actual ingresada no es correcta.', 400, 'WRONG_CURRENT_PASSWORD');
    }

    const nextHash = await this.passwordHasher.hash(newPassword);
    await this.adminRepo.updatePasswordHash(admin.id, nextHash);
  }
}
