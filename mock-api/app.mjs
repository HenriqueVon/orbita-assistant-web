// A fake API for development, the tests and the CI. It implements the contract in docs/API-CONTRACT.md in memory, with
// no dependencies, so the template runs without any real service. It is a stand-in, not a model of your API: keep it
// only as long as it is useful, and replace `API_URL` with your API when you have one.
//
// It is not secure and must never face the internet: the demo user and the tokens exist only in this process.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';

const BASE_PATH = '/v1/api';
const MAX_BODY_BYTES = 64 * 1024;

const TENANT = { id: 'tenant-demo', name: 'Demo Tenant' };
const TEAM_SUPPORT = { id: 'team-support', name: 'Support' };
const TEAM_ENGINEERING = { id: 'team-engineering', name: 'Engineering' };

// The administrator of the demo tenant: reads the audit trail and belongs to both teams.
export const DEMO_USER = {
  id: 'user-demo', name: 'Demo User', email: 'demo@example.com', password: 'demo-password',
  role: 'TENANT_ADMIN', tenant: TENANT, teams: [TEAM_ENGINEERING, TEAM_SUPPORT],
};

// A member: makes requests for its team and cannot read the audit trail.
export const DEMO_MEMBER = {
  id: 'user-member', name: 'Demo Member', email: 'member@example.com', password: 'demo-password',
  role: 'MEMBER', tenant: TENANT, teams: [TEAM_SUPPORT],
};

const USERS = [DEMO_USER, DEMO_MEMBER];

// The simulated models and the routing of the Gateway (orbita-gateway-api): the same numbers, so the screens show the
// same decisions here and there. Costs are whole cents.
const MODELS = {
  'orbita-lite' : { baseCents: 2, perThousandCents: 1 },
  'orbita-pro'  : { baseCents: 10, perThousandCents: 5 },
};
const TASK_BASE_COMPLEXITY = { 'classify': 1, 'summarize': 1, 'draft': 2, 'review-code': 2 };
// The same Portuguese words the Gateway uses in its simulated answer.
const TASK_LABELS = { 'classify': 'classificação', 'summarize': 'resumo', 'draft': 'redação', 'review-code': 'revisão de código' };
const COMPLEXITY_THRESHOLD = 3;
const MAX_INPUT_LENGTH = 20000;
const WARNING_PERCENT = 80;
const AUDIT_STATUSES = ['PENDING', 'SUCCESS', 'BUDGET_EXCEEDED', 'BUDGET_NOT_CONFIGURED', 'MODEL_TIMEOUT', 'MODEL_ERROR', 'TEAM_ACCESS_DENIED'];

// The monthly limits of the demo, in cents. Engineering has a small one, so the warning and the block show quickly.
const MONTHLY_LIMITS = { [TEAM_SUPPORT.id]: 500, [TEAM_ENGINEERING.id]: 60 };


function sha256(text) {
  return createHash('sha256').update(text).digest();
}

function safeEqual(a, b) {
  return timingSafeEqual(sha256(a), sha256(b));
}

function randomToken(bytes = 24) {
  return randomBytes(bytes).toString('base64url');
}

function json(response, status, body, headers = {}) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  response.end(JSON.stringify(body));
}

function empty(response, status, headers = {}) {
  response.writeHead(status, headers);
  response.end();
}

function error(response, status, code, message, headers) {
  json(response, status, { message, code }, headers);
}

async function readJson(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return { ok: false };
    chunks.push(chunk);
  }

  if (size === 0) return { ok: true, value: {} };

  try {
    return { ok: true, value: JSON.parse(Buffer.concat(chunks).toString('utf8')) };
  } catch {
    return { ok: false };
  }
}

// The same shape of error as the API template: a message, the list of invalid fields and a code per field.
function invalid(response, where, issues) {
  json(response, 400, {
    message : `Invalid ${where}`,
    errors  : Object.fromEntries(issues.map((issue) => [issue.path, [issue.message]])),
    issues,
  });
}


