/**
 * README artwork renderer (locally `npm run readme:art`).
 *
 * GitHub strips CSS from READMEs, so the parts of the README that carry the
 * sentinel-site design (the hero, the giant section words, the dark numbered
 * rows, the footer mark) are pictures. This script draws them from the live
 * site itself: it opens https://barrygee.github.io/sentinel-site/, reuses the
 * site's own elements and stylesheet (only swapping their text), and
 * screenshots them into docs/assets/readme/. Fonts, sizes, colours and
 * spacing therefore match the site exactly, and re-running the script after a
 * site redesign brings the README back in step.
 *
 * Needs Google Chrome installed (the hero globe is WebGL, which Playwright's
 * bundled headless shell doesn't draw) and an internet connection. Runs on
 * Node's built-in TypeScript support (no build step).
 */
// The page.evaluate callbacks run in the browser, so they need the DOM types the root tsconfig leaves out.
/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Page } from '@playwright/test';

const SITE_URL = 'https://barrygee.github.io/sentinel-site/';
const OUTPUT_DIRECTORY = resolve(import.meta.dirname, '../docs/assets/readme');

/** The hero is drawn at the site's desktop width so it matches the site's poster look. */
const HERO_VIEWPORT_WIDTH = 1600;
/**
 * Everything else is drawn at roughly GitHub's README column width, so text in
 * the pictures shows at about its real size instead of being scaled down.
 * Kept above the site's 900px mobile breakpoint.
 */
const SECTION_VIEWPORT_WIDTH = 1000;
/** Retina output: pictures stay sharp on high-density screens. */
const PIXEL_RATIO = 2;
/** The site's giant word is 286.345px on its 1480px-wide content column. */
const SITE_GIANT_TO_COLUMN_RATIO = 286.345 / 1480;
/** Time for the globe, fonts and the site's reveal animations to settle. */
const SETTLE_MILLISECONDS = 7000;

/** Background tone of a section band, as the site alternates them. */
type BandTone = 'plain' | 'alt';

/** One giant section word picture. */
interface SectionHead {
    fileSlug: string;
    word: string;
    tone: BandTone;
}

/** One dark numbered row, as in the site's SET UP list. */
interface NumberedRow {
    number: string;
    title: string;
    caption: string;
}

/** A list of numbered rows drawn as one picture per row, so each can link somewhere. */
interface RowGroup {
    filePrefix: string;
    rows: NumberedRow[];
}

/** A titled column of bold-label items, as in the site's OFF-GRID / ONLINE lists. */
interface LabelColumn {
    heading: string;
    items: { label: string; caption: string }[];
}

/** One or more label columns drawn side by side as a single picture. */
interface LabelList {
    fileSlug: string;
    tone: BandTone;
    columns: LabelColumn[];
}

const SECTION_HEADS: SectionHead[] = [
    { fileSlug: 'explore', word: 'Explore', tone: 'plain' },
    { fileSlug: 'off-grid', word: 'Off-grid', tone: 'alt' },
    { fileSlug: 'set-up', word: 'Set up', tone: 'plain' },
    { fileSlug: 'sdr', word: 'SDR', tone: 'alt' },
    { fileSlug: 'develop', word: 'Develop', tone: 'plain' },
    { fileSlug: 'docs', word: 'Docs', tone: 'alt' },
    { fileSlug: 'licence', word: 'Licence', tone: 'plain' },
];

