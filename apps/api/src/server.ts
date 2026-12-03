import express, { type NextFunction, type Request, type Response } from 'express';
import { Pool, type PoolClient } from 'pg';
import argon2 from 'argon2';
import { SignJWT, jwtVerify } from 'jose';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { Server } from 'node:http';
import { checkMigrationReadiness } from './migrator.ts';
import {
  validateApplicationInput,
  validateInterviewInput,
  validateListQuery,
  validateCandidateProfileInput,
  canonicalIntentHash,
  type StructuredErrorDTO,
  type ApplicationWireDTO,
  type InterviewWireDTO,
  type DashboardWireDTO,
  type ValidatedApplicationData,
  type ValidatedInterviewData,
  type InterviewAgendaItemDTO,
  type IcsCalendarEvent,
  type DatasetCategory,
  generateIcsCalendar,
  formatApplicationsAsCsv,
  validateBulkStatusInput,
  validateBulkTrashInput,
  validateInterviewPrepInput,
  validateInterviewEvaluateInput,
  validateCsvImportRequest,
  validateOfferEvaluationInput,
  validateOfferComparisonInput,
  validateCounterOfferInput,
  validateCheckoutInput,
  validateSimulateWebhookInput,
  validateContactInput,
  validateInteractionInput,
  validatePipelineMetadataInput,
  validateWeightsInput,
  validateScorecardInput,
  validateChatInput,
  DEFAULT_SUGGESTED_CHAT_PROMPTS,
  type ChatActionReceiptDTO,
  validateMilestoneUpdateInput,
  validateRoadmapGenerateInput,
  validateEmailParseInput,
  validateEmailApplyInput,
  validateCreateCampaignInput,
  validateUpdateRecipientStepInput,
  validateStartSimulationInput,
  validateSubmitTurnInput,
  validatePortfolioConfigInput,
  validateGenerateTokenInput
} from '../../../packages/jobtrack-contract/src/index.ts';
import {
  JobTrackService,
  DomainError as Problem,
  fail,
  uuid,
  etag,
  parseEtagVersion
} from './services/jobtrack-service.ts';
import { createMcpRouter } from './routes/mcp.ts';
import { createGoogleOAuthRouter, appRedirect } from './routes/google-oauth.ts';
import { readGoogleConfig } from './services/google-oauth.ts';
import { grantNewUserEliteYear } from './services/new-user-membership.ts';
import {
  decideCredential,
  isOriginExemptGrant,
  parseBearerToken,
  type BearerGrant,
  type SessionIdentity
} from './security/credential-policy.ts';
import { resolveBearerGrant, resolveGrantIdentity } from './security/grant-resolver.ts';
import { fetchPageContent, extractJobDetails } from './services/url-fetcher.ts';
import { SubscriptionCrawlerService } from './services/subscription-crawler.ts';
import { CandidateProfileService } from './services/candidate-profile.ts';
import { AiProService, normalizeProPlan } from './services/ai-pro-service.ts';
import { DatasetService } from './services/dataset-service.ts';
import { AnalyticsService } from './services/analytics-service.ts';
import { ResumeService } from './services/resume-service.ts';
import { CompanyService } from './services/company-service.ts';
import { CompanyEnrichmentService } from './services/company-enrichment-service.ts';
import { FollowUpService } from './services/follow-up-service.ts';
import { ContactService } from './services/contact-service.ts';
import { PipelineService } from './services/pipeline-service.ts';
import { DecisionService } from './services/decision-service.ts';
import { ChatService } from './services/chat-service.ts';
import { RoadmapService } from './services/roadmap-service.ts';
import { EmailIngestService } from './services/email-ingest-service.ts';
import { OutreachService } from './services/outreach-service.ts';
import { SimulationService } from './services/simulation-service.ts';
import { PortfolioService } from './services/portfolio-service.ts';
import { PasswordResetService } from './services/password-reset-service.ts';
import { AccountExportService } from './services/account-export-service.ts';
import { DeadlineReminderService } from './services/deadline-reminder-service.ts';
import { sendMail, verifyMailer, mailerMode } from './services/mailer.ts';
import { CompensationService } from './services/compensation-service.ts';
import { TrajectoryService } from './services/trajectory-service.ts';
import { ResumeOptimizerService } from './services/resume-optimizer-service.ts';
import { analyzeResumeAgainstJob } from './services/resume-analysis-service.ts';
import { respondToChat } from './services/chat-responder.ts';
import { isLlmConfigured } from './services/llm-client.ts';
import { PipelineVelocityService } from './services/pipeline-velocity-service.ts';
import { CultureRadarService } from './services/culture-radar-service.ts';
import {
} from '../../../packages/jobtrack-contract/src/index.ts';
import { signPaymentPayload } from './security/payment-signature.ts';
import {
  parseVietnameseCurrency,
  validateCreateCompensationForecastInput,
  validateSimulateTrajectoryInput,
  validateUpdateCompetenciesInput,
  validateOptimizeResumeInput,
  validateRewriteBulletInput,
  rewriteBulletPointsXyz,
  validateCalculateVelocityReportInput,
  validateAnalyzeCultureInput,
  validateFollowUpEventInput,
} from '@jobtrack/contract';
import { createHash } from 'node:crypto';

const isTest = process.env.NODE_ENV === 'test';
const devDatabaseUrl = process.env.DATABASE_URL;
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (isTest) {
  if (!testDatabaseUrl) throw Error('Set TEST_DATABASE_URL for test environment.');
  if (devDatabaseUrl && testDatabaseUrl === devDatabaseUrl) throw Error('TEST_DATABASE_URL must be distinct from development DATABASE_URL.');
}

const databaseUrl = isTest ? testDatabaseUrl : devDatabaseUrl;
const secret = process.env.JWT_SECRET || (isTest ? 'jobtrack_test_jwt_secret_with_minimum_32_characters' : undefined);
const origin = process.env.APP_ORIGIN || 'http://127.0.0.1:64364';
if (!databaseUrl || !secret || secret.length < 32) throw Error('Set DATABASE_URL and a JWT_SECRET of at least 32 characters.');
if (process.env.NODE_ENV === 'production' && !process.env.APP_ORIGIN) throw Error('Set APP_ORIGIN in production.');
if (!process.env.PAYMENT_WEBHOOK_SECRET && process.env.NODE_ENV !== 'production') {
  process.env.PAYMENT_WEBHOOK_SECRET = 'jobtrack_dev_test_payment_webhook_secret_key_32_characters';
}
if (!process.env.PAYMENT_MODE && process.env.NODE_ENV !== 'production') {
  process.env.PAYMENT_MODE = 'test';
}
const key = new TextEncoder().encode(secret);

const pool = new Pool({
  connectionString: databaseUrl,
  max: 12,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  statement_timeout: 10000,
  query_timeout: 10000,
  ssl: databaseUrl.includes('supabase.co') || databaseUrl.includes('supabase.com') || databaseUrl.includes('sslmode=require')
    ? { rejectUnauthorized: false }
    : undefined
});

export const jobTrackService = new JobTrackService(pool);
export const subscriptionCrawlerService = new SubscriptionCrawlerService(pool, jobTrackService);
export const candidateProfileService = new CandidateProfileService(pool);
export const aiProService = new AiProService(pool);
export const datasetService = new DatasetService(pool);
export const analyticsService = new AnalyticsService(pool);
export const resumeService = new ResumeService(pool);
export const companyService = new CompanyService(pool);
export const companyEnrichmentService = new CompanyEnrichmentService(pool);
export const followUpService = new FollowUpService(pool);
export const contactService = new ContactService(pool);
export const pipelineService = new PipelineService(pool);
export const decisionService = new DecisionService(pool);
export const chatService = new ChatService(pool);
export const roadmapService = new RoadmapService(pool);
export const emailIngestService = new EmailIngestService(pool);
export const outreachService = new OutreachService(pool);
export const simulationService = new SimulationService(pool);
export const portfolioService = new PortfolioService(pool);
export const passwordResetService = new PasswordResetService(pool);
export const accountExportService = new AccountExportService(pool);
export const deadlineReminderService = new DeadlineReminderService(pool);
export const compensationService = new CompensationService(pool);
export const trajectoryService = new TrajectoryService(pool);
export const resumeOptimizerService = new ResumeOptimizerService(pool);
export const pipelineVelocityService = new PipelineVelocityService(pool);
export const cultureRadarService = new CultureRadarService(pool);

const app = express();
app.disable('x-powered-by');

let activeRequests = 0;
let isShuttingDown = false;
let drainResolve: (() => void) | null = null;

app.use((req, res, next) => {
  const incoming = req.get('X-Request-Id');
  const reqId = (incoming && /^[0-9a-f-]{36}$/i.test(incoming)) ? incoming : randomUUID();
  (req as unknown as { requestId: string }).requestId = reqId;
  res.set('X-Request-Id', reqId);

  if (isShuttingDown) {
    res.set('Connection', 'close');
    res.status(503).json({ code: 'service_unavailable', message: 'Máy chủ đang tắt.', requestId: reqId });
    return;
  }
  activeRequests++;
  res.on('finish', () => {
    activeRequests--;
    if (isShuttingDown && activeRequests === 0 && drainResolve) {
      drainResolve();
    }
  });
  next();
});

app.use(express.json({
  limit: '32kb',
  verify: (req, _res, buffer) => {
    (req as RawBodyRequest).rawBody = Buffer.from(buffer);
  }
}));

const str = (value: unknown, max: number, field: string, required = false): string => {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    throw new Problem(422, `Trường ${field} chưa hợp lệ.`, 'invalid_request', { [field]: `Trường ${field} chưa hợp lệ.` });
  }
  return value.trim();
};

const terminal = new Set(['Rejected', 'Withdrawn']);
const active = (status: string) => !terminal.has(status);

const bodyObject = (body: unknown): Record<string, unknown> =>
  body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : fail(422, 'Nội dung yêu cầu chưa hợp lệ.');

type SessionRequest = Request & { userId: string; sessionId: string; requestId: string; scopes?: string[]; client?: string };
type RawBodyRequest = Request & { rawBody?: Buffer };

async function transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function lockSessionAndOwner(client: PoolClient, userId: string, sessionId: string) {
  const sRes = await client.query(
    'SELECT id FROM sessions WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP FOR SHARE',
    [sessionId, userId]
  );
  if (!sRes.rowCount) {
    fail(401, 'Phiên đăng nhập đã hết hạn.', 'unauthorized');
  }
  await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [userId]);
}

async function ownerLock(client: PoolClient, userId: string) {
  await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [userId]);
}

const cookieSecure = process.env.COOKIE_SECURE !== undefined
  ? process.env.COOKIE_SECURE === 'true'
  : origin.startsWith('https://');

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: cookieSecure,
  path: '/api',
  maxAge: 30 * 24 * 60 * 60 * 1000
};

const cookies = (header?: string) =>
  Object.fromEntries(
    (header || '').split(';').map(part => part.trim().split(/=(.*)/s).slice(0, 2))
  );

async function createSession(userId: string, client: PoolClient | Pool = pool) {
  const sessionId = randomUUID();
  await client.query(
    "INSERT INTO sessions(id,user_id,expires_at) VALUES($1,$2,CURRENT_TIMESTAMP + interval '30 days')",
    [sessionId, userId]
  );
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(key);
}

