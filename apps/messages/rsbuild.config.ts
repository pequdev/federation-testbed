// apps/messages/rsbuild.config.ts: the tb_messages remote. Builds on its own into apps/messages/dist; scripts/release.mjs publishes it
// as an immutable /remotes/messages/v<version>/ and moves its pointer. Assets load relative to the manifest's URL.
import { pluginModuleFederation } from '@module-federation/rsbuild-plugin';
import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';

import { remote } from '../../federation';

export default defineConfig({
  source: { entry: { index: './src/entry.ts' } },
  output: { assetPrefix: 'auto', filenameHash: true, legalComments: 'none', cleanDistPath: true },
  tools: { htmlPlugin: false },
  plugins: [pluginReact(), pluginModuleFederation(remote('tb_messages', { './Messages': './src/Messages.tsx' }))],
});
