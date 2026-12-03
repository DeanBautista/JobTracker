const express = require('express');
const cors = require('cors');
const knex = require('./db/knex');
const usersRouter = require('./routes/users');
const cookieParser = require('cookie-parser');
const authRouter = require('./routes/auth');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const jobsRouter = require('./routes/jobs');
const oauthRouter = require('./routes/oauth');
const demoRouter = require('./routes/demo');
const dashboardRouter = require('./routes/dashboard');
const remindersRouter = require('./routes/reminders');
const settingsRouter = require('./routes/settings');

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true, // required because the client uses withCredentials
  })
);
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', async (req, res) => {
  try {
    await knex.raw('SELECT 1');
    res.json({ status: 'ok', db: 'connected' });
  } catch (err) {
    console.error(err);
    res.status(503).json({ status: 'error', db: 'unreachable' });
  }
});

app.use('/api/dashboard', dashboardRouter);
app.use('/api/reminders', remindersRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/users', usersRouter);
app.use('/api/auth', authRouter);
app.use('/api/auth', oauthRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/demo', demoRouter);

app.use(notFound);
app.use(errorHandler);

module.exports = app;