const LABEL_LISTS: LabelList[] = [
    {
        fileSlug: 'sections',
        tone: 'plain',
        columns: [
            {
                heading: 'Maps',
                items: [
                    { label: 'Air', caption: 'Aircraft, from ADS-B' },
                    {
                        label: 'Space',
                        caption: 'Satellites and passes, on a flat map or a 3D globe',
                    },
                    { label: 'Sea', caption: 'Ships, from AIS' },
                    { label: 'Land', caption: 'APRS stations and the UK repeater directory' },
                ],
            },
            {
                heading: 'Radio',
                items: [
                    { label: 'SDR', caption: 'Spectrum, waterfall, audio and recording' },
                    {
                        label: 'SDR Manager',
                        caption: 'Sets up and shares the dongles on every computer',
                    },
                ],
            },
        ],
    },
    {
        fileSlug: 'off-grid-sources',
        tone: 'alt',
        columns: [
            {
                heading: 'Off-grid',
                items: [
                    { label: 'Air', caption: 'Your local SDR and Sentinel ADS-B decoder' },
                    { label: 'Space', caption: 'Stored TLEs' },
                    { label: 'Sea', caption: 'Your local SDR and Sentinel AIS decoder' },
                    { label: 'Land', caption: 'Your local SDR and Sentinel APRS decoder' },
                    { label: 'SDR', caption: 'Your radios' },
                    { label: 'Maps', caption: 'Downloaded map tiles' },
                ],
            },
            {
                heading: 'Online',
                items: [
                    { label: 'Air', caption: 'Your chosen ADS-B provider or selected remote SDR' },
                    { label: 'Space', caption: 'Stored TLEs' },
                    { label: 'Sea', caption: 'Your chosen AIS provider or selected remote SDR' },
                    { label: 'Land', caption: 'Built-in data source or your selected remote SDR' },
                    { label: 'SDR', caption: 'Your radios' },
                    { label: 'Maps', caption: 'Online map tiles' },
                ],
            },
        ],
    },
];

const ROW_GROUPS: RowGroup[] = [
    {
        filePrefix: 'set-up',
        rows: [
            { number: '01', title: 'Install Docker and Git', caption: 'Free, once per computer' },
            { number: '02', title: 'Download Sentinel', caption: 'And make its settings file' },
            {
                number: '03',
                title: 'Start Sentinel',
                caption: 'The first build takes about 10 minutes',
            },
            { number: '04', title: 'Open Sentinel', caption: 'http://localhost:8080' },
            { number: '05', title: 'Name and location', caption: 'Settings › Name & location' },
            { number: '06', title: 'Load the satellites', caption: 'Stored TLEs for Space' },
            { number: '07', title: 'See ships', caption: 'An AIS key or your own radio' },
            { number: '08', title: 'Add a radio', caption: 'Optional: an RTL-SDR dongle' },
            { number: '09', title: 'Switch on Land', caption: 'Optional: APRS and repeaters' },
            { number: '10', title: 'SDR Manager only', caption: 'A Raspberry Pi as a radio host' },
        ],
    },
    {
        filePrefix: 'docs',
        rows: [
            {
                number: '01',
                title: 'Getting started',
                caption: 'Install Sentinel and make the first settings',
            },
            { number: '02', title: 'Radio host', caption: 'Set up SDR Manager only' },
            { number: '03', title: 'Environment variables', caption: 'Every setting in .env' },
            { number: '04', title: 'Run and maintain', caption: 'Start, stop, back up, logs' },
            { number: '05', title: 'Upgrade', caption: 'Move to a new version' },
            { number: '06', title: 'Second machine', caption: 'Run the radios somewhere else' },
            { number: '07', title: 'How it works', caption: 'Architecture overview' },
            { number: '08', title: 'Development', caption: 'Set up to work on the code' },
            { number: '09', title: 'Contributing', caption: 'How to send a change' },
            { number: '10', title: 'Design decisions', caption: 'Architecture decision records' },
        ],
    },
];

/** The section the site already styles for each band tone; its elements are reused as templates. */
const TEMPLATE_SECTION_BY_TONE: Record<BandTone, string> = {
    plain: '#install',
    alt: '#offgrid',
};

/**
 * Opens the site at a given width and waits for it to settle.
 * Page chrome that would sit on top of a screenshot (the sticky header, the
 * "next section" jump buttons) is removed.
 */
async function openSite(viewportWidth: number, viewportHeight: number): Promise<Page> {
    const browser = await chromium.launch({ channel: 'chrome' });
    const page = await browser.newPage({
        viewport: { width: viewportWidth, height: viewportHeight },
        deviceScaleFactor: PIXEL_RATIO,
        reducedMotion: 'reduce',
    });
    await page.goto(SITE_URL, { waitUntil: 'networkidle' });
    // The site's own !important rules beat an injected stylesheet, so these are removed outright.
    await page.evaluate(() => {
        for (const element of document.querySelectorAll('header.site, .nextj')) element.remove();
    });
    return page;
}

