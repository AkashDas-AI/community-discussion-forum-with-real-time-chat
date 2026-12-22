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
import { Comment, Discussion, User } from '../server/src/models/index.js';
import {
  EXPECTED_DB_NAME,
  buildSeedDiscussions,
  validateAuthor,
  validateSeedEnvironment,
} from './seed-discussions.js';

export const COMMENT_SEED_VERSION = 'v1';
export const TESTING_DISCUSSION_TITLE = 'Testing Phase 6 Discussion CRUD - Updated';

const COMMENT_SEED_PREFIX = `community-forum:seed:comment:${COMMENT_SEED_VERSION}:`;

/**
 * Generates a deterministic, valid 24-hex MongoDB ObjectId string from a seed key.
 * Zero schema changes and zero reliance on matching comment text.
 */
export function getDeterministicCommentId(seedKey) {
  return crypto
    .createHash('sha256')
    .update(`${COMMENT_SEED_PREFIX}${seedKey}`)
    .digest('hex')
    .slice(0, 24);
}

// 25 realistic top-level comments + 6 one-level replies for the Phase 6 CRUD testing discussion
const TESTING_DISCUSSION_COMMENTS = [
  { key: 'crud-c01', daysAgo: 26, content: 'Have you verified whether empty whitespace titles are trimmed before the 10-character minimum check runs?' },
  { key: 'crud-c02', daysAgo: 25, content: 'One nice improvement later would be showing a subtle saved indicator right after PATCH updates complete.' },
  { key: 'crud-c03', daysAgo: 24, content: 'I tested a similar soft-delete setup before—filtering isDeleted: false at the service layer keeps controller code clean.' },
  { key: 'crud-c04', daysAgo: 23, content: 'How does the search bar behave when someone enters punctuation or regex special characters like brackets?' },
  { key: 'crud-c05', daysAgo: 22, content: 'Pagination felt snappy once the compound index on category and createdAt matched the sort direction.' },
  { key: 'crud-c06', daysAgo: 21, content: 'Minor suggestion: keeping the edit modal open when a 403 occurs prevents users from losing their drafted text.' },
  { key: 'crud-c07', daysAgo: 20, content: 'I disagree slightly with hiding community selection completely—maybe a disabled hint explaining Phase 8 helps new testers.' },
  { key: 'crud-c08', daysAgo: 19, content: 'Reloading the detail URL right after editing is a great way to confirm the change actually hit MongoDB Atlas.' },
  { key: 'crud-c09', daysAgo: 18, content: 'Checking AbortController cancellation prevents slow page-1 responses from overwriting page-2 search results.' },
  { key: 'crud-c10', daysAgo: 17, content: 'Does the backend return 404 or 400 when someone requests a malformed non-ObjectId discussion URL?' },
  { key: 'crud-c11', daysAgo: 16, content: 'Using an explicit sort allowlist instead of forwarding query strings directly into Mongoose is definitely the safer pattern.' },
  { key: 'crud-c12', daysAgo: 15, content: 'On mobile viewports, the wrap behavior on category filter pills keeps horizontal scrolling out of the way.' },
  { key: 'crud-c13', daysAgo: 14, content: 'I really like that deleted authors gracefully fall back to a neutral Deleted User label instead of crashing.' },
  { key: 'crud-c14', daysAgo: 13, content: 'Have you tried submitting a partial PATCH payload without tags to confirm existing tags remain intact?' },
  { key: 'crud-c15', daysAgo: 12, content: 'We caught a subtle bug in another project where Zod transforms ran on omitted optional fields—good catch fixing that.' },
  { key: 'crud-c16', daysAgo: 11, content: 'Adding the Edited label next to the timestamp makes update history obvious without cluttering the card header.' },
  { key: 'crud-c17', daysAgo: 10, content: 'What happens if two browser tabs try to delete the same discussion at the exact same moment?' },
  { key: 'crud-c18', daysAgo: 9, content: 'Atomic findOneAndUpdate with isDeleted: false handles that race cleanly and guarantees only one caller gets 200.' },
  { key: 'crud-c19', daysAgo: 8, content: 'It is worth documenting the unverified-user banner behavior so manual testers know why write buttons stay disabled.' },
  { key: 'crud-c20', daysAgo: 7, content: 'The 20-comment default page size hits a nice balance between readability and initial payload size.' },
  { key: 'crud-c21', daysAgo: 6, content: 'Before calling Phase 7 complete, I want to verify Load More appends page 2 without duplicating any IDs.' },
  { key: 'crud-c22', daysAgo: 5, content: 'Could switching sort order from Oldest to Newest reset pagination back to page 1 automatically?' },
  { key: 'crud-c23', daysAgo: 4, content: 'Seeing exact 403 FORBIDDEN responses on unauthorized edits is reassuring because UI hiding alone is never enough.' },
  { key: 'crud-c24', daysAgo: 3, content: 'Keeping discussion body text formatted with whitespace-pre-line preserves paragraphs without needing a heavy rich-text editor.' },
  { key: 'crud-c25', daysAgo: 2, content: 'Overall the CRUD flow feels very cohesive—excited to see comment editing, soft deletion, and real-time chat build on top of it.' },
];

