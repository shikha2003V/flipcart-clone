import { Router } from 'express';
import { db, withTransaction } from '../db/database.ts';
import {
  type AuthedRequest,
  createSession,
  deleteSession,
  hashPassword,
  requireAuth,
  verifyPasscodeEqual,
  verifyPassword,
} from '../core/security.ts';

export const accountsRouter = Router();

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200;
}

function getUserPayload(userId: number) {
  return db
    .prepare(
      `SELECT u.id, u.email, u.role, u.created_at,
              COALESCE(p.full_name, '') AS full_name,
              COALESCE(p.phone, '') AS phone,
              COALESCE(p.gender, '') AS gender
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.id = ?`
    )
    .get(userId);
}

accountsRouter.post('/register', (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const fullName = String(req.body?.fullName ?? '').trim();
    const phone = String(req.body?.phone ?? '').trim();

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    if (!fullName || fullName.length < 2 || fullName.length > 120) {
      res.status(400).json({ error: 'Full name must be between 2 and 120 characters.' });
      return;
    }
    if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const userId = withTransaction(() => {
      const insertUser = db
        .prepare("INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'customer')")
        .run(email, passwordHash);
      const id = Number(insertUser.lastInsertRowid);
      db.prepare('INSERT INTO user_profiles (user_id, full_name, phone) VALUES (?, ?, ?)').run(
        id,
        fullName,
        phone
      );
      db.prepare('INSERT INTO carts (user_id) VALUES (?)').run(id);
      return id;
    });

    const token = createSession(userId);
    res.status(201).json({
      token,
      user: getUserPayload(userId),
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

accountsRouter.post('/login', (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const row = db
      .prepare('SELECT id, password_hash, is_active FROM users WHERE email = ?')
      .get(email) as { id: number; password_hash: string; is_active: number } | undefined;

    if (!row || row.is_active !== 1 || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = createSession(row.id);
    res.json({
      token,
      user: getUserPayload(row.id),
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

accountsRouter.post('/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.sessionTokenHash) {
    deleteSession(req.sessionTokenHash);
  }
  res.json({ ok: true });
});

accountsRouter.get('/me', requireAuth, (req: AuthedRequest, res) => {
  const user = getUserPayload(req.user!.id);
  res.json({ user });
});

accountsRouter.put('/profile', requireAuth, (req: AuthedRequest, res) => {
  try {
    const fullName = String(req.body?.fullName ?? '').trim();
    const phone = String(req.body?.phone ?? '').trim();
    const gender = String(req.body?.gender ?? '').trim();
    const allowedGenders = ['', 'Male', 'Female', 'Other', 'Prefer not to say'];

    if (!fullName || fullName.length < 2 || fullName.length > 120) {
      res.status(400).json({ error: 'Full name must be between 2 and 120 characters.' });
      return;
    }
    if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    if (!allowedGenders.includes(gender)) {
      res.status(400).json({ error: 'Invalid gender selection.' });
      return;
    }

    db.prepare(
      `INSERT INTO user_profiles (user_id, full_name, phone, gender, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         full_name = excluded.full_name,
         phone = excluded.phone,
         gender = excluded.gender,
         updated_at = datetime('now')`
    ).run(req.user!.id, fullName, phone, gender);

    res.json({ user: getUserPayload(req.user!.id) });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

accountsRouter.get('/addresses', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, recipient_name, phone, address_line1, address_line2, city, state, postal_code, address_type, is_default, created_at
       FROM addresses
       WHERE user_id = ?
       ORDER BY is_default DESC, id DESC`
    )
    .all(req.user!.id);
  res.json({ addresses: rows });
});

accountsRouter.post('/addresses', requireAuth, (req: AuthedRequest, res) => {
  try {
    const recipientName = String(req.body?.recipientName ?? '').trim();
    const phone = String(req.body?.phone ?? '').trim();
    const addressLine1 = String(req.body?.addressLine1 ?? '').trim();
    const addressLine2 = String(req.body?.addressLine2 ?? '').trim();
    const city = String(req.body?.city ?? '').trim();
    const state = String(req.body?.state ?? '').trim();
    const postalCode = String(req.body?.postalCode ?? '').trim();
    const addressType = String(req.body?.addressType ?? 'Home').trim();
    const isDefault = Boolean(req.body?.isDefault);

    if (!recipientName || !phone || !addressLine1 || !city || !state || !postalCode) {
      res.status(400).json({ error: 'All required address fields must be completed.' });
      return;
    }
    if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
      res.status(400).json({ error: 'Please enter a valid contact phone number.' });
      return;
    }
    if (!/^[A-Za-z0-9\-\s]{4,12}$/.test(postalCode)) {
      res.status(400).json({ error: 'Please enter a valid postal / PIN code.' });
      return;
    }
    if (!['Home', 'Work', 'Other'].includes(addressType)) {
      res.status(400).json({ error: 'Invalid address type.' });
      return;
    }

    const newId = withTransaction(() => {
      const countRow = db
        .prepare('SELECT COUNT(*) AS cnt FROM addresses WHERE user_id = ?')
        .get(req.user!.id) as { cnt: number };
      const shouldBeDefault = isDefault || countRow.cnt === 0 ? 1 : 0;

      if (shouldBeDefault === 1) {
        db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user!.id);
      }

      const result = db
        .prepare(
          `INSERT INTO addresses (user_id, recipient_name, phone, address_line1, address_line2, city, state, postal_code, address_type, is_default)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          req.user!.id,
          recipientName,
          phone,
          addressLine1,
          addressLine2,
          city,
          state,
          postalCode,
          addressType,
          shouldBeDefault
        );
      return Number(result.lastInsertRowid);
    });

    const address = db.prepare('SELECT * FROM addresses WHERE id = ?').get(newId);
    res.status(201).json({ address });
  } catch (err) {
    console.error('Create address error:', err);
    res.status(500).json({ error: 'Unable to save address.' });
  }
});

accountsRouter.put('/addresses/:id', requireAuth, (req: AuthedRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid address ID.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM addresses WHERE id = ? AND user_id = ?')
      .get(id, req.user!.id);
    if (!existing) {
      res.status(404).json({ error: 'Address not found.' });
      return;
    }

    const recipientName = String(req.body?.recipientName ?? '').trim();
    const phone = String(req.body?.phone ?? '').trim();
    const addressLine1 = String(req.body?.addressLine1 ?? '').trim();
    const addressLine2 = String(req.body?.addressLine2 ?? '').trim();
    const city = String(req.body?.city ?? '').trim();
    const state = String(req.body?.state ?? '').trim();
    const postalCode = String(req.body?.postalCode ?? '').trim();
    const addressType = String(req.body?.addressType ?? 'Home').trim();
    const isDefault = Boolean(req.body?.isDefault);

    if (!recipientName || !phone || !addressLine1 || !city || !state || !postalCode) {
      res.status(400).json({ error: 'All required address fields must be completed.' });
      return;
    }
    if (!['Home', 'Work', 'Other'].includes(addressType)) {
      res.status(400).json({ error: 'Invalid address type.' });
      return;
    }

    withTransaction(() => {
      if (isDefault) {
        db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user!.id);
      }
      db.prepare(
        `UPDATE addresses
         SET recipient_name = ?, phone = ?, address_line1 = ?, address_line2 = ?, city = ?, state = ?, postal_code = ?, address_type = ?, is_default = ?
         WHERE id = ? AND user_id = ?`
      ).run(
        recipientName,
        phone,
        addressLine1,
        addressLine2,
        city,
        state,
        postalCode,
        addressType,
        isDefault ? 1 : 0,
        id,
        req.user!.id
      );
    });

    const address = db.prepare('SELECT * FROM addresses WHERE id = ?').get(id);
    res.json({ address });
  } catch (err) {
    console.error('Update address error:', err);
    res.status(500).json({ error: 'Unable to update address.' });
  }
});

accountsRouter.delete('/addresses/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid address ID.' });
    return;
  }
  const info = db
    .prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?')
    .run(id, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Address not found.' });
    return;
  }
  res.json({ ok: true });
});

