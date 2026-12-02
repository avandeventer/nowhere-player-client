import type { StorybookConfig } from '@storybook/angular';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.ts'],
  addons: ['@storybook/addon-essentials'],
  framework: {
    name: '@storybook/angular',
    options: {},
  },
  // Serve src/assets at /assets like the app does (location images, etc.)
  staticDirs: [{ from: '../src/assets', to: '/assets' }],
};

export default config;
