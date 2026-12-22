import crypto from 'node:crypto';
import path from 'node:path';
import readline from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { env } from '../server/src/config/env.js';
import {
  connectDatabase,
  disconnectDatabase,
  sanitizeMongoError,
} from '../server/src/config/database.js';
import {
  COMMUNITY_CATEGORIES,
  Discussion,
  User,
} from '../server/src/models/index.js';

export const EXPECTED_DB_NAME = 'community_forum';
export const SEED_VERSION = 'v1';

const SEED_MARKER_PREFIX = `community-forum:seed:discussion:${SEED_VERSION}:`;

/**
 * Generates a deterministic, valid 24-hex MongoDB ObjectId string from a seed key.
 * This avoids relying on discussion titles or adding non-schema fields.
 */
export function getDeterministicSeedId(seedKey) {
  return crypto
    .createHash('sha256')
    .update(`${SEED_MARKER_PREFIX}${seedKey}`)
    .digest('hex')
    .slice(0, 24);
}

const RAW_SEED_DISCUSSIONS = [
  // Architecture (5)
  {
    key: 'arch-modular-monolith-boundaries',
    category: 'Architecture',
    title: 'Defining clean module boundaries in a MERN modular monolith',
    content:
      'When starting a full-stack community platform, separating routes, controllers, services, validators, and models keeps complexity manageable without premature microservices overhead. How do you enforce that controllers stay thin and business rules live strictly inside service modules as the codebase grows?',
    tags: ['architecture', 'monolith', 'nodejs', 'best-practices'],
    daysAgo: 1,
    likeCount: 54,
    commentCount: 14,
  },
  {
    key: 'arch-api-versioning-strategy',
    category: 'Architecture',
    title: 'URL path versioning versus header versioning for REST APIs',
    content:
      'We mounted our REST endpoints under /api/v1 with a backward-compatible /api/health alias. For evolving discussion and real-time chat contracts over time, do you prefer explicit URL prefix versioning or custom accept headers? Sharing trade-offs around caching, Postman testing, and client migrations.',
    tags: ['api', 'rest', 'versioning', 'architecture'],
    daysAgo: 8,
    likeCount: 38,
    commentCount: 9,
  },
  {
    key: 'arch-error-envelope-conventions',
    category: 'Architecture',
    title: 'Standardizing error response envelopes across Express and React',
    content:
      'Consistent JSON envelopes like { success: false, error: { code, message, details } } simplify frontend error mapping dramatically. Our centralized error handler also hides stack traces and validation schema details in production. What error codes have been most helpful in your React UI?',
    tags: ['errors', 'express', 'react', 'contracts'],
    daysAgo: 16,
    likeCount: 41,
    commentCount: 7,
  },
  {
    key: 'arch-env-validation-startup',
    category: 'Architecture',
    title: 'Fail-fast environment validation with Zod on server startup',
    content:
      'Validating environment variables with Zod before opening HTTP ports prevents subtle runtime failures caused by typos in PORT, CLIENT_URL, or database settings. We also separate required production variables from optional local SMTP settings. How do you structure env validation across dev, test, and production?',
    tags: ['zod', 'config', 'devops', 'startup'],
    daysAgo: 29,
    likeCount: 27,
    commentCount: 5,
  },
  {
    key: 'arch-graceful-shutdown-lifecycle',
    category: 'Architecture',
    title: 'Coordinating graceful shutdown for HTTP servers and Mongoose',
    content:
      'Handling SIGTERM and SIGINT cleanly means stopping new HTTP connections, guarding against duplicate signals, and closing the Mongoose connection before exiting. Let us compare shutdown timeout strategies for containerized deployments and local nodemon restarts.',
    tags: ['shutdown', 'lifecycle', 'mongoose', 'reliability'],
    daysAgo: 44,
    likeCount: 33,
    commentCount: 6,
  },

  // Frontend (5)
  {
    key: 'fe-react-strictmode-effects',
    category: 'Frontend',
    title: 'Handling React StrictMode double-effects for single-use token flows',
    content:
      'In development, React StrictMode intentionally mounts, cleans up, and remounts components. That caught a real bug on our email-change verification page where a single-use token was posted twice. Sharing a Promise-deduplication utility solved it cleanly without weakening backend single-use validation.',
    tags: ['react', 'strictmode', 'hooks', 'debugging'],
    daysAgo: 2,
    likeCount: 72,
    commentCount: 19,
  },
  {
    key: 'fe-tailwind-v4-design-tokens',
    category: 'Frontend',
    title: 'Structuring Flat Design 2.0 tokens with Tailwind CSS v4',
    content:
      'We defined our palette, surface shadows, Bento Grid helpers, and focus-visible rules inside src/index.css using Tailwind v4 theme tokens. Keeping primary colors, borders, and spacing consistent across cards and modals makes the entire community UI feel cohesive.',
    tags: ['tailwind', 'css', 'design-system', 'ui'],
    daysAgo: 10,
    likeCount: 49,
    commentCount: 11,
  },
  {
    key: 'fe-abortcontroller-search-debounce',
    category: 'Frontend',
    title: 'Preventing stale search responses with AbortController and debouncing',
    content:
      'When users type quickly into a discussion search box, older slow HTTP responses can overwrite newer results. Combining a 300ms debounce timer with AbortController and a monotonic request sequence counter keeps the forum feed accurate and responsive.',
    tags: ['react', 'axios', 'search', 'performance'],
    daysAgo: 19,
    likeCount: 45,
    commentCount: 8,
  },
  {
    key: 'fe-accessible-modals-keyboard',
    category: 'Frontend',
    title: 'Building accessible confirmation modals with Escape and ARIA labels',
    content:
      'Destructive actions like deleting a discussion or deactivating an account need clear confirmation dialogs. Using role="dialog", aria-modal="true", aria-labelledby, backdrop click handling, and Escape key listeners improves both keyboard navigation and screen reader usability.',
    tags: ['accessibility', 'aria', 'modals', 'frontend'],
    daysAgo: 31,
    likeCount: 31,
    commentCount: 4,
  },
  {
    key: 'fe-route-guards-session-restore',
    category: 'Frontend',
    title: 'Avoiding unnecessary 401 refresh calls on unauthenticated auth pages',
    content:
      'Previously, opening /register while logged out triggered /auth/me returning 401 followed by a pointless /auth/refresh returning 403 CSRF errors. Checking for the readable session CSRF cookie before attempting refresh keeps unauthenticated loads completely clean in DevTools.',
    tags: ['routing', 'auth', 'axios', 'csrf'],
    daysAgo: 46,
    likeCount: 63,
    commentCount: 15,
  },

  // Backend (5)
  {
    key: 'be-zod-partial-patch-transforms',
    category: 'Backend',
    title: 'Watch out for Zod optional transforms on partial PATCH payloads',
    content:
      'During discussion CRUD testing we noticed chaining .transform() after .optional() runs even when a field is omitted, coercing undefined into null and accidentally clearing an existing community reference. Checking explicitly for undefined prevents silent data loss on partial updates.',
    tags: ['zod', 'express', 'validation', 'patch'],
    daysAgo: 3,
    likeCount: 66,
    commentCount: 16,
  },
  {
    key: 'be-atomic-soft-delete-races',
    category: 'Backend',
    title: 'Using atomic findOneAndUpdate to prevent soft-delete race conditions',
    content:
      'A classic bug with findOne followed by save is allowing a concurrent update to overwrite a document that was just soft-deleted. Moving the write into findOneAndUpdate with isDeleted: false (and author scope for regular users) guarantees atomic consistency.',
    tags: ['mongodb', 'concurrency', 'express', 'backend'],
    daysAgo: 12,
    likeCount: 51,
    commentCount: 12,
  },
  {
    key: 'be-node-test-runner-isolation',
    category: 'Backend',
    title: 'Writing fast isolated backend tests with Node built-in test runner',
    content:
      'Node 22 ships node:test and node:assert/strict out of the box, letting us test Zod schemas, middleware, controllers, and service logic in milliseconds with zero extra test framework dependencies. Remember to isolate tests from local .env SMTP settings using try/finally cleanup.',
    tags: ['testing', 'nodejs', 'unit-tests', 'backend'],
    daysAgo: 21,
    likeCount: 39,
    commentCount: 10,
  },
  {
    key: 'be-rate-limiting-trust-proxy',
    category: 'Backend',
    title: 'Configuring express-rate-limit safely with explicit TRUST_PROXY hops',
    content:
      'Hardcoding trust proxy to 1 in production breaks client IP accuracy if your deployment topology differs. Exposing TRUST_PROXY via Zod-validated environment config ("false" or a positive integer) ensures rate limiting uses the real client IP without blindly trusting spoofed headers.',
    tags: ['rate-limit', 'express', 'proxy', 'security'],
    daysAgo: 34,
    likeCount: 29,
    commentCount: 6,
  },
  {
    key: 'be-body-size-limits-json',
    category: 'Backend',
    title: 'Setting sensible JSON payload limits and handling malformed bodies',
    content:
      'Limiting request bodies to 100kb with express.json protects the server from oversized payload memory pressure. Pairing that limit with centralized handling for SyntaxError (400 INVALID_JSON) and entity.too.large (413 PAYLOAD_TOO_LARGE) produces predictable API responses.',
    tags: ['express', 'json', 'http', 'performance'],
    daysAgo: 49,
    likeCount: 22,
    commentCount: 3,
  },

  // Real-Time (5)
  {
    key: 'rt-socketio-room-authorization',
    category: 'Real-Time',
    title: 'Designing authorized Socket.IO rooms for private chat conversations',
    content:
      'Before joining a user socket to a conversation room, the server must verify JWT session validity and confirm the user is actually a participant in that conversation. What strategies do you use to re-validate sockets when a user logs out or revokes all sessions?',
    tags: ['socketio', 'websockets', 'chat', 'authorization'],
    daysAgo: 4,
    likeCount: 84,
    commentCount: 24,
  },
  {
    key: 'rt-presence-heartbeat-tracking',
    category: 'Real-Time',
    title: 'Managing multi-tab online presence without flickering offline status',
    content:
      'When a user opens the forum in two browser tabs and closes one, marking them offline immediately creates confusing presence flicker. Tracking a set of active socket IDs per user ID ensures a member only flips offline when their last active connection closes.',
    tags: ['presence', 'socketio', 'realtime', 'state'],
    daysAgo: 13,
    likeCount: 58,
    commentCount: 13,
  },
  {
    key: 'rt-message-delivery-acknowledgments',
    category: 'Real-Time',
    title: 'Using Socket.IO acknowledgments for reliable message delivery feedback',
    content:
      'Persisting a chat message to MongoDB before broadcasting it to room members prevents phantom messages on server errors. Returning an acknowledgment callback with the saved message ID and timestamp lets the sender transition cleanly from pending to delivered.',
    tags: ['socketio', 'messaging', 'reliability', 'realtime'],
    daysAgo: 23,
    likeCount: 47,
    commentCount: 9,
  },
  {
    key: 'rt-typing-indicators-throttling',
    category: 'Real-Time',
    title: 'Throttling typing indicators to reduce unnecessary WebSocket traffic',
    content:
      'Emitting a typing event on every keystroke creates excessive traffic in busy channels. Debouncing stop-typing events and throttling start-typing emissions keeps the UX snappy while keeping socket event volume minimal.',
    tags: ['socketio', 'typing', 'throttling', 'ux'],
    daysAgo: 36,
    likeCount: 35,
    commentCount: 5,
  },
  {
    key: 'rt-reconnection-missed-messages',
    category: 'Real-Time',
    title: 'Catching up on missed messages after temporary network disconnects',
    content:
      'Even with automatic Socket.IO reconnection, mobile users switching networks miss live events. Fetching messages newer than the last seen timestamp from the REST API on reconnect guarantees no private chat messages are silently lost.',
    tags: ['websockets', 'reconnection', 'sync', 'chat'],
    daysAgo: 51,
    likeCount: 43,
    commentCount: 7,
  },

  // Database (5)
  {
    key: 'db-mongodb-text-index-search',
    category: 'Database',
    title: 'Using MongoDB text indexes for keyword search in discussion feeds',
    content:
      'Instead of building unescaped regex queries that risk slow collection scans or ReDoS, our Discussion model defines a compound text index across title, content, and tags. Let us discuss relevance scoring, stop words, and when substring search alternatives are worth considering.',
    tags: ['mongodb', 'indexing', 'search', 'mongoose'],
    daysAgo: 5,
    likeCount: 77,
    commentCount: 18,
  },
  {
    key: 'db-compound-index-sort-order',
    category: 'Database',
    title: 'Aligning compound indexes with category filters and createdAt sorting',
    content:
      'The equality-sort-range rule helps MongoDB satisfy both a category filter and newest-first sorting from a single index scan. Our indexes on { community: 1, createdAt: -1 } and { category: 1, createdAt: -1 } directly match our primary listing queries.',
    tags: ['mongodb', 'indexes', 'pagination', 'performance'],
    daysAgo: 14,
    likeCount: 61,
    commentCount: 11,
  },
  {
    key: 'db-mongoose-transactions-consistency',
    category: 'Database',
    title: 'Keeping password reset and account deletion atomic with transactions',
    content:
      'Multi-document operations such as consuming a reset token, updating passwordHash, invalidating other tokens, and revoking all active sessions must succeed or fail together. MongoDB Atlas replica sets support multi-document transactions cleanly via Mongoose startSession().',
    tags: ['mongoose', 'transactions', 'mongodb', 'integrity'],
    daysAgo: 25,
    likeCount: 55,
    commentCount: 10,
  },
  {
    key: 'db-ttl-indexes-sessions-tokens',
    category: 'Database',
    title: 'Automatically expiring stale sessions and auth tokens with TTL indexes',
    content:
      'MongoDB TTL indexes on expiresAt remove expired Session and AuthToken documents automatically in the background without cron jobs. Always combine TTL indexes with explicit expiresAt > now query filters because background sweeps run periodically, not instantaneously.',
    tags: ['mongodb', 'ttl', 'sessions', 'tokens'],
    daysAgo: 38,
    likeCount: 36,
    commentCount: 6,
  },
  {
    key: 'db-atlas-least-privilege-users',
    category: 'Database',
    title: 'Applying least-privilege database users and IP rules in MongoDB Atlas',
    content:
      'Scoping your application database user to readWrite on just the community_forum database and restricting Network Access to your development IP limits blast radius dramatically. Never commit MONGODB_URI or credentials—keep them strictly in gitignored server/.env.',
    tags: ['atlas', 'mongodb', 'security', 'credentials'],
    daysAgo: 53,
    likeCount: 44,
    commentCount: 8,
  },

  // Security (5)
  {
    key: 'sec-httponly-cookies-vs-localstorage',
    category: 'Security',
    title: 'Why HttpOnly cookies beat localStorage for JWT session transport',
    content:
      'Storing access or refresh tokens in localStorage makes them directly readable by any injected script during an XSS incident. Transporting JWTs in HttpOnly cookies paired with SameSite, Secure in production, and a double-submit CSRF token significantly reduces exposure.',
    tags: ['jwt', 'cookies', 'xss', 'security'],
    daysAgo: 6,
    likeCount: 89,
    commentCount: 22,
  },
  {
    key: 'sec-refresh-token-reuse-detection',
    category: 'Security',
    title: 'Detecting refresh-token reuse with token families and atomic rotation',
    content:
      'Each refresh rotates the stored SHA-256 token hash atomically within the session familyId. If an attacker or stale client replays a previously rotated token, the server detects the mismatch and revokes the entire token family immediately.',
    tags: ['oauth', 'jwt', 'sessions', 'security'],
    daysAgo: 15,
    likeCount: 69,
    commentCount: 17,
  },
  {
    key: 'sec-prevent-account-enumeration',
    category: 'Security',
    title: 'Preventing email enumeration in forgot-password and resend endpoints',
    content:
      'Returning different status codes or wording when an email does not exist—or when SMTP fails—leaks whether an account is registered. Keeping public responses identical across unknown emails, delivery failures, and successful dispatches closes that side channel.',
    tags: ['auth', 'smtp', 'enumeration', 'security'],
    daysAgo: 27,
    likeCount: 52,
    commentCount: 9,
  },
  {
    key: 'sec-public-private-user-serializers',
    category: 'Security',
    title: 'Separating public and private user serializers to stop data leaks',
    content:
      'Discussions, comments, and community rosters only need public profile fields like fullName, username, role, and avatarUrl. Splitting sanitizePublicUser from sanitizePrivateUser ensures email, pendingEmail, and account-status fields never leak into public API responses.',
    tags: ['privacy', 'serialization', 'api', 'security'],
    daysAgo: 40,
    likeCount: 48,
    commentCount: 7,
  },
  {
    key: 'sec-timing-safe-csrf-comparison',
    category: 'Security',
    title: 'Using crypto.timingSafeEqual correctly in double-submit CSRF middleware',
    content:
      'Calling timingSafeEqual on buffers of different lengths throws a RangeError. Checking that both the cookie and header exist and have identical byte lengths before comparing guarantees safe 403 rejections without unhandled exceptions.',
    tags: ['csrf', 'crypto', 'middleware', 'security'],
    daysAgo: 55,
    likeCount: 34,
    commentCount: 5,
  },

  // General (5)
  {
    key: 'gen-portfolio-documentation-workflow',
    category: 'General',
    title: 'Maintaining living technical documentation throughout all 12 phases',
    content:
      'Keeping architecture notes, API endpoint tables, security audits, and execution logs updated alongside every phase turns a portfolio project into a genuine engineering reference. Which docs do you find most valuable when revisiting an older codebase?',
    tags: ['documentation', 'workflow', 'portfolio', 'general'],
    daysAgo: 7,
    likeCount: 46,
    commentCount: 12,
  },
  {
    key: 'gen-conventional-commit-habits',
    category: 'General',
    title: 'Keeping Git history readable with scoped conventional commits',
    content:
      'Using prefixes like feat(discussions), fix(auth), test(frontend), and docs(seed) makes it effortless to scan what changed in each phase and isolate regressions quickly. Share your favorite commit hygiene tips for solo and team projects.',
    tags: ['git', 'commits', 'workflow', 'general'],
    daysAgo: 17,
    likeCount: 40,
    commentCount: 8,
  },
  {
    key: 'gen-seed-scripts-safe-idempotency',
    category: 'General',
    title: 'Tips for writing non-destructive, idempotent seed scripts for dev teams',
    content:
      'A good seed script should refuse to run in production, verify the exact target database name, support --dry-run previews, and skip already-seeded records without deleting manually created test data. Deterministic ObjectIds make idempotency simple without polluting schemas.',
    tags: ['seeding', 'mongodb', 'dx', 'general'],
    daysAgo: 28,
    likeCount: 53,
    commentCount: 11,
  },
  {
    key: 'gen-pagination-ux-tradeoffs',
    category: 'General',
    title: 'Comparing numbered pagination versus load-more buttons in forums',
    content:
      'Numbered Previous/Next pagination makes it easy to bookmark specific pages and inspect total result counts, while load-more buttons feel smooth on mobile feeds. For technical discussion boards, which navigation style do you prefer and why?',
    tags: ['ux', 'pagination', 'forum', 'general'],
    daysAgo: 42,
    likeCount: 28,
    commentCount: 14,
  },
  {
    key: 'gen-upcoming-comments-roadmap',
    category: 'General',
    title: 'What features would you prioritize next in nested comment threads?',
    content:
      'With authentication and discussion CRUD in place, Phase 7 will introduce backend-persisted comments, nested replies, and reactions. Should we focus on clean one-level reply threading first or deeper nested discussions with collapse toggles?',
    tags: ['roadmap', 'comments', 'community', 'general'],
    daysAgo: 58,
    likeCount: 62,
    commentCount: 21,
  },
];

