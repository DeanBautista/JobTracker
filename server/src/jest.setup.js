process.env.ACCESS_TOKEN_SECRET = 'test-secret-for-jest';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.GOOGLE_CLIENT_ID = 'test-google-id';
process.env.GOOGLE_CLIENT_SECRET = 'test-google-secret';
process.env.GOOGLE_REDIRECT_URI = 'http://localhost:5000/api/auth/google/callback';
process.env.GITHUB_CLIENT_ID = 'test-github-id';
process.env.GITHUB_CLIENT_SECRET = 'test-github-secret';
process.env.GITHUB_REDIRECT_URI = 'http://localhost:5000/api/auth/github/callback';

// Mocked for every test file: no database, no real emails.
jest.mock('./db/knex', () => ({
  raw: jest.fn(),
}));

jest.mock('./models/oauthModel', () => ({
  findOrCreateUser: jest.fn(),
}));

// A class (not jest.fn) so resetAllMocks can't wipe the constructor.
jest.mock('google-auth-library', () => {
  const verifyIdToken = jest.fn();
  return {
    OAuth2Client: class {
      verifyIdToken = verifyIdToken;
    },
    __verifyIdToken: verifyIdToken,
  };
});

jest.mock('./models/userModel', () => ({
  create: jest.fn(),
  findById: jest.fn(),
  findByEmail: jest.fn(),
  findAuthByEmail: jest.fn(),
  findPasswordById: jest.fn(),
  setPasswordIfUnset: jest.fn(),
  updatePassword: jest.fn(),
  getDocumentStorageKeys: jest.fn(),
  deleteAccount: jest.fn(),
  hashPassword: jest.fn(),
  recordFailedLogin: jest.fn(),
  clearFailedLogins: jest.fn(),
}));

jest.mock('./models/settingsModel', () => ({
  updateProfile: jest.fn(),
  updatePreferences: jest.fn(),
  updateReminderSettings: jest.fn(),
}));

jest.mock('./models/userTokenModel', () => ({
  createVerifyToken: jest.fn(),
  createResetToken: jest.fn(),
  sentRecently: jest.fn(),
  invalidateVerifyTokens: jest.fn(),
  invalidateResetTokens: jest.fn(),
  verifyEmail: jest.fn(),
  resetPassword: jest.fn(),
}));

jest.mock('./models/sessionModel', () => ({
  create: jest.fn(),
  findByHash: jest.fn(),
  rotate: jest.fn(),
  revoke: jest.fn(),
  isActive: jest.fn(),
}));

beforeEach(() => {
  require('./models/sessionModel').isActive.mockResolvedValue(true);
});

jest.mock('./models/jobModel', () => ({
  create: jest.fn(),
  findDuplicate: jest.fn(),
  findById: jest.fn(),
  list: jest.fn(),
  listBoard: jest.fn(),
  listTab: jest.fn(),
  move: jest.fn(),
  moveMany: jest.fn(),
  archive: jest.fn(),
  unarchive: jest.fn(),
  trash: jest.fn(),
  restore: jest.fn(),
  deleteForever: jest.fn(),
  emptyTrash: jest.fn(),
  purgeExpiredTrash: jest.fn(),
  listForExport: jest.fn(),
  listFilteredForExport: jest.fn(),
  // Plain arrays (not jest.fn), so resetAllMocks leaves them alone.
  STAGES: ['wishlist', 'applied', 'screening', 'interview', 'offer', 'accepted', 'rejected', 'withdrawn', 'ghosted'],
  CLOSE_REASONS: ['not_enough_experience', 'position_closed', 'salary_mismatch', 'took_another_offer', 'no_response', 'other'],
}));

jest.mock('./models/jobDetailModel', () => ({
  owns: jest.fn(),
  getOverview: jest.fn(),
  update: jest.fn(),
  createNote: jest.fn(),
  updateNote: jest.fn(),
  deleteNote: jest.fn(),
  reopenInterview: jest.fn(),
  getNotes: jest.fn(),
  getDocuments: jest.fn(),
  getInterviews: jest.fn(),
  getReminders: jest.fn(),
  getTimeline: jest.fn(),
  createReminder: jest.fn(),
  updateReminder: jest.fn(),
  setReminderStatus: jest.fn(),
  snoozeReminder: jest.fn(),
  deleteReminder: jest.fn(),
  getNextUp: jest.fn(),
  getReminderPageData: jest.fn(),
  createPageReminder: jest.fn(),
  updatePageReminder: jest.fn(),
  setPageReminderStatus: jest.fn(),
  snoozePageReminder: jest.fn(),
  deletePageReminder: jest.fn(),
  restorePageReminder: jest.fn(),
}));

jest.mock('./utils/mailer', () => ({
  sendVerificationEmail: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
}));

jest.mock('./models/dashboardModel', () => ({
  funnel: jest.fn(),
  weekly: jest.fn(),
  breakdown: jest.fn(),
  stats: jest.fn(),
  hasJobs: jest.fn(),
  upcomingInterviews: jest.fn(),
}));

jest.mock('./models/documentModel', () => ({
  list: jest.fn(),
  isEditable: jest.fn(),
  createAndLink: jest.fn(),
  attachExisting: jest.fn(),
  updateLinked: jest.fn(),
  unlink: jest.fn(),
  removeFromLibrary: jest.fn(),
  findLinked: jest.fn(),
}));

// No test may reach Cloudinary.
jest.mock('./utils/storage', () => ({
  newKey: jest.fn(),
  upload: jest.fn(),
  remove: jest.fn(),
  download: jest.fn(),
}));

jest.mock('./utils/fileCleanup', () => ({
  cleanupRemovedFiles: jest.fn(),
}));


// Clears calls AND implementations, so each test sets up exactly what it needs.
afterEach(() => {
  jest.resetAllMocks();
});