async function auth(req: Request, _res: Response, next: NextFunction) {
  try {
    const bearer = parseBearerToken(req.get('Authorization'));
    let grant: BearerGrant | null = null;
    let session: SessionIdentity | null = null;

    if (bearer.form === 'canonical') {
      const resolved = await resolveBearerGrant(pool, req.get('Authorization'));
      grant = resolved.grant;
    } else if (bearer.form === 'absent') {
      const token = cookies(req.headers.cookie).jobtrack_session;
      if (token) {
        const verified = await jwtVerify(token, key, { algorithms: ['HS256'] }).catch(() => null);
        if (verified) {
          const payload = verified.payload;
          if (uuid(payload.sub) && uuid(payload.sid)) {
            const result = await pool.query(
              'SELECT id FROM sessions WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP',
              [payload.sid, payload.sub]
            );
            if (result.rowCount) session = { userId: payload.sub, sessionId: payload.sid };
          }
        }
      }
    }

    const decision = decideCredential({ bearerForm: bearer.form, grant, session });
    if (decision.kind === 'rejected') fail(401, 'Phiên đăng nhập đã hết hạn.', 'unauthorized');
    if (decision.kind === 'grant') {
      Object.assign(req, {
        userId: decision.userId,
        sessionId: decision.sessionId,
        scopes: decision.scopes,
        client: decision.client
      });
    } else {
      Object.assign(req, {
        userId: decision.userId,
        sessionId: decision.sessionId,
        scopes: decision.scopes
      });
    }
    next();
  } catch (error) {
    next(error);
  }
}

const TRUSTED_EXTENSION_IDS = (process.env.EXTENSION_ORIGIN_IDS || 'ilpifmgmkmlnopmkdkglknjjnadllife,pkodhdgbbdiiakoedediedkfhffailpf')
  .split(',')
  .map(entry => entry.trim())
  .filter(Boolean);

function isTrustedExtensionOrigin(originValue: string | undefined): boolean {
  if (typeof originValue !== 'string') return false;
  const match = /^chrome-extension:\/\/([a-p]{32})$/.exec(originValue);
  if (!match) return false;
  return TRUSTED_EXTENSION_IDS.includes(match[1]);
}

export function requireScope(scope: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const scopes = (req as any).scopes || [];
    if (scopes.includes('*') || scopes.includes('full_control') || scopes.includes(scope)) {
      return next();
    }
    return fail(403, `Yêu cầu quyền truy cập: ${scope}`, 'forbidden');
  };
}

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');

  const requestOrigin = req.get('origin');
  const authorization = req.get('Authorization') || '';
  const requestedHeaders = (req.get('Access-Control-Request-Headers') || '').toLowerCase();
  const extensionOrigin = isTrustedExtensionOrigin(requestOrigin);
  const bearerIntent = authorization.startsWith('Bearer ') || requestedHeaders.includes('authorization');

  if (extensionOrigin || (requestOrigin && bearerIntent)) {
    res.set('Access-Control-Allow-Origin', requestOrigin);
    if (extensionOrigin) res.set('Access-Control-Allow-Credentials', 'true');
    res.set('Access-Control-Expose-Headers', 'ETag, X-Request-Id, Idempotency-Replayed, Retry-After');
    res.set('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type,Authorization,Idempotency-Key,If-Match,If-None-Match');
    res.set('Access-Control-Max-Age', '600');
    res.set('Vary', 'Origin');
  }

  if (req.method === 'OPTIONS') return res.status(204).end();

  if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) return next();
  if (!requestOrigin || requestOrigin === origin) return next();
  if (
    req.originalUrl?.startsWith('/api/pro/webhook') ||
    req.path?.startsWith('/pro/webhook') ||
    req.originalUrl?.startsWith('/api/payment/payos-webhook') ||
    req.path?.startsWith('/payment/payos-webhook')
  ) {
    return next();
  }
  // Only a grant that the shared resolver verified and whose scopes cover the
  // target path may cross the origin boundary.
  resolveGrantIdentity(pool, req.get('Authorization'))
    .then(identity => {
      if (identity && isOriginExemptGrant({
        verifiedByGrant: true,
        scopes: identity.scopes,
        path: req.path ?? ''
      })) {
        return next();
      }
      return next(new Problem(403, 'Nguồn yêu cầu không được phép.', 'invalid_origin'));
    })
    .catch(error => next(error));
});

