const knex = require('./knex');

const ORDER = ['wishlist', 'applied', 'screening', 'interview', 'offer'];
const CLOSED = ['rejected', 'withdrawn', 'ghosted'];
const CITIES = ['Makati', 'Taguig', 'Quezon City', 'Cebu City', 'Pasig'];

/* -------------------------------------------------------------------------- */
/* Pools. Everything is deterministic, so every reset gives the same demo.    */
/* -------------------------------------------------------------------------- */

const TITLES = [
  'Junior Frontend Developer', 'Junior Full Stack Developer', 'React Developer',
  'Junior Backend Developer', 'Web Developer', 'Junior Software Engineer',
  'Frontend Developer', 'Node.js Developer', 'React Native Developer',
  'Junior Web Developer', 'Backend Developer', 'Software Developer Trainee',
  'Junior JavaScript Developer', 'Frontend Engineer', 'Web Application Developer',
  'Full Stack Developer', 'Software Engineer I', 'Junior Developer',
  'Junior TypeScript Developer', 'Associate Software Engineer', 'Junior Mobile Developer',
  'Junior UI Engineer', 'Junior API Developer', 'Software Developer',
];

// 20 prefixes x 10 suffixes, paired so all 100 company names are unique.
const PREFIXES = [
  'Brightline', 'Northwind', 'Pixelforge', 'Cloudnine', 'Lumen', 'Harbor', 'Kite',
  'Orbit', 'Stackwell', 'Mango', 'Bluepeak', 'Ledgerly', 'Tandem', 'Sparrow',
  'Vantage', 'Quill', 'Nimbus', 'Atlas', 'Greenfield', 'Pinecone',
];
const SUFFIXES = [
  'Labs', 'Systems', 'Digital', 'Software', 'Tech',
  'Works', 'Cloud', 'Studio', 'Analytics', 'Solutions',
];
const companyName = (i) => `${PREFIXES[i % 20]} ${SUFFIXES[Math.floor(i / 20) * 2 + (i % 2)]}`;

const SOURCES = ['LinkedIn', 'Jobstreet', 'Indeed', 'Company site', 'Referral', 'Kalibrr', 'LinkedIn'];
const MODES = ['remote', 'hybrid', 'onsite', 'remote', 'hybrid', 'remote'];
const PRIORITIES = ['high', 'medium', 'medium', 'low', 'high', 'medium', 'low'];
const STACKS = ['React and TypeScript', 'Node.js and Express', 'React and Node.js', 'Vue and Laravel', 'React Native and Firebase'];
const REFERRERS = ['Marco D.', 'Aileen R.', 'Jun C.', 'Patricia L.', 'Paolo S.'];
const HOURS = [1, 2, 3, 5, 6, 7]; // UTC hours, 9:00 to 15:00 in Manila

// Showcase: the first 10 active "applied" jobs share one filter combo,
// so applying every filter returns exactly 10 results:
//   Search "React" + Stage Applied + Work mode Hybrid + Priority High
//   + Source Bossjob + Date Last 30 days
const SHOWCASE = {
  count: 10,
  source: 'Bossjob',
  mode: 'hybrid',
  priority: 'high',
  stack: 'React and TypeScript',
  titles: ['React Developer', 'Junior React Developer', 'React Native Developer', 'Frontend React Engineer'],
};

const FROM_LABEL = { applied: 'application', screening: 'screening', interview: 'interview' };
const REASON_LABEL = {
  not_enough_experience: 'They wanted more experience',
  position_closed: 'The position was closed',
  salary_mismatch: 'Salary expectations did not match',
  took_another_offer: 'I accepted another offer',
  no_response: 'No response from the company',
  other: 'I changed my mind about the role',
};
const CLOSING_NOTE = {
  not_enough_experience: 'Recruiter said they were looking for someone with more production experience.',
  position_closed: 'The role was filled internally and the posting was closed.',
  salary_mismatch: 'Their budget was below my expected range.',
  took_another_offer: 'Withdrew after getting a better fit elsewhere.',
  no_response: 'No reply after two follow-ups.',
  other: 'Decided not to continue with the process.',
};

