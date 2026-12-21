// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { after, before, describe, it } from 'node:test';
import { chromium, type Browser, type Page } from 'playwright';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { baseHost } from './helpers/host.ts';

const tool = await loadTool('agenda', path => readFile(new URL('../community/' + path, import.meta.url), 'utf8'));
const skip = !existsSync(chromium.executablePath()) && 'Install Playwright Chromium for Agenda browser coverage';
let browser: Browser;
type Screen = HTMLElement & { __lollyPresentation: { prepare(format: string, opts: Record<string, unknown>): () => void; kit(): {readme:string;variants:Array<{name:string;markup:string;static?:boolean}>} } };
type ClockCanvas = HTMLCanvasElement & { __lollyFrameDriven: boolean; __lollyFrameRender(time: number, duration: number): void };
async function open(values: Record<string, unknown> = {}, width = 1280, height = 720, scripts = true, noGl = false, hostOverrides: Record<string,unknown> = {}): Promise<Page> {
  const runtime = await createRuntime(tool, baseHost(hostOverrides), { now: '2026-10-14T09:30', ...values });
  const page = await browser.newPage({ viewport: { width, height }, javaScriptEnabled: scripts });
  if (noGl) await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      return type === 'webgl2' ? null : Reflect.apply(get, this, [type, ...args]);
    } as typeof get;
  });
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body:
    `<meta charset="utf-8"><style>html,body{margin:0;width:100%;height:100%}${tool.styles}</style><body data-lolly-portable><div style="width:100%;height:100%">${runtime.getHydrated()}</div></body>` }));
  await page.goto('http://agenda.test/');
  if (scripts) await page.waitForFunction(() => !!(document.querySelector('[data-portable-root]') as Screen)?.__lollyPresentation);
  return page;
}

