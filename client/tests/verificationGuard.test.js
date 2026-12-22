import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  resetVerificationGuardForTesting,
  runSingleUseVerification,
} from '../src/utils/verificationGuard.js';

describe('runSingleUseVerification', () => {
  beforeEach(() => {
    resetVerificationGuardForTesting();
  });

  it('executes a valid verification request once and returns its success payload', async () => {
    let calls = 0;
    const result = await runSingleUseVerification('email-change:valid-token', async () => {
      calls += 1;
      return { success: true, message: 'Email address updated successfully.' };
    });

    assert.equal(calls, 1);
    assert.deepEqual(result, {
      success: true,
      message: 'Email address updated successfully.',
    });
  });

  it('deduplicates React StrictMode double-effect so mount 2 receives success without re-consuming token', async () => {
    let calls = 0;
    let resolveServer;
    const serverPromise = new Promise((resolve) => {
      resolveServer = resolve;
    });

    const singleUseRequest = () => {
      calls += 1;
      if (calls > 1) {
        throw new Error('Email change link is invalid or has expired.');
      }
      return serverPromise;
    };

    // Simulate Mount 1 -> cleanup (active1 = false) -> Mount 2 (active2 = true)
    let active1 = true;
    let status1 = 'verifying';
    const mount1 = runSingleUseVerification('email-change:strict-tok', singleUseRequest)
      .then((res) => {
        if (active1) status1 = res.status;
      })
      .catch(() => {
        if (active1) status1 = 'error';
      });

    // StrictMode simulated unmount for Mount 1
    active1 = false;

    const active2 = true;
    let status2 = 'verifying';
    let clearSessionCalls = 0;
    const mount2 = runSingleUseVerification('email-change:strict-tok', singleUseRequest)
      .then((res) => {
        if (active2) {
          clearSessionCalls += 1;
          status2 = res.status;
        }
      })
      .catch(() => {
        if (active2) status2 = 'error';
      });

    resolveServer({ status: 'success' });
    await Promise.all([mount1, mount2]);

    assert.equal(calls, 1);
    assert.equal(status1, 'verifying');
    assert.equal(status2, 'success');
    assert.equal(clearSessionCalls, 1);
  });

  it('returns cached success on subsequent remount with the same token', async () => {
    let calls = 0;
    const first = await runSingleUseVerification('email-change:remount-tok', async () => {
      calls += 1;
      return { ok: true, message: 'Email address updated successfully.' };
    });

    const second = await runSingleUseVerification('email-change:remount-tok', async () => {
      calls += 1;
      throw new Error('Email change link is invalid or has expired.');
    });

    assert.equal(calls, 1);
    assert.deepEqual(second, first);
  });

  it('propagates genuine invalid or expired token errors and deduplicates concurrent failure calls', async () => {
    let calls = 0;
    const failingRequest = async () => {
      calls += 1;
      const err = new Error('Email change link is invalid or has expired.');
      err.code = 'INVALID_EMAIL_CHANGE_TOKEN';
      throw err;
    };

    const [r1, r2] = await Promise.allSettled([
      runSingleUseVerification('email-change:bad-tok', failingRequest),
      runSingleUseVerification('email-change:bad-tok', failingRequest),
    ]);

    assert.equal(calls, 1);
    assert.equal(r1.status, 'rejected');
    assert.equal(r2.status, 'rejected');
    assert.equal(r1.reason.message, 'Email change link is invalid or has expired.');
    assert.equal(r2.reason.message, 'Email change link is invalid or has expired.');
  });

  it('treats distinct verification tokens independently', async () => {
    let calls = 0;
    const first = await runSingleUseVerification('email-change:tok-1', async () => {
      calls += 1;
      return { token: 'tok-1' };
    });
    const second = await runSingleUseVerification('email-verify:tok-2', async () => {
      calls += 1;
      return { token: 'tok-2' };
    });

    assert.equal(calls, 2);
    assert.equal(first.token, 'tok-1');
    assert.equal(second.token, 'tok-2');
  });

  it('rejects immediately when token key is missing', async () => {
    let calls = 0;
    await assert.rejects(
      runSingleUseVerification('', async () => {
        calls += 1;
        return { ok: true };
      }),
      /Missing verification token\./
    );
    assert.equal(calls, 0);
  });
});