const NOTES = {
  wishlist: [
    'Found this on {source}. The stack matches what I have been building lately, so tailor the resume before applying.',
    'Read their engineering blog. Looks like a small team with good mentoring. Worth applying.',
    'Check {company} on Glassdoor first, then decide whether to apply.',
    'Ask around if anyone has a contact at {company} who can refer me.',
    'Salary range is on the lower side but the growth looks good.',
    'Write a short cover letter that mentions my capstone project.',
  ],
  applied: [
    'Applied through {source} with Resume v3 and a short cover letter.',
    'Saved a copy of the job post in case it gets taken down.',
    'No reply yet. Follow up with the recruiter after a week.',
    'Highlighted my React and Node.js projects in the application.',
    'Applied on the company site and messaged the hiring manager on LinkedIn.',
    'Confirmation email received, nothing else so far.',
  ],
  screening: [
    'Recruiter asked about my expected salary and when I can start.',
    'Prepare a two-minute self-introduction and one project to walk through.',
    'Screening call covered my background and why I want to work at {company}.',
    'Recruiter said the team will review profiles this week.',
    'Confirm the schedule and the call platform a day before.',
  ],
  interview: [
    'Review the job description again and prepare two project stories using the STAR format.',
    'Revise React hooks, async JavaScript and basic SQL before the technical round.',
    'Interviewers: the engineering manager and a senior developer. Look them up on LinkedIn.',
    'Prepare questions about the team, code review process and onboarding.',
    'Practice explaining my side project architecture out loud.',
    'Test camera, microphone and internet connection the night before.',
  ],
  offer: [
    'Offer received. Ask about HMO coverage, 13th month pay and the review schedule.',
    'Compare this offer with the other pending interviews before replying.',
    'Draft a polite counter on the base salary and ask for a start date.',
    'Verbal offer came first, the written offer arrived by email the next day.',
  ],
  rejected: [
    'Rejected after the {from} stage. Asked for feedback, no reply yet.',
    'Reason given: {reason}.',
    'Keep in touch with the recruiter for future openings.',
  ],
  withdrawn: [
    'Withdrew my application. {reason}.',
    'Sent a polite email to the recruiter to close the loop.',
  ],
  ghosted: [
    'No reply after two follow-up emails. Marking this one as ghosted.',
    'Last contact was after the {from} stage. Moving on.',
  ],
};

const DURATION = { phone_screen: 30, technical: 60, behavioral: 45, panel: 90, take_home: null, onsite: 120, final: 60 };
const TYPE_LABEL = {
  phone_screen: 'phone screen', technical: 'technical interview', behavioral: 'behavioral interview',
  panel: 'panel interview', take_home: 'take-home review', onsite: 'onsite interview', final: 'final interview',
};
const PREP = {
  phone_screen: 'Prepare a two-minute introduction, my salary expectation and why I want this role.',
  technical: 'Review JavaScript fundamentals, React hooks, async code and basic SQL. Be ready to live code.',
  behavioral: 'Prepare three STAR stories: teamwork, a hard bug and a missed deadline.',
  panel: 'Expect the engineering manager, a senior developer and HR. Prepare questions for each.',
  take_home: 'Read the brief twice, set a time box and write a short README with my decisions.',
  onsite: 'Plan the commute, bring a printed resume and a valid ID.',
  final: 'Review expectations: salary range, start date and work setup.',
};
const FEEDBACK = {
  passed: [
    'Smooth conversation. They liked the portfolio project and asked about my testing habits.',
    'Answered the React questions well. Stumbled on one SQL join but recovered.',
    'Good fit on both sides. The next round was set right after.',
    'Walked through my side project and the interviewer was engaged.',
  ],
  not_passed: [
    'Struggled with the API design question. Needs more practice.',
    'Live coding went slow. Review array and string problems.',
    'They wanted more production experience than I could show.',
  ],
  waiting: [
    'Felt good about it. They promised an update within a week.',
    'Finished the exercise and sent it in. Waiting for the review.',
  ],
  cancelled: ['Cancelled after I withdrew my application.'],
  rescheduled: ['Interviewer asked to move the schedule. A new round was added.'],
  scheduled: [null],
};
const RATINGS = {
  passed: [4, 5, 4, 3, 5], not_passed: [2, 3, 2], waiting: [3, 4],
  cancelled: [null], rescheduled: [null], scheduled: [null],
};

