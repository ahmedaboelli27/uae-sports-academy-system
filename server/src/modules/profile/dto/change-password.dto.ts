import { IsString, Matches, MinLength } from 'class-validator';

export class ChangePasswordDto {
    @IsString()
    currentPassword!: string;

    @IsString()
    @MinLength(8)
    @Matches(/[A-Z]/, { message: 'Password must include uppercase letter' })
    @Matches(/[a-z]/, { message: 'Password must include lowercase letter' })
    @Matches(/[0-9]/, { message: 'Password must include number' })
    @Matches(/[^A-Za-z0-9]/, {
        message: 'Password must include special character',
    })
    newPassword!: string;

    @IsString()
    confirmPassword!: string;
}