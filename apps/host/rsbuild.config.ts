// apps/host/rsbuild.config.ts: the host shell. A Module Federation host with no remotes known at build time: it reads
// each remote's pointer at runtime (host-kit) and lends React 19 as a strict singleton.
import { pluginModuleFederation } from '@module-federation/rsbuild-plugin';
import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';

import { sharedReact } from '../../federation';

export default defineConfig({
  source: { entry: { index: './src/index.ts' } },
  html: {
    template: './index.html',
    title: 'Federation testbed',
    meta: { description: 'One host, three remotes, four ways to fail.' },
    mountId: 'root',
  },
  output: { assetPrefix: './', filenameHash: true, legalComments: 'none', cleanDistPath: true },
  plugins: [
    pluginReact(),
    pluginModuleFederation({ name: 'tb_host', remotes: {}, shared: sharedReact('host'), dts: false }),
  ],
});