/* -------------------------------------------------------------------------- */
/* SQL helpers (the connection time zone is UTC)                              */
/* -------------------------------------------------------------------------- */

const ago = (days) => knex.raw('DATE_SUB(NOW(), INTERVAL ? DAY)', [days]);
const inHours = (hours) => knex.raw('DATE_ADD(NOW(), INTERVAL ? HOUR)', [hours]);
const agoDate = (days) => knex.raw('DATE_SUB(CURDATE(), INTERVAL ? DAY)', [days]);
const inDays = (days) => knex.raw('DATE_ADD(CURDATE(), INTERVAL ? DAY)', [days]);
const hh = (hour) => `${String(hour).padStart(2, '0')}:00:00`;
// Midnight UTC of today plus `days`, at `hour` UTC. Negative days are in the past.
const when = (days, hour) =>
  knex.raw('TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL ? DAY), ?)', [days, hh(hour)]);
const whenMinus = (days, hour, hours) =>
  knex.raw('DATE_SUB(TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL ? DAY), ?), INTERVAL ? HOUR)', [days, hh(hour), hours]);

const pick = (arr, n) => arr[n % arr.length];
const mid = (a, b) => Math.max(1, Math.round((a + b) / 2));

/* -------------------------------------------------------------------------- */
/* Job specs: 70 active, 15 closed, 5 archived, 10 deleted = 100 rows         */
/* -------------------------------------------------------------------------- */

const GAP = { applied: 12, screening: 18, interview: 28 };

// [stage, reachedBeforeClosing, closedReason]
const CLOSED_JOBS = [
  ['rejected', 'applied', 'not_enough_experience'],
  ['rejected', 'screening', 'position_closed'],
  ['rejected', 'interview', 'not_enough_experience'],
  ['rejected', 'applied', 'position_closed'],
  ['rejected', 'interview', 'salary_mismatch'],
  ['rejected', 'screening', 'not_enough_experience'],
  ['rejected', 'interview', 'position_closed'],
  ['withdrawn', 'applied', 'other'],
  ['withdrawn', 'screening', 'took_another_offer'],
  ['withdrawn', 'interview', 'took_another_offer'],
  ['ghosted', 'applied', 'no_response'],
  ['ghosted', 'applied', 'no_response'],
  ['ghosted', 'screening', 'no_response'],
  ['ghosted', 'applied', 'no_response'],
  ['ghosted', 'screening', 'no_response'],
];
const ARCHIVED_JOBS = [
  ['rejected', 'screening', 'not_enough_experience'],
  ['rejected', 'interview', 'position_closed'],
  ['ghosted', 'applied', 'no_response'],
  ['withdrawn', 'applied', 'other'],
  ['ghosted', 'screening', 'no_response'],
];
const DELETED_JOBS = [
  ['wishlist'], ['applied'], ['wishlist'], ['screening'], ['applied'],
  ['rejected', 'applied', 'position_closed'], ['wishlist'],
  ['ghosted', 'applied', 'no_response'], ['applied'],
  ['rejected', 'screening', 'not_enough_experience'],
];
const DELETED_DAYS = [1, 3, 5, 8, 12, 15, 19, 22, 26, 29]; // all inside the 30-day Trash window

