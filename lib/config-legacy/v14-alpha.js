const base = require('./base');
const rules = require('../recommended-rules');
const gjsRules = require('../recommended-rules-gjs');
const gtsRules = require('../recommended-rules-gts');
const tsRecommended = require('../ts-recommended-rules');
const v14Alpha = require('../v14-alpha-rules');

module.exports = {
  ...base,
  rules: { ...rules, ...v14Alpha.rules },
  overrides: [
    ...base.overrides,
    { files: ['**/*.gjs'], rules: { ...gjsRules, ...v14Alpha.templateRules } },
    {
      files: ['**/*.gts'],
      rules: { ...gtsRules, ...v14Alpha.templateRules, ...tsRecommended },
    },
  ],
};