/** Draws the hero in its Space view (the ISS on its ground track), with the domain bar below it. */
async function renderHero(): Promise<void> {
    const page = await openSite(HERO_VIEWPORT_WIDTH, 860);
    await page.waitForTimeout(3000);
    await page.click('#gllayers button[data-l=space]');
    await page.mouse.move(1, 1);
    await page.waitForTimeout(SETTLE_MILLISECONDS);
    const heroBox = await page.evaluate(() => {
        const hero = document.querySelector('#hero');
        const domainBar = document.querySelector('.glfigs');
        if (!hero || !domainBar) throw new Error('Hero layout not found on the site');
        return {
            top: hero.getBoundingClientRect().top,
            bottom: domainBar.getBoundingClientRect().bottom,
        };
    });
    await page.screenshot({
        path: resolve(OUTPUT_DIRECTORY, 'hero.jpg'),
        type: 'jpeg',
        quality: 88,
        clip: {
            x: 0,
            y: heroBox.top,
            width: HERO_VIEWPORT_WIDTH,
            height: heroBox.bottom - heroBox.top,
        },
    });
    await page.context().browser()?.close();
}

/**
 * Clears a template section down to its head (logo mark + giant word), so the
 * section can be filled with one picture's content and screenshotted alone.
 */
async function isolateSectionHead(page: Page, sectionSelector: string): Promise<void> {
    await page.evaluate((selector) => {
        const section = document.querySelector<HTMLElement>(selector);
        const wrap = section?.querySelector<HTMLElement>('.wrap');
        if (!section || !wrap) throw new Error(`Section ${selector} not found on the site`);
        for (const child of [...wrap.children]) {
            if (!child.classList.contains('shead')) (child as HTMLElement).style.display = 'none';
        }
        const lede = wrap.querySelector<HTMLElement>('.shead .lede');
        if (lede) lede.style.display = 'none';
        // Trim the band to the heading: the README text follows straight after.
        const sectionHead = wrap.querySelector<HTMLElement>('.shead');
        if (sectionHead) sectionHead.style.marginBottom = '0';
        section.style.setProperty('padding-bottom', '36px', 'important');
        section.style.setProperty('padding-top', '56px', 'important');
    }, sectionSelector);
}

/** Draws each giant section word on its band. */
async function renderSectionHeads(page: Page): Promise<void> {
    for (const tone of ['plain', 'alt'] as const) {
        await isolateSectionHead(page, TEMPLATE_SECTION_BY_TONE[tone]);
    }
    for (const head of SECTION_HEADS) {
        const sectionSelector = TEMPLATE_SECTION_BY_TONE[head.tone];
        await page.evaluate(
            ({ selector, word, giantRatio }) => {
                const giant = document.querySelector<HTMLElement>(`${selector} h2.giant`);
                const wrap = document.querySelector<HTMLElement>(`${selector} .wrap`);
                if (!giant || !wrap) throw new Error(`Giant word not found in ${selector}`);
                giant.textContent = word;
                const columnWidth =
                    wrap.clientWidth - parseFloat(getComputedStyle(wrap).paddingLeft) * 2;
                const fontSize = columnWidth * giantRatio;
                giant.style.fontSize = `${fontSize}px`;
                // The site pulls the word left by its side bearing (-.04em at its size).
                giant.style.marginLeft = `${-0.0347 * fontSize}px`;
            },
            { selector: sectionSelector, word: head.word, giantRatio: SITE_GIANT_TO_COLUMN_RATIO },
        );
        await page.locator(sectionSelector).screenshot({
            path: resolve(OUTPUT_DIRECTORY, `head-${head.fileSlug}.png`),
        });
    }
}

