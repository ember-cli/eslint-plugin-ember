'use strict';

const plugin = require('../lib');
const ember = require('../lib/utils/ember');
const base = require('../lib/config-legacy/base');
const recommended = require('../lib/config-legacy/recommended');
const recommendedGjs = require('../lib/config-legacy/recommended-gjs');
const recommendedGts = require('../lib/config-legacy/recommended-gts');
const templateLintMigration = require('../lib/config-legacy/template-lint-migration');
const v14Alpha = require('../lib/config-legacy/v14-alpha');

describe('plugin exports', () => {
  describe('utils', () => {
    it('has the right util functions', () => {
      expect(plugin.utils).toStrictEqual({ ember });
    });
  });

  describe('configs', () => {
    it('has the right configurations', () => {
      expect(plugin.configs).toStrictEqual({
        base,
        recommended,
        'recommended-gjs': recommendedGjs,
        'recommended-gts': recommendedGts,
        'template-lint-migration': templateLintMigration,
        'v14-alpha': v14Alpha,
      });
    });
  });
});