export function buildSeedDiscussions({ authorId, now = new Date() } = {}) {
  const baseMs = now.getTime();
  return RAW_SEED_DISCUSSIONS.map((item) => {
    const createdAt = new Date(baseMs - item.daysAgo * 24 * 60 * 60 * 1000);
    return {
      _id: getDeterministicSeedId(item.key),
      seedKey: item.key,
      title: item.title,
      content: item.content,
      author: authorId,
      community: null,
      category: item.category,
      tags: item.tags,
      likes: [],
      likeCount: item.likeCount,
      commentCount: item.commentCount,
      isDeleted: false,
      editedAt: null,
      createdAt,
      updatedAt: createdAt,
    };
  });
}

export function getSeedDatasetSummary() {
  const byCategory = {};
  for (const cat of COMMUNITY_CATEGORIES) {
    byCategory[cat] = 0;
  }
  for (const item of RAW_SEED_DISCUSSIONS) {
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
  }
  return {
    total: RAW_SEED_DISCUSSIONS.length,
    byCategory,
  };
}

export function parseArgs(argv = []) {
  const options = {
    dryRun: false,
    yes: false,
    help: false,
    authorEmail: '',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--yes' || arg === '-y') {
      options.yes = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--author') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Option --author requires an email address.');
      }
      options.authorEmail = next.trim().toLowerCase();
      i += 1;
    } else if (arg.startsWith('--author=')) {
      const value = arg.slice('--author='.length).trim().toLowerCase();
      if (!value) {
        throw new Error('Option --author=<email> requires a non-empty email address.');
      }
      options.authorEmail = value;
    } else {
      throw new Error(`Unknown option: ${arg}. Use --help for usage.`);
    }
  }

  return options;
}