/** Draws the bold-label lists, reusing the site's off-grid list styling. */
async function renderLabelLists(page: Page): Promise<void> {
    for (const list of LABEL_LISTS) {
        const sectionSelector = TEMPLATE_SECTION_BY_TONE[list.tone];
        await page.evaluate(
            ({ selector, columns, templateSelector }) => {
                const section = document.querySelector<HTMLElement>(selector);
                const wrap = section?.querySelector<HTMLElement>('.wrap');
                const template = document.querySelector<HTMLElement>(templateSelector);
                if (!section || !wrap || !template)
                    throw new Error('List template not found on the site');
                for (const child of [...wrap.children])
                    (child as HTMLElement).style.display = 'none';
                wrap.querySelector('.readme-art')?.remove();
                const listBlock = template.cloneNode(false) as HTMLElement;
                listBlock.classList.add('readme-art');
                listBlock.style.display = '';
                for (const column of columns) {
                    const columnBlock = document.createElement('div');
                    const heading = document.createElement('h3');
                    heading.textContent = column.heading;
                    const itemList = document.createElement('ul');
                    for (const item of column.items) {
                        const listItem = document.createElement('li');
                        const label = document.createElement('b');
                        label.textContent = item.label;
                        const caption = document.createElement('span');
                        caption.textContent = item.caption;
                        listItem.append(label, caption);
                        itemList.append(listItem);
                    }
                    columnBlock.append(heading, itemList);
                    listBlock.append(columnBlock);
                }
                wrap.append(listBlock);
                section.style.setProperty('padding-top', '8px', 'important');
                section.style.setProperty('padding-bottom', '40px', 'important');
            },
            {
                selector: sectionSelector,
                columns: list.columns,
                templateSelector: '#offgrid .oglists',
            },
        );
        await page.locator(sectionSelector).screenshot({
            path: resolve(OUTPUT_DIRECTORY, `list-${list.fileSlug}.png`),
        });
    }
}

/** Draws each numbered row on its own, reusing the site's SET UP step row. */
async function renderRowGroups(page: Page): Promise<void> {
    for (const group of ROW_GROUPS) {
        for (const row of group.rows) {
            await page.evaluate((rowText) => {
                const firstRow = document.querySelector<HTMLElement>('#install .acc .st');
                const accordion = firstRow?.parentElement;
                if (!firstRow || !accordion) throw new Error('Step row not found on the site');
                const section = document.querySelector<HTMLElement>('#install');
                const wrap = section?.querySelector<HTMLElement>('.wrap');
                if (!section || !wrap) throw new Error('Set up section not found on the site');
                for (const child of [...wrap.children]) {
                    (child as HTMLElement).style.display = child.classList.contains('starter')
                        ? ''
                        : 'none';
                }
                for (const sibling of [...accordion.children]) {
                    (sibling as HTMLElement).style.display = sibling === firstRow ? '' : 'none';
                }
                const setText = (selector: string, text: string): void => {
                    const element = firstRow.querySelector(selector);
                    if (element) element.textContent = text;
                };
                setText('.sh em', rowText.number);
                setText('.sh b', rowText.title);
                setText('.sh span', rowText.caption);
            }, row);
            await page
                .locator('#install .acc .st')
                .first()
                .screenshot({
                    path: resolve(OUTPUT_DIRECTORY, `row-${group.filePrefix}-${row.number}.png`),
                });
        }
    }
}

/** Draws the footer's logo mark and faint giant SENTINEL, without the link columns (they can't be clicked in a picture). */
async function renderFooter(page: Page): Promise<void> {
    await page.evaluate(() => {
        const linkGrid = document.querySelector<HTMLElement>('footer.site .fgrid');
        if (linkGrid) linkGrid.style.display = 'none';
        const footer = document.querySelector<HTMLElement>('footer.site');
        if (footer) footer.style.setProperty('padding-top', '8px', 'important');
    });
    await page.locator('footer.site').screenshot({ path: resolve(OUTPUT_DIRECTORY, 'footer.png') });
}

mkdirSync(OUTPUT_DIRECTORY, { recursive: true });
await renderHero();
const sectionPage = await openSite(SECTION_VIEWPORT_WIDTH, 900);
await sectionPage.waitForTimeout(SETTLE_MILLISECONDS);
await renderSectionHeads(sectionPage);
await renderLabelLists(sectionPage);
await renderRowGroups(sectionPage);
await renderFooter(sectionPage);
await sectionPage.context().browser()?.close();
console.log(`README artwork written to ${OUTPUT_DIRECTORY}`);
