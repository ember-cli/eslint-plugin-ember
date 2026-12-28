const base = require('./base');
const rules = require('../recommended-rules');
const gjsRules = require('../recommended-rules-gjs');
const gtsRules = require('../recommended-rules-gts');
const tsRecommended = require('../ts-recommended-rules');
const v14Alpha = require('../v14-alpha-rules');

module.exports = [
  ...base,
  { name: 'ember:v14-alpha', rules: { ...rules, ...v14Alpha.rules } },
  {
    name: 'ember:v14-alpha-gjs',
    files: ['**/*.gjs'],
    rules: { ...gjsRules, ...v14Alpha.templateRules },
  },
  {
    name: 'ember:v14-alpha-gts',
    files: ['**/*.gts'],
    rules: { ...gtsRules, ...v14Alpha.templateRules, ...tsRecommended },
  },
];
