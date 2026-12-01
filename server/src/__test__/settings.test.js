const request = require('supertest');
const app = require('../app');
const userModel = require('../models/userModel');
const settingsModel = require('../models/settingsModel');
const { signAccessToken } = require('../utils/tokens');

const authHeader = () => `Bearer ${signAccessToken(147, 1)}`;

beforeEach(() => {
  userModel.findById.mockResolvedValue({ id: 147, is_demo: false });
});

describe('settings endpoints', () => {
  test('requires authentication to update profile', async () => {
    const res = await request(app).patch('/settings/profile').send({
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
      .patch('/settings/profile')
      .set('Authorization', authHeader())
      .send(values);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(updatedUser);
    expect(settingsModel.updateProfile).toHaveBeenCalledWith(147, values);
  });

  test('rejects invalid profile fields without saving', async () => {
    const res = await request(app)
      .patch('/settings/profile')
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
      .patch('/settings/preferences')
      .set('Authorization', authHeader())
      .send(values);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(updatedUser);
    expect(settingsModel.updatePreferences).toHaveBeenCalledWith(147, values);
  });

  test('rejects unsupported preference values without saving', async () => {
    const res = await request(app)
      .patch('/settings/preferences')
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
      .patch('/settings/preferences')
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
});