function buildSpecs() {
  const specs = [];
  const active = (stage, count, make) => {
    for (let k = 0; k < count; k++) specs.push({ bucket: 'active', stage, k, ...make(k) });
  };

  // 70 active jobs
  active('wishlist', 12, (k) => ({ applied: null, last: 1 + k * 2 }));
  active('applied', 24, (k) => ({ applied: 1 + k, last: 1 + k }));
  active('screening', 14, (k) => ({ applied: 2 + k + 4 + (k % 5) * 2, last: 2 + k }));
  active('interview', 14, (k) => ({ applied: 1 + k + 10 + (k % 6) * 3, last: 1 + k }));
  active('offer', 6, (k) => ({ applied: 1 + k * 2 + 25 + k * 3, last: 1 + k * 2 }));

  // 15 closed (none accepted)
  CLOSED_JOBS.forEach(([stage, from, reason], k) => {
    const last = 8 + k * 3;
    specs.push({ bucket: 'closed', stage, from, reason, k, last, applied: last + GAP[from] + (k % 4) * 2 });
  });

  // 5 archived (closed long ago, hidden from the board and list)
  ARCHIVED_JOBS.forEach(([stage, from, reason], k) => {
    const last = 48 + k * 6;
    specs.push({
      bucket: 'archived', stage, from, reason, k, last,
      applied: last + GAP[from], archivedDaysAgo: last - 20,
    });
  });

  // 10 deleted (sitting in Trash)
  DELETED_JOBS.forEach(([stage, from, reason], k) => {
    const deletedDaysAgo = DELETED_DAYS[k];
    const last = deletedDaysAgo + 2 + (k % 4) * 2;
    const applied =
      stage === 'wishlist' ? null
        : stage === 'applied' ? last
          : stage === 'screening' ? last + 6
            : last + GAP[from];
    specs.push({ bucket: 'deleted', stage, from, reason, k, last, applied, deletedDaysAgo });
  });

  return specs;
}

// [[status, daysAgo], ...] oldest first, ending at `last`.
function buildPath({ stage, applied, last, from }) {
  if (stage === 'wishlist') return [['wishlist', last]];

  const closed = CLOSED.includes(stage);
  const steps = ORDER.slice(0, ORDER.indexOf(closed ? from : stage) + 1);
  if (closed) steps.push(stage);

  const n = steps.length;
  return steps.map((status, i) => {
    if (i === 0) return [status, applied + 2]; // saved to wishlist first
    if (n === 2) return [status, applied];
    return [status, applied - Math.round(((applied - last) * (i - 1)) / (n - 2))];
  });
}

const entryDay = (path, status) => path.find(([s]) => s === status)?.[1] ?? null;

/* -------------------------------------------------------------------------- */
/* Interviews                                                                 */
/* -------------------------------------------------------------------------- */

// Returns [{ type, days, outcome }] oldest first. Negative days are in the past.
function interviewPlan(spec, path) {
  const { stage, from, k, last } = spec;
  const closed = CLOSED.includes(stage);
  const reached = closed ? from : stage;
  const scr = entryDay(path, 'screening');
  const itv = entryDay(path, 'interview');
  const off = entryDay(path, 'offer');
  const closedOutcome = stage === 'rejected' ? 'not_passed' : stage === 'withdrawn' ? 'cancelled' : 'waiting';

  const rounds = [];
  const past = (type, days, outcome) => rounds.push({ type, days: -days, outcome });
  const future = (type, days) => rounds.push({ type, days, outcome: 'scheduled' });

  if (reached === 'screening') {
    if (closed) past('phone_screen', mid(scr, last), closedOutcome);
    else if (k % 3 === 0) future('phone_screen', 1 + ((k * 2) % 9));
    else past('phone_screen', Math.max(1, last - 1), 'waiting');
  }

  if (reached === 'interview') {
    past('phone_screen', mid(scr, itv), 'passed');
    if (closed) {
      past('technical', mid(itv, last), closedOutcome);
    } else {
      const day = 1 + ((k * 3) % 13);
      const half = mid(itv, 0);
      switch (k % 4) {
        case 0:
          future('technical', day);
          break;
        case 1:
          past('technical', half, 'passed');
          if (k === 5) past('behavioral', Math.max(1, half - 1), 'rescheduled');
          future('behavioral', day);
          break;
        case 2:
          past('technical', half, 'passed');
          past('take_home', Math.max(1, half - 1), 'waiting');
          break;
        default:
          past('technical', half, 'passed');
          past('panel', Math.max(1, half - 1), 'passed');
          future('final', day);
      }
    }
  }

  if (reached === 'offer') {
    past('phone_screen', mid(scr, itv), 'passed');
    past('technical', mid(itv, off), 'passed');
    past('final', off + 1, 'passed');
  }

  return rounds;
}