export function validateSeedEnvironment(config = env, runtimeNodeEnv = process.env.NODE_ENV) {
  const effectiveNodeEnv = runtimeNodeEnv || config?.nodeEnv || 'development';
  if (effectiveNodeEnv === 'production' || config?.nodeEnv === 'production') {
    throw new Error('Refusing to run discussion seed script when NODE_ENV is "production".');
  }

  const uri = config?.mongodb?.uri || '';
  if (!uri || !/^mongodb(\+srv)?:\/\//i.test(uri)) {
    throw new Error(
      'MONGODB_URI is missing or invalid. Configure a valid MongoDB URI in server/.env.'
    );
  }

  const dbName = config?.mongodb?.dbName || '';
  if (!dbName) {
    throw new Error('Target database name could not be determined from configuration.');
  }

  if (dbName !== EXPECTED_DB_NAME) {
    throw new Error(
      `Refusing to seed unexpected database "${dbName}". Expected "${EXPECTED_DB_NAME}".`
    );
  }

  return {
    nodeEnv: effectiveNodeEnv,
    dbName,
  };
}

export function validateAuthor(user) {
  if (!user || user.isDeleted) {
    throw new Error('Author account was not found or has been deleted.');
  }
  if (user.isActive === false) {
    throw new Error('Author account is deactivated and cannot author discussions.');
  }
  if (!user.emailVerified) {
    throw new Error(
      'Author account email is not verified. Verify the account before seeding discussions.'
    );
  }
  return user;
}