accountsRouter.get('/admin-status', (_req, res) => {
  const envPasscodeConfigured = Boolean(process.env.ADMIN_ACCESS_PASSCODE?.trim());
  const row = db
    .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
    .get() as { cnt: number };
  res.json({
    hasAdminAccount: row.cnt > 0,
    envPasscodeConfigured,
  });
});

accountsRouter.post('/admin-bootstrap', (req, res) => {
  try {
    const envPasscode = process.env.ADMIN_ACCESS_PASSCODE?.trim() ?? '';
    if (envPasscode) {
      res.status(403).json({
        error: 'Admin passcode is configured in environment settings. Use admin sign-in instead.',
      });
      return;
    }

    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const fullName = String(req.body?.fullName ?? '').trim();

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid admin email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Admin password must be between 8 and 128 characters.' });
      return;
    }
    if (!fullName || fullName.length < 2 || fullName.length > 120) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const adminId = withTransaction(() => {
      const adminCount = db
        .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
        .get() as { cnt: number };
      if (adminCount.cnt > 0) {
        throw new Error('ADMIN_ALREADY_CLAIMED');
      }

      const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existingEmail) {
        throw new Error('EMAIL_IN_USE');
      }

      const insert = db
        .prepare("INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'admin')")
        .run(email, passwordHash);
      const id = Number(insert.lastInsertRowid);
      db.prepare('INSERT INTO user_profiles (user_id, full_name) VALUES (?, ?)').run(id, fullName);
      db.prepare('INSERT INTO carts (user_id) VALUES (?)').run(id);
      return id;
    });

    const token = createSession(adminId);
    res.status(201).json({
      token,
      user: getUserPayload(adminId),
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'ADMIN_ALREADY_CLAIMED') {
      res.status(403).json({ error: 'Administrator account has already been claimed.' });
      return;
    }
    if (err instanceof Error && err.message === 'EMAIL_IN_USE') {
      res.status(409).json({ error: 'That email is already registered as a customer account.' });
      return;
    }
    console.error('Admin bootstrap error:', err);
    res.status(500).json({ error: 'Unable to claim administrator access.' });
  }
});

