/**
 * Draws Sentinel's app icons, one set per theme, into `frontend/assets/app-icons/<theme>/`,
 * plus `frontend/assets/favicon.ico` in the default theme's colours.
 *
 *     node scripts/build-app-icons.mts
 *
 * Each set holds the browser-tab icon (`icon.svg`, `icon-32.png`), the icon iOS and
 * macOS Safari use when the page is added to the Home Screen or Dock (`icon-180.png`),
 * the ones an installed Chrome or Android app uses (`icon-192.png`, `icon-512.png`) and
 * the `manifest.webmanifest` naming them. The page points at the set of the theme in
 * use (`index.html` before first paint, then the theme store).
 *
 * The PNGs are drawn by Playwright's Chromium, so no image tool is needed. The output is
 * committed: re-run this after changing a colour here.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from '@playwright/test';

interface IconColours {
    tile: string;
    ring: string;
    dot: string;
}

const ASSETS_DIRECTORY = resolve(
    dirname(fileURLToPath(import.meta.url)),
    '..',
    'frontend',
    'assets',
);

/** The same names as `MapTheme` in `@sentinel/shell-api/stores/theme`. */
const THEME_ICON_COLOURS: Record<string, IconColours> = {
    mint: { tile: '#2e2f33', ring: '#ffffff', dot: '#8db39c' },
    dark: { tile: '#000000', ring: '#ffffff', dot: '#c8ff00' },
    // The light palette's green: lime is too faint on a pale tile.
    light: { tile: '#f2efe9', ring: '#1c1d20', dot: '#5a8a00' },
    // Red only, like the page: nothing on it may spoil dark adaptation.
    night: { tile: '#000000', ring: '#c41a1a', dot: '#ff3a3a' },
};

const DEFAULT_THEME = 'mint';

/** The browser-tab icon is drawn as is, so it brings its own rounded corners. */
const TAB_ICON_CORNER_RADIUS = 13;

/** The logo's ring and dot on a tile. Installed icons are square: the system rounds them. */
function iconSvg(colours: IconColours, cornerRadius: number): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">
  <rect width="60" height="60" rx="${cornerRadius}" fill="${colours.tile}"/>
  <circle cx="30" cy="30" r="17.5" fill="none" stroke="${colours.ring}" stroke-width="5"/>
  <circle cx="30" cy="30" r="6.9" fill="${colours.dot}"/>
</svg>
`;
}

async function renderPng(page: Page, svg: string, sizePixels: number): Promise<Buffer> {
    await page.setViewportSize({ width: sizePixels, height: sizePixels });
    await page.setContent(
        `<style>body{margin:0}svg{display:block;width:${sizePixels}px;height:${sizePixels}px}</style>${svg}`,
    );
    return page.screenshot({ omitBackground: true });
}

/** An `.ico` file holding one PNG, which every current browser reads. */
function icoFromPng(png: Buffer, sizePixels: number): Buffer {
    const header = Buffer.alloc(22);
    header.writeUInt16LE(1, 2); // an icon, not a cursor
    header.writeUInt16LE(1, 4); // one image
    header.writeUInt8(sizePixels, 6);
    header.writeUInt8(sizePixels, 7);
    header.writeUInt16LE(1, 10); // colour planes
    header.writeUInt16LE(32, 12); // bits per pixel
    header.writeUInt32LE(png.length, 14);
    header.writeUInt32LE(header.length, 18);
    return Buffer.concat([header, png]);
}

function manifest(theme: string, colours: IconColours): string {
    const icon = (sizePixels: number, purpose: string) => ({
        src: `/assets/app-icons/${theme}/icon-${sizePixels}.png`,
        sizes: `${sizePixels}x${sizePixels}`,
        type: 'image/png',
        purpose,
    });
    const content = {
        // Without a fixed id, each theme's manifest could count as a different app.
        id: '/',
        name: 'Sentinel',
        short_name: 'Sentinel',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: colours.tile,
        theme_color: '#000000',
        icons: [icon(192, 'any'), icon(512, 'any'), icon(512, 'maskable')],
    };
    return `${JSON.stringify(content, null, 2)}\n`;
}

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [theme, colours] of Object.entries(THEME_ICON_COLOURS)) {
    const directory = join(ASSETS_DIRECTORY, 'app-icons', theme);
    mkdirSync(directory, { recursive: true });
    const tabIcon = iconSvg(colours, TAB_ICON_CORNER_RADIUS);
    const tabIconPng = await renderPng(page, tabIcon, 32);
    writeFileSync(join(directory, 'icon.svg'), tabIcon);
    writeFileSync(join(directory, 'icon-32.png'), tabIconPng);
    for (const sizePixels of [180, 192, 512]) {
        const png = await renderPng(page, iconSvg(colours, 0), sizePixels);
        writeFileSync(join(directory, `icon-${sizePixels}.png`), png);
    }
    writeFileSync(join(directory, 'manifest.webmanifest'), manifest(theme, colours));
    if (theme === DEFAULT_THEME) {
        writeFileSync(join(ASSETS_DIRECTORY, 'favicon.ico'), icoFromPng(tabIconPng, 32));
    }
}
await browser.close();