app.use('/api/mcp', createMcpRouter(pool));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.get('/api/config/status', auth, async (_req, res, next) => {
  try {
    const llmConfigured = isLlmConfigured();
    const mail = mailerMode();
    res.json({
      llm: {
        configured: llmConfigured,
        provider: llmConfigured ? (process.env.LLM_PROVIDER || '').toLowerCase() : null
      },
      mail: {
        transport: mail,
        deliversToUsers: mail !== 'console'
      },
      payments: {
        mode: process.env.PAYMENT_MODE === 'test' ? 'test' : 'live',
        chargesRealMoney: process.env.PAYMENT_MODE !== 'test'
      },
      deployment: {
        origin: process.env.APP_ORIGIN || 'http://127.0.0.1:64364',
        cookieSecure
      }
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/ready', async (_req, res) => {
  if (isShuttingDown) {
    return res.status(503).json({ status: 'not_ready', error: 'server_shutting_down' });
  }
  try {
    await pool.query('SELECT 1');
    const readiness = await checkMigrationReadiness(pool);
    if (!readiness.ready) {
      return res.status(503).json({ status: 'not_ready', error: readiness.reason || 'schema_pending' });
    }
    return res.json({ status: 'ready', version: readiness.version });
  } catch (_error) {
    return res.status(503).json({ status: 'not_ready', error: 'database_unavailable' });
  }
});

export function getClientIp(req: Request): string {
  const remoteAddr = req.socket.remoteAddress || '';
  const isLocalEdge = remoteAddr === '127.0.0.1' || remoteAddr === '::1' || remoteAddr === '::ffff:127.0.0.1';
  if (!isLocalEdge) return remoteAddr || '127.0.0.1';

  const realIp = req.get('X-Real-IP');
  if (realIp && /^[\w.:-]+$/.test(realIp.trim())) return realIp.trim();

  const forwarded = req.get('X-Forwarded-For');
  if (forwarded) {
    const hops = forwarded.split(',').map(value => value.trim()).filter(Boolean);
    const nearestFromProxy = hops[hops.length - 1];
    if (nearestFromProxy && /^[\w.:-]+$/.test(nearestFromProxy)) {
      return nearestFromProxy;
    }
  }

  return remoteAddr || '127.0.0.1';
}

export async function checkRateLimit(
  clientOrPool: Pool | PoolClient,
  ip: string,
  maxAttempts = 15,
  windowMinutes = 15,
  scope = 'auth'
): Promise<{ allowed: boolean; retryAfter: number; count: number }> {
  const key = `${scope}:${ip}`;
  const res = await clientOrPool.query<{ count: number; retry_after: number }>(
    `INSERT INTO rate_limits (key, count, reset_at)
     VALUES ($1, 1, CURRENT_TIMESTAMP + ($2 || ' minutes')::interval)
     ON CONFLICT (key) DO UPDATE
     SET count = CASE
       WHEN rate_limits.reset_at <= CURRENT_TIMESTAMP THEN 1
       ELSE rate_limits.count + 1
     END,
     reset_at = CASE
       WHEN rate_limits.reset_at <= CURRENT_TIMESTAMP THEN CURRENT_TIMESTAMP + ($2 || ' minutes')::interval
       ELSE rate_limits.reset_at
     END
     RETURNING count, CEIL(EXTRACT(EPOCH FROM (reset_at - CURRENT_TIMESTAMP)))::integer AS retry_after`,
    [key, String(windowMinutes)]
  );
  const count = Number(res.rows[0].count);
  const retryAfter = Math.max(1, Number(res.rows[0].retry_after) || 1);
  return { allowed: count <= maxAttempts, retryAfter, count };
}

const normalizeRateLimitEmail = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (!email || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
};

const IP_ATTEMPT_LIMIT = 60;
const PAIR_ATTEMPT_LIMIT = 7;
const ATTEMPT_WINDOW_MINUTES = 15;

type ThrottledRequest = Request & {
  pairThrottled?: boolean;
  pairRetryAfter?: number;
  rateLimitEmail?: string;
};

const pairKeyOf = (ip: string, email: string) => `${ip}|${email}`;

async function clearPairAttempts(ip: string, email: string): Promise<void> {
  await pool.query('DELETE FROM rate_limits WHERE key = $1', [`auth-pair:${pairKeyOf(ip, email)}`]);
}

async function authLimit(req: Request, res: Response, next: NextFunction) {
  try {
    const ip = getClientIp(req);
    const limit = await checkRateLimit(pool, ip, IP_ATTEMPT_LIMIT, ATTEMPT_WINDOW_MINUTES, 'auth-ip');
    if (!limit.allowed) {
      res.set('Retry-After', String(limit.retryAfter));
      return next(new Problem(
        429,
        'Đã thử quá nhiều lần từ kết nối này. Hãy đợi vài phút rồi thử lại.',
        'rate_limit_exceeded'
      ));
    }
    next();
  } catch (err) {
    next(err);
  }
}

async function pairLimit(req: Request, res: Response, next: NextFunction) {
  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const email = normalizeRateLimitEmail(body.email);
    if (!email) return next();

    const ip = getClientIp(req);
    const limit = await checkRateLimit(
      pool, pairKeyOf(ip, email), PAIR_ATTEMPT_LIMIT, ATTEMPT_WINDOW_MINUTES, 'auth-pair'
    );

    const typed = req as ThrottledRequest;
    typed.rateLimitEmail = email;
    typed.pairThrottled = !limit.allowed;
    typed.pairRetryAfter = limit.retryAfter;
    next();
  } catch (err) {
    next(err);
  }
}

function rejectPairThrottled(req: Request, res: Response): boolean {
  const typed = req as ThrottledRequest;
  if (!typed.pairThrottled) return false;
  res.set('Retry-After', String(typed.pairRetryAfter || ATTEMPT_WINDOW_MINUTES * 60));
  return true;
}

app.post('/api/auth/register', authLimit, async (req, res, next) => {
  try {
    const b = bodyObject(req.body);
    const email = str(b.email, 254, 'email', true).toLowerCase();
    const password = b.password;
    const invalidPassMsg = 'Mật khẩu chưa hợp lệ.';
    const passLenMsg = 'Mật khẩu cần từ 15–64 ký tự.';
    if (typeof password !== 'string' || password.length > 64) {
      throw new Problem(422, invalidPassMsg, 'invalid_request', { password: invalidPassMsg });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 15) {
      fail(422, 'Email hoặc mật khẩu chưa hợp lệ. Mật khẩu cần từ 15–64 ký tự.', 'invalid_request', {
        email: 'Email hoặc mật khẩu chưa hợp lệ.',
        password: passLenMsg
      });
    }
    const userId = randomUUID();
    const hash = await argon2.hash(password, { type: argon2.argon2id });
    let token: string;
    try {
      token = await transaction(async client => {
        await client.query(
          'INSERT INTO users(id,email,email_normalized,password_hash) VALUES($1,$2,$3,$4)',
          [userId, email, email, hash]
        );
        await grantNewUserEliteYear(client, userId);
        return createSession(userId, client);
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        fail(409, 'Email này đã có tài khoản.', 'duplicate');
      }
      throw error;
    }
    res.cookie('jobtrack_session', token, cookieOptions);
    res.status(201).json({ id: userId, email });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/login', authLimit, pairLimit, async (req, res, next) => {
  try {
    if (rejectPairThrottled(req, res)) {
      return next(new Problem(
        429,
        'Đã thử sai quá nhiều lần cho tài khoản này từ kết nối này. Hãy đợi vài phút hoặc đặt lại mật khẩu.',
        'rate_limit_exceeded'
      ));
    }
    const b = bodyObject(req.body);
    const email = str(b.email, 254, 'email', true).toLowerCase();
    const password = b.password;
    if (typeof password !== 'string' || password.length > 64) {
      throw new Problem(422, 'Email hoặc mật khẩu chưa đúng.', 'invalid_credentials');
    }
    const result = await pool.query('SELECT id,email,password_hash FROM users WHERE email_normalized=$1', [email]);
    const user = result.rows[0];
    const storedHash = typeof user?.password_hash === 'string' ? user.password_hash : '';
    if (!user || storedHash.length === 0) {
      fail(401, 'Email hoặc mật khẩu chưa đúng.', 'invalid_credentials');
    }
    if (!(await argon2.verify(storedHash, password))) {
      fail(401, 'Email hoặc mật khẩu chưa đúng.', 'invalid_credentials');
    }
    await clearPairAttempts(getClientIp(req), email);
    res.cookie('jobtrack_session', await createSession(user.id), cookieOptions);
    res.json({ id: user.id, email: user.email });
  } catch (error) {
    next(error);
  }
});

app.get('/api/auth/me', auth, async (req, res, next) => {
  try {
    const r = await pool.query('SELECT id,email FROM users WHERE id=$1', [(req as SessionRequest).userId]);
    res.json(r.rows[0]);
  } catch (error) {
    next(error);
  }
});

const googleConfigAvailable = () => Boolean(readGoogleConfig());

app.use('/api/auth/google', createGoogleOAuthRouter({
  pool,
  appOrigin: () => origin,
  secureCookie: () => cookieSecure,
  createSession: userId => createSession(userId),
  sessionCookieName: 'jobtrack_session',
  sessionCookieOptions: cookieOptions,
  limit: async (req, res) => {
    const ip = getClientIp(req);
    const limit = await checkRateLimit(pool, ip, IP_ATTEMPT_LIMIT, ATTEMPT_WINDOW_MINUTES, 'auth-ip');
    if (limit.allowed) return true;
    res.set('Retry-After', String(limit.retryAfter));
    res.redirect(302, appRedirect(origin, 'auth?error=rate_limited'));
    return false;
  }
}));

app.get('/api/auth/providers', async (req, res, next) => {
  try {
    res.json({ google: googleConfigAvailable() });
  } catch (error) {
    next(error);
  }
});

app.get('/api/auth/account-method', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const user = await pool.query<{ password_hash: string | null }>(
      'SELECT password_hash FROM users WHERE id=$1',
      [userId]
    );
    const linked = await pool.query<{ provider: string }>(
      'SELECT provider FROM oauth_identities WHERE user_id=$1',
      [userId]
    );
    res.json({
      hasPassword: typeof user.rows[0]?.password_hash === 'string',
      providers: linked.rows.map(row => row.provider)
    });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/logout', async (req, res, next) => {
  try {
    const token = cookies(req.headers.cookie).jobtrack_session;
    if (!token) {
      res.clearCookie('jobtrack_session', { path: '/api' });
      return res.status(204).end();
    }
    let sid: string | null = null;
    try {
      const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
      if (uuid(payload.sid)) sid = payload.sid as string;
    } catch {
      // Invalid/expired token: already logged out safely
      res.clearCookie('jobtrack_session', { path: '/api' });
      return res.status(204).end();
    }

    if (sid) {
      await transaction(async client => {
        await client.query(
          'UPDATE sessions SET revoked_at=CURRENT_TIMESTAMP WHERE id=$1 AND revoked_at IS NULL',
          [sid]
        );
      });
    }
    res.clearCookie('jobtrack_session', { path: '/api' });
    res.status(204).end();
  } catch (error) {
    return res.status(503).json({
      code: 'service_unavailable',
      message: 'Máy chủ gặp lỗi khi đăng xuất. Hãy thử lại.',
      requestId: (req as unknown as { requestId?: string }).requestId || randomUUID()
    });
  }
});

function keyFor(req: Request): string {
  const value = req.get('Idempotency-Key');
  if (!uuid(value)) throw new Problem(428, 'Thiếu khóa yêu cầu. Hãy thử lại.', 'missing_idempotency_key');
  return value;
}

const publicAppUrl = (): string => (process.env.APP_ORIGIN || 'http://127.0.0.1:64364').replace(/\/+$/, '');

const resetRequestMessage =
  'Nếu email này có tài khoản, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu. Kiểm tra hộp thư trong 30 phút tới.';

app.post('/api/auth/forgot-password', authLimit, async (req, res, next) => {
  try {
    const b = bodyObject(req.body);
    const email = str(b.email, 254, 'email', true).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      fail(422, 'Email chưa hợp lệ.', 'invalid_request', { email: 'Email chưa hợp lệ.' });
    }

    const found = await pool.query<{ id: string; email: string }>(
      'SELECT id,email FROM users WHERE email_normalized=$1',
      [email]
    );
    const user = found.rows[0];

    if (user) {
      const { token, expiresAt } = await passwordResetService.issue(user.id);
      const link = `${publicAppUrl()}/#reset-password?token=${encodeURIComponent(token)}`;
      const minutes = Math.max(1, Math.round((expiresAt.getTime() - Date.now()) / 60000));
      try {
        await sendMail({
          to: user.email,
          subject: 'Đặt lại mật khẩu JobTrack',
          text: [
            'Xin chào,',
            '',
            'Có yêu cầu đặt lại mật khẩu cho tài khoản JobTrack của bạn.',
            `Mở liên kết sau trong ${minutes} phút:`,
            link,
            '',
            'Nếu bạn không yêu cầu, hãy bỏ qua email này. Mật khẩu hiện tại vẫn giữ nguyên.',
            '',
            'JobTrack'
          ].join('\n'),
          html: `<p>Xin chào,</p><p>Có yêu cầu đặt lại mật khẩu cho tài khoản JobTrack của bạn.</p><p><a href="${link}">Đặt lại mật khẩu</a> (hết hạn sau ${minutes} phút).</p><p>Nếu bạn không yêu cầu, hãy bỏ qua email này.</p><p>JobTrack</p>`
        });
      } catch (mailError) {
        console.error('[auth] password reset mail failed:', (mailError as Error).message);
      }
    }

    res.status(202).json({ message: resetRequestMessage });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/reset-password', authLimit, async (req, res, next) => {
  try {
    const b = bodyObject(req.body);
    const token = typeof b.token === 'string' ? b.token : '';
    const password = b.password;
    const invalidPassMsg = 'Mật khẩu chưa hợp lệ.';
    if (typeof password !== 'string' || password.length > 64) {
      throw new Problem(422, invalidPassMsg, 'invalid_request', { password: invalidPassMsg });
    }
    if (password.length < 15) {
      throw new Problem(422, 'Mật khẩu cần từ 15–64 ký tự.', 'invalid_request', {
        password: 'Mật khẩu cần từ 15–64 ký tự.'
      });
    }

    const consumed = await passwordResetService.consume(token);
    if (!consumed) {
      fail(400, 'Liên kết đặt lại không hợp lệ hoặc đã hết hạn.', 'invalid_reset_token');
    }

    const hash = await argon2.hash(password, { type: argon2.argon2id });
    await transaction(async client => {
      await client.query('UPDATE users SET password_hash=$1 WHERE id=$2', [hash, consumed.userId]);
      await client.query(
        'UPDATE sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=$1 AND revoked_at IS NULL',
        [consumed.userId]
      );
    });

    res.clearCookie('jobtrack_session', { path: '/api' });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/change-password', authLimit, auth, requireScope('full_control'), async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const b = bodyObject(req.body);
    const currentPassword = b.currentPassword;
    const newPassword = b.newPassword;

    if (typeof newPassword !== 'string') {
      fail(422, 'Cần nhập mật khẩu mới.', 'invalid_request');
    }
    if (currentPassword !== undefined && typeof currentPassword !== 'string') {
      fail(422, 'Cần nhập mật khẩu hiện tại và mật khẩu mới.', 'invalid_request');
    }
    if (newPassword.length < 15 || newPassword.length > 64) {
      throw new Problem(422, 'Mật khẩu cần từ 15–64 ký tự.', 'invalid_request', {
        newPassword: 'Mật khẩu cần từ 15–64 ký tự.'
      });
    }
    if (typeof currentPassword === 'string' && currentPassword === newPassword) {
      fail(422, 'Mật khẩu mới phải khác mật khẩu hiện tại.', 'invalid_request');
    }

    const found = await pool.query<{ password_hash: string | null }>(
      'SELECT password_hash FROM users WHERE id=$1',
      [userId]
    );
    const record = found.rows[0];
    if (!record) fail(404, 'Không tìm thấy tài khoản.', 'not_found');
    const hasPassword = typeof record.password_hash === 'string' && record.password_hash.length > 0;
    const current = typeof currentPassword === 'string' ? currentPassword : '';
    if (hasPassword) {
      if (!(await argon2.verify(record.password_hash as string, current))) {
        fail(401, 'Mật khẩu hiện tại chưa đúng.', 'invalid_credentials');
      }
    } else if (current.length > 0) {
      fail(422, 'Tài khoản này chưa có mật khẩu. Hãy dùng mục "Đặt mật khẩu" để tạo mật khẩu đầu tiên.', 'no_password_set');
    }
    const hash = await argon2.hash(newPassword, { type: argon2.argon2id });
    const currentSid = await currentSessionId(req);
    await transaction(async client => {
      await client.query('UPDATE users SET password_hash=$1 WHERE id=$2', [hash, userId]);
      await client.query(
        `UPDATE sessions SET revoked_at=CURRENT_TIMESTAMP
         WHERE user_id=$1 AND revoked_at IS NULL AND ($2::uuid IS NULL OR id <> $2::uuid)`,
        [userId, currentSid]
      );
    });

    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.delete('/api/auth/sessions', auth, requireScope('full_control'), async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const currentSid = await currentSessionId(req);
    const result = await pool.query(
      `UPDATE sessions SET revoked_at=CURRENT_TIMESTAMP
       WHERE user_id=$1 AND revoked_at IS NULL AND ($2::uuid IS NULL OR id <> $2::uuid)`,
      [userId, currentSid]
    );
    res.json({ revoked: result.rowCount ?? 0 });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/auth/account', authLimit, auth, requireScope('full_control'), async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const b = bodyObject(req.body);
    const password = b.password;
    const confirmation = typeof b.confirmation === 'string' ? b.confirmation.trim() : '';

    if (typeof password !== 'string' || password.length === 0) {
      throw new Problem(422, 'Cần nhập mật khẩu để xoá tài khoản.', 'invalid_request', {
        password: 'Cần nhập mật khẩu để xoá tài khoản.'
      });
    }
    if (confirmation !== 'XOA TAI KHOAN') {
      throw new Problem(422, 'Gõ chính xác "XOA TAI KHOAN" để xác nhận.', 'invalid_request', {
        confirmation: 'Gõ chính xác "XOA TAI KHOAN" để xác nhận.'
      });
    }

    const found = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id=$1',
      [userId]
    );
    const record = found.rows[0];
    if (!record) {
      fail(404, 'Tài khoản không còn tồn tại.', 'not_found');
    }
    if (!(await argon2.verify(record.password_hash, password))) {
      fail(401, 'Mật khẩu chưa đúng. Tài khoản chưa bị xoá.', 'invalid_credentials');
    }

    await transaction(async client => {
      await client.query('DELETE FROM users WHERE id=$1', [userId]);
    });

    res.clearCookie('jobtrack_session', { path: '/api' });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get('/api/auth/reminders', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const limit = Number(req.query.limit || 100);
    const history = await deadlineReminderService.history(
      userId, Number.isFinite(limit) ? limit : 100
    );
    res.json({ reminders: history });
  } catch (error) {
    next(error);
  }
});

app.get('/api/auth/export', authLimit, auth, requireScope('full_control'), async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const format = String(req.query.format || 'json').toLowerCase();

    if (format === 'csv') {
      const csv = await accountExportService.collectApplicationsCsv(userId);
      const body = Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from(csv, 'utf8')]);
      res.set('Content-Type', 'text/csv; charset=utf-8');
      res.set('Content-Disposition', `attachment; filename="jobtrack-applications-${new Date().toISOString().slice(0, 10)}.csv"`);
      return res.send(body);
    }

    const payload = await accountExportService.collect(userId);
    const stamp = payload.exportedAt.slice(0, 10);
    res.set('Content-Type', 'application/json; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="jobtrack-export-${stamp}.json"`);
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

app.post('/api/internal/reminders/run', async (req, res, next) => {
  try {
    const expected = process.env.REMINDER_RUNNER_SECRET;
    if (!expected) {
      return res.status(503).json({ code: 'reminders_disabled', message: 'Chưa cấu hình REMINDER_RUNNER_SECRET.' });
    }
    const provided = req.get('X-JobTrack-Runner-Secret') || '';
    if (provided.length !== expected.length || provided !== expected) {
      return res.status(401).json({ code: 'unauthorized', message: 'Sai mã chạy nhắc việc.' });
    }
    const dryRun = String(req.query.dryRun || '') === '1';
    const run = await deadlineReminderService.run({ dryRun });
    res.json(run);
  } catch (error) {
    next(error);
  }
});

async function currentSessionId(req: Request): Promise<string | null> {
  const token = cookies(req.headers.cookie).jobtrack_session;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
    return uuid(payload.sid) ? (payload.sid as string) : null;
  } catch {
    return null;
  }
}

app.get('/api/applications', auth, async (req, res, next) => {
  try {
    const qVal = validateListQuery(req.query as Record<string, unknown>);
    if (!qVal.ok) {
      throw new Problem(422, qVal.message, 'invalid_query', qVal.errors);
    }
    const records = await jobTrackService.listApplications((req as SessionRequest).userId, qVal.data);
    res.json(records);
  } catch (error) {
    next(error);
  }
});

app.get('/api/applications/trash', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const all = await jobTrackService.listApplications(userId, { includeDeleted: true });
    const trash = all.filter(a => a.deletedAt !== null);
    res.json(trash);
  } catch (error) {
    next(error);
  }
});

app.get('/api/applications/export.csv', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const records = await jobTrackService.listApplications(userId, { includeDeleted: false });
    const csv = formatApplicationsAsCsv(records);
    const dateStr = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="jobtrack-applications-${dateStr}.csv"`);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
});

app.get('/api/applications/stagnant', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const list = await pipelineService.getStagnantApplications(userId);
    res.json(list);
  } catch (error) {
    next(error);
  }
});

app.get('/api/pipeline/summary', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const summary = await pipelineService.getPipelineSummary(userId);
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

app.get('/api/decision-matrix/weights', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const weights = await decisionService.getWeights(userId);
    res.json(weights);
  } catch (error) {
    next(error);
  }
});

app.put('/api/decision-matrix/weights', auth, async (req, res, next) => {
  try {
    const val = validateWeightsInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const updated = await decisionService.saveWeights(userId, val.data);
    res.json(updated);
  } catch (error) {
    next(error);
  }
});


app.get('/api/decision-matrix', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const idsParam = req.query.ids;
    let appIds: string[] | undefined = undefined;
    if (typeof idsParam === 'string' && idsParam.trim()) {
      appIds = idsParam.split(',').map((s) => s.trim()).filter(Boolean);
    }
    const matrix = await decisionService.getDecisionMatrix(userId, appIds);
    res.json(matrix);
  } catch (error) {
    next(error);
  }
});

app.post('/api/applications/bulk-status', auth, async (req, res, next) => {
  try {
    const val = validateBulkStatusInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const sessionId = (req as SessionRequest).sessionId;
    const result = await jobTrackService.bulkUpdateStatus(userId, val.data.ids, val.data.status, { sessionId });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

app.post('/api/applications/bulk-trash', auth, async (req, res, next) => {
  try {
    const val = validateBulkTrashInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const sessionId = (req as SessionRequest).sessionId;
    const result = await jobTrackService.bulkMoveToTrash(userId, val.data.ids, { sessionId });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

app.post('/api/applications/import-csv', auth, async (req, res, next) => {
  try {
    const val = validateCsvImportRequest(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const sessionId = (req as SessionRequest).sessionId;
    const result = await jobTrackService.bulkImportFromCsv(userId, val.data, { sessionId });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

app.get('/api/applications/:id', auth, async (req, res, next) => {
  try {
    const record = await jobTrackService.getApplication((req as SessionRequest).userId, String(req.params.id));
    if (!record || record.deletedAt) throw new Problem(404, 'Không tìm thấy hồ sơ.', 'not_found');
    res.set('ETag', etag(String(record.id), Number(record.version))).json(record);
  } catch (error) {
    next(error);
  }
});

app.post('/api/applications', auth, async (req, res, next) => {
  try {
    const val = validateApplicationInput(req.body, false);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const input = val.data as ValidatedApplicationData;
    const key = keyFor(req);

    const result = await jobTrackService.createApplication(userId, input, {
      idempotencyKey: key,
      sessionId: (req as SessionRequest).sessionId
    });

    if (input.structuredIndustry || input.structuredLocation || input.structuredWebsite) {
      await companyEnrichmentService
        .persistStructured({
          companyName: input.structuredCompany || input.company,
          industry: input.structuredIndustry,
          location: input.structuredLocation,
          website: input.structuredWebsite
        })
        .catch(error => {
          console.error('[company] structured persist failed:', (error as Error).message);
        });
    }

    if (result.replay) {
      res.set('Idempotency-Replayed', 'true');
    }
    res
      .set('ETag', etag(result.application.id, result.application.version))
      .status(result.replay ? 200 : 201)
      .json(result.application);
  } catch (error) {
    next(error);
  }
});

app.patch('/api/applications/:id', auth, async (req, res, next) => {
  try {
    const val = validateApplicationInput(req.body, true);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const ifMatch = req.get('If-Match');

    const updatedRecord = await jobTrackService.updateApplication(userId, id, val.data, {
      ifMatch,
      sessionId: (req as SessionRequest).sessionId
    });

    res.set('ETag', etag(id, updatedRecord.version)).json(updatedRecord);
  } catch (error) {
    next(error);
  }
});

app.patch('/api/applications/:id/pipeline', auth, async (req, res, next) => {
  try {
    const val = validatePipelineMetadataInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const updated = await pipelineService.updatePipelineMetadata(userId, String(req.params.id), val.data);
    if (!updated) {
      throw new Problem(404, 'Không tìm thấy hồ sơ ứng tuyển cần cập nhật tiến độ.', 'not_found');
    }
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

app.get('/api/applications/:id/scorecard', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const scorecard = await decisionService.getScorecard(userId, String(req.params.id));
    if (!scorecard) {
      throw new Problem(404, 'Không tìm thấy phiếu điểm của hồ sơ.', 'not_found');
    }
    res.json(scorecard);
  } catch (error) {
    next(error);
  }
});

app.put('/api/applications/:id/scorecard', auth, async (req, res, next) => {
  try {
    const val = validateScorecardInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const updated = await decisionService.updateScorecard(userId, String(req.params.id), val.data);
    if (!updated) {
      throw new Problem(404, 'Không tìm thấy hồ sơ để cập nhật phiếu điểm.', 'not_found');
    }
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/applications/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const ifMatch = req.get('If-Match');
    const purge = req.query.soft !== 'true';

    await jobTrackService.deleteApplication(userId, id, {
      ifMatch,
      sessionId: (req as SessionRequest).sessionId,
      purge
    });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.post('/api/applications/:id/trash', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const ifMatch = req.get('If-Match');

    await jobTrackService.deleteApplication(userId, id, {
      ifMatch,
      sessionId: (req as SessionRequest).sessionId,
      purge: false
    });
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.post('/api/applications/:id/restore', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const ifMatch = req.get('If-Match');

    const restored = await jobTrackService.restoreApplication(userId, id, {
      ifMatch,
      sessionId: (req as SessionRequest).sessionId
    });
    res.set('ETag', etag(id, restored.version)).json(restored);
  } catch (error) {
    next(error);
  }
});

app.get('/api/applications/:id/timeline', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const timeline = await jobTrackService.getApplicationTimeline(userId, String(req.params.id));
    res.status(200).json(timeline);
  } catch (error) {
    next(error);
  }
});

app.post('/api/applications/:id/interviews', auth, async (req, res, next) => {
  try {
    const val = validateInterviewInput(req.body, false);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const input = val.data as ValidatedInterviewData;
    const key = keyFor(req);
    const ifMatch = req.get('If-Match');

    const result = await jobTrackService.createInterview(userId, id, input, {
      idempotencyKey: key,
      ifMatch,
      sessionId: (req as SessionRequest).sessionId
    });

    if (result.replay) {
      res.set('Idempotency-Replayed', 'true');
    }
    if (result.newApplicationVersion) {
      res.set('ETag', etag(id, result.newApplicationVersion));
    }
    res.status(result.replay ? 200 : 201).json(result.round);
  } catch (error) {
    next(error);
  }
});

app.patch('/api/interviews/:id', auth, async (req, res, next) => {
  try {
    const val = validateInterviewInput(req.body, true);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const ifMatch = req.get('If-Match');

    const result = await jobTrackService.updateInterview(userId, id, val.data, {
      ifMatch,
      sessionId: (req as SessionRequest).sessionId
    });

    res
      .set('ETag', etag(result.parentId, result.newApplicationVersion))
      .json(result.round);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/interviews/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const ifMatch = req.get('If-Match');

    const result = await jobTrackService.deleteInterview(userId, id, {
      ifMatch,
      sessionId: (req as SessionRequest).sessionId
    });
    res.set('ETag', etag(result.parentId, result.newApplicationVersion)).status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get('/api/interviews', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const apps = await jobTrackService.listApplications(userId, { includeDeleted: false });
    const items: InterviewAgendaItemDTO[] = apps.flatMap(app =>
      (app.interviews || []).map(interview => ({
        ...interview,
        company: app.company,
        position: app.position,
        applicationStatus: app.status,
        applicationVersion: app.version
      }))
    );
    items.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    res.json(items);
  } catch (error) {
    next(error);
  }
});

app.get('/api/interviews/export.ics', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const apps = await jobTrackService.listApplications(userId, { includeDeleted: false });
    const events: IcsCalendarEvent[] = apps.flatMap(app =>
      (app.interviews || []).map(interview => ({
        id: interview.id,
        title: interview.title,
        company: app.company,
        position: app.position,
        at: interview.at,
        timezone: interview.timezone,
        format: interview.format,
        location: interview.location,
        notes: interview.notes
      }))
    );
    const icsContent = generateIcsCalendar(events);
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="jobtrack-interviews.ics"');
    res.send(icsContent);
  } catch (error) {
    next(error);
  }
});

app.get('/api/dashboard', auth, async (req, res, next) => {
  try {
    const dashboard = await jobTrackService.getDashboardSummary((req as SessionRequest).userId);
    res.json(dashboard);
  } catch (error) {
    next(error);
  }
});

app.get('/api/events', auth, (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.write('data: {"type":"CONNECTED"}\n\n');

  const unsubscribe = jobTrackService.subscribeEvents((req as SessionRequest).userId, event => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  });

  req.on('close', () => {
    unsubscribe();
  });
});

app.post('/api/ai/import-url', auth, async (req, res, next) => {
  try {
    const b = bodyObject(req.body);
    const url = str(b.url, 2048, 'url', true);
    const { html, finalUrl } = await fetchPageContent(url);
    const extracted = extractJobDetails(html, finalUrl);
    res.json(extracted);
  } catch (error) {
    next(error);
  }
});

app.post('/api/ai/chat', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const sessionId = (req as SessionRequest).sessionId;
    const body = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};

    const valid = validateChatInput({
      message: body.message || body.chatInput,
      sessionId,
      context: typeof body.context === 'object' && body.context !== null ? (body.context as Record<string, unknown>) : undefined
    });

    if (!valid.ok) {
      throw new Problem(422, valid.message, 'invalid_message');
    }

    const message = valid.data.message;

    await chatService.saveMessage(userId, sessionId, {
      sender: 'user',
      message
    });

    const [summary, applications, matrix] = await Promise.all([
      jobTrackService.getDashboardSummary(userId),
      jobTrackService.listApplications(userId),
      decisionService.getDecisionMatrix(userId).catch(() => null)
    ]);

    const topOpportunityRow = matrix?.opportunities.find(
      opportunity => opportunity.id === matrix.topPickId && opportunity.compositeScore !== null
    );
    const topOpportunity = topOpportunityRow && topOpportunityRow.compositeScore !== null
      ? {
          company: topOpportunityRow.company,
          position: topOpportunityRow.position,
          score: topOpportunityRow.compositeScore
        }
      : undefined;

    const result = await respondToChat(message, {
      summary,
      applications: applications.map(app => ({
        company: app.company,
        position: app.position,
        status: app.status,
        nextAction: app.nextAction,
        deadline: app.deadline,
        updatedAt: app.updatedAt,
        interviews: (app.interviews || []).map(interview => ({
          title: interview.title,
          at: interview.at
        }))
      })),
      topOpportunity,
      comparedCount: matrix ? matrix.totalCompared : 0
    });

    await chatService.saveMessage(userId, sessionId, {
      sender: 'assistant',
      message: result.reply,
      receipts: [],
      provenance: result.provenance
    });

    return res.json({
      reply: result.reply,
      sessionId,
      receipts: [],
      provenance: result.provenance,
      suggestedPrompts: DEFAULT_SUGGESTED_CHAT_PROMPTS,
      timestamp: new Date().toISOString(),
      output: result.reply,
      text: result.reply
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/ai/chat/history', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const sessionId = String(req.query.sessionId || (req as SessionRequest).sessionId || 'default');
    const messages = await chatService.getHistory(userId, sessionId);
    res.json({
      sessionId,
      messages,
      total: messages.length
    });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/ai/chat/history', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const sessionId = String(req.query.sessionId || (req as SessionRequest).sessionId || 'default');
    const cleared = await chatService.clearHistory(userId, sessionId);
    res.json({
      success: true,
      cleared
    });
  } catch (error) {
    next(error);
  }
});

app.get(['/api/career/skill-gap', '/api/career/gap-analysis'], auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const gap = await roadmapService.getSkillGapAnalysis(userId);
    res.json(gap);
  } catch (error) {
    next(error);
  }
});

app.get('/api/career/roadmap', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const roadmap = await roadmapService.getRoadmap(userId);
    res.json(roadmap);
  } catch (error) {
    next(error);
  }
});

app.post('/api/career/roadmap/generate', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const val = validateRoadmapGenerateInput(req.body);
    if (!val.ok) {
      return res.status(422).json({
        code: 'invalid_request',
        message: val.message
      });
    }
    const roadmap = await roadmapService.generateRoadmap(userId, val.data);
    res.status(201).json(roadmap);
  } catch (error) {
    next(error);
  }
});

app.patch(['/api/career/roadmap/milestones/:id', '/api/career/roadmap/:roadmapId/milestones/:id'], auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const milestoneId = String(req.params.id);
    const val = validateMilestoneUpdateInput(req.body);
    if (!val.ok) {
      return res.status(422).json({
        code: 'invalid_request',
        message: val.message
      });
    }
    const roadmap = await roadmapService.updateMilestone(userId, milestoneId, val.data.status);
    res.json(roadmap);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/career/roadmap/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const roadmapId = String(req.params.id);
    const deleted = await roadmapService.deleteRoadmap(userId, roadmapId);
    if (!deleted) {
      return res.status(404).json({
        code: 'not_found',
        message: 'Không tìm thấy lộ trình sự nghiệp.'
      });
    }
    res.json({ success: true, deletedId: roadmapId });
  } catch (error) {
    next(error);
  }
});

app.post('/api/ingest/email/parse', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const val = validateEmailParseInput(req.body);
    if (!val.ok) {
      return res.status(422).json({
        code: 'invalid_request',
        message: val.message
      });
    }
    const proposal = await emailIngestService.parseAndPropose(userId, val.data);
    res.json(proposal);
  } catch (error) {
    next(error);
  }
});

app.post('/api/ingest/email/apply', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const val = validateEmailApplyInput(req.body);
    if (!val.ok) {
      return res.status(422).json({
        code: 'invalid_request',
        message: val.message
      });
    }
    const result = await emailIngestService.applyProposal(userId, val.data);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

app.get('/api/outreach/campaigns', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const campaigns = await outreachService.listCampaigns(userId);
    res.json(campaigns);
  } catch (error) {
    next(error);
  }
});

app.post('/api/outreach/campaigns', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const val = validateCreateCampaignInput(req.body);
    if (!val.valid) {
      return res.status(422).json({
        code: 'invalid_request',
        message: val.errors.join(' ')
      });
    }
    const created = await outreachService.createCampaign(userId, req.body);
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

app.get('/api/outreach/campaigns/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const campaign = await outreachService.getCampaign(userId, String(req.params.id));
    if (!campaign) {
      return res.status(404).json({ code: 'not_found', message: 'Chiến dịch không tồn tại.' });
    }
    res.json(campaign);
  } catch (error) {
    next(error);
  }
});

app.post('/api/outreach/campaigns/:id/recipients', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    if (!req.body || typeof req.body.name !== 'string' || !req.body.name.trim()) {
      return res.status(422).json({ code: 'invalid_request', message: 'Tên người nhận không được để trống.' });
    }
    if (!req.body.company || typeof req.body.company !== 'string' || !req.body.company.trim()) {
      return res.status(422).json({ code: 'invalid_request', message: 'Công ty người nhận không được để trống.' });
    }
    const recipient = await outreachService.addRecipient(userId, String(req.params.id), req.body);
    res.status(201).json(recipient);
  } catch (error) {
    next(error);
  }
});

app.patch('/api/outreach/recipients/:recipientId/step', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const val = validateUpdateRecipientStepInput(req.body);
    if (!val.valid) {
      return res.status(422).json({
        code: 'invalid_request',
        message: val.errors.join(' ')
      });
    }
    const updated = await outreachService.updateRecipientStep(userId, String(req.params.recipientId), req.body);
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/outreach/campaigns/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const deleted = await outreachService.deleteCampaign(userId, String(req.params.id));
    if (!deleted) {
      return res.status(404).json({ code: 'not_found', message: 'Chiến dịch không tồn tại.' });
    }
    res.json({ success: true, message: 'Đã xóa chiến dịch.' });
  } catch (error) {
    next(error);
  }
});

app.get('/api/simulation/sessions', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const sessions = await simulationService.listSessions(userId);
    res.json(sessions);
  } catch (error) {
    next(error);
  }
});

app.post('/api/simulation/sessions', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const val = validateStartSimulationInput(req.body);
    if (!val.valid) {
      return res.status(422).json({
        code: 'invalid_request',
        message: val.errors.join(' ')
      });
    }
    const session = await simulationService.startSession(userId, req.body);
    res.status(201).json(session);
  } catch (error) {
    next(error);
  }
});

app.get('/api/simulation/sessions/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const session = await simulationService.getSession(userId, String(req.params.id));
    if (!session) {
      return res.status(404).json({ code: 'not_found', message: 'Phiên phỏng vấn không tồn tại.' });
    }
    res.json(session);
  } catch (error) {
    next(error);
  }
});

app.post('/api/simulation/sessions/:id/turn', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const val = validateSubmitTurnInput(req.body);
    if (!val.valid) {
      return res.status(422).json({
        code: 'invalid_request',
        message: val.errors.join(' ')
      });
    }
    const result = await simulationService.submitTurn(userId, String(req.params.id), req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.post('/api/simulation/sessions/:id/complete', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const session = await simulationService.completeSession(userId, String(req.params.id));
    res.json(session);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/simulation/sessions/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const deleted = await simulationService.deleteSession(userId, String(req.params.id));
    if (!deleted) {
      return res.status(404).json({ code: 'not_found', message: 'Phiên phỏng vấn không tồn tại.' });
    }
    res.json({ success: true, message: 'Đã xóa phiên phỏng vấn.' });
  } catch (error) {
    next(error);
  }
});

app.get('/api/portfolio', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const portfolio = await portfolioService.getPortfolio(userId);
    res.json(portfolio);
  } catch (error) {
    next(error);
  }
});

app.put('/api/portfolio', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const val = validatePortfolioConfigInput(req.body);
    if (!val.valid) {
      return res.status(422).json({
        code: 'invalid_request',
        message: val.errors.join(' ')
      });
    }
    const updated = await portfolioService.updatePortfolio(userId, req.body);
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

app.post('/api/portfolio/token', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const val = validateGenerateTokenInput(req.body);
    if (!val.valid) {
      return res.status(422).json({
        code: 'invalid_request',
        message: val.errors.join(' ')
      });
    }
    const tokenInfo = await portfolioService.generateToken(userId, req.body?.expiryDays);
    res.status(201).json(tokenInfo);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/portfolio/token', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    await portfolioService.revokeToken(userId);
    res.json({ success: true, message: 'Đã hủy liên kết chia sẻ công khai.' });
  } catch (error) {
    next(error);
  }
});

app.get('/api/public/dossier/:token', async (req, res, next) => {
  try {
    const dossier = await portfolioService.getPublicDossier(
      req.params.token,
      req.ip,
      req.headers['user-agent']
    );
    if (!dossier) {
      return res.status(404).json({ code: 'not_found', message: 'Hồ sơ năng lực không tồn tại hoặc liên kết đã hết hạn.' });
    }
    res.json(dossier);
  } catch (error) {
    next(error);
  }
});

app.get('/api/compensation/forecasts', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const forecasts = await compensationService.listForecasts(userId);
    res.json(forecasts);
  } catch (error) {
    next(error);
  }
});

app.post('/api/compensation/forecasts', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const validation = validateCreateCompensationForecastInput(req.body);
    if (!validation.ok) {
      return res.status(400).json({
        code: 'validation_error',
        message: validation.message || 'Dữ liệu không hợp lệ.',
        errors: validation.errors
      });
    }
    const created = await compensationService.createForecast(userId, validation.data);
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

app.get('/api/compensation/benchmark', auth, async (req, res, next) => {
  try {
    const role = typeof req.query.role === 'string' ? req.query.role : 'Frontend Engineer';
    const level = typeof req.query.level === 'string' ? (req.query.level as any) : 'senior';
    const annualCash = typeof req.query.annualCash === 'string' ? Number(req.query.annualCash) || 0 : 0;
    const currency = req.query.currency === 'USD' ? 'USD' : 'VND';
    const benchmark = await compensationService.getBenchmark(role, level, annualCash, currency);
    res.json(benchmark);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/compensation/forecasts/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const deleted = await compensationService.deleteForecast(userId, String(req.params.id));
    if (!deleted) {
      return res.status(404).json({ code: 'not_found', message: 'Không tìm thấy bản dự báo thu nhập.' });
    }
    res.json({ success: true, message: 'Đã xóa bản dự báo thu nhập.' });
  } catch (error) {
    next(error);
  }
});

app.get('/api/trajectory', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const trajectory = await trajectoryService.getTrajectory(userId);
    res.json(trajectory);
  } catch (error) {
    next(error);
  }
});

app.post('/api/trajectory/simulate', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const validation = validateSimulateTrajectoryInput(req.body);
    if (!validation.ok) {
      return res.status(400).json({
        code: 'validation_error',
        message: validation.message || 'Dữ liệu không hợp lệ.',
        errors: validation.errors
      });
    }
    const simulation = await trajectoryService.simulate(userId, validation.data);
    res.status(200).json(simulation);
  } catch (error) {
    next(error);
  }
});

app.put('/api/trajectory/competencies', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const validation = validateUpdateCompetenciesInput(req.body);
    if (!validation.ok) {
      return res.status(400).json({
        code: 'validation_error',
        message: validation.message || 'Dữ liệu không hợp lệ.',
        errors: validation.errors
      });
    }
    const updated = await trajectoryService.updateCompetencies(userId, validation.data);
    res.status(200).json(updated);
  } catch (error) {
    next(error);
  }
});

app.post('/api/resume/parse-file', auth, async (req, res, next) => {
  try {
    const { filename, base64 } = req.body || {};
    if (!base64 || typeof base64 !== 'string') {
      return res.status(400).json({
        code: 'validation_error',
        message: 'Vui lòng cung cấp dữ liệu file (base64).'
      });
    }
    const cleanBase64 = base64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    const lowerName = (typeof filename === 'string' ? filename : '').toLowerCase();

    let text = '';
    if (lowerName.endsWith('.docx') || lowerName.endsWith('.doc')) {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      text = result.value || '';
    } else if (lowerName.endsWith('.pdf')) {
      const { PDFParse } = await import('pdf-parse');
      const parser = new PDFParse(new Uint8Array(buffer));
      const resText = await parser.getText();
      text = typeof resText === 'string' ? resText : (resText && typeof resText.text === 'string' ? resText.text : String(resText || ''));
    } else {
      text = buffer.toString('utf-8');
    }

    res.status(200).json({ text: text.trim() });
  } catch (error) {
    next(error);
  }
});

app.post('/api/resume/diagnose', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const validation = validateOptimizeResumeInput(req.body);
    if (!validation.ok) {
      return res.status(400).json({
        code: 'validation_error',
        message: validation.message || 'Dữ liệu không hợp lệ.',
        errors: validation.errors
      });
    }
    const result = await analyzeResumeAgainstJob({
      resumeText: validation.data.resumeText,
      jobDescription: validation.data.jobDescription,
      jobTitle: validation.data.jobTitle,
      company: validation.data.company
    });
    const saved = await resumeOptimizerService.saveAnalysis(userId, validation.data, result);
    res.status(201).json(saved);
  } catch (error) {
    next(error);
  }
});

app.post('/api/resume/rewrite-bullets', auth, async (req, res, next) => {
  try {
    const validation = validateRewriteBulletInput(req.body);
    if (!validation.ok) {
      return res.status(400).json({
        code: 'validation_error',
        message: validation.message || 'Dữ liệu không hợp lệ.',
        errors: validation.errors
      });
    }
    const proposals = rewriteBulletPointsXyz(validation.data.bullets, validation.data.targetKeywords);
    res.status(200).json(proposals);
  } catch (error) {
    next(error);
  }
});

app.get('/api/resume/optimizations', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const list = await resumeOptimizerService.listOptimizations(userId);
    res.json(list);
  } catch (error) {
    next(error);
  }
});

app.get('/api/resume/optimizations/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const opt = await resumeOptimizerService.getOptimization(userId, String(req.params.id));
    if (!opt) {
      return res.status(404).json({ code: 'not_found', message: 'Không tìm thấy bản tối ưu hóa CV.' });
    }
    res.json(opt);
  } catch (error) {
    next(error);
  }
});

app.post('/api/resume/optimizations/:id/apply', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const acceptedBullets = req.body?.acceptedBullets;
    if (!acceptedBullets || typeof acceptedBullets !== 'object') {
      return res.status(400).json({
        code: 'validation_error',
        message: 'Danh sách bullet point được chọn là bắt buộc.',
        errors: { acceptedBullets: 'Bắt buộc' }
      });
    }
    const injectedKeywords = Array.isArray(req.body?.injectedKeywords) ? req.body.injectedKeywords : [];
    const updated = await resumeOptimizerService.applyRewrites(userId, String(req.params.id), {
      acceptedBullets,
      injectedKeywords
    });
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/resume/optimizations/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const deleted = await resumeOptimizerService.deleteOptimization(userId, String(req.params.id));
    if (!deleted) {
      return res.status(404).json({ code: 'not_found', message: 'Không tìm thấy bản tối ưu hóa CV.' });
    }
    res.json({ success: true, message: 'Đã xóa bản tối ưu hóa CV.' });
  } catch (error) {
    next(error);
  }
});

app.get('/api/pipeline/velocity/report', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const report = await pipelineVelocityService.getLatestReport(userId);
    res.json(report);
  } catch (error) {
    next(error);
  }
});

app.post('/api/pipeline/velocity/report', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const validation = validateCalculateVelocityReportInput(req.body);
    if (!validation.ok) {
      throw new Problem(422, validation.message, 'invalid_request', validation.errors);
    }
    const report = await pipelineVelocityService.generateReport(userId, validation.data);
    res.json(report);
  } catch (error) {
    next(error);
  }
});

app.post('/api/pipeline/velocity/simulate', auth, async (req, res, next) => {
  try {
    const b = req.body as {
      weeklyVelocity?: number;
      weeksHorizon?: number;
      stageMetrics?: any;
    };
    const weeklyVelocity = typeof b?.weeklyVelocity === 'number' ? b.weeklyVelocity : 5;
    const weeksHorizon = typeof b?.weeksHorizon === 'number' ? b.weeksHorizon : 12;
    const simulation = pipelineVelocityService.simulate({
      weeklyVelocity,
      weeksHorizon,
      stageMetrics: Array.isArray(b?.stageMetrics) ? b.stageMetrics : undefined
    });
    res.json(simulation);
  } catch (error) {
    next(error);
  }
});

app.get('/api/culture/radar', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const company = typeof req.query.company === 'string' ? req.query.company : undefined;
    const report = await cultureRadarService.getLatestRadar(userId, company);
    res.json(report);
  } catch (error) {
    next(error);
  }
});

app.post('/api/culture/analyze', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const validation = validateAnalyzeCultureInput(req.body);
    if (!validation.ok) {
      throw new Problem(422, validation.message, 'invalid_request', validation.errors);
    }
    const report = await cultureRadarService.analyzeCulture(userId, validation.data);
    res.json(report);
  } catch (error) {
    next(error);
  }
});

app.post('/api/culture/questions', auth, async (req, res, next) => {
  try {
    const b = req.body as {
      dimensionScores?: any[];
      targetRole?: any;
    };
    const questions = cultureRadarService.generateQuestions({
      dimensionScores: Array.isArray(b?.dimensionScores) ? b.dimensionScores : [],
      targetRole: typeof b?.targetRole === 'string' ? (b.targetRole as any) : undefined
    });
    res.json(questions);
  } catch (error) {
    next(error);
  }
});




































































































































































































































































































app.get('/api/ai/grants', auth, requireScope('full_control'), async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const grants = (
      await pool.query(
        'SELECT id, client, scopes, created_at AS "createdAt", expires_at AS "expiresAt" FROM ai_grants WHERE user_id=$1 AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP ORDER BY created_at DESC',
        [userId]
      )
    ).rows;
    res.json(grants);
  } catch (error) {
    next(error);
  }
});

app.post('/api/ai/grants', auth, requireScope('full_control'), async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const b = bodyObject(req.body);
    const client = str(b.client || 'claude-desktop', 64, 'client', false);
    const plainToken = `jt_sec_${randomUUID().replace(/-/g, '')}`;
    const tokenHash = createHash('sha256').update(plainToken).digest('hex');
    const id = randomUUID();

    await pool.query(
      "INSERT INTO ai_grants(id, user_id, client, token_hash, scopes, expires_at) VALUES($1, $2, $3, $4, ARRAY['full_control'], CURRENT_TIMESTAMP + interval '90 days')",
      [id, userId, client, tokenHash]
    );

    res.status(201).json({
      id,
      client,
      token: plainToken,
      expiresIn: '90 days'
    });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/ai/grants/:id', auth, requireScope('full_control'), async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    await pool.query(
      'UPDATE ai_grants SET revoked_at=CURRENT_TIMESTAMP WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL',
      [id, userId]
    );
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get('/api/profile', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const profile = await candidateProfileService.getProfile(userId);
    if (!profile) {
      return res.status(404).json({ code: 'not_found', message: 'Hồ sơ ứng viên chưa được khởi tạo.' });
    }
    res.json(profile);
  } catch (error) {
    next(error);
  }
});

app.put('/api/profile', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const validation = validateCandidateProfileInput(req.body);
    if (!validation.ok) {
      throw new Problem(422, validation.message, 'invalid_request', validation.errors);
    }
    const input = { ...validation.data };
    const ifMatch = req.headers['if-match'];
    if (typeof ifMatch === 'string' && ifMatch.trim()) {
      input.expectedUpdatedAt = ifMatch.replace(/^"|"$/g, '').trim();
    }
    const profile = await candidateProfileService.upsertProfile(userId, input);
    res.json(profile);
  } catch (error) {
    next(error);
  }
});

app.get('/api/subscriptions', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const subs = await subscriptionCrawlerService.listSubscriptions(userId);
    res.json(subs);
  } catch (error) {
    next(error);
  }
});

app.post('/api/subscriptions', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const b = bodyObject(req.body);
    const title = str(b.title, 250, 'title', true);
    const keywords = Array.isArray(b.keywords) ? b.keywords.map(String) : [];
    const sub = await subscriptionCrawlerService.createSubscription(userId, {
      title,
      keywords,
      location: typeof b.location === 'string' ? b.location.trim() : null,
      minSalary: typeof b.minSalary === 'number' ? b.minSalary : null,
      sources: Array.isArray(b.sources) ? b.sources.map(String) : ['rss', 'public_board']
    });
    res.status(201).json(sub);
  } catch (error) {
    next(error);
  }
});

app.patch('/api/subscriptions/:id/toggle', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const b = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};
    const isActive = typeof b.isActive === 'boolean' ? b.isActive : undefined;
    const updated = await subscriptionCrawlerService.toggleSubscription(userId, id, isActive);
    if (!updated) {
      return res.status(404).json({ code: 'not_found', message: 'Không tìm thấy bộ lọc đăng ký.' });
    }
    res.json(updated);
  } catch (error) {
    next(error);
  }
});


app.delete('/api/subscriptions/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const deleted = await subscriptionCrawlerService.deleteSubscription(userId, id);
    if (!deleted) {
      return res.status(404).json({ code: 'not_found', message: 'Không tìm thấy bộ lọc đăng ký.' });
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.post('/api/subscriptions/:id/run', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const b = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};
    const feedItems = Array.isArray(b.feedItems) ? b.feedItems : [];
    const result = await subscriptionCrawlerService.runSubscription(userId, id, feedItems);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.get('/api/pro/status', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const status = await aiProService.getProStatus(userId);
    res.json(status);
  } catch (error) {
    next(error);
  }
});

app.get('/api/pro/plans', auth, async (_req, res, next) => {
  try {
    const plans = aiProService.getPlans();
    res.json({ plans });
  } catch (error) {
    next(error);
  }
});

app.get('/api/pro/orders/:orderId', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const orderId = Array.isArray(req.params.orderId) ? req.params.orderId[0] : req.params.orderId;
    const order = await aiProService.getOrder(userId, orderId);
    res.json(order);
  } catch (error) {
    next(error);
  }
});

app.post('/api/pro/checkout', auth, async (req, res, next) => {
  try {
    const val = validateCheckoutInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const checkout = await aiProService.createCheckout(userId, val.data.plan);
    res.json(checkout);
  } catch (error) {
    next(error);
  }
});

app.post('/api/pro/activate', (_req, _res, next) => {
  next(new Problem(403, 'Gói Pro chỉ được kích hoạt bằng webhook thanh toán đã ký.', 'activation_requires_payment'));
});

const handleWebhookRequest = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  try {
    const b = (req.body && typeof req.body === 'object' && !Array.isArray(req.body))
      ? req.body as Record<string, unknown>
      : {};

    const result = await aiProService.handlePaymentWebhook({
      rawBody: (req as RawBodyRequest).rawBody ?? Buffer.alloc(0),
      signature: req.get('X-JobTrack-Signature') ?? undefined,
      timestamp: req.get('X-JobTrack-Timestamp') ?? undefined,
      payload: b
    });

    if (b.data && b.signature) {
      return res.json({ error: 0, message: 'Success', data: result });
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
};

app.post('/api/pro/webhook', handleWebhookRequest);
app.post('/api/payment/payos-webhook', handleWebhookRequest);

app.post('/api/pro/test/simulate-webhook', auth, async (req, res, next) => {
  try {
    if (process.env.PAYMENT_MODE !== 'test') {
      throw new Problem(404, 'Không tìm thấy đường dẫn.', 'not_found');
    }
    const val = validateSimulateWebhookInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const order = await aiProService.getOrder(userId, val.data.orderId);
    if (order.status === 'paid') {
      return res.json({
        success: true,
        replayed: true,
        orderId: order.orderId,
        plan: order.plan
      });
    }

    const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET || 'jobtrack_dev_test_payment_webhook_secret_key_32_characters';
    const payload = {
      transferCode: order.transferCode,
      amount: order.amount,
      currency: order.currency
    };
    const rawBody = Buffer.from(JSON.stringify(payload));
    const timestamp = Date.now();
    const signature = signPaymentPayload({
      secret: webhookSecret,
      timestamp,
      rawBody
    });

    const result = await aiProService.handlePaymentWebhook({
      rawBody,
      signature,
      timestamp: String(timestamp),
      payload
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.get('/api/analytics/summary', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const summary = await analyticsService.getSummary(userId, req.query);
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

app.get('/api/analytics/goals', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const goals = await analyticsService.getGoals(userId);
    res.json(goals);
  } catch (error) {
    next(error);
  }
});

app.put('/api/analytics/goals', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const goals = await analyticsService.updateGoals(userId, req.body);
    res.json(goals);
  } catch (error) {
    next(error);
  }
});

app.get('/api/resumes', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const items = await resumeService.listResumes(userId);
    res.json(items);
  } catch (error) {
    next(error);
  }
});

app.post('/api/resumes', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const created = await resumeService.createResume(userId, req.body);
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

app.get('/api/resumes/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const item = await resumeService.getResume(userId, String(req.params.id));
    res.json(item);
  } catch (error) {
    next(error);
  }
});

app.put('/api/resumes/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const updated = await resumeService.updateResume(userId, String(req.params.id), req.body);
    res.json(updated);
  } catch (error) {
    next(error);
  }
});


app.delete('/api/resumes/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    await resumeService.deleteResume(userId, String(req.params.id));
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.post('/api/resumes/tailor', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const result = await resumeService.tailorResume(userId, req.body);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.get('/api/companies/:name', auth, async (req, res, next) => {
  try {
    const profile = await companyService.getCompany(String(req.params.name));
    res.json(profile);
  } catch (error) {
    next(error);
  }
});

app.post('/api/companies/:name/reviews', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const review = await companyService.addReview(userId, String(req.params.name), req.body);
    res.status(201).json(review);
  } catch (error) {
    next(error);
  }
});

app.get('/api/companies/:name/salaries', auth, async (req, res, next) => {
  try {
    const salaries = await companyService.getSalaryBenchmarks(String(req.params.name));
    res.json(salaries);
  } catch (error) {
    next(error);
  }
});

app.post('/api/companies/:name/salaries', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const result = await companyService.addSalaryContribution(userId, String(req.params.name), {
      role: String(body.role ?? ''),
      level: String(body.level ?? ''),
      amount: Number(body.amount),
      currency: body.currency === 'USD' ? 'USD' : 'VND',
      isAnonymous: body.isAnonymous !== false
    });

    if (result.duplicate) {
      throw new Problem(409, 'Bạn đã gửi mức lương cho vị trí và cấp bậc này.', 'duplicate');
    }

    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

app.get('/api/companies/:name/salaries/contributions', auth, async (req, res, next) => {
  try {
    const rows = await companyService.listSalaryContributions(String(req.params.name));
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

app.post('/api/companies/:name/enrich', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const name = String(req.params.name);
    const profile = await companyService.getCompany(name);
    const website = (req.body && typeof req.body.website === 'string') ? req.body.website : profile.website;

    const steps: Array<{ step: string; ok: boolean; written: string[]; note?: string }> = [];
    const written: string[] = [];

    const extraction = await companyEnrichmentService.extractFromWebsite(website);
    if (extraction.source) {
      const persisted = await companyEnrichmentService.persistGrounded(name, extraction);
      written.push(...persisted.written);
      steps.push({
        step: 'llm_grounded',
        ok: true,
        written: persisted.written,
        note: extraction.fetchedUrl || undefined
      });
    } else {
      steps.push({ step: 'llm_grounded', ok: false, written: [], note: extraction.error || 'no_source' });
    }

    const wikidata = await companyEnrichmentService.enrichFromWikidata(name, website || null);
    written.push(...wikidata.written);
    steps.push({
      step: 'wikidata',
      ok: wikidata.qid !== null,
      written: wikidata.written,
      note: wikidata.qid || 'no_confident_match'
    });

    const refreshed = await companyService.getCompany(name);
    const allFailed = steps.every(entry => !entry.ok);

    res.status(allFailed ? 207 : 200).json({
      userId,
      error: allFailed ? (extraction.error || 'no_source_found') : null,
      fetchedUrl: extraction.fetchedUrl,
      written,
      skipped: [],
      rejected: extraction.rejected,
      steps,
      profile: refreshed
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/applications/:id/follow-ups', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const summary = await followUpService.getFollowUpsForApplication(userId, String(req.params.id));
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

app.post('/api/applications/:id/follow-ups/generate', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const draft = await followUpService.generateDraft(userId, String(req.params.id), req.body || {});
    res.json(draft);
  } catch (error) {
    next(error);
  }
});

app.post('/api/applications/:id/follow-ups/logs', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const log = await followUpService.createLog(userId, String(req.params.id), req.body);
    res.status(201).json(log);
  } catch (error) {
    next(error);
  }
});

app.get('/api/follow-ups/due', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const dueList = await followUpService.getDueFollowUps(userId);
    res.json(dueList);
  } catch (error) {
    next(error);
  }
});

app.get('/api/follow-ups/attention', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const timeZone = (process.env.REMINDER_TIMEZONE || 'Asia/Ho_Chi_Minh').trim();
    const summary = await followUpService.listAttention(userId, timeZone);
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

app.get('/api/applications/:id/follow-up-events', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const events = await followUpService.listEvents(userId, String(req.params.id));
    res.json(events);
  } catch (error) {
    next(error);
  }
});

app.post('/api/applications/:id/follow-up-events', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const validation = validateFollowUpEventInput(req.body);
    if (!validation.ok) {
      throw new Problem(422, validation.message, 'invalid_request', validation.errors);
    }
    const event = await followUpService.recordEvent(userId, String(req.params.id), validation.data);
    res.status(201).json(event);
  } catch (error) {
    next(error);
  }
});

app.get('/api/contacts', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const { query, company, type, strength } = req.query as Record<string, string | undefined>;
    const list = await contactService.listContacts(userId, { query, company, type, strength });
    res.json(list);
  } catch (error) {
    next(error);
  }
});

app.get('/api/contacts/reconnect-due', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const dueList = await contactService.getReconnectDueContacts(userId);
    res.json(dueList);
  } catch (error) {
    next(error);
  }
});

app.get('/api/contacts/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const found = await contactService.getContact(userId, String(req.params.id));
    if (!found) {
      throw new Problem(404, 'Không tìm thấy người liên hệ này.', 'not_found');
    }
    res.json(found);
  } catch (error) {
    next(error);
  }
});

app.post('/api/contacts', auth, async (req, res, next) => {
  try {
    const val = validateContactInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const created = await contactService.createContact(userId, val.data);
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

app.patch('/api/contacts/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const val = validateContactInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const updated = await contactService.updateContact(userId, String(req.params.id), val.data);
    if (!updated) {
      throw new Problem(404, 'Không tìm thấy người liên hệ cần cập nhật.', 'not_found');
    }
    res.json(updated);
  } catch (error) {
    next(error);
  }
});


app.delete('/api/contacts/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const deleted = await contactService.deleteContact(userId, String(req.params.id));
    if (!deleted) {
      throw new Problem(404, 'Không tìm thấy người liên hệ cần xóa.', 'not_found');
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.post('/api/contacts/:id/interactions', auth, async (req, res, next) => {
  try {
    const val = validateInteractionInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const created = await contactService.createInteraction(userId, String(req.params.id), val.data);
    if (!created) {
      throw new Problem(404, 'Không tìm thấy người liên hệ để ghi nhật ký.', 'not_found');
    }
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/extension/pair', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const b = (req.body && typeof req.body === 'object') ? req.body as Record<string, unknown> : {};
    const client = str(b.client || 'PageWeave Extension', 64, 'client', false);
    const plainToken = `jt_sec_${randomUUID().replace(/-/g, '')}`;
    const tokenHash = createHash('sha256').update(plainToken).digest('hex');
    const id = randomUUID();

    const scopes = ['extension:capture', 'datasets:write', 'jobtrack:apply', 'ai:pro'];

    await pool.query(
      "INSERT INTO ai_grants(id, user_id, client, token_hash, scopes, expires_at) VALUES($1, $2, $3, $4, $5, CURRENT_TIMESTAMP + interval '90 days')",
      [id, userId, client, tokenHash, scopes]
    );

    res.status(201).json({
      id,
      client,
      token: plainToken,
      scopes,
      expiresIn: '90 days'
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/auth/extension/status', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const proStatus = await aiProService.getProStatus(userId);
    const scopes = (req as SessionRequest).scopes || [];
    res.json({
      valid: true,
      userId,
      tier: proStatus.tier,
      isPro: proStatus.isPro,
      expiresAt: proStatus.expiresAt,
      scopes,
      serverTime: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/datasets', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const datasets = await datasetService.listDatasets(userId);
    res.json(datasets);
  } catch (error) {
    next(error);
  }
});

app.post('/api/datasets', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const b = bodyObject(req.body);
    const name = str(b.name, 200, 'name', true);
    const description = typeof b.description === 'string' ? b.description.trim() : null;
    const allowedCategories: DatasetCategory[] = ['product_research', 'research_notes', 'company_list', 'jobtrack', 'custom'];
    const rawCat = typeof b.category === 'string' ? b.category : 'custom';
    const category: DatasetCategory = allowedCategories.includes(rawCat as DatasetCategory) ? (rawCat as DatasetCategory) : 'custom';
    const columns = Array.isArray(b.columns) ? b.columns : [];

    const dataset = await datasetService.createDataset(userId, {
      name,
      description,
      category,
      columns
    });
    res.status(201).json(dataset);
  } catch (error) {
    next(error);
  }
});

app.get('/api/datasets/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const dataset = await datasetService.getDataset(id, userId);
    if (!dataset) {
      return res.status(404).json({ code: 'not_found', message: 'Không tìm thấy bộ dữ liệu.' });
    }
    res.json(dataset);
  } catch (error) {
    next(error);
  }
});

app.patch('/api/datasets/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const b = bodyObject(req.body);
    const updated = await datasetService.updateDataset(id, userId, {
      name: typeof b.name === 'string' ? b.name : undefined,
      description: typeof b.description === 'string' ? b.description : undefined,
      columns: Array.isArray(b.columns) ? b.columns : undefined
    });
    if (!updated) {
      return res.status(404).json({ code: 'not_found', message: 'Không tìm thấy bộ dữ liệu.' });
    }
    res.json(updated);
  } catch (error) {
    next(error);
  }
});


app.delete('/api/datasets/:id', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const deleted = await datasetService.deleteDataset(id, userId);
    if (!deleted) {
      return res.status(404).json({ code: 'not_found', message: 'Không tìm thấy bộ dữ liệu.' });
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get('/api/datasets/:id/records', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const limit = Math.min(Math.max(parseInt(String(req.query.limit || '100'), 10), 1), 500);
    const offset = Math.max(parseInt(String(req.query.offset || '0'), 10), 0);
    const result = await datasetService.listRecords(id, userId, limit, offset);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.post('/api/datasets/:id/records', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const b = bodyObject(req.body);
    const records = Array.isArray(b.records) ? b.records : b.record ? [b.record] : [];
    if (records.length === 0) {
      throw new Problem(422, 'Vui lòng cung cấp danh sách bản ghi cần lưu.', 'invalid_request');
    }
    const dedup = b.dedup !== false;
    const result = await datasetService.addRecords(id, userId, records, dedup);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

app.get('/api/datasets/:id/export', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const id = String(req.params.id);
    const { filename, content } = await datasetService.exportDatasetAsCsv(id, userId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    res.send(content);
  } catch (error) {
    next(error);
  }
});

app.get('/api/usage/summary', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const summary = await datasetService.getUsageSummary(userId);
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

app.post('/api/ai/transform', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const b = bodyObject(req.body);
    const mode = str(b.mode || 'normalize', 32, 'mode', true);
    const input = typeof b.input === 'string' ? b.input : JSON.stringify(b.input || '');

    let output: unknown;
    if (mode === 'currency') {
      output = parseVietnameseCurrency(input);
    } else if (mode === 'summarize') {
      const sentences = input.replace(/\s+/g, ' ').split(/[.!?]\s+/).filter(s => s.trim().length > 15);
      const summary = sentences.slice(0, 3).join('. ') + (sentences.length > 3 ? '.' : '');
      output = {
        summary: summary || input.slice(0, 300),
        keyPoints: sentences.slice(0, 4),
        wordCount: input.split(/\s+/).length
      };
    } else {
      output = {
        text: input.trim().normalize('NFKC'),
        currency: parseVietnameseCurrency(input)
      };
    }

    await datasetService.logUsage(userId, 'ai_transform', 1, { mode });
    res.json({ mode, result: output });
  } catch (error) {
    next(error);
  }
});

app.post('/api/ai/pro/ats-match', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const b = bodyObject(req.body);
    const company = typeof b.company === 'string' ? b.company.trim() : '';
    const position = typeof b.position === 'string' ? b.position.trim() : '';
    const notes = typeof b.notes === 'string' ? b.notes.trim() : '';
    if (!position) {
      throw new Problem(422, 'Vui lòng cung cấp vị trí ứng tuyển.', 'invalid_request');
    }

    const profile = await candidateProfileService.getProfile(userId);
    const result = await aiProService.analyzeAtsMatch({ company, position, notes }, profile);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.post('/api/ai/pro/cover-letter', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const b = bodyObject(req.body);
    const company = typeof b.company === 'string' ? b.company.trim() : '';
    const position = typeof b.position === 'string' ? b.position.trim() : '';
    const notes = typeof b.notes === 'string' ? b.notes.trim() : '';
    const language = b.language === 'en' ? 'en' : 'vi';
    if (!position) {
      throw new Problem(422, 'Vui lòng cung cấp vị trí ứng tuyển.', 'invalid_request');
    }

    const profile = await candidateProfileService.getProfile(userId);
    const result = await aiProService.generateCoverLetter({ company, position, notes }, profile, { language });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.post('/api/ai/pro/interview-prep', auth, async (req, res, next) => {
  try {
    const userId = (req as SessionRequest).userId;
    const val = validateInterviewPrepInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const profile = await candidateProfileService.getProfile(userId);
    const result = await aiProService.generateInterviewPrep(val.data, profile);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.post('/api/ai/pro/interview-evaluate', auth, async (req, res, next) => {
  try {
    const val = validateInterviewEvaluateInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const result = await aiProService.evaluateInterviewAnswer(val.data);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.post('/api/ai/pro/offer-evaluate', auth, async (req, res, next) => {
  try {
    const val = validateOfferEvaluationInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const result = await aiProService.evaluateOffer(userId, val.data);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.post('/api/ai/pro/offer-compare', auth, async (req, res, next) => {
  try {
    const val = validateOfferComparisonInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const result = await aiProService.compareOfferList(userId, val.data);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.post('/api/ai/pro/counter-offer', auth, async (req, res, next) => {
  try {
    const val = validateCounterOfferInput(req.body);
    if (!val.ok) {
      throw new Problem(422, val.message, 'invalid_request', val.errors);
    }
    const userId = (req as SessionRequest).userId;
    const result = await aiProService.generateCounterOffer(userId, val.data);
    res.json(result);
  } catch (error) {
    next(error);
  }
});



app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
  const reqId = (req as unknown as { requestId?: string }).requestId || randomUUID();
  res.set('X-Request-Id', reqId);

  if (error instanceof Problem) {
    const resp: StructuredErrorDTO = {
      code: error.code,
      message: error.message,
      requestId: reqId
    };
    if (error.fields) resp.fields = error.fields;
    if (error.existing) resp.existing = error.existing as StructuredErrorDTO['existing'];
    return res.status(error.status).json(resp);
  }

  if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
    return res.status(400).json({
      code: 'malformed_json',
      message: 'Dữ liệu JSON không hợp lệ.',
      requestId: reqId
    });
  }

  if ((error as unknown as { type?: string; status?: number }).type === 'entity.too.large' || (error as unknown as { status?: number }).status === 413) {
    return res.status(413).json({
      code: 'payload_too_large',
      message: 'Nội dung yêu cầu vượt quá dung lượng cho phép.',
      requestId: reqId
    });
  }

  const code = (error as { code?: string })?.code;
  if (code === '23505') {
    return res.status(409).json({
      code: 'duplicate',
      message: 'Tin tuyển dụng này đã có hồ sơ đang hoạt động.',
      requestId: reqId
    });
  }

  if (code === '23514' || code === '22P02' || code === '22007') {
    return res.status(422).json({
      code: 'invalid_request',
      message: 'Dữ liệu chưa hợp lệ. Kiểm tra lại trước khi lưu.',
      requestId: reqId
    });
  }

  console.error('API error', { name: (error as Error)?.name, code, reqId });
  return res.status(500).json({
    code: 'server_error',
    message: 'Máy chủ gặp lỗi. Thử lại sau.',
    requestId: reqId
  });
});

const port = Number(process.env.PORT || 64366);
const host = process.env.HOST || process.env.BIND_ADDRESS || '0.0.0.0';

export async function gracefulShutdown(server?: Server, timeoutMs = 10000): Promise<void> {
  isShuttingDown = true;
  if (server) {
    await new Promise<void>(resolve => {
      server.close(() => resolve());
    });
  }
  if (activeRequests > 0) {
    await Promise.race([
      new Promise<void>(resolve => {
        drainResolve = resolve;
      }),
      new Promise<void>(resolve => setTimeout(resolve, timeoutMs))
    ]);
  }
  await pool.end();
}

export function startServer(p = port, h = host): Promise<Server> {
  return new Promise(resolve => {
    const s = app.listen(p, h, () => {
      resolve(s);
    });
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const server = app.listen(port, host, () => {
    console.info(`JobTrack API listening on ${host}:${port}`);
  });
  const handleSignal = (sig: string) => {
    console.info(`Received ${sig}. Starting graceful shutdown...`);
    gracefulShutdown(server)
      .then(() => {
        console.info('Server shutdown cleanly.');
        process.exit(0);
      })
      .catch(err => {
        console.error('Error during shutdown:', err);
        process.exit(1);
      });
  };
  process.on('SIGTERM', () => handleSignal('SIGTERM'));
  process.on('SIGINT', () => handleSignal('SIGINT'));
}

export { app, pool, cookieSecure };