accountsRouter.post('/admin-login', (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const passcode = String(req.body?.passcode ?? '');
    const envPasscode = process.env.ADMIN_ACCESS_PASSCODE?.trim() ?? '';

    if (envPasscode && passcode) {
      if (!verifyPasscodeEqual(passcode, envPasscode)) {
        res.status(401).json({ error: 'Invalid administrator passcode.' });
        return;
      }

      let adminRow = db
        .prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1")
        .get() as { id: number } | undefined;

      if (!adminRow) {
        const adminEmail = isValidEmail(email) ? email : 'admin@flipkart-store.local';
        const passHash = hashPassword(passcode);
        const newId = withTransaction(() => {
          const insert = db
            .prepare("INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'admin')")
            .run(adminEmail, passHash);
          const id = Number(insert.lastInsertRowid);
          db.prepare('INSERT INTO user_profiles (user_id, full_name) VALUES (?, ?)').run(
            id,
            'Store Administrator'
          );
          db.prepare('INSERT INTO carts (user_id) VALUES (?)').run(id);
          return id;
        });
        adminRow = { id: newId };
      }

      const token = createSession(adminRow.id);
      res.json({ token, user: getUserPayload(adminRow.id) });
      return;
    }

    if (!email || !password) {
      res.status(400).json({ error: 'Admin email and password are required.' });
      return;
    }

    const row = db
      .prepare("SELECT id, password_hash, role, is_active FROM users WHERE email = ? AND role = 'admin'")
      .get(email) as
      | { id: number; password_hash: string; role: string; is_active: number }
      | undefined;

    if (!row || row.is_active !== 1 || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const token = createSession(row.id);
    res.json({ token, user: getUserPayload(row.id) });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Unable to sign into administrator console.' });
  }
});
