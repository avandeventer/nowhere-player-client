import { provideAnimations } from '@angular/platform-browser/animations';
import { applicationConfig, Preview } from '@storybook/angular';

const preview: Preview = {
  decorators: [applicationConfig({ providers: [provideAnimations()] })],
  parameters: {
    // Players are on phones, so start every story at phone width.
    viewport: { defaultViewport: 'mobile2' },
    layout: 'fullscreen',
    controls: { expanded: true },
  },
};

export default preview;