describe('Agenda browser presentation', { skip }, () => {
  before(async () => { browser = await chromium.launch({ headless: true }); });
  after(async () => { await browser?.close(); });

  it('recomposes at landscape, portrait, square and ribbon sizes without horizontal overflow', async () => {
    for (const [layout, width, height] of [['overview',1920,1080],['overview',1080,1920],['overview',1080,1080],['ribbon',1920,320]] as const) {
      const sessions = { columns: ['Date','Start','End','Title','Speaker','Track','Room'], rows: Array.from({length: 4}, (_, i) => ['2026-10-14','09:00','10:00', i ? 'Another session' : 'Making a long conference title readable for every audience, every room and every screen without losing its words', 'A speaker', 'Design', 'Room ' + i]) };
      const page = await open({ layout, sessions }, width, height);
      try {
        const bounds = await page.locator('[data-portable-root]').evaluate(root => ({
          horizontal: root.scrollWidth - root.clientWidth,
          vertical: root.querySelector('.ag-scene-list')!.scrollHeight - root.querySelector('.ag-scene-list')!.clientHeight,
        }));
        assert.ok(bounds.horizontal <= 1, `${layout} ${width}x${height}: width`);
        assert.ok(bounds.vertical <= 1, `${layout} ${width}x${height}: height`);
      } finally { await page.close(); }
    }
  });


  it('keeps every style readable on phones, tablets and horizontal phones', async () => {
    const sessions = { columns: ['Date','Start','End','Title','Speaker','Track','Room'], rows: [
      ['2026-10-14','09:00','10:00','Designing a useful programme for people in every room','Maya Lindqvist','Design','Auditorium'],
      ['2026-10-14','10:00','11:00','Making accessible interfaces feel expressive and full of character','Ana Kovač','Practice','Studio 1'],
    ] };
    for (const style of ['editorial','minimal','night','swiss','broadcast','gallery','festival','quiet','signal','orbit']) {
      for (const [width,height] of [[320,740],[390,844],[844,390],[768,1024]]) {
        const page = await open({style,sessions,brandLogo:false},width,height);
        try {
          const state = await page.locator('[data-portable-root]').evaluate(root => {
            const canvas = root.querySelector('canvas') as ClockCanvas;
            canvas.__lollyFrameDriven = true;
            canvas.__lollyFrameRender(.04,60);
            const list = root.querySelector('.ag-scene-list')!;
            const titles = [...root.querySelectorAll<HTMLElement>('.ag-live .ag-title-text')];
            return {
              report: JSON.parse((root as HTMLElement).dataset.coverage!),
              overflow: Math.max(root.scrollWidth-root.clientWidth,list.scrollHeight-list.clientHeight),
              titles: titles.map(node => ({size:parseFloat(getComputedStyle(node).fontSize), clipped:node.scrollWidth>node.clientWidth+1, transform:getComputedStyle(node).transform})),
              dateCount:root.querySelectorAll('.ag-live .ag-card-date').length,
              times:root.querySelectorAll('.ag-live .ag-session-start').length,
            };
          });
          const context = `${style} ${width}x${height}`;
          assert.equal(state.report.complete,true,context + ': ' + state.report.issues.join('; '));
          assert.equal(state.report.items.length,2,context);
          assert.ok(state.overflow<=1,context + ': overflow');
          assert.ok(state.titles.length>0 && state.times===state.titles.length,context);
          assert.equal(state.dateCount,0,context + ': repeated date');
          for (const title of state.titles) {
            assert.ok(title.size>=22,context + ': small title');
            assert.equal(title.clipped,false,context + ': clipped title');
            assert.equal(title.transform,'none',context + ': moving title');
          }
        } finally { await page.close(); }
      }
    }
  });


  it('keeps text contrast on coloured tickets and the broadcast heading', async () => {
    function luminance(rgb: number[]): number {
      const [r,g,b] = rgb.map(value => value/255 <= .04045 ? value/255/12.92 : ((value/255+.055)/1.055)**2.4);
      return r!*.2126 + g!*.7152 + b!*.0722;
    }
    for (const accent of ['#008a57','#da1889','#00a886','#f9c140']) {
      for (const style of ['festival','broadcast','signal']) {
        const tokens = {resolve:async (ref:string) => ({'color.semantic.primary':accent,'color.semantic.secondary':'#437bd3','color.semantic.surface':'#ffffff','color.semantic.text':'#14181f'} as Record<string,string>)[ref.replace(/[{}]/g,'')] || '', colors:async()=>[]};
        const page = await open({style},390,844,true,false,{tokens});
        try {
          const colours = await page.locator(style==='festival' ? '.ag-live article' : '.ag-live header').evaluateAll(nodes => nodes.map(node => {
            const css = getComputedStyle(node);
            return [css.color,css.backgroundColor].map(value => value.match(/[\d.]+/g)!.slice(0,3).map(Number));
          }));
          for (const [ink,paper] of colours) {
            const a=luminance(ink!), b=luminance(paper!);
            assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,`${style} ${accent}: text contrast`);
          }
        } finally {await page.close();}
      }
    }
  });


  it('keeps session photos separate from titles and times', async () => {
    const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jF1kAAAAASUVORK5CYII=';
    const sessions = {columns:['Date','Start','End','Title','Room','Image'],rows:[['2026-10-14','09:00','10:00','Making room for everyone','Auditorium',image]]};
    for (const [layout,style] of [['page','festival'],['spotlight','editorial'],['overview','gallery']] as const) {
      const page=await open({layout,style,sessions,brandLogo:false},390,844);
      try {
        const bounds=await page.locator('.ag-live article').first().evaluate(card => {
          const photo=card.querySelector('.ag-session-photo')!.getBoundingClientRect();
          const title=card.querySelector('.ag-card-title')!.getBoundingClientRect();
          return {photoWidth:photo.width,overlap:photo.bottom>title.top+1 && photo.top<title.bottom-1 && photo.right>title.left+1 && photo.left<title.right-1};
        });
        assert.ok(bounds.photoWidth>50,layout);
        assert.equal(bounds.overlap,false,layout);
      } finally {await page.close();}
    }
  });


  it('fits the starting-soon countdown and custom message together', async () => {
    const template = JSON.parse(await readFile(new URL('../community/agenda/templates/starting-soon.json',import.meta.url),'utf8'));
    const page=await open({...template.values,brandLogo:false},1280,720);
    try {
      const report=JSON.parse((await page.locator('[data-portable-root]').getAttribute('data-coverage'))!);
      assert.equal(report.complete,true,report.issues.join('; '));
      assert.equal(await page.locator('.ag-live .ag-countdown').count(),1);
    } finally {await page.close();}
  });

  it('groups days once and respects hidden speaker and room details', async () => {
    const sessions = { columns: ['Date','Start','End','Title','Speaker','Room'], rows: [
      ['2026-10-14','09:00','10:00','Opening session','A speaker','Room A'],
      ['2026-10-15','09:00','10:00','Second day','Another speaker','Room B'],
    ] };
    for (const layout of ['overview','page']) {
      const page = await open({layout,sessions,showSpeakers:false,showRooms:false},390,844);
      try {
        assert.equal(await page.locator('.ag-live .ag-speaker-name, .ag-live .ag-session-room, .ag-live .ag-card-date').count(),0);
        if (layout==='page') {
          assert.equal(await page.locator('.ag-day-marker').count(),2);
          assert.match(await page.locator('.ag-day-marker').first().innerText(),/October/);
          assert.equal(await page.locator('.ag-page-results article').count(),2);
          await page.locator('.ag-calendar-actions summary').click();
          assert.equal(await page.getByRole('button',{name:'Calendar: selected',exact:true}).isVisible(),true);
          assert.equal(await page.locator('.ag-page-controls select').first().evaluate(node=>node.clientWidth>=130),true);
        } else {
          const report = JSON.parse((await page.locator('[data-portable-root]').getAttribute('data-coverage'))!);
          assert.equal(report.scenes,2);
          assert.equal(await page.locator('.ag-live article').count(),1);
          assert.match(await page.locator('.ag-section-label').innerText(),/October/);
        }
      } finally { await page.close(); }
    }
  });

  it('uses the design system type roles and radius in the rendered programme', async () => {
    const slots:Record<string,unknown>={
      'font.brand':'Arial','font.display':'Georgia',
      'typography.display':{fontFamily:'Georgia',fontWeight:400},
      'typography.heading':{fontFamily:'Georgia',fontWeight:400},
      'shape.radius':{value:24,unit:'px'},'space.base':{value:5,unit:'px'},
    };
    const tokens={resolve:async(ref:string)=>slots[ref.replace(/[{}]/g,'')] ?? '',colors:async()=>[]};
    for (const style of ['festival','editorial','quiet','gallery']) {
      const page=await open({style,brandLogo:false},390,844,true,false,{tokens});
      try {
        const appearance=await page.locator('[data-portable-root]').evaluate(root=>({
          headingFont:getComputedStyle(root.querySelector('h1')!).fontFamily,
          headingWeight:getComputedStyle(root.querySelector('h1')!).fontWeight,
          titleFont:getComputedStyle(root.querySelector('.ag-card-title')!).fontFamily,
          titleWeight:getComputedStyle(root.querySelector('.ag-card-title')!).fontWeight,
          radius:parseFloat(getComputedStyle(root.querySelector('article')!).borderTopLeftRadius),
          spacing:getComputedStyle(root).getPropertyValue('--ag-space').trim(),
          inventedMark:!!root.querySelector('.ag-head-art'),
        }));
        assert.match(appearance.headingFont,/Georgia/);
        assert.match(appearance.titleFont,/Georgia/);
        assert.equal(appearance.headingWeight,'400');
        assert.equal(appearance.titleWeight,'400');
        assert.equal(appearance.spacing,'1.25');
        assert.equal(appearance.inventedMark,false);
        if (style==='festival') assert.ok(Math.abs(appearance.radius-24*390/1080)<.1);
      } finally {await page.close();}
    }
  });

  it('keeps three fitting sessions instead of halving a nearly full scene', async () => {
    const page=await open({style:'festival',brandLogo:false},900,1200);
    try {
      const height=await page.locator('.ag-scene-list').evaluate(node=>(node.clientHeight - 2*parseFloat(getComputedStyle(node).gap))/3.2);
      await page.addStyleTag({content:'.ag-screen-card{min-height:'+height+'px!important}'});
      await page.setViewportSize({width:901,height:1200});
      await page.waitForFunction(()=>document.querySelectorAll('.ag-live article').length===3);
      const report=JSON.parse((await page.locator('[data-portable-root]').getAttribute('data-coverage'))!);
      assert.equal(report.complete,true);
      assert.equal(new Set(report.items.map((item:{id:string})=>item.id)).size,12);
    } finally {await page.close();}
  });

  it('seeks directly to the same text and shader frame and wraps under reduced motion', async () => {
    const page = await open();
    try {
      assert.equal(await page.evaluate(() => {
        const root = document.querySelector('[data-portable-root]')!, canvas = root.querySelector('canvas') as ClockCanvas;
        canvas.__lollyFrameDriven = true;
        const sample = (t: number) => { canvas.__lollyFrameRender(t, 60); return root.querySelector('.ag-live')!.innerHTML + canvas.toDataURL(); };
        const first = sample(.2); sample(.8); return first === sample(.2);
      }), true);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(() => {
        // Playback replaces title nodes; read both styles from the current node.
        const style = getComputedStyle(document.querySelector('.ag-title-text')!);
        return style.whiteSpace === 'normal' && style.transform === 'none';
      });
    } finally { await page.close(); }
  });

  it('restores the interactive programme after a rejected short movie export', async () => {
    const page = await open({ layout: 'page' }, 390, 844);
    try {
      const state = await page.evaluate(() => {
        const root = document.querySelector('[data-portable-root]') as Screen;
        let message = '';
        try { root.__lollyPresentation.prepare('mp4', { width: 1280, height: 720, duration: 1, durationUserSet: true }); }
        catch (error) { message = (error as Error).message; }
        return { message, page: root.classList.contains('ag-page'), search: !!root.querySelector('input[type=search]'), width: root.style.width };
      });
      assert.match(state.message, /needs .* seconds/);
      assert.equal(state.page, true); assert.equal(state.search, true); assert.equal(state.width, '');
      await page.getByRole('searchbox').fill('no session matches this');
      assert.equal(await page.locator('.ag-page-results article').count(), 0);
    } finally { await page.close(); }
  });

  it('keeps a readable programme without scripts or WebGL', async () => {
    for (const scripts of [false, true]) {
      const page = await open({ layout: 'page' }, 320, 700, scripts, true);
      try {
        const selector = scripts ? '.ag-page-results article' : '.ag-fallback article';
        assert.ok(await page.locator(selector).count() > 0);
        assert.equal(await page.locator('[data-portable-root]').evaluate(root => root.scrollWidth <= root.clientWidth + 1), true);
      } finally { await page.close(); }
    }
  });

  it('lays out physical print pages in their requested units', async () => {
    const page = await open();
    try {
      const size = await page.evaluate(() => {
        const root = document.querySelector('[data-portable-root]') as Screen;
        const restore = root.__lollyPresentation.prepare('pdf', {width:210,height:297,unit:'mm'});
        const bounds = root.querySelector('[data-pdf-page]')!.getBoundingClientRect();
        const result = {width:bounds.width,height:bounds.height}; restore(); return result;
      });
      assert.ok(Math.abs(size.width - 210 * 96 / 25.4) < .1);
      assert.ok(Math.abs(size.height - 297 * 96 / 25.4) < .1);
    } finally { await page.close(); }
  });

  it('captures one thumbnail scene while full programme exports still require every page', async () => {
    const sessions = { columns: ['Date','Start','End','Title','Speaker','Room'], rows: Array.from({length: 30}, (_, i) => ['2026-10-14','09:00','12:00','Session ' + i,'Speaker ' + i,'Room ' + i]) };
    const page = await open({sessions},1280,720);
    try {
      const result = await page.evaluate(() => {
        const root = document.querySelector('[data-portable-root]') as Screen;
        let fullError = '';
        try { root.__lollyPresentation.prepare('svg',{width:1280,height:720}); }
        catch (error) { fullError = String(error); }
        const restore = root.__lollyPresentation.prepare('svg',{width:1280,height:720,thumbnail:true});
        const titles = [...root.querySelectorAll('.ag-live .ag-title-text')].map(node => node.textContent);
        const pages = root.querySelectorAll('[data-pdf-page]').length;
        restore();
        return {fullError,titles,pages,restored:!root.classList.contains('ag-export-pages')};
      });
      assert.match(result.fullError,/full programme needs/);
      assert.ok(result.titles.includes('Session 0'));
      assert.ok(result.titles.length < 30);
      assert.equal(result.pages,0);
      assert.equal(result.restored,true);
    } finally { await page.close(); }
  });

  it('keeps playback controls reachable from the attendee page and returns to reading', async () => {
    const page = await open({layout:'page'},390,844);
    try {
      await page.getByRole('button',{name:'Play overview',exact:true}).click();
      await page.getByRole('button',{name:'Pause',exact:true}).click();
      assert.equal(await page.locator('.ag-paused').count(),1);
      await page.getByRole('button',{name:'Programme',exact:true}).click();
      await page.getByRole('searchbox').fill('no session matches');
      assert.equal(await page.getByText('No sessions match these filters.').isVisible(),true);
    } finally { await page.close(); }
  });

  it('keeps room variants operational when the source is a legacy print layout', async () => {
    const page = await open({layout:'grid'});
    try {
      const kit = await page.locator('[data-portable-root]').evaluate(root => (root as Screen).__lollyPresentation.kit());
      const variants = kit.variants;
      assert.match(kit.readme, /Snapshot.*Reference time:/);
      assert.doesNotMatch(kit.readme, /follow the device clock/);
      const room = variants.find(v=>v.name.startsWith('room-'))!;
      assert.ok(room);
      assert.doesNotMatch(room.markup,/class="[^"]*ag-legacy/);
      const contact=variants.find(v=>v.name==='contact-sheet')!;
      assert.equal(contact.static,true);
      assert.match(contact.markup,/ag-contact-sheet/);
      const result=await page.evaluate(() => {
        const root=document.querySelector('[data-portable-root]') as Screen;
        const restoreThumb=root.__lollyPresentation.prepare('svg',{width:1280,height:720,thumbnail:true});
        const thumbnailLegacy=root.classList.contains('ag-legacy');restoreThumb();
        const restore=root.__lollyPresentation.prepare('pdf',{width:1280,height:720});
        const pages=root.querySelectorAll('[data-pdf-page]').length;
        const hidden=root.classList.contains('ag-legacy');restore();return {pages,hidden,thumbnailLegacy,restored:root.classList.contains('ag-legacy')};
      });
      assert.ok(result.pages>0);assert.equal(result.hidden,false);assert.equal(result.thumbnailLegacy,true);assert.equal(result.restored,true);
    } finally {await page.close();}
  });

  it('reports complete scene coverage and allows time to read every wrapped title', async () => {
    const sessions={columns:['Date','Start','End','Title','Room'],rows:Array.from({length:12},(_,i)=>['2026-10-14','09:00','12:00','A long session title about '+('accessible international programmes and useful details '.repeat(4))+i,'Room '+i])};
    const page=await open({sessions,layout:'overview'},1920,1080);
    try {
      const report=JSON.parse((await page.locator('[data-portable-root]').getAttribute('data-coverage'))!);
      assert.equal(report.complete,true);assert.equal(report.items.length,12);assert.ok(report.titlePixels>20);assert.ok(report.anchorPixels>10);assert.ok(report.seconds>=report.scenes*12);
      await page.getByRole('button',{name:'Scenes and coverage',exact:true}).click();
      assert.equal(await page.locator('.ag-coverage .ag-contact-item').count(),report.scenes);
    } finally {await page.close();}
  });
});
