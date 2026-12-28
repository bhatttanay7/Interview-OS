import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { pool } from '../repository/db.js';
const registerInput = z.object({
    name: z.string().trim().min(2).max(100),
    mobileNumber: z.string().trim().min(7).max(25).regex(/^[+\d\s().-]+$/, 'Enter a valid mobile number.'),
    email: z.string().trim().email().max(254),
    password: z.string().min(8).max(128),
}).superRefine(({ mobileNumber }, context) => {
    const digits = mobileNumber.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15)
        context.addIssue({ code: 'custom', path: ['mobileNumber'], message: 'Enter a mobile number with 7 to 15 digits.' });
});
const loginInput = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1).max(128),
});
const changePasswordInput = z.object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128),
});
const confirmPasswordInput = z.object({
    currentPassword: z.string().min(1).max(128),
});
export async function authenticate(request, reply) {
    try {
        await request.jwtVerify();
    }
    catch {
        return reply.code(401).send({ message: 'Please sign in to continue.' });
    }
    const { rows } = await pool.query('SELECT id FROM users WHERE id = $1', [request.user.sub]);
    if (!rows[0])
        return reply.code(401).send({ message: 'This account is no longer available. Please sign in again.' });
}
export async function ownedCompanyId(userId) {
    const { rows } = await pool.query('SELECT id FROM companies WHERE owner_user_id = $1', [userId]);
    return rows[0]?.id ?? null;
}
export async function requireCompanyOwner(request, reply) {
    await authenticate(request, reply);
    if (reply.sent)
        return;
    if (!(await ownedCompanyId(request.user.sub))) {
        return reply.code(403).send({ message: 'Register a company to access company administration.' });
    }
}
export async function registerAuthRoutes(app) {
    app.post('/auth/register', async (request, reply) => {
        const parsed = registerInput.safeParse(request.body);
        if (!parsed.success)
            return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? 'Invalid registration details.' });
        const { name, mobileNumber, email, password } = parsed.data;
        const normalizedMobileNumber = mobileNumber.replace(/\D/g, '');
        const passwordHash = await bcrypt.hash(password, 12);
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [normalizedMobileNumber]);
            const duplicateMobile = await client.query(`SELECT 1 FROM users
              WHERE regexp_replace(mobile_number, '[^0-9]', '', 'g') = $1
              LIMIT 1`, [normalizedMobileNumber]);
            if (duplicateMobile.rowCount) {
                await client.query('ROLLBACK');
                return reply.code(409).send({ message: 'An account with this mobile number already exists.' });
            }
            const { rows } = await client.query(`INSERT INTO users (name, mobile_number, email, password_hash)
         VALUES ($1, $2, lower($3), $4)
         RETURNING id, name, mobile_number, email`, [name, mobileNumber, email, passwordHash]);
            const user = rows[0];
            user.mobileNumber = user.mobile_number;
            delete user.mobile_number;
            user.companyId = null;
            const token = app.jwt.sign({ sub: user.id, name: user.name, email: user.email });
            await client.query('COMMIT');
            return reply.code(201).send({ user, token });
        }
        catch (error) {
            await client.query('ROLLBACK');
            if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
                return reply.code(409).send({ message: 'An account with this email already exists.' });
            }
            throw error;
        }
        finally {
            client.release();
        }
    });
    app.post('/auth/login', async (request, reply) => {
        const parsed = loginInput.safeParse(request.body);
        if (!parsed.success)
            return reply.code(400).send({ message: 'Enter a valid email and password.' });
        const { rows } = await pool.query(`SELECT u.id, u.name, u.mobile_number, u.email, u.password_hash, c.id AS company_id
      FROM users u LEFT JOIN companies c ON c.owner_user_id = u.id WHERE u.email = lower($1)`, [parsed.data.email]);
        const user = rows[0];
        if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash))) {
            if (user) {
                await pool.query(`INSERT INTO notifications (user_id, type, title, message)
          VALUES ($1, 'login_failure', 'Failed sign-in attempt',
            'A sign-in attempt for your account failed. If this was not you, change your password from Me.')`,
                [user.id]);
            }
            return reply.code(401).send({ message: 'Email or password is incorrect.' });
        }
        await pool.query(`INSERT INTO notifications (user_id, type, title, message)
      VALUES ($1, 'login_success', 'Successful sign-in', 'Your account was signed in successfully.')`, [user.id]);
        const token = app.jwt.sign({ sub: user.id, name: user.name, email: user.email });
        return {
            user: { id: user.id, name: user.name, mobileNumber: user.mobile_number, email: user.email, companyId: user.company_id },
            token,
        };
    });
    app.patch('/auth/password', { preHandler: authenticate }, async (request, reply) => {
        const parsed = changePasswordInput.safeParse(request.body);
        if (!parsed.success)
            return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? 'Invalid password change request.' });
        const { currentPassword, newPassword } = parsed.data;
        if (currentPassword === newPassword)
            return reply.code(400).send({ message: 'Choose a new password that differs from your current password.' });
        const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [request.user.sub]);
        if (!rows[0])
            return reply.code(404).send({ message: 'Your account is no longer available.' });
        if (!(await bcrypt.compare(currentPassword, rows[0].password_hash)))
            return reply.code(400).send({ message: 'Your current password is incorrect.' });
        const passwordHash = await bcrypt.hash(newPassword, 12);
        const updated = await pool.query(`UPDATE users SET password_hash = $3
          WHERE id = $1 AND password_hash = $2`,
        [request.user.sub, rows[0].password_hash, passwordHash]);
        if (!updated.rowCount)
            return reply.code(409).send({ message: 'Your password changed in another request. Sign in again and retry.' });
        return { message: 'Password changed successfully.' };
    });
    app.delete('/auth/account', { preHandler: authenticate }, async (request, reply) => {
        const parsed = confirmPasswordInput.safeParse(request.body);
        if (!parsed.success)
            return reply.code(400).send({ message: parsed.error.issues[0]?.message ?? 'Enter your current password to delete the account.' });
        const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [request.user.sub]);
        if (!rows[0])
            return reply.code(404).send({ message: 'Your account is no longer available.' });
        if (!(await bcrypt.compare(parsed.data.currentPassword, rows[0].password_hash)))
            return reply.code(400).send({ message: 'Your current password is incorrect.' });
        const deleted = await pool.query('DELETE FROM users WHERE id = $1 AND password_hash = $2 RETURNING id',
            [request.user.sub, rows[0].password_hash]);
        if (!deleted.rowCount)
            return reply.code(409).send({ message: 'Your account changed in another request. Retry deletion.' });
        return { message: 'Your account and associated company data were deleted.' };
    });
    app.get('/auth/me', { preHandler: authenticate }, async (request, reply) => {
        const { rows } = await pool.query(`SELECT u.id, u.name, u.mobile_number, u.email, c.id AS company_id
      FROM users u LEFT JOIN companies c ON c.owner_user_id = u.id WHERE u.id = $1`, [request.user.sub]);
        if (!rows[0])
            return reply.code(401).send({ message: 'Your account is no longer available.' });
        return { user: { id: rows[0].id, name: rows[0].name, mobileNumber: rows[0].mobile_number, email: rows[0].email, companyId: rows[0].company_id } };
    });
}
