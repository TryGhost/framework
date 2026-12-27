import type { Plugin } from '@oxlint/plugins';

import { noNativeError } from './rules/no-native-error.ts';
import { ghostErrorUsage } from './rules/ghost-error-usage.ts';
import { ghostTplUsage } from './rules/ghost-tpl-usage.ts';
import { nodeAssertStrict } from './rules/node-assert-strict.ts';

// A subset of Ghost's tools/configs/oxlint/plugin.ts. Ghost's other rules read
// files that exist only in the Ghost repository, so they are not copied here.
// Rule names match Ghost's so inline exceptions keep working after a move.
const plugin: Plugin = {
  rules: {
    'ghost-custom/no-native-error': noNativeError,
    'ghost-custom/ghost-error-usage': ghostErrorUsage,
    'ghost-custom/ghost-tpl-usage': ghostTplUsage,
    'ghost-custom/node-assert-strict': nodeAssertStrict,
  },
};

export default plugin;