// options: apiKey (required), accessTtlSeconds (default 900), refreshDelayMs (default 0: how long the answer of a refresh takes,
// after the token was already replaced, to make two refreshes at once overlap in a test), allowedRedirectHosts (default:
// localhost only).
export function createMockApi(options) {
  const accessTtlSeconds = options.accessTtlSeconds ?? 900;
  const refreshDelayMs = options.refreshDelayMs ?? 0;

  const accessTokens = new Map(); // access token -> { userId, sessionId, expiresAt }
  const sessions = new Map(); // session id -> { userId, refreshSecret }
  const failedLogins = new Map(); // email -> { count, firstAt }
  const budgetUsed = new Map(); // team id -> cents used this month
  const auditEntries = []; // oldest first

  function issueTokens(userId, sessionId) {
    const session = sessions.get(sessionId);
    session.refreshSecret = randomToken();

    const accessToken = `at_${randomToken()}`;
    accessTokens.set(accessToken, { userId, sessionId, expiresAt: Date.now() + accessTtlSeconds * 1000 });

    return { accessToken, tokenType: 'Bearer', expiresIn: accessTtlSeconds, refreshToken: `${sessionId}.${session.refreshSecret}` };
  }

  function startSession(userId) {
    const sessionId = `session-${randomToken(8)}`;
    sessions.set(sessionId, { userId, refreshSecret: '' });
    return issueTokens(userId, sessionId);
  }

  function revokeSession(sessionId) {
    sessions.delete(sessionId);
    for (const [token, access] of accessTokens) {
      if (access.sessionId === sessionId) accessTokens.delete(token);
    }
  }

  function readRefreshToken(value) {
    if (typeof value !== 'string') return null;
    const separator = value.indexOf('.');
    if (separator < 1) return null;

    return { sessionId: value.slice(0, separator), secret: value.slice(separator + 1) };
  }

  // The user of a Bearer token, or a response that was already sent.
  function authenticate(request, response) {
    const header = request.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const access = accessTokens.get(token);

    if (!access) {
      error(response, 401, 'AUTH_TOKEN_INVALID', 'Invalid token');
      return null;
    }

    if (access.expiresAt <= Date.now()) {
      accessTokens.delete(token);
      error(response, 401, 'AUTH_TOKEN_EXPIRED', 'Token expired');
      return null;
    }

    return access;
  }

  async function login(request, response) {
    const body = await readJson(request);
    const email = typeof body.value?.email === 'string' ? body.value.email.toLowerCase() : '';
    const password = typeof body.value?.password === 'string' ? body.value.password : '';

    if (!body.ok || email === '' || password === '') return invalid(response, 'body', [{ path: 'email', message: 'Email and password are required', code: 'invalid_type' }]);

    // Five wrong passwords in a minute for the same email: wait. It shows how the app handles a 429.
    const failures = failedLogins.get(email);
    if (failures && Date.now() - failures.firstAt < 60_000 && failures.count >= 5) {
      return error(response, 429, 'RATE_LIMITED', 'Too many attempts', { 'Retry-After': '30' });
    }

    const account = USERS.find((candidate) => candidate.email === email);
    if (!account || !safeEqual(password, account.password)) {
      const current = failures && Date.now() - failures.firstAt < 60_000 ? failures : { count: 0, firstAt: Date.now() };
      failedLogins.set(email, { count: current.count + 1, firstAt: current.firstAt });
      return error(response, 401, 'AUTH_INVALID_CREDENTIALS', 'Invalid email or password');
    }

    failedLogins.delete(email);
    json(response, 200, startSession(account.id));
  }


  async function refresh(request, response) {
    const body = await readJson(request);
    if (!body.ok) return invalid(response, 'body', [{ path: '', message: 'Body must be a JSON object', code: 'invalid_type' }]);

    const token = readRefreshToken(body.value?.refreshToken);
    const session = token ? sessions.get(token.sessionId) : undefined;

    if (!token || !session) return error(response, 401, 'AUTH_TOKEN_INVALID', 'Invalid refresh token');

    // A replaced refresh token used again means it leaked: the whole session ends, as in a real API.
    if (!safeEqual(token.secret, session.refreshSecret)) {
      revokeSession(token.sessionId);
      return error(response, 401, 'AUTH_SESSION_REVOKED', 'Session revoked');
    }

    // The token is replaced now; only the answer is late, as it is when the network or the API is slow.
    const tokens = issueTokens(session.userId, token.sessionId);
    if (refreshDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, refreshDelayMs));

    json(response, 200, tokens);
  }

  async function logout(request, response) {
    const body = await readJson(request);
    const token = readRefreshToken(body.value?.refreshToken);
    if (token) revokeSession(token.sessionId);

    empty(response, 204);
  }

  async function logoutAll(request, response) {
    const body = await readJson(request);
    const token = readRefreshToken(body.value?.refreshToken);
    const session = token ? sessions.get(token.sessionId) : undefined;

    if (!token || !session || !safeEqual(token.secret, session.refreshSecret)) {
      return error(response, 401, 'AUTH_TOKEN_INVALID', 'Invalid refresh token');
    }

    for (const [id, other] of [...sessions]) {
      if (other.userId === session.userId) revokeSession(id);
    }

    empty(response, 204);
  }

  function me(request, response) {
    const access = authenticate(request, response);
    if (!access) return;

    const { id, name, email, role, tenant, teams } = USERS.find((candidate) => candidate.id === access.userId) ?? DEMO_USER;
    json(response, 200, { id, name, email, role, tenant, teams });
  }

  function userOf(access) {
    return USERS.find((candidate) => candidate.id === access.userId) ?? DEMO_USER;
  }

  function budgetOf(teamId) {
    const limitCents = MONTHLY_LIMITS[teamId] ?? null;
    const usedCents = budgetUsed.get(teamId) ?? 0;

    return {
      limitCents,
      usedCents,
      remainingCents : limitCents === null ? null : limitCents - usedCents,
      warning        : limitCents !== null && usedCents * 100 >= limitCents * WARNING_PERCENT,
    };
  }

  function audit(user, team, status, taskType, details = {}) {
    auditEntries.push({
      id          : `audit-${auditEntries.length + 1}`,
      teamId      : team ? team.id : null,
      teamName    : team ? team.name : null,
      userId      : user.id,
      userName    : user.name,
      status,
      taskType,
      model       : details.model ?? null,
      complexity  : details.complexity ?? null,
      inputLength : details.inputLength ?? 0,
      costCents   : details.costCents ?? 0,
      createdAt   : new Date().toISOString(),
      completedAt : new Date().toISOString(),
    });
  }

  // Like the Gateway (its ADR 0010): e-mails, then CPFs of 11 digits with or without `.` and `-`, are replaced before
  // the model. The route and the cost stay on the input as it was sent; the simulated answer counts the masked text.
  function mask(text) {
    const masked = { cpf: 0, email: 0 };
    const withoutEmails = text.replace(/(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9-]{1,63}\.){1,8}[A-Za-z]{2,24}(?![A-Za-z0-9-])/g, () => {
      masked.email += 1;
      return '[EMAIL]';
    });
    const withoutCpfs = withoutEmails.replace(/(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g, () => {
      masked.cpf += 1;
      return '[CPF]';
    });
    return { text: withoutCpfs, masked };
  }

  // Like the Gateway: the model is chosen from the type of the task and the size of the input.
  function route(taskType, inputLength) {
    const complexity = TASK_BASE_COMPLEXITY[taskType] + Math.min(Math.floor(inputLength / 1000), 3);
    const model = complexity >= COMPLEXITY_THRESHOLD ? 'orbita-pro' : 'orbita-lite';
    const reason = complexity >= COMPLEXITY_THRESHOLD
      ? `complexidade ${complexity} >= ${COMPLEXITY_THRESHOLD}: modelo avançado`
      : `complexidade ${complexity} < ${COMPLEXITY_THRESHOLD}: modelo econômico`;
    const thousands = Math.max(1, Math.ceil(inputLength / 1000));
    const costCents = MODELS[model].baseCents + thousands * MODELS[model].perThousandCents;

    return { complexity, model, reason, costCents };
  }

  async function createAiRequest(request, response) {
    const access = authenticate(request, response);
    if (!access) return;

    const user = userOf(access);
    const body = await readJson(request);
    const value = body.value ?? {};
    const issues = [];
    if (typeof value.teamId !== 'string' || value.teamId === '') issues.push({ path: 'teamId', message: 'Team is required', code: 'too_small' });
    if (!Object.hasOwn(TASK_BASE_COMPLEXITY, value.taskType)) issues.push({ path: 'taskType', message: 'Invalid task type', code: 'invalid_value' });
    if (typeof value.input !== 'string' || value.input === '') issues.push({ path: 'input', message: 'Input is required', code: 'too_small' });
    else if (value.input.length > MAX_INPUT_LENGTH) issues.push({ path: 'input', message: `Input must have at most ${MAX_INPUT_LENGTH} characters`, code: 'too_big' });
    // Like the Gateway: whitespace alone is not an input, and a valid text is never trimmed (its size sets the model and the cost).
    else if (!/\S/.test(value.input)) issues.push({ path: 'input', message: 'Input must have a character that is not whitespace', code: 'custom' });
    if (!body.ok) return invalid(response, 'body', [{ path: '', message: 'Body must be a JSON object', code: 'invalid_type' }]);
    if (issues.length > 0) return invalid(response, 'body', issues);

    // A team of another user answers like one that does not exist, and the attempt is on the trail.
    const team = user.teams.find((candidate) => candidate.id === value.teamId);
    if (!team) {
      audit(user, null, 'TEAM_ACCESS_DENIED', value.taskType, { inputLength: value.input.length });
      return error(response, 404, 'NOT_FOUND', 'Team not found');
    }

    const decision = route(value.taskType, value.input.length);
    const details = { model: decision.model, complexity: decision.complexity, inputLength: value.input.length };
    const limit = MONTHLY_LIMITS[team.id];

    if (limit === undefined) {
      audit(user, team, 'BUDGET_NOT_CONFIGURED', value.taskType, details);
      return error(response, 403, 'BUDGET_NOT_CONFIGURED', 'The team has no budget');
    }

    const used = budgetUsed.get(team.id) ?? 0;
    if (used + decision.costCents > limit) {
      audit(user, team, 'BUDGET_EXCEEDED', value.taskType, details);
      return error(response, 429, 'BUDGET_EXCEEDED', 'The remaining budget of the team is not enough for this request', { 'Retry-After': '86400' });
    }

    budgetUsed.set(team.id, used + decision.costCents);
    const sent = mask(value.input);
    audit(user, team, 'SUCCESS', value.taskType, { ...details, costCents: decision.costCents });

    json(response, 200, {
      teamId     : team.id,
      taskType   : value.taskType,
      model      : decision.model,
      complexity : decision.complexity,
      reason     : decision.reason,
      costCents  : decision.costCents,
      output     : `[${decision.model}] Resposta simulada para uma tarefa de ${TASK_LABELS[value.taskType]} com ${sent.text.length} caracteres.`,
      masked     : sent.masked,
      budget     : (({ limitCents, usedCents, remainingCents, warning }) => ({ limitCents, usedCents, remainingCents, warning }))(budgetOf(team.id)),
    });
  }

  function listBudgets(request, response) {
    const access = authenticate(request, response);
    if (!access) return;

    const items = [...userOf(access).teams]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((team) => ({ teamId: team.id, teamName: team.name, ...budgetOf(team.id) }));

    json(response, 200, { items });
  }

  function listAuditLogs(request, response, url) {
    const access = authenticate(request, response);
    if (!access) return;

    if (userOf(access).role !== 'TENANT_ADMIN') return error(response, 403, 'INSUFFICIENT_ROLE', 'Only a tenant administrator can read the audit trail');

    const limit = Number(url.searchParams.get('limit') ?? 50);
    const teamId = url.searchParams.get('teamId');
    const status = url.searchParams.get('status');
    const cursor = url.searchParams.get('cursor');
    const offset = cursor === null ? 0 : Number(Buffer.from(cursor, 'base64url').toString('utf8'));

    if (!Number.isInteger(limit) || limit < 1 || limit > 200 || !Number.isInteger(offset) || offset < 0 || (status !== null && !AUDIT_STATUSES.includes(status))) {
      return invalid(response, 'query', [{ path: 'limit', message: 'Invalid query', code: 'invalid_value' }]);
    }

    const matching = auditEntries
      .filter((entry) => (teamId === null || entry.teamId === teamId) && (status === null || entry.status === status))
      .reverse();
    const items = matching.slice(offset, offset + limit);
    const next = offset + limit;

    json(response, 200, { items, nextCursor: next < matching.length ? Buffer.from(String(next)).toString('base64url') : null });
  }


  async function handle(request, response) {
    const url = new URL(request.url ?? '/', 'http://mock.local');

    if (!url.pathname.startsWith(`${BASE_PATH}/`)) return error(response, 404, 'NOT_FOUND', 'Not found');
    const path = url.pathname.slice(BASE_PATH.length);
    const method = request.method ?? 'GET';

    // Every route needs the API key, like the API template. The sign-in redirect is the one the browser visits itself.
    const isBrowserRedirect = path === '/auth/google';
    const key = request.headers['x-api-key'];
    if (!isBrowserRedirect && (typeof key !== 'string' || !safeEqual(key, options.apiKey))) {
      return error(response, 401, 'UNAUTHORIZED', 'Missing or invalid x-api-key');
    }

    if (method === 'POST' && path === '/auth/login') return login(request, response);
    if (method === 'POST' && path === '/auth/refresh') return refresh(request, response);
    if (method === 'POST' && path === '/auth/logout') return logout(request, response);
    if (method === 'POST' && path === '/auth/logout-all') return logoutAll(request, response);
    if (method === 'GET' && path === '/auth/me') return me(request, response);
    if (method === 'POST' && path === '/ai/requests') return createAiRequest(request, response);
    if (method === 'GET' && path === '/ai/budgets') return listBudgets(request, response);
    if (method === 'GET' && path === '/audit-logs') return listAuditLogs(request, response, url);


    error(response, 404, 'NOT_FOUND', 'Not found');
  }

  return createServer((request, response) => {
    handle(request, response).catch(() => {
      if (!response.headersSent) error(response, 500, 'INTERNAL_ERROR', 'Internal server error');
    });
  });
}
