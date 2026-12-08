import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getAssetUrl, getResumeFileUrl } from '../src/lib/api';
import { formatBytes } from '../src/lib/utils';

describe('client utilities', () => {
  it('formats file sizes cleanly', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(1024), '1.0 KB');
    assert.equal(formatBytes(2 * 1024 * 1024), '2.0 MB');
  });

  it('constructs Catalyst API asset and resume URLs properly', () => {
    assert.equal(
      getAssetUrl('projects/techcare-360/screen.png'),
      '/server/portfolio_api/api/portfolio/assets?key=projects%2Ftechcare-360%2Fscreen.png'
    );
    assert.equal(
      getResumeFileUrl('tech-support', 'preview'),
      '/server/portfolio_api/api/portfolio/resumes/tech-support/file?mode=preview'
    );
    assert.equal(
      getResumeFileUrl('tech-support', 'download', true),
      '/server/portfolio_api/api/admin/resumes/tech-support/file?mode=download'
    );
  });
});
