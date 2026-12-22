import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { User } from '../src/models/index.js';
import { escapeRegex, listDiscoverableUsers } from '../src/services/user.service.js';
import { listUsers } from '../src/controllers/user.controller.js';
import { listUsersQuerySchema } from '../src/validators/user.validators.js';

const CURRENT_USER_ID = '507f1f77bcf86cd799439011';
const OTHER_USER_ID = '507f1f77bcf86cd799439012';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe('Member discovery API (GET /api/v1/users)', () => {
  it('validates query defaults, max limit, and regex escaping', () => {
    assert.deepEqual(listUsersQuerySchema.parse({}), { page: 1, limit: 10 });
    assert.equal(listUsersQuerySchema.safeParse({ limit: 50 }).success, false);
    assert.equal(escapeRegex('a.b(c)+[d]'), 'a\\.b\\(c\\)\\+\\[d\\]');
  });

  it('excludes self/deleted/inactive users, searches safely, and returns public fields only', async () => {
    const origFind = User.find;
    const origCount = User.countDocuments;
    let capturedFilter = null;

    const fakeMember = {
      _id: OTHER_USER_ID,
      fullName: 'Priya Sharma',
      username: 'priyasharma',
      email: 'priya@secret.example',
      pendingEmail: 'new@secret.example',
      passwordHash: '$2a$12$hidden',
      role: 'user',
      headline: 'Frontend Dev',
      bio: 'React enthusiast',
      avatarUrl: '',
      isActive: true,
      isDeleted: false,
    };

    try {
      User.find = (filter) => {
        capturedFilter = filter;
        return {
          select() {
            return this;
          },
          sort() {
            return this;
          },
          skip() {
            return this;
          },
          limit() {
            return this;
          },
          lean: async () => [fakeMember],
        };
      };
      User.countDocuments = async () => 1;

      const result = await listDiscoverableUsers({
        currentUserId: CURRENT_USER_ID,
        page: 1,
        limit: 10,
        q: 'priya.*(',
        onlineCheck: () => true,
      });

      assert.deepEqual(capturedFilter._id, { $ne: CURRENT_USER_ID });
      assert.equal(capturedFilter.isDeleted, false);
      assert.deepEqual(capturedFilter.isActive, { $ne: false });
      assert.equal(Array.isArray(capturedFilter.$or), true);
      assert.equal(capturedFilter.$or[0].fullName.source, 'priya\\.\\*\\(');

      assert.equal(result.items.length, 1);
      assert.equal(result.items[0].username, 'priyasharma');
      assert.equal(result.items[0].isOnline, true);
      assert.equal(result.items[0].email, undefined);
      assert.equal(result.items[0].pendingEmail, undefined);
      assert.equal(result.items[0].passwordHash, undefined);
      assert.deepEqual(result.pagination, {
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      });

      const res = createMockRes();
      await listUsers(
        {
          user: { id: CURRENT_USER_ID },
          validated: { query: { page: 1, limit: 10, q: 'priya' } },
        },
        res,
        (err) => {
          throw err;
        }
      );
      assert.equal(res.statusCode, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.users.length, 1);
    } finally {
      User.find = origFind;
      User.countDocuments = origCount;
    }
  });
});