function modeFor(type, workMode, i) {
  if (type === 'take_home') return null;
  if (type === 'phone_screen') return i % 2 === 0 ? 'phone' : 'video';
  if (type === 'final' && workMode !== 'remote') return 'onsite';
  return workMode === 'onsite' ? 'onsite' : 'video';
}

/* -------------------------------------------------------------------------- */
/* Notes and reminders                                                        */
/* -------------------------------------------------------------------------- */

function noteItems(spec, ctx) {
  const { stage, k, from, reason } = spec;
  const pool = NOTES[stage];
  const count = { wishlist: 1 + (k % 3 === 0 ? 1 : 0), applied: 1 + (k % 2), screening: 2, interview: 3, offer: 3 }[stage] ?? 2;
  const fill = (t) =>
    t.replaceAll('{company}', ctx.company)
      .replaceAll('{source}', ctx.source)
      .replaceAll('{from}', FROM_LABEL[from] ?? '')
      .replaceAll('{reason}', REASON_LABEL[reason] ?? '');

  const items = [];
  for (let n = 0; n < count; n++) items.push({ body: fill(pick(pool, ctx.i + n)), pinned: false });
  if (stage === 'offer' || (stage === 'interview' && k % 3 === 0)) items[0].pinned = true;
  if (ctx.source === 'Referral') {
    items.unshift({ body: `Referred by ${ctx.referrer}. Keep them updated as the process moves.`, pinned: false });
  }
  return items;
}

function makeReminder(o) {
  return {
    user_id: o.userId,
    application_id: o.appId ?? null,
    interview_id: o.interviewId ?? null,
    title: o.title,
    note: o.note ?? null,
    due_at: o.due,
    origin: o.origin ?? 'manual',
    auto_key: o.autoKey ?? null,
    status: o.status ?? 'pending',
    completed_at: o.completedAt ?? null,
    created_at: o.createdAt ?? knex.fn.now(),
  };
}

/* -------------------------------------------------------------------------- */
/* Reset                                                                      */
/* -------------------------------------------------------------------------- */

