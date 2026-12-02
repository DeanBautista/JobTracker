require('dotenv').config();

const base = {
  client: 'mysql2',
  connection: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    timezone: '+00:00', // how the driver converts JS Dates
  },
  pool: {
    min: 0,
    max: 5,
    // NOW(), CURRENT_TIMESTAMP and knex.fn.now() follow the session zone, not the driver option.
    afterCreate: (conn, done) => conn.query("SET time_zone = '+00:00'", (err) => done(err, conn)),
  },
  migrations: { directory: './src/db/migrations' },
};

module.exports = {
  development: base,
  production: {
    ...base,
    connection: { ...base.connection, ssl: { rejectUnauthorized: true } },
    pool: { min: 0, max: 2 },
  },
};