export async function executeSeed({
  authorEmail,
  dryRun = false,
  confirm = true,
  config = env,
  runtimeNodeEnv = process.env.NODE_ENV,
  connect = connectDatabase,
  disconnect = disconnectDatabase,
  userModel = User,
  discussionModel = Discussion,
  promptFn = null,
  logger = console,
} = {}) {
  const safeEnv = validateSeedEnvironment(config, runtimeNodeEnv);
  const summary = getSeedDatasetSummary();
  const report = {
    mode: dryRun ? 'dry-run' : 'live',
    targetDb: safeEnv.dbName,
    totalSeedDefinitions: summary.total,
    existingCount: 0,
    created: 0,
    skipped: 0,
    failed: 0,
    aborted: false,
  };

  let normalizedEmail = String(authorEmail || '').trim().toLowerCase();
  let connected = false;

  try {
    const connection = await connect({ dbName: safeEnv.dbName });
    connected = true;

    const connectedDbName = connection?.name || '';
    if (connectedDbName && connectedDbName !== EXPECTED_DB_NAME) {
      throw new Error(
        `Connected to unexpected database "${connectedDbName}". Expected "${EXPECTED_DB_NAME}". Aborting before any writes.`
      );
    }

    if (!normalizedEmail && promptFn) {
      normalizedEmail = String(await promptFn('Enter existing verified author email: '))
        .trim()
        .toLowerCase();
    }
    if (!normalizedEmail) {
      throw new Error(
        'Author email is required. Supply --author <email> or enter it interactively.'
      );
    }

    const author = validateAuthor(
      await userModel
        .findOne({ email: normalizedEmail })
        .select('_id fullName username email emailVerified isActive isDeleted role')
        .lean()
    );

    const records = buildSeedDiscussions({ authorId: author._id });
    const seedIds = records.map((r) => r._id);

    const existingDocs = await discussionModel
      .find({ _id: { $in: seedIds } })
      .select('_id')
      .lean();
    const existingIdSet = new Set(existingDocs.map((doc) => String(doc._id)));
    const missingRecords = records.filter((r) => !existingIdSet.has(String(r._id)));

    report.existingCount = existingIdSet.size;
    report.skipped = existingIdSet.size;

    logger.log('--- Discussion Seed Plan ---');
    logger.log(`Environment      : ${safeEnv.nodeEnv}`);
    logger.log(`Target database  : ${safeEnv.dbName}`);
    logger.log(`Mode             : ${report.mode.toUpperCase()}`);
    logger.log(`Author           : ${author.fullName} (@${author.username}, ${author.email})`);
    logger.log(`Seed definitions : ${records.length}`);
    logger.log(`Already present  : ${report.existingCount} (will skip)`);
    logger.log(`Missing          : ${missingRecords.length} (will ${dryRun ? 'preview' : 'create'})`);

    if (dryRun || missingRecords.length === 0) {
      if (dryRun) {
        logger.log('Dry-run complete. No documents were written.');
      } else {
        logger.log('All seed discussions already exist. Nothing to create.');
      }
      return report;
    }

    if (!confirm) {
      if (!promptFn) {
        throw new Error(
          'Explicit confirmation is required before writing. Re-run interactively or pass --yes.'
        );
      }
      const answer = String(
        await promptFn(
          `Create ${missingRecords.length} discussion(s) in "${safeEnv.dbName}"? Type SEED to confirm: `
        )
      ).trim();
      if (answer !== 'SEED') {
        report.aborted = true;
        logger.log('Seed cancelled by user. No documents were written.');
        return report;
      }
    }

    for (const record of missingRecords) {
      const { seedKey, ...documentData } = record;
      try {
        await discussionModel.create(documentData);
        report.created += 1;
      } catch (err) {
        if (err?.code === 11000) {
          report.skipped += 1;
        } else {
          report.failed += 1;
          logger.error(
            `Failed to create seed discussion "${seedKey}": ${sanitizeMongoError(err)}`
          );
        }
      }
    }

    logger.log('--- Discussion Seed Result ---');
    logger.log(`Created : ${report.created}`);
    logger.log(`Skipped : ${report.skipped}`);
    logger.log(`Failed  : ${report.failed}`);

    return report;
  } finally {
    if (connected) {
      await disconnect();
    }
  }
}

