const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../app');
const userModel = require('../models/userModel');
const settingsModel = require('../models/settingsModel');
const storage = require('../utils/storage');
const { signAccessToken } = require('../utils/tokens');

const authHeader = () => `Bearer ${signAccessToken(147, 1)}`;

beforeEach(() => {
  userModel.findById.mockResolvedValue({ id: 147, is_demo: false });
});

describe('settings endpoints', () => {
  test('requires authentication to delete an account', async () => {
    const res = await request(app)
      .delete('/api/settings/account')
      .send({ confirm_name: 'Tamaki' });

    expect(res.statusCode).toBe(401);
    expect(userModel.deleteAccount).not.toHaveBeenCalled();
  });

  test('requires the account name and does not remove data on a mismatch', async () => {
    userModel.findById.mockResolvedValue({ id: 147, name: 'Tamaki', is_demo: false });

    const res = await request(app)
      .delete('/api/settings/account')
      .set('Authorization', authHeader())
      .send({ confirm_name: 'Someone else' });

    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('confirmation_failed');
    expect(userModel.getDocumentStorageKeys).not.toHaveBeenCalled();
    expect(userModel.deleteAccount).not.toHaveBeenCalled();
  });

  test('removes uploaded files and deletes the account after name confirmation', async () => {
    userModel.findById.mockResolvedValue({ id: 147, name: 'Tamaki', is_demo: false });
    userModel.getDocumentStorageKeys.mockResolvedValue(['documents/one.pdf', 'documents/two.pdf']);
    userModel.deleteAccount.mockResolvedValue(true);
    storage.remove.mockResolvedValue(undefined);

    const res = await request(app)
      .delete('/api/settings/account')
      .set('Authorization', authHeader())
      .send({ confirm_name: ' tamaki ' });

    expect(res.statusCode).toBe(204);
    expect(storage.remove).toHaveBeenCalledTimes(2);
    expect(storage.remove).toHaveBeenCalledWith('documents/one.pdf');
    expect(storage.remove).toHaveBeenCalledWith('documents/two.pdf');
    expect(userModel.deleteAccount).toHaveBeenCalledWith(147);
  });

  test('does not delete database data when an uploaded file cannot be removed', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    userModel.findById.mockResolvedValue({ id: 147, name: 'Tamaki', is_demo: false });
    userModel.getDocumentStorageKeys.mockResolvedValue(['documents/one.pdf']);
    storage.remove.mockRejectedValue(new Error('Cloudinary unavailable'));

    const res = await request(app)
      .delete('/api/settings/account')
      .set('Authorization', authHeader())
      .send({ confirm_name: 'Tamaki' });

    expect(res.statusCode).toBe(502);
    expect(res.body.code).toBe('account_delete_failed');
    expect(userModel.deleteAccount).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  test('requires authentication to change a password', async () => {
    const res = await request(app)
      .post('/api/settings/password')
      .send({ current_password: 'old-password', new_password: 'new-password-1' });

    expect(res.statusCode).toBe(401);
    expect(userModel.findPasswordById).not.toHaveBeenCalled();
  });

  test('changes the password after verifying the current password', async () => {
    const currentHash = bcrypt.hashSync('old-password-1', 4);
    const user = { id: 147, is_demo: false, has_password: true };
    userModel.findById.mockResolvedValue(user);
    userModel.findPasswordById.mockResolvedValue({ id: 147, password_hash: currentHash });
    userModel.hashPassword.mockResolvedValue('new-password-hash');
    userModel.updatePassword.mockResolvedValue(1);

    const res = await request(app)
      .post('/api/settings/password')
      .set('Authorization', authHeader())
      .send({ current_password: 'old-password-1', new_password: 'new-password-1' });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(user);
    expect(userModel.updatePassword).toHaveBeenCalledWith(
      147,
      currentHash,
      'new-password-hash',
    );
  });

  test('rejects a wrong current password without updating it', async () => {
    userModel.findPasswordById.mockResolvedValue({
      id: 147,
      password_hash: bcrypt.hashSync('old-password-1', 4),
    });

    const res = await request(app)
      .post('/api/settings/password')
      .set('Authorization', authHeader())
      .send({ current_password: 'wrong-password', new_password: 'new-password-1' });

    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('invalid_current_password');
    expect(res.body.fields.current_password).toBeDefined();
    expect(userModel.updatePassword).not.toHaveBeenCalled();
  });

  test('lets an OAuth-only user set a password for manual sign-in', async () => {
    const user = { id: 147, is_demo: false, has_password: true };
    userModel.findById.mockResolvedValue(user);
    userModel.findPasswordById.mockResolvedValue({ id: 147, password_hash: null });
    userModel.hashPassword.mockResolvedValue('new-password-hash');
    userModel.setPasswordIfUnset.mockResolvedValue(1);

    const res = await request(app)
      .post('/api/settings/set-password')
      .set('Authorization', authHeader())
      .send({ new_password: 'new-password-1' });

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(user);
    expect(userModel.setPasswordIfUnset).toHaveBeenCalledWith(147, 'new-password-hash');
  });

  test('does not let the set-password endpoint replace an existing password', async () => {
    userModel.findPasswordById.mockResolvedValue({ id: 147, password_hash: 'existing-hash' });

    const res = await request(app)
      .post('/api/settings/set-password')
      .set('Authorization', authHeader())
      .send({ new_password: 'new-password-1' });

    expect(res.statusCode).toBe(409);
    expect(res.body.code).toBe('password_already_set');
    expect(userModel.setPasswordIfUnset).not.toHaveBeenCalled();
  });

  test('requires authentication to update profile', async () => {
    const res = await request(app).patch('/api/settings/profile').send({
      name: 'Ana Cruz',
      target_role: 'Designer',
      home_location: 'Lisbon',
    });

    expect(res.statusCode).toBe(401);
    expect(settingsModel.updateProfile).not.toHaveBeenCalled();
  });

  test('updates profile fields for the authenticated user and returns the user', async () => {
    const values = {
      name: 'Ana Cruz',
      target_role: 'Product Designer',
      home_location: 'Lisbon',
    };
    const updatedUser = { id: 147, ...values, email: 'ana@example.com' };
    userModel.findById.mockResolvedValue(updatedUser);

    const res = await request(app)
      .patch('/api/settings/profile')
      .set('Authorization', authHeader())
      .send(values);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(updatedUser);
    expect(settingsModel.updateProfile).toHaveBeenCalledWith(147, values);
  });

  test('rejects invalid profile fields without saving', async () => {
    const res = await request(app)
      .patch('/api/settings/profile')
      .set('Authorization', authHeader())
      .send({ name: ' ', target_role: 'Designer', home_location: 'Lisbon' });

    expect(res.statusCode).toBe(400);
    expect(res.body.fields.name).toBeDefined();
    expect(settingsModel.updateProfile).not.toHaveBeenCalled();
  });

  test('updates schema-compatible preferences for the authenticated user', async () => {
    const values = {
      theme: 'dark',
      timezone: 'Asia/Manila',
      default_currency: 'PHP',
      default_page: 'board',
    };
    const updatedUser = { id: 147, ...values };
    userModel.findById.mockResolvedValue(updatedUser);

    const res = await request(app)
      .patch('/api/settings/preferences')
      .set('Authorization', authHeader())
      .send(values);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(updatedUser);
    expect(settingsModel.updatePreferences).toHaveBeenCalledWith(147, values);
  });

  test('rejects unsupported preference values without saving', async () => {
    const res = await request(app)
      .patch('/api/settings/preferences')
      .set('Authorization', authHeader())
      .send({
        theme: 'neon',
        timezone: 'Not/A_Timezone',
        default_currency: 'US',
        default_page: 'dashboard',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.fields.theme).toBeDefined();
    expect(res.body.fields.timezone).toBeDefined();
    expect(settingsModel.updatePreferences).not.toHaveBeenCalled();
  });

  test('rejects removed date and week start preferences without saving', async () => {
    const res = await request(app)
      .patch('/api/settings/preferences')
      .set('Authorization', authHeader())
      .send({
        theme: 'dark',
        timezone: 'Asia/Manila',
        default_currency: 'PHP',
        default_page: 'dashboard',
        date_format: 'DD/MM/YYYY',
        week_start: 'sun',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.fields.form).toBeDefined();
    expect(settingsModel.updatePreferences).not.toHaveBeenCalled();
  });

  test('saves reminder settings for the authenticated user', async () => {
    const values = {
      weekly_goal: 8,
      stale_days: 21,
      n_reminder: true,
      n_interview: false,
      n_deadline: true,
      n_stale: false,
    };
    const updatedUser = { id: 147, ...values };
    userModel.findById.mockResolvedValue(updatedUser);

    const res = await request(app)
      .patch('/api/settings/reminders')
      .set('Authorization', authHeader())
      .send(values);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(updatedUser);
    expect(settingsModel.updateReminderSettings).toHaveBeenCalledWith(147, {
      weekly_goal: 8,
      stale_after_days: 21,
      notification_prefs: {
        reminder_due: true,
        interview_soon: false,
        deadline_near: true,
        stale_job: false,
      },
    });
  });

  test('rejects invalid reminder settings without saving', async () => {
    const res = await request(app)
      .patch('/api/settings/reminders')
      .set('Authorization', authHeader())
      .send({
        weekly_goal: 0,
        stale_days: 14,
        n_reminder: true,
        n_interview: 'false',
        n_deadline: true,
        n_stale: true,
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.fields.weekly_goal).toBeDefined();
    expect(res.body.fields.n_interview).toBeDefined();
    expect(settingsModel.updateReminderSettings).not.toHaveBeenCalled();
  });
});
