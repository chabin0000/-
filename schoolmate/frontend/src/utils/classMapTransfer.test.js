/* @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  captureClassMapTransfer,
  loadClassMapTransfer,
} from './classMapTransfer';

describe('ClassMap transfer URL capture', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('rejects a return URL outside the ClassMap allowlist', () => {
    window.history.replaceState(
      {},
      '',
      '/upload?transfer=transfer-1&token=secret-token-value-1234567890&return=https%3A%2F%2Fevil.example&class=grade-1-class-2',
    );

    expect(captureClassMapTransfer()).toBeNull();
    expect(loadClassMapTransfer()).toBeNull();
  });
});