function printHelp() {
  console.log(`Usage: npm run seed:discussions -- [options]

Options:
  --author <email>   Email of an existing verified, active user (or prompted interactively)
  --dry-run          Preview seed plan against database without writing any records
  --yes, -y          Skip interactive confirmation prompt
  --help, -h         Show this help message and exit

Examples:
  npm run seed:discussions -- --dry-run --author user@example.com
  npm run seed:discussions -- --author user@example.com
  npm run seed:discussions -- --author user@example.com --yes

Safety Notes:
  - Refuses to run when NODE_ENV=production.
  - Only targets the exact "${EXPECTED_DB_NAME}" database.
  - Strictly non-destructive: never deletes or overwrites existing discussions or users.
  - Idempotent: uses deterministic SHA-256 ObjectIds to skip previously seeded records.`);
}

async function runCli() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  let rl = null;
  const isInteractive = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const promptFn = isInteractive
    ? (question) => {
        if (!rl) {
          rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
          });
        }
        return rl.question(question);
      }
    : null;

  try {
    const report = await executeSeed({
      authorEmail: options.authorEmail,
      dryRun: options.dryRun,
      confirm: options.yes,
      promptFn,
    });

    if (report.failed > 0) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error(`Seed aborted: ${sanitizeMongoError(err)}`);
    process.exitCode = 1;
  } finally {
    rl?.close();
  }
}

const isDirectExecution =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  runCli();
}