const TESTING_DISCUSSION_REPLIES = [
  { key: 'crud-r01', parentKey: 'crud-c01', daysAgo: 25, content: 'Yes, Zod runs .trim() before checking min(10), so leading and trailing spaces cannot bypass the minimum.' },
  { key: 'crud-r02', parentKey: 'crud-c04', daysAgo: 22, content: 'Because we use MongoDB $text search instead of dynamic regexes, special characters do not trigger ReDoS risks.' },
  { key: 'crud-r03', parentKey: 'crud-c10', daysAgo: 16, content: 'Malformed ObjectIds are rejected by Zod param validation with a structured 400 VALIDATION_ERROR response.' },
  { key: 'crud-r04', parentKey: 'crud-c14', daysAgo: 13, content: 'Confirmed—omitted fields stay undefined so partial PATCH requests only overwrite keys explicitly sent.' },
  { key: 'crud-r05', parentKey: 'crud-c17', daysAgo: 8, content: 'The first caller wins and soft-deletes it; the second receives 404 DISCUSSION_NOT_FOUND cleanly.' },
  { key: 'crud-r06', parentKey: 'crud-c22', daysAgo: 3, content: 'Exactly right—changing the sort dropdown resets the query to page 1 and cancels any earlier in-flight request.' },
];

// Category-tailored, conversational templates combined with discussion-specific topic references
const CATEGORY_COMMENT_SETS = {
  Architecture: [
    { intent: 'question', text: (t) => `On "${t}", where do you draw the line between shared helpers and domain-specific service functions?` },
    { intent: 'experience', text: (t) => `Keeping this boundary strict saved us hours of refactoring once multiple routes started reusing "${t}" conventions.` },
    { intent: 'tradeoff', text: (t) => `One trade-off worth noting for "${t}" is slightly more boilerplate upfront in exchange for much easier debugging later.` },
    { intent: 'recommendation', text: () => 'Documenting the contract in docs/ alongside the first implementation helps prevent architecture drift across phases.' },
    { intent: 'followup', text: () => 'Have you noticed any circular import issues as services grow, or does single-direction layering prevent them?' },
  ],
  Frontend: [
    { intent: 'experience', text: (t) => `Running into the edge case described in "${t}" in dev mode is frustrating at first, but fixing it early pays off in production.` },
    { intent: 'question', text: () => 'Did you test keyboard-only focus behavior with Tab and Escape on smaller tablet screens as well?' },
    { intent: 'recommendation', text: (t) => `For "${t}", keeping state local to the owning section avoids unnecessary re-renders across the rest of the page.` },
    { intent: 'tradeoff', text: () => 'Inline error banners are slightly noisier visually, though far clearer than toast popups that disappear too quickly.' },
    { intent: 'followup', text: () => 'Are there any subtle accessibility improvements you plan to revisit once real-time updates arrive?' },
  ],
  Backend: [
    { intent: 'question', text: (t) => `For "${t}", do you prefer returning field-level validation details in development only or a safe subset in production?` },
    { intent: 'recommendation', text: () => 'Keeping controller handlers thin and pushing all invariants into services makes unit testing significantly faster.' },
    { intent: 'experience', text: (t) => `We hit a nearly identical bug before adopting the pattern covered in "${t}"—explicit checks caught it immediately.` },
    { intent: 'tradeoff', text: () => 'Checking permissions before an atomic update adds one extra read, which is worth it to distinguish 403 from 404 accurately.' },
    { intent: 'followup', text: () => 'How are you isolating test runs from local environment variables like SMTP credentials?' },
  ],
  'Real-Time': [
    { intent: 'question', text: (t) => `Regarding "${t}", how do you handle re-authenticating open sockets if a user revokes all sessions from another tab?` },
    { intent: 'experience', text: () => 'Persisting messages before broadcasting prevented phantom chat bubbles whenever a write hit a transient timeout.' },
    { intent: 'recommendation', text: (t) => `For "${t}", tracking active socket IDs in a Map of Sets handles multi-tab users much more reliably than a boolean flag.` },
    { intent: 'tradeoff', text: () => 'Acknowledging every message adds a small round-trip cost, but users really appreciate knowing delivery actually succeeded.' },
    { intent: 'followup', text: () => 'Will reconnect catch-up fetch by timestamp or by last received message ObjectId?' },
  ],
  Database: [
    { intent: 'question', text: (t) => `With "${t}", did you verify the query plan uses the expected compound index under explain("executionStats")?` },
    { intent: 'experience', text: () => 'Matching index field order to equality filters before sort keys made pagination latency drop noticeably.' },
    { intent: 'recommendation', text: (t) => `One detail to watch alongside "${t}" is keeping TTL indexes paired with explicit expiry filters in queries.` },
    { intent: 'tradeoff', text: () => 'Multi-document transactions simplify rollback safety, though keeping operations idempotent reduces contention too.' },
    { intent: 'followup', text: () => 'Are you planning to revisit text search limitations if substring matching becomes important later?' },
  ],
  Security: [
    { intent: 'experience', text: (t) => `The approach in "${t}" aligns closely with OWASP recommendations and avoids storing sensitive tokens in readable JS storage.` },
    { intent: 'question', text: () => 'How do you handle cookie domain and SameSite settings cleanly between localhost development and HTTPS production?' },
    { intent: 'recommendation', text: (t) => `When implementing "${t}", keeping public error messages uniform prevents accidental account or state enumeration.` },
    { intent: 'tradeoff', text: () => 'Checking active sessions on every request adds a lightweight lookup, but instant revocation is well worth it.' },
    { intent: 'followup', text: () => 'Do automated tests verify both missing tokens and mismatched-length CSRF headers?' },
  ],
  General: [
    { intent: 'experience', text: (t) => `I have found the workflow described in "${t}" makes revisiting a project months later dramatically easier.` },
    { intent: 'question', text: () => 'What part of this setup saved you the most time during recent manual verification passes?' },
    { intent: 'recommendation', text: (t) => `Pairing "${t}" with concise checklists helps catch regressions without slowing down solo development.` },
    { intent: 'tradeoff', text: () => 'There is always a balance between shipping fast and documenting thoroughly—keeping notes brief and factual works best.' },
    { intent: 'followup', text: () => 'Looking forward to seeing how this evolves once real-time chat and notifications land in the upcoming phases.' },
  ],
};

