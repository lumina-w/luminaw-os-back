import type { Meta, StoryObj } from '@storybook/react-vite';
import { brandFileUsage } from './tokens/usage';
import luminaWAppleTouch from './assets/brands/lumina-w/apple-touch-icon.png';
import luminaWFavicon from './assets/brands/lumina-w/favicon.ico';
import luminaWIcon512 from './assets/brands/lumina-w/icon-512.png';
import luminaWMaskable from './assets/brands/lumina-w/icon-maskable-512.png';
import luminaWLogo from './assets/brands/lumina-w/logo.webp';
import wavivalAppleTouch from './assets/brands/wavival/apple-touch-icon.png';
import wavivalFavicon from './assets/brands/wavival/favicon.ico';
import wavivalIcon512 from './assets/brands/wavival/icon-512.png';
import wavivalMaskable from './assets/brands/wavival/icon-maskable-512.png';
import wavivalLogo from './assets/brands/wavival/logo.webp';

const meta = { title: 'Foundations/Brands' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const sets = [
  {
    name: 'wavival',
    usedBy: 'wavival.dev',
    files: [
      ['logo.webp', wavivalLogo, 160],
      ['favicon.ico', wavivalFavicon, 48],
      ['apple-touch-icon.png', wavivalAppleTouch, 90],
      ['icon-512.png', wavivalIcon512, 96],
      ['icon-maskable-512.png', wavivalMaskable, 96],
    ],
  },
  {
    name: 'lumina-w',
    usedBy: 'Lúmina W page, Blog W, Lúmina W OS',
    files: [
      ['logo.webp', luminaWLogo, 160],
      ['favicon.ico', luminaWFavicon, 48],
      ['apple-touch-icon.png', luminaWAppleTouch, 90],
      ['icon-512.png', luminaWIcon512, 96],
      ['icon-maskable-512.png', luminaWMaskable, 96],
    ],
  },
] as const;

export const Assets: Story = {
  render: () => (
    <div className="flex flex-col gap-10">
      {sets.map((set) => (
        <section key={set.name}>
          <h2 className="mb-1 font-display text-heading-sm">{set.name}</h2>
          <p className="mb-4 text-caption text-fg-muted">Used by {set.usedBy}</p>
          <ul className="flex flex-wrap items-end gap-6">
            {set.files.map(([file, src, width]) => (
              <li className="flex w-48 flex-col items-center gap-2 text-caption" key={file}>
                <div
                  className="flex items-center justify-center overflow-hidden rounded-full bg-surface"
                  style={{ width, height: width }}
                >
                  <img
                    alt={`${set.name} ${file}`}
                    className="h-full w-full object-contain"
                    src={src}
                  />
                </div>
                <span className="font-mono text-fg">{file}</span>
                <span className="text-center text-fg-muted">{brandFileUsage[file]}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  ),
};