// Replaces ALL of the demo user's job data with the original set. Refuses non-demo users.
async function resetDemoData(userId) {
  await knex.transaction(async (trx) => {
    const demo = await trx('users').where({ id: userId, is_demo: 1 }).first('id');
    if (!demo) throw new Error('resetDemoData: not a demo user');

    // Notes, history, interviews and job-linked reminders cascade from applications.
    await trx('notifications').where({ user_id: userId }).del();
    await trx('reminders').where({ user_id: userId }).del();
    await trx('applications').where({ user_id: userId }).del();
    await trx('companies').where({ user_id: userId }).del();

    const specs = buildSpecs();
    const names = specs.map((_, i) => companyName(i));
    await trx('companies').insert(names.map((name) => ({ user_id: userId, name })));
    const companies = await trx('companies').where({ user_id: userId }).select('id', 'name');
    const companyId = new Map(companies.map((c) => [c.name, c.id]));

    const position = {};
    const applicationRows = [];
    const applicationSpecs = [];
    const history = [];
    const notes = [];
    const reminders = [];

    for (const [i, spec] of specs.entries()) {
      const { stage, from, reason, applied, last, bucket, k } = spec;
      const company = names[i];
      const showcase = bucket === 'active' && stage === 'applied' && k < SHOWCASE.count;
      const title = showcase ? pick(SHOWCASE.titles, k) : TITLES[(i * 7) % TITLES.length];
      const mode = showcase ? SHOWCASE.mode : MODES[i % MODES.length];
      const source = showcase ? SHOWCASE.source : SOURCES[i % SOURCES.length];
      const referrer = REFERRERS[i % REFERRERS.length];
      const city = CITIES[i % CITIES.length];
      const path = buildPath(spec);
      const closed = CLOSED.includes(stage);
      const isActive = bucket === 'active';
      const archived = bucket === 'archived';
      const deleted = bucket === 'deleted';
      const salaryMin = 22000 + (i % 6) * 3000;
      const deadlineDays = stage === 'wishlist' && isActive ? 2 + k * 3 : null;
      position[stage] = (position[stage] ?? -1) + 1;

      applicationRows.push({
        user_id: userId,
        company_id: companyId.get(company),
        title,
        source,
        referred_by: source === 'Referral' ? referrer : null,
        location: mode === 'remote' ? 'Remote' : `${city}, PH`,
        work_mode: mode,
        employment_type: i % 12 === 11 ? 'contract' : 'full_time',
        salary_min: salaryMin,
        salary_max: salaryMin + 8000,
        salary_currency: 'PHP',
        salary_period: 'month',
        date_posted: agoDate((applied ?? last) + 3),
        date_applied: applied == null ? null : agoDate(applied),
        deadline: deadlineDays == null ? null : inDays(deadlineDays),
        status: stage,
        board_position: position[stage],
        priority: showcase ? SHOWCASE.priority : PRIORITIES[i % PRIORITIES.length],
        description:
          `${company} is hiring a ${title} to join its product engineering team${mode === 'remote' ? ' (remote-first)' : ` in ${city}`}.\n\n` +
          `Stack: ${showcase ? SHOWCASE.stack : STACKS[i % STACKS.length]}\n\n` +
          'Responsibilities\n- Build and maintain features across the web app\n- Work with designers and senior engineers\n- Write clean, tested code and join code reviews\n\n' +
          'Requirements\n- Solid JavaScript and one modern framework\n- Basic knowledge of Node.js, REST APIs and SQL\n- Good communication and a willingness to learn',
        closed_stage: closed ? from : null,
        closed_reason: closed ? reason : null,
        closing_note: closed ? CLOSING_NOTE[reason] : null,
        closed_at: closed ? ago(last) : null,
        offer_salary: stage === 'offer' ? salaryMin + 10000 : null,
        offer_currency: stage === 'offer' ? 'PHP' : null,
        offer_period: stage === 'offer' ? 'month' : null,
        offer_respond_by: stage === 'offer' ? inDays(2 + k * 2) : null,
        offer_notes: stage === 'offer' ? 'Includes HMO from day one and 13th month pay. Review after six months.' : null,
        stage_changed_at: ago(last),
        last_activity_at: ago(last),
        archived_at: archived ? ago(spec.archivedDaysAgo) : null,
        deleted_at: deleted ? ago(spec.deletedDaysAgo) : null,
        created_at: ago(path[0][1]),
        updated_at: ago(deleted ? spec.deletedDaysAgo : archived ? spec.archivedDaysAgo : last),
      });
      applicationSpecs.push({ i, spec, company, title, mode, source, referrer, city, path, closed, isActive });
    }

    // Batch the job inserts to avoid one network round trip per sample job.
    for (let start = 0; start < applicationRows.length; start += 100) {
      await trx('applications').insert(applicationRows.slice(start, start + 100));
    }

    // The seed creates one job for each unique demo company, so company_id
    // provides a stable mapping without relying on auto-increment ranges.
    const insertedApplications = await trx('applications')
      .whereIn('company_id', [...companyId.values()])
      .select('id', 'company_id');
    const applicationIds = new Map(insertedApplications.map((row) => [row.company_id, row.id]));
    const interviewRecords = [];

    for (const item of applicationSpecs) {
      const { i, spec, company, title, mode, source, referrer, city, path, isActive } = item;
      const { stage, last, k } = spec;
      const deadlineDays = stage === 'wishlist' && isActive ? 2 + k * 3 : null;
      const id = applicationIds.get(companyId.get(company));
      if (!id) throw new Error(`resetDemoData: application missing for ${company}`);

      // Stage history
      path.forEach(([status, days], p) => {
        history.push({
          application_id: id,
          from_status: p === 0 ? null : path[p - 1][0],
          to_status: status,
          changed_at: ago(days),
        });
      });

      // Notes
      const created = path[0][1];
      const items = noteItems(spec, { i, company, source, referrer });
      items.forEach((item, n) => {
        const days = Math.max(0, Math.round(created - ((created - last) * n) / Math.max(1, items.length - 1)));
        notes.push({
          application_id: id,
          body: item.body,
          is_pinned: item.pinned ? 1 : 0,
          created_at: ago(days),
          updated_at: ago(days),
        });
      });

      // Interviews, plus the auto reminders for the upcoming ones
      const plan = interviewPlan(spec, path);
      for (const [j, r] of plan.entries()) {
        const hour = HOURS[(i + j) % HOURS.length];
        const m = modeFor(r.type, mode, i);
        interviewRecords.push({
          applicationId: id,
          row: {
            application_id: id,
            round_type: r.type,
            scheduled_at: when(r.days, hour),
            duration_min: DURATION[r.type],
            timezone: 'Asia/Manila',
            mode: m,
            link_or_address:
              m === 'video' ? `https://meet.example.com/demo-${i + 1}-${j + 1}`
                : m === 'onsite' ? `${company} office, ${city}, PH`
                  : null,
            prep_notes: PREP[r.type],
            outcome: r.outcome,
            feedback: pick(FEEDBACK[r.outcome], i + j),
            rating: pick(RATINGS[r.outcome], i + j),
            created_at: ago(Math.max(0, -r.days) + 2),
            updated_at: ago(Math.max(0, -r.days)),
          },
          reminder: isActive && r.outcome === 'scheduled' ? { r, hour, company } : null,
        });
      }

      // Other reminders, active jobs only
      if (!isActive) continue;
      const R = (o) => reminders.push(makeReminder({ userId, appId: id, ...o }));

      if (stage === 'wishlist' && k < 5) {
        R({
          title: `Deadline tomorrow: ${title} at ${company}`,
          note: 'Send the application before the deadline.',
          due: when(deadlineDays - 1, 1),
          origin: 'auto_deadline',
          autoKey: 'deadline',
        });
      }

      if (stage === 'applied') {
        if (last < 7) {
          R({ title: 'Follow up on application', note: 'Send a short follow-up email to the recruiter.', due: inHours((7 - last) * 24), origin: 'auto_followup', autoKey: 'followup' });
        } else if (last <= 13) {
          const status = last % 3 === 1 ? 'pending' : last % 3 === 2 ? 'done' : 'dismissed';
          R({
            title: 'Follow up on application',
            note: 'Send a short follow-up email to the recruiter.',
            due: inHours(-(last - 7) * 24),
            origin: 'auto_followup',
            autoKey: 'followup',
            status,
            completedAt: status === 'done' ? ago(Math.max(0, last - 8)) : null,
            createdAt: ago(last),
          });
        } else {
          const status = last <= 16 ? 'pending' : last % 2 === 0 ? 'done' : 'dismissed';
          R({
            title: `No activity on ${company} for 14 days`,
            note: 'Send a follow-up email or move it to ghosted.',
            due: inHours(-(last - 14) * 24),
            origin: 'auto_stale',
            autoKey: 'stale',
            status,
            completedAt: status === 'done' ? ago(Math.max(0, last - 15)) : null,
            createdAt: ago(last),
          });
        }
      }

      if (stage === 'screening' && k % 3 !== 0) {
        R({ title: `Follow up with the ${company} recruiter`, note: 'Ask for an update on the next step.', due: inHours((2 + (k % 4)) * 24) });
      }

      if (stage === 'interview') {
        if (k % 4 === 1) {
          R({
            title: `Send a thank-you email to ${company}`,
            note: 'Mention the project we discussed in the technical round.',
            due: inHours(-24),
            status: 'done',
            completedAt: ago(1),
            createdAt: ago(3),
          });
        }
        if (k === 2 || k === 6) {
          R({
            title: `Review the ${company} job description`,
            note: 'Review after finishing the take-home exercise.',
            due: inHours(-24),
            createdAt: ago(2),
          });
        }
      }

      if (stage === 'offer') {
        R({
          title: `Reply to the ${company} offer`,
          note: 'Respond before the offer deadline.',
          due: inHours((1 + k * 2) * 24),
        });
        if (k < 3) {
          R({ title: `Negotiate salary with ${company}`, note: 'Counter on the base salary and ask about the review schedule.', due: inHours(12 + k * 24) });
        }
      }
    }

    // General reminders, not tied to a job
    reminders.push(
      makeReminder({ userId, title: 'Update resume and portfolio links', note: 'Add the latest project and refresh the live demo links.', due: inHours(72) }),
      makeReminder({ userId, title: 'Apply to 5 new jobs this week', note: 'Weekly goal.', due: inHours(48) }),
      makeReminder({ userId, title: 'Check job boards for new openings', due: inHours(24) }),
      makeReminder({ userId, title: 'Refresh LinkedIn headline and skills', status: 'done', completedAt: ago(2), due: inHours(-72), createdAt: ago(6) }),
    );

    // Interview reminder rows need generated IDs. Bulk insert interviews, then
    // read back IDs grouped by application in ascending insertion order.
    for (let start = 0; start < interviewRecords.length; start += 100) {
      await trx('interviews').insert(interviewRecords.slice(start, start + 100).map(({ row }) => row));
    }

    if (interviewRecords.length) {
      const appIds = [...new Set(interviewRecords.map(({ applicationId }) => applicationId))];
      const insertedInterviews = await trx('interviews')
        .whereIn('application_id', appIds)
        .select('id', 'application_id')
        .orderBy('id');
      const interviewsByApplication = new Map();
      for (const interview of insertedInterviews) {
        const group = interviewsByApplication.get(interview.application_id) ?? [];
        group.push(interview);
        interviewsByApplication.set(interview.application_id, group);
      }
      const nextInterview = new Map();

      for (const record of interviewRecords) {
        const offset = nextInterview.get(record.applicationId) ?? 0;
        const interview = interviewsByApplication.get(record.applicationId)?.[offset];
        if (!interview) throw new Error('resetDemoData: inserted interview missing');
        nextInterview.set(record.applicationId, offset + 1);
        if (!record.reminder) continue;

        const { r, hour, company } = record.reminder;
        const label = TYPE_LABEL[r.type];
        if (r.days >= 2) {
          reminders.push(makeReminder({
            userId, appId: record.applicationId, interviewId: interview.id,
            title: `${company}: ${label} tomorrow`,
            note: PREP[r.type],
            due: whenMinus(r.days, hour, 24),
            origin: 'auto_interview',
            autoKey: `interview:${interview.id}:1d`,
          }));
        }
        reminders.push(makeReminder({
          userId, appId: record.applicationId, interviewId: interview.id,
          title: `${company}: ${label} in 1 hour`,
          note: 'Join a few minutes early and keep the job post open.',
          due: whenMinus(r.days, hour, 1),
          origin: 'auto_interview',
          autoKey: `interview:${interview.id}:1h`,
        }));
      }
    }

    await trx('status_history').insert(history);
    await trx('application_notes').insert(notes);
    await trx('reminders').insert(reminders);
  });
}

module.exports = { resetDemoData };