const CATEGORY_REPLY_SETS = {
  Architecture: [
    'Agreed—enforcing one-way imports from routes to controllers to services keeps everything predictable.',
    'Writing down the error-code contract early definitely made frontend integration much smoother.',
  ],
  Frontend: [
    'Good call—checking Escape and focus return on modal close is easy to verify quickly.',
    'Keeping request cancellation local to the effect avoids race conditions during fast typing.',
  ],
  Backend: [
    'Yes, omitting internal validation schema details in production keeps responses clean and safe.',
    'Isolating local SMTP env overrides inside try/finally prevents flaky offline test runs.',
  ],
  'Real-Time': [
    'Disconnecting invalidated user sockets server-side on logout-all is a clean way to enforce revocation.',
    'Fetching missed messages by timestamp on reconnect is simple and handles brief mobile drops well.',
  ],
  Database: [
    'Always worth double-checking explain plans once collections grow beyond initial sample datasets.',
    'Scoping the DB user to readWrite on community_forum alone is a great baseline safeguard.',
  ],
  Security: [
    'Using HttpOnly cookies with double-submit CSRF tokens has worked reliably across our auth tests.',
    'Testing mismatched buffer lengths ensures timingSafeEqual never throws an unexpected RangeError.',
  ],
  General: [
    'Scoped conventional commits also make it super easy to spot which phase introduced a change.',
    'Keeping docs concise and honest about deferred work makes portfolio reviews much stronger.',
  ],
};

export function buildTestingDiscussionComments({ discussionId, authorId, now = new Date() }) {
  const baseMs = now.getTime();
  const topLevel = TESTING_DISCUSSION_COMMENTS.map((item) => {
    const createdAt = new Date(baseMs - item.daysAgo * 24 * 60 * 60 * 1000);
    return {
      _id: getDeterministicCommentId(item.key),
      seedKey: item.key,
      discussion: discussionId,
      author: authorId,
      parentComment: null,
      content: item.content,
      likes: [],
      likeCount: 0,
      isDeleted: false,
      editedAt: null,
      createdAt,
      updatedAt: createdAt,
    };
  });

  const parentIdByKey = new Map(topLevel.map((c) => [c.seedKey, c._id]));
  const replies = TESTING_DISCUSSION_REPLIES.map((item) => {
    const createdAt = new Date(baseMs - item.daysAgo * 24 * 60 * 60 * 1000 + 3600 * 1000);
    return {
      _id: getDeterministicCommentId(item.key),
      seedKey: item.key,
      discussion: discussionId,
      author: authorId,
      parentComment: parentIdByKey.get(item.parentKey),
      content: item.content,
      likes: [],
      likeCount: 0,
      isDeleted: false,
      editedAt: null,
      createdAt,
      updatedAt: createdAt,
    };
  });

  return { topLevel, replies };
}

export function buildSeededDiscussionComments({
  discussionSeedKey,
  discussionId,
  discussionTitle,
  category,
  authorId,
  now = new Date(),
}) {
  const baseMs = now.getTime();
  const templates = CATEGORY_COMMENT_SETS[category] || CATEGORY_COMMENT_SETS.General;
  const replyTemplates = CATEGORY_REPLY_SETS[category] || CATEGORY_REPLY_SETS.General;

  const topLevel = templates.map((tpl, idx) => {
    const seedKey = `${discussionSeedKey}:c${idx + 1}`;
    const createdAt = new Date(baseMs - (15 - idx * 2) * 24 * 60 * 60 * 1000);
    return {
      _id: getDeterministicCommentId(seedKey),
      seedKey,
      discussion: discussionId,
      author: authorId,
      parentComment: null,
      content: tpl.text(discussionTitle),
      likes: [],
      likeCount: 0,
      isDeleted: false,
      editedAt: null,
      createdAt,
      updatedAt: createdAt,
    };
  });

  const replies = replyTemplates.map((text, idx) => {
    const parent = topLevel[idx % topLevel.length];
    const seedKey = `${discussionSeedKey}:r${idx + 1}`;
    const createdAt = new Date(parent.createdAt.getTime() + (idx + 1) * 2 * 60 * 60 * 1000);
    return {
      _id: getDeterministicCommentId(seedKey),
      seedKey,
      discussion: discussionId,
      author: authorId,
      parentComment: parent._id,
      content: text,
      likes: [],
      likeCount: 0,
      isDeleted: false,
      editedAt: null,
      createdAt,
      updatedAt: createdAt,
    };
  });

  return { topLevel, replies };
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

export async function executeCommentSeed({
  authorEmail,
  dryRun = false,
  confirm = true,
  config = env,
  runtimeNodeEnv = process.env.NODE_ENV,
  connect = connectDatabase,
  disconnect = disconnectDatabase,
  userModel = User,
  discussionModel = Discussion,
  commentModel = Comment,
  promptFn = null,
  logger = console,
} = {}) {
  const safeEnv = validateSeedEnvironment(config, runtimeNodeEnv);
  const report = {
    mode: dryRun ? 'dry-run' : 'live',
    targetDb: safeEnv.dbName,
    targetedDiscussions: 0,
    testingDiscussionFound: false,
    plannedTopLevel: 0,
    plannedReplies: 0,
    createdTopLevel: 0,
    createdReplies: 0,
    skipped: 0,
    failed: 0,
    aborted: false,
    normalizations: [],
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

    // Build exact target discussion list: 35 seeded IDs + named testing discussion
    const seededMeta = buildSeedDiscussions({ authorId: author._id });
    const seedMetaById = new Map(seededMeta.map((d) => [String(d._id), d]));
    const seededIds = seededMeta.map((d) => d._id);

    const [foundSeededDocs, testingDoc] = await Promise.all([
      discussionModel
        .find({ _id: { $in: seededIds }, isDeleted: false })
        .select('_id title category commentCount likeCount')
        .lean(),
      discussionModel
        .findOne({ title: TESTING_DISCUSSION_TITLE, isDeleted: false })
        .select('_id title category commentCount likeCount')
        .lean(),
    ]);

    const targets = [];
    if (testingDoc) {
      report.testingDiscussionFound = true;
      targets.push({
        doc: testingDoc,
        isTestingDiscussion: true,
        ...buildTestingDiscussionComments({
          discussionId: testingDoc._id,
          authorId: author._id,
        }),
      });
    }

    for (const disc of foundSeededDocs) {
      if (testingDoc && String(disc._id) === String(testingDoc._id)) continue;
      const meta = seedMetaById.get(String(disc._id));
      if (!meta) continue;
      targets.push({
        doc: disc,
        isTestingDiscussion: false,
        ...buildSeededDiscussionComments({
          discussionSeedKey: meta.seedKey,
          discussionId: disc._id,
          discussionTitle: disc.title,
          category: disc.category,
          authorId: author._id,
        }),
      });
    }

    report.targetedDiscussions = targets.length;
    if (targets.length === 0) {
      logger.log('No matching seeded or testing discussions found. Nothing to do.');
      return report;
    }

    const allSeedIds = targets.flatMap((t) => [
      ...t.topLevel.map((c) => c._id),
      ...t.replies.map((r) => r._id),
    ]);

    const existingDocs = await commentModel
      .find({ _id: { $in: allSeedIds } })
      .select('_id')
      .lean();
    const existingIdSet = new Set(existingDocs.map((d) => String(d._id)));

    const plans = [];
    for (const target of targets) {
      const missingTop = target.topLevel.filter((c) => !existingIdSet.has(String(c._id)));
      const missingReplies = target.replies.filter((r) => !existingIdSet.has(String(r._id)));
      const skippedTopLevel = target.topLevel.length - missingTop.length;
      const skippedReplies = target.replies.length - missingReplies.length;
      const skippedHere = skippedTopLevel + skippedReplies;

      const [currentActiveCount, existingActiveTopLevel] = await Promise.all([
        commentModel.countDocuments({
          discussion: target.doc._id,
          isDeleted: false,
        }),
        commentModel.countDocuments({
          discussion: target.doc._id,
          parentComment: null,
          isDeleted: false,
        }),
      ]);
      const existingActiveReplies = Math.max(0, currentActiveCount - existingActiveTopLevel);

      const preservedManualCount = Math.max(
        0,
        currentActiveCount - skippedHere
      );

      report.plannedTopLevel += missingTop.length;
      report.plannedReplies += missingReplies.length;
      report.skipped += skippedHere;

      plans.push({
        ...target,
        missingTop,
        missingReplies,
        skippedTopLevel,
        skippedReplies,
        skippedHere,
        currentActiveCount,
        existingActiveTopLevel,
        existingActiveReplies,
        preservedManualCount,
        expectedFinalCount: currentActiveCount + missingTop.length + missingReplies.length,
        previousCommentCount: target.doc.commentCount ?? 0,
        previousLikeCount: target.doc.likeCount ?? 0,
      });
    }

    const totals = plans.reduce(
      (acc, p) => {
        acc.existingActiveTopLevel += p.existingActiveTopLevel;
        acc.existingActiveReplies += p.existingActiveReplies;
        acc.existingActiveTotal += p.currentActiveCount;
        acc.existingSeededSkipped += p.skippedHere;
        acc.existingManualPreserved += p.preservedManualCount;
        acc.plannedNewTopLevel += p.missingTop.length;
        acc.plannedNewReplies += p.missingReplies.length;
        acc.expectedFinalTotal += p.expectedFinalCount;
        return acc;
      },
      {
        existingActiveTopLevel: 0,
        existingActiveReplies: 0,
        existingActiveTotal: 0,
        existingSeededSkipped: 0,
        existingManualPreserved: 0,
        plannedNewTopLevel: 0,
        plannedNewReplies: 0,
        expectedFinalTotal: 0,
      }
    );
    report.totals = totals;

    logger.log('--- Sample Comment Seed Plan ---');
    logger.log(`Environment          : ${safeEnv.nodeEnv}`);
    logger.log(`Target database      : ${safeEnv.dbName}`);
    logger.log(`Mode                 : ${report.mode.toUpperCase()}`);
    logger.log(`Author               : ${author.fullName} (@${author.username}, ${author.email})`);
    logger.log(`Targeted discussions : ${report.targetedDiscussions}`);
    logger.log(`Testing discussion   : ${report.testingDiscussionFound ? 'FOUND' : 'NOT FOUND'}`);
    logger.log(`Planned new comments : ${report.plannedTopLevel}`);
    logger.log(`Planned new replies  : ${report.plannedReplies}`);
    logger.log(`Existing seed skipped: ${report.skipped}`);

    if (dryRun) {
      logger.log('\n--- Per-Discussion Dry-Run Breakdown ---');
      for (const p of plans) {
        const entry = {
          discussionId: String(p.doc._id),
          title: p.doc.title,
          existingActiveTopLevel: p.existingActiveTopLevel,
          existingActiveReplies: p.existingActiveReplies,
          existingSeededSkipped: p.skippedHere,
          preservedManualCount: p.preservedManualCount,
          plannedNewTopLevel: p.missingTop.length,
          plannedNewReplies: p.missingReplies.length,
          previousCommentCount: p.previousCommentCount,
          recalculatedCommentCount: p.expectedFinalCount,
          previousLikeCount: p.previousLikeCount,
          normalizedLikeCount: 0,
        };
        report.normalizations.push(entry);

        logger.log(`* ${entry.title} (${entry.discussionId})`);
        logger.log(
          `    Existing active : ${entry.existingActiveTopLevel} top-level, ${entry.existingActiveReplies} replies (seeded skipped: ${entry.existingSeededSkipped}, manual preserved: ${entry.preservedManualCount})`
        );
        logger.log(
          `    Planned new     : +${entry.plannedNewTopLevel} top-level, +${entry.plannedNewReplies} replies`
        );
        logger.log(
          `    Counts          : commentCount ${entry.previousCommentCount} -> ${entry.recalculatedCommentCount} | likeCount ${entry.previousLikeCount} -> ${entry.normalizedLikeCount}`
        );
      }

      logger.log('\n--- Aggregate Dry-Run Totals ---');
      logger.log(
        `Existing active comments : ${totals.existingActiveTopLevel} top-level + ${totals.existingActiveReplies} replies = ${totals.existingActiveTotal}`
      );
      logger.log(
        `Preservation guarantee   : ${totals.existingSeededSkipped} previously seeded skipped, ${totals.existingManualPreserved} manual preserved (neither will be overwritten or deleted)`
      );
      logger.log(
        `Planned new comments     : ${totals.plannedNewTopLevel} top-level + ${totals.plannedNewReplies} replies = ${totals.plannedNewTopLevel + totals.plannedNewReplies}`
      );
      logger.log(`Expected final active    : ${totals.expectedFinalTotal}`);
      logger.log('Dry-run complete. No documents or counts were modified.');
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
          `Seed ${report.plannedTopLevel} comment(s), ${report.plannedReplies} reply/replies, and normalize counts on ${report.targetedDiscussions} discussion(s) in "${safeEnv.dbName}"? Type SEED to confirm: `
        )
      ).trim();
      if (answer !== 'SEED') {
        report.aborted = true;
        logger.log('Seed cancelled by user. No documents were written.');
        return report;
      }
    }

    for (const p of plans) {
      // 1. Insert missing top-level comments
      for (const comment of p.missingTop) {
        const { seedKey, ...docData } = comment;
        try {
          await commentModel.create(docData);
          report.createdTopLevel += 1;
        } catch (err) {
          if (err?.code === 11000) {
            report.skipped += 1;
          } else {
            report.failed += 1;
            logger.error(`Failed to seed comment "${seedKey}": ${sanitizeMongoError(err)}`);
          }
        }
      }

      // 2. Insert missing 1-level replies
      for (const reply of p.missingReplies) {
        const { seedKey, ...docData } = reply;
        try {
          await commentModel.create(docData);
          report.createdReplies += 1;
        } catch (err) {
          if (err?.code === 11000) {
            report.skipped += 1;
          } else {
            report.failed += 1;
            logger.error(`Failed to seed reply "${seedKey}": ${sanitizeMongoError(err)}`);
          }
        }
      }

      // 3. Recalculate actual active commentCount & normalize likeCount = 0
      const actualActiveCount = await commentModel.countDocuments({
        discussion: p.doc._id,
        isDeleted: false,
      });

      await discussionModel.updateOne(
        { _id: p.doc._id, isDeleted: false },
        {
          $set: {
            commentCount: actualActiveCount,
            likeCount: 0,
          },
        }
      );

      report.normalizations.push({
        discussionId: String(p.doc._id),
        title: p.doc.title,
        previousCommentCount: p.previousCommentCount,
        recalculatedCommentCount: actualActiveCount,
        previousLikeCount: p.previousLikeCount,
        normalizedLikeCount: 0,
        preservedManualCount: p.preservedManualCount,
      });
    }

    logger.log('--- Sample Comment Seed Result ---');
    logger.log(`Created top-level : ${report.createdTopLevel}`);
    logger.log(`Created replies   : ${report.createdReplies}`);
    logger.log(`Skipped           : ${report.skipped}`);
    logger.log(`Failed            : ${report.failed}`);
    logger.log(`Normalized counts : ${report.normalizations.length} discussions`);

    return report;
  } finally {
    if (connected) {
      await disconnect();
    }
  }
}

function printHelp() {
  console.log(`Usage: npm run seed:comments -- [options]

Options:
  --author <email>   Email of an existing verified, active user (or prompted interactively)
  --dry-run          Preview seed plan and count normalizations without writing anything
  --yes, -y          Skip interactive confirmation prompt
  --help, -h         Show this help message and exit

Examples:
  npm run seed:comments -- --dry-run --author user@example.com
  npm run seed:comments -- --author user@example.com
  npm run seed:comments -- --author user@example.com --yes

Safety Notes:
  - Refuses to run when NODE_ENV=production.
  - Only targets the exact "${EXPECTED_DB_NAME}" database.
  - Strictly non-destructive: never deletes or overwrites existing comments or users.
  - Recalculates Discussion.commentCount from actual active Comment documents.
  - Normalizes Discussion.likeCount to 0 only on targeted discussions.`);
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
    const report = await executeCommentSeed({
      authorEmail: options.authorEmail,
      dryRun: options.dryRun,
      confirm: options.yes,
      promptFn,
    });
    if (report.failed > 0) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error(`Comment seed aborted: ${sanitizeMongoError(err)}`);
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
