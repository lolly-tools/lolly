// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createMockHost } from '@lolly-tools/core';
import { evaluateDesignTool, validateDesignTool, type DesignToolDefinitionV1 } from '@lolly-tools/core/design-tool-v1';
import { compileDesignTool } from '../engine/src/design-tool/compiler.ts';
import { makeDesignInput } from '../engine/src/design-tool/draft.ts';
import { designExportSize } from '../engine/src/design-tool/policy.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { buildLollyFile, readLollyFile, extractBundledTool } from '../shells/web/src/lib/lolly-pack.ts';

export function rulesFixture(): DesignToolDefinitionV1 {
  return {
    schemaVersion: 1, compilerVersion: 1, rendererDigest: 'fixture', css: '', dependencies: [],
    id: 'welcome-card-fixture', name: 'Welcome card', version: '1.0.0', presentation: 'sidebar', formats: ['png', 'svg', 'pdf'],
    defaultVariant: 'light',
    variants: [
      { id: 'light', label: 'Light', width: 800, height: 400, background: '#ffffff', boxes: [{ id: 'title', text: 'Welcome', x: 40, y: 40, w: 700, h: 100, font: 'sans', fontSize: 48, fg: '#111111', plainText: true }] },
      { id: 'dark', label: 'Dark', width: 400, height: 600, background: '#111111', boxes: [{ id: 'title-dark', text: 'Welcome', x: 40, y: 40, w: 320, h: 150, font: 'sans', fontSize: 48, fg: '#ffffff', plainText: true }] },
    ],
    inputs: [
      { input: { id: 'theme', label: 'Theme', type: 'select', default: 'light', options: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }] }, targets: [] },
      { input: { id: 'firstname', label: 'First name', type: 'text', default: 'Sam', required: true, maxLength: 40 }, common: { key: 'firstname', subject: 'person', source: 'brief' }, text: { mode: 'shrink', min: 24, max: 48, wrap: true }, targets: [{ variantId: 'light', layerId: 'title', property: 'text' }, { variantId: 'dark', layerId: 'title-dark', property: 'text' }] },
    ],
    choices: [{ inputId: 'theme', options: [{ value: 'light', label: 'Light', variantId: 'light', writes: [] }, { value: 'dark', label: 'Dark', variantId: 'dark', writes: [] }] }], recipes: [],
  };
}

test('rules reject conflicting ownership and keep common text across artboards', () => {
  const d = rulesFixture();
  assert.deepEqual(validateDesignTool(d), []);
  assert.equal(evaluateDesignTool(d, { theme: 'dark', firstname: 'Andy' }).variant.boxes[0]!.text, 'Andy');
  assert.equal(d.variants[1]!.boxes[0]!.text, 'Welcome');
  d.choices[0]!.options[1]!.writes.push({ variantId: 'dark', layerId: 'title-dark', property: 'text', value: 'Theme text' });
  assert.ok(validateDesignTool(d).some(i => i.code === 'ownership'));
  d.choices[0]!.options[1]!.fixedInputs = ['firstname'];
  assert.equal(evaluateDesignTool(d, { theme: 'dark', firstname: 'Bypass' }).variant.boxes[0]!.text, 'Theme text');
});

test('required-line layers cannot be direct editable targets', () => {
  const draft = rulesFixture();
  draft.variants[0]!.boxes[0]!.line = 'interpreter';
  assert.equal(makeDesignInput(draft, 'title', 'text'), null);
  assert.ok(validateDesignTool(draft).some(finding => finding.code === 'required-line' && finding.layerId === 'title'));
  draft.inputs[1]!.targets = [];
  draft.recipes = [{ target: { variantId: 'light', layerId: 'title', property: 'text' }, parts: [{ literal: 'Call ' }, { inputId: 'firstname' }] }];
  assert.ok(!validateDesignTool(draft).some(finding => finding.code === 'required-line'));
  const result = evaluateDesignTool(draft, { firstname: '555 0142' });
  assert.deepEqual(result.variant.boxes[0]!.lineFields, { firstname: '555 0142' });
});

test('compiler mounts the ordinary runtime with literal inputs and no editor payload', async () => {
  const renderer = { source: await readFile('community/design/assets/rules-renderer.js', 'utf8'), styles: await readFile('community/design/styles.css', 'utf8') };
  const compiled = compileDesignTool(rulesFixture(), renderer);
  const tool = await loadTool(compiled.manifest.id, async path => String(compiled.files[path.slice(compiled.manifest.id.length + 1)] ?? ''));
  const runtime = await createRuntime(tool, createMockHost(), { firstname: '**Sam** <script>' });
  assert.deepEqual(runtime.getModel().map(i => i.id), ['theme', 'firstname']);
  assert.match(runtime.getHydrated(), /\*\*Sam\*\* &lt;script&gt;/);
  assert.doesNotMatch(runtime.getHydrated(), /data-canvas-input|data-penpot-doc|<script/);
  assert.deepEqual(runtime.hookErrors, []);
  await assert.rejects(runtime.setInput('boxes', []), /fixed by the designer/);
  await assert.rejects(runtime.applyPatch({boxes:[]}), /fixed by the designer/);
  await assert.rejects(runtime.setInput('firstname', 'a'.repeat(41)), /full value has been kept/);
  await runtime.setInput('theme', 'dark');
  assert.match(runtime.getHydrated(), /data-design-width="400"/);
  assert.throws(() => designExportSize(compiled.manifest.designTool!, { theme: 'dark' }, 'pptx'), /not enabled/);
  assert.throws(() => designExportSize(compiled.manifest.designTool!, { theme: 'dark' }, 'png', 800, 400), /proportions/);
  runtime.destroy();
});

test('recipient instructions and secondary placement survive compilation without changing the policy order', async () => {
  const draft = rulesFixture(); draft.description = 'Enter a name, then download your card.';
  draft.inputs[0]!.input.section = 'More options';
  const compiled = compileDesignTool(draft, { source: await readFile('community/design/assets/rules-renderer.js', 'utf8'), styles: '' });
  assert.equal(compiled.manifest.description, draft.description);
  assert.deepEqual(compiled.manifest.inputs.map(input => input.id), ['firstname', 'theme']);
  assert.deepEqual(draft.inputs.map(field => field.input.id), ['theme', 'firstname']);
  draft.description = 'x'.repeat(2001);
  assert.ok(validateDesignTool(draft).some(issue => issue.code === 'description'));
});

test('tool packages round-trip without a session and keep old session writers compatible', async () => {
  const renderer = { source: await readFile('community/design/assets/rules-renderer.js', 'utf8'), styles: await readFile('community/design/styles.css', 'utf8') };
  const compiled = compileDesignTool(rulesFixture(), renderer);
  const files = Object.fromEntries(Object.entries(compiled.files).map(([path, value]) => [path, typeof value === 'string' ? new TextEncoder().encode(value) : value]));
  const pack = await buildLollyFile({ kind: 'tool', session: null, toolId: compiled.manifest.id, userAssets: [], tool: { id: compiled.manifest.id, version: '1.0.0', trust: 'custom', files } });
  const parsed = await readLollyFile(new Uint8Array(await pack.blob.arrayBuffer()));
  assert.equal(parsed.manifest.minReader, 2);
  assert.equal(parsed.manifest.kind, 'tool');
  assert.equal(parsed.session, null);
  assert.equal(parsed.files['session.json'], undefined);
  assert.deepEqual(extractBundledTool(parsed)?.files['hooks.js'], files['hooks.js']);
  const legacy = await buildLollyFile({ session: { heading: 'Existing session' }, toolId: 'existing-tool', userAssets: [] });
  assert.equal(legacy.manifest.minReader, 1);
  assert.deepEqual((await readLollyFile(new Uint8Array(await legacy.blob.arrayBuffer()))).session, { heading: 'Existing session' });
});

test('choice defaults change untouched fields and preserve reader content', async () => {
  const d = rulesFixture();
  d.choices[0]!.options[0]!.defaults = {firstname:'Day'};
  d.choices[0]!.options[1]!.defaults = {firstname:'Night'};
  const compiled = compileDesignTool(d,{source:await readFile('community/design/assets/rules-renderer.js','utf8'),styles:''});
  const tool = await loadTool(d.id, async p => String(compiled.files[p.slice(d.id.length + 1)] || ''));
  const runtime = await createRuntime(tool,createMockHost());
  assert.equal(runtime.getModel().find(i => i.id === 'firstname')?.value,'Day');
  await runtime.setInput('theme','dark');
  assert.equal(runtime.getModel().find(i => i.id === 'firstname')?.value,'Night');
  await runtime.setInput('firstname','Reader'); await runtime.setInput('theme','light');
  assert.equal(runtime.getModel().find(i => i.id === 'firstname')?.value,'Reader');
  runtime.destroy();
});

test('strict worker evaluates the shared renderer and rejects ambient execution', async () => {
  const {createNodeHookExecutor} = await import('@lolly-tools/node-shell/hook-worker');
  const d = rulesFixture(); const compiled = compileDesignTool(d,{source:await readFile('community/design/assets/rules-renderer.js','utf8'),styles:''});
  const tool = await loadTool(d.id, async p => String(compiled.files[p.slice(d.id.length + 1)] || ''),{trustClass:'sideloaded-consented'});
  const runtime = await createRuntime(tool,createMockHost(),{firstname:'Isolated'}, {hookExecutor:createNodeHookExecutor({strict:true})});
  try { assert.match(runtime.getHydrated(),/Isolated/); assert.deepEqual(runtime.hookErrors,[]); }
  finally { runtime.destroy(); }
});

test('ranges reject invalid raw input and block stale output until corrected', async () => {
  const d = rulesFixture();
  d.inputs.push({input:{id:'size',label:'Size',type:'number',min:24,max:48,step:2,default:48},targets:[{variantId:'light',layerId:'title',property:'fontSize'}]});
  const compiled = compileDesignTool(d,{source:await readFile('community/design/assets/rules-renderer.js','utf8'),styles:''});
  const tool = await loadTool(d.id, async p => String(compiled.files[p.slice(d.id.length + 1)] || ''));
  const runtime = await createRuntime(tool,createMockHost());
  for (const value of [25,49,NaN,Infinity]) await assert.rejects(runtime.setInput('size',value),/steps of 2/);
  await assert.rejects(runtime.export({},'png'),/steps of 2/);
  await runtime.setInput('size',40);
  await assert.rejects(runtime.export({},'png'),{code:'NEEDS_BROWSER'});
  runtime.destroy();
});

test('common inputs retain full raw names with per-output errors and detachment', async () => {
  const {commonInputKit,applyKit,captureKitEdits,kitRowIssues} = await import('../shells/web/src/pro/kit-model.ts');
  const first = compileDesignTool(rulesFixture(),{source:'',styles:''}).manifest;
  const second = structuredClone(first); second.id = 'second-card'; second.designTool!.inputs[1]!.input.maxLength = 4;
  const rows = [{toolId:first.id,manifest:first,values:{firstname:'Sam'}},{toolId:second.id,manifest:second,values:{firstname:'Sam'}}];
  const kit = commonInputKit(rows);
  kit.brief['person-firstname'] = 'Longname'; applyKit(kit,rows);
  assert.equal(rows[0]!.values.firstname,'Longname'); assert.equal(rows[1]!.values.firstname,'Longname');
  assert.equal(kitRowIssues(kit,rows).length,1);
  rows[1]!.values.firstname = 'Jo'; captureKitEdits(kit,rows);
  kit.brief['person-firstname'] = 'Ann'; applyKit(kit,rows);
  assert.equal(rows[0]!.values.firstname,'Ann'); assert.equal(rows[1]!.values.firstname,'Jo');
  kit.detached['asset-2'] = []; applyKit(kit,rows); assert.equal(rows[1]!.values.firstname,'Ann');
});

test('Node and web readers agree on the tool payload and reject altered bytes', async () => {
  const {readLollyFile: readNode} = await import('@lolly-tools/node-shell/lolly-file');
  const {unzipSync,zipSync} = await import('fflate');
  const d = rulesFixture(); const compiled = compileDesignTool(d,{source:'',styles:''});
  const pack = await buildLollyFile({kind:'tool',session:null,toolId:d.id,toolVersion:d.version,name:d.name,userAssets:[],tool:{id:d.id,version:d.version,trust:'custom',files:Object.fromEntries(Object.entries(compiled.files).map(([p,v]) => [p,typeof v === 'string' ? new TextEncoder().encode(v) : v]))}});
  const bytes = new Uint8Array(await pack.blob.arrayBuffer());
  assert.equal(readNode(bytes,{allowTool:true}).manifest.kind,'tool');
  assert.throws(() => readNode(bytes),/reusable tool/);
  const parts = unzipSync(bytes); parts['tool/hooks.js'] = new TextEncoder().encode('changed'); const changed = zipSync(parts);
  await assert.rejects(readLollyFile(changed),/integrity/); assert.throws(() => readNode(changed,{allowTool:true}),/integrity/);
});

test('authoring schema is mirrored and accepts the public example', async () => {
  const {default:Ajv} = await import('ajv');
  const schema = await readFile('schemas/design-tool-v1.schema.json','utf8');
  assert.equal(schema,await readFile('packages/core/schema/design-tool-v1.schema.json','utf8'));
  const validate = new Ajv({strict:false}).compile(JSON.parse(schema));
  const draft = rulesFixture(); delete (draft as Partial<typeof draft>).rendererDigest;
  assert.equal(validate(draft),true,JSON.stringify(validate.errors));
  assert.deepEqual(evaluateDesignTool({...rulesFixture(),inputs:[...rulesFixture().inputs,{input:{id:'size',label:'Size',type:'number',min:20,max:48,step:1,default:40},targets:[{variantId:'light',layerId:'title',property:'fontSize'}]}]},{size:30}).variant.boxes[0]!.fontSize,30);
});

test('URL positioning uses bounded partial axes and choice defaults have one owner', async () => {
  const {validateDesignValues,designToolPolicy} = await import('@lolly-tools/core/design-tool-v1');
  const {parseUrlState} = await import('../engine/src/url-mode.ts');
  const d = rulesFixture();
  d.inputs.push({input:{id:'position',label:'Image position',type:'vector',default:{x:50,y:50,zoom:100},fields:[{id:'x',min:10,max:90,step:1},{id:'y',min:0,max:100,step:1},{id:'zoom',min:100,max:200,step:5}]},targets:[{variantId:'light',layerId:'title',property:'imageFraming'}]});
  const policy = designToolPolicy(d);
  const manifest = compileDesignTool(d,{source:'',styles:''}).manifest;
  const parsed = parseUrlState('position.x=25',manifest);
  assert.deepEqual(validateDesignValues(policy,parsed.values),[]);
  assert.ok(validateDesignValues(policy,parseUrlState('position.zoom=300',manifest).values).length);
  d.inputs.unshift({input:{id:'occasion',label:'Occasion',type:'select',default:'event',options:[{value:'event',label:'Event'}]},targets:[]});
  d.choices[0]!.options[0]!.defaults = {firstname:'Day'};
  d.choices.push({inputId:'occasion',options:[{value:'event',label:'Event',writes:[],defaults:{firstname:'Other'}}]});
  assert.ok(validateDesignTool(d).some(f => f.code === 'ownership' && f.inputId === 'firstname'));
});

test('the shipped renderer is built from the SDK and canonical Design regions', async () => {
  const {execFileSync} = await import('node:child_process');
  execFileSync(process.execPath,['scripts/build-design-tool-renderer.ts','--check'],{stdio:'pipe'});
});

test('sample history retains deliberate empty values and has independent reset and redo', async () => {
  const {DesignPreviewHistory} = await import('../shells/web/src/lib/design-preview-history.ts');
  const history = new DesignPreviewHistory();
  history.edit('firstname','Alex'); history.edit('lastname','');
  assert.deepEqual(history.values,{firstname:'Alex',lastname:''});
  assert.equal(history.undo(),true); assert.deepEqual(history.values,{firstname:'Alex'});
  assert.equal(history.undo(true),true); assert.equal(history.values.lastname,'');
  history.replace({}); assert.deepEqual(history.values,{}); history.undo();
  assert.deepEqual(history.values,{firstname:'Alex',lastname:''});
});

test('corrected-source rebind refuses ambiguous matches and preserves all rule references', async () => {
  const {suggestDesignRebind,rebindDesignTool} = await import('../shells/web/src/lib/design-tool-rebind.ts');
  const d=rulesFixture(); const original=d.variants[0]!.boxes[0]!;
  const replacement={...original,id:'corrected'};
  assert.equal(suggestDesignRebind(original,[replacement]),'corrected');
  assert.equal(suggestDesignRebind(original,[replacement,{...replacement,id:'ambiguous'}]),undefined);
  const variants=structuredClone(d.variants); variants[0]!.boxes=[replacement];
  const mapping=Object.fromEntries(d.variants.flatMap(v=>v.boxes.map(b=>[`${v.id}/${b.id}`,v.id===variants[0]!.id?'corrected':String(b.id)])));
  const next=rebindDesignTool(d,variants,mapping);
  assert.deepEqual(next.inputs,d.inputs);assert.deepEqual(next.recipes,d.recipes);
  assert.equal(next.variants[0]!.boxes[0]!.id,original.id);
  assert.throws(()=>rebindDesignTool(d,variants,{}),/replacement/);
});

test('shared fitted text and framing targets travel in the compiled renderer', async () => {
  const d=rulesFixture();const f=d.inputs.find(f=>f.input.id==='firstname')!;
  f.targets=[{variantId:'light',layerId:'title',property:'text'}];f.text={mode:'shrink',min:20,max:48,wrap:true,sharedSize:true};d.recipes=d.recipes.filter(r=>r.target.variantId!=='light');
  d.variants[0]!.boxes.push({id:'photo',kind:'image',x:0,y:0,w:300,h:200});
  d.inputs.push({input:{id:'photo',label:'Headshot',type:'asset',assetType:'image',default:''},targets:[{variantId:'light',layerId:'photo',property:'image'}],image:{minWidth:800,minHeight:600,formats:['jpeg','png']},common:{key:'headshot',subject:'presenter',source:'brief'}},{input:{id:'photoFraming',label:'Position',type:'vector',framingFor:'photo',default:{x:40,y:30,zoom:120},fields:[{id:'x',min:20,max:70,step:1,default:40},{id:'y',min:10,max:60,step:1,default:30},{id:'zoom',min:100,max:200,step:1,default:120}]},targets:[{variantId:'light',layerId:'photo',property:'imageFraming'}]});
  assert.deepEqual(validateDesignTool(d),[]);
  const compiled=compileDesignTool(d,{source:await readFile('community/design/assets/rules-renderer.js','utf8'),styles:''});
  const tool=await loadTool(d.id,async path=>String(compiled.files[path.slice(d.id.length+1)]||''));
  const runtime=await createRuntime(tool,createMockHost());
  assert.match(runtime.getHydrated(),/data-framing="photoFraming"/);assert.match(runtime.getHydrated(),/data-fit-group="firstname"/);assert.match(runtime.getHydrated(),/data-image-min-width="800"/);
  runtime.destroy();d.inputs.at(-2)!.image!.minWidth=-1;assert.ok(validateDesignTool(d).some(i=>i.code==='image-rule'));
});

test('shared briefs keep recipient and presenter names separate', async () => {
  const {commonInputKit}=await import('../shells/web/src/pro/kit-model.ts');
  const a=rulesFixture();a.inputs.find(f=>f.input.id==='firstname')!.common={key:'firstname',subject:'recipient',source:'brief'};
  const b=structuredClone(a);b.id='presenter-tool';b.inputs.find(f=>f.input.id==='firstname')!.common!.subject='presenter';
  const rows=[a,b].map(d=>({toolId:d.id,manifest:compileDesignTool(d,{source:'',styles:''}).manifest,values:{firstname:d===a?'Alex':'Sam'}}));
  const kit=commonInputKit(rows);assert.equal(kit.brief['recipient-firstname'],'Alex');assert.equal(kit.brief['presenter-firstname'],'Sam');
});

test('Preview translates private font choices back to authored values', async()=>{
  const {designPreviewValue}=await import('../shells/web/src/lib/design-preview-history.ts');
  const draft=rulesFixture();draft.inputs.push({input:{id:'typeface',type:'select',label:'Typeface',default:'sans',options:[{value:'sans',label:'Brand'},{value:'mono',label:'Mono'}]},targets:[{variantId:'light',layerId:'title',property:'font'}]});
  const inputs=draft.inputs.map(f=>structuredClone(f.input));inputs.at(-1)!.options=[{value:'LollyFontA',label:'Brand'},{value:'LollyFontB',label:'Mono'}];
  assert.equal(designPreviewValue(draft,inputs,'typeface','LollyFontB',false),'mono');
  assert.equal(designPreviewValue(draft,inputs,'typeface','mono',true),'LollyFontB');
  assert.equal(designPreviewValue(draft,inputs,'firstname','Original',false),'Original');
});

test('document fields and evaluateDesignTool write the same boxes for the same values', async () => {
  const { expandDesignAuthoringDocument } = await import('../engine/src/design-authoring.ts');
  const { newDesignToolDraft } = await import('../engine/src/design-tool/draft.ts');
  const doc = JSON.parse(await readFile('tests/fixtures/author/fields.json', 'utf8'));
  const lowered = expandDesignAuthoringDocument(doc);
  const draft = newDesignToolDraft([{ id: 'document', label: 'Lolly Demo', width: 600, height: 300, background: '#ffffff', boxes: lowered.rows }], 'Lolly Demo');
  draft.inputs = lowered.inputs;
  draft.recipes = lowered.recipes;
  assert.deepEqual(validateDesignTool(draft), []);
  for (const fields of [{ place: 'South hall', date: 'Sunday 15 March' }, { place: '<literal> **text**' }]) {
    const filled = expandDesignAuthoringDocument(doc, { fields });
    const evaluated = evaluateDesignTool(draft, fields);
    assert.deepEqual(evaluated.findings, []);
    assert.deepEqual(filled.rows, evaluated.variant.boxes);
  }
});

test('the web rules builder re-exports the engine builder', async () => {
  const engine = await import('../engine/src/design-tool/draft.ts');
  const web = await import('../shells/web/src/lib/design-tool-draft.ts');
  for (const key of ['designVariants', 'newDesignToolDraft', 'makeDesignInput', 'addArtboardChoice'] as const)
    assert.equal(web[key], engine[key]);
});

test('Plan 377 M8: poster template is one responsive artboard that keeps square and story addresses', async () => {
  const { prepareDesignTemplateValues, designDraftFromDocument } = await import('../engine/src/design-tool/draft.ts');
  const { hasDesignResponsive, readDesignResponsive } = await import('../engine/src/design-stage.ts');
  const { prepareResponsiveVariant, checkResponsiveVariant } = await import('@lolly-tools/core/design-tool-v1');
  const poster = JSON.parse(await readFile('community/design/templates/poster.json', 'utf8'));

  assert.equal(poster.values.boxes.filter((b: Record<string, unknown>) => b.kind === 'frame').length, 1);
  assert.deepEqual(poster.presets.map((p: Record<string, unknown>) => p.id), ['square', 'story']);
  for (const preset of poster.presets) {
    assert.equal(preset.values.boxes, undefined, 'size presets must not duplicate boxes');
    assert.equal(preset.kind, 'size');
  }

  const prepared = prepareDesignTemplateValues(poster, 'Poster');
  assert.ok(prepared.draft);
  assert.deepEqual(prepared.draft.inputs.map(i => i.input.id), ['title', 'body']);
  assert.deepEqual(prepared.draft.responsive, poster.$responsive);
  assert.deepEqual(validateDesignTool(prepared.draft), []);

  // Round-trip through __designTool without $fields or $responsive: both doors read the same file.
  const { stageDesignDocument } = await import('../engine/src/design-stage.ts');
  const { createDesignLayoutEvaluator } = await import('../engine/src/design-layout.ts');
  const { loadLayoutKernel } = await import('../packages/node-shell/src/layout-kernel-node.ts');
  const evaluate = createDesignLayoutEvaluator(await loadLayoutKernel());
  const savedSession = { boxes: prepared.values.boxes, __designTool: prepared.draft };
  assert.equal(hasDesignResponsive(savedSession), true);
  assert.deepEqual(readDesignResponsive(savedSession), poster.$responsive);
  const stagedSaved = await stageDesignDocument(
    savedSession,
    { id: 'story', label: 'Story', width: 1080, height: 1920, unit: 'px', dpi: 96 },
    { layout: { evaluate: (req) => evaluate(req.boxes, req.tracks) }, solved: true, fields: { title: 'Harbour Summit', body: '14 October' } },
  );
  const titleRow = stagedSaved.rows.find(r => r.id === 'title');
  assert.equal(titleRow?.text, 'Harbour Summit');
  assert.equal(stagedSaved.orientation, 'portrait');

  // Responsive rules tool accepts any served size and refuses unserved aspects or tiny short sides.
  const draft = designDraftFromDocument(poster, 'Poster')!;
  const compiled = compileDesignTool({ ...draft, compilerVersion: 1, rendererDigest: 'test', dependencies: [], css: '' }, { source: '', styles: '' });
  assert.equal(compiled.manifest.render.followsCanvasSize, true);
  assert.equal(compiled.manifest.render.dims, undefined);
  assert.deepEqual(compiled.manifest.requires, ['layout']);
  assert.equal(compiled.manifest.engineVersion, '^1.293.0');
  assert.deepEqual(designExportSize(compiled.manifest.designTool!, {}, 'png', 1080, 1080), { width: 1080, height: 1080 });
  assert.deepEqual(designExportSize(compiled.manifest.designTool!, {}, 'png', 1080, 1920), { width: 1080, height: 1920 });
  const a4 = designExportSize(compiled.manifest.designTool!, {}, 'pdf', '210mm', '297mm');
  assert.ok(a4.width > 790 && a4.height > 1120);
  assert.throws(() => designExportSize(compiled.manifest.designTool!, {}, 'png', 300, 300), /short side/);
  assert.throws(() => designExportSize(compiled.manifest.designTool!, {}, 'png', 3000, 600), /aspect ratios/);

  // Variant preparation + layout solve + check succeed cleanly for square and story.
  for (const size of [{ width: 1080, height: 1080 }, { width: 1080, height: 1920 }]) {
    const staged = prepareResponsiveVariant(draft.variants[0]!, draft.responsive!, size, {});
    assert.deepEqual(staged.findings, []);
    assert.equal(staged.variant.width, size.width);
    assert.equal(staged.variant.height, size.height);
    const solved = await evaluate(staged.variant.boxes, staged.variant.layoutTracks ?? []);
    const findings = checkResponsiveVariant(solved.boxes, staged.scaledBoxes, staged.heldBoxes, draft.responsive!, size.width, size.height, staged.frameId);
    assert.deepEqual(findings, []);
  }
});

test('another body form locks theme and orientation while allowing open fields and proportional scale', async () => {
  const { assertDesignTheme, designExportSize } = await import('../engine/src/design-tool/policy.ts');
  const { evaluateDesignTool } = await import('../packages/core/src/design-tool-v1.ts');
  const form = {
    schemaVersion: 1 as const,
    id: 'tribunal-customer-contract',
    name: 'Customer contract',
    version: '1.0.0',
    presentation: 'sidebar' as const,
    formats: ['pdf' as const, 'png' as const],
    communication: 'contract',
    issuer: { name: 'Harbour Shire Pricing Tribunal' },
    defaultVariant: 'a4',
    variants: [{
      id: 'a4',
      label: 'A4 portrait',
      width: 794,
      height: 1123,
      background: '#ffffff',
      boxes: [
        { id: 'bg', kind: 'box', x: 0, y: 0, w: 794, h: 1123, bg: '#ffffff' },
        { id: 'heading', kind: 'text', x: 40, y: 40, w: 700, h: 60, text: 'Harbour Shire Pricing Tribunal - Standard Form' },
        { id: 'customer', kind: 'text', x: 40, y: 140, w: 700, h: 40, text: 'Customer name' },
      ],
    }],
    inputs: [{
      input: { id: 'customerName', label: 'Customer name', type: 'text' as const, default: 'Jane Example', required: true },
      targets: [{ variantId: 'a4', layerId: 'customer', property: 'text' as const }],
    }],
    choices: [],
    recipes: [],
  };
  assert.deepEqual(validateDesignTool(form), []);
  const compiled = compileDesignTool(
    { ...form, compilerVersion: 1, rendererDigest: 'issuer-test', dependencies: [], css: '' },
    { source: '', styles: '' },
  );
  const policy = compiled.manifest.designTool!;
  assert.deepEqual(policy.issuer, { name: 'Harbour Shire Pricing Tribunal' });
  assert.equal(policy.communication, 'contract');
  assert.equal(policy.fixedTheme, true);
  assert.equal(policy.fixedOrientation, true);

  // A person can fill the open field, and fixed layers stay untouched.
  const evaluated = evaluateDesignTool(form, { customerName: 'Alex River' });
  assert.equal(evaluated.variant.boxes.find(b => b.id === 'customer')?.text, 'Alex River');
  assert.equal(evaluated.variant.boxes.find(b => b.id === 'heading')?.text, 'Harbour Shire Pricing Tribunal - Standard Form');

  // Theme and colourway overrides are refused.
  assert.doesNotThrow(() => assertDesignTheme(policy, {}));
  assert.throws(() => assertDesignTheme(policy, { mode: 'dark' }), /Harbour Shire Pricing Tribunal/);
  assert.throws(() => assertDesignTheme(policy, undefined, 'dark'), /theme and colourway cannot be changed/);

  // Proportional scaling in portrait succeeds; switching to landscape or square is refused.
  assert.deepEqual(designExportSize(policy, { customerName: 'Alex River' }, 'pdf', 794 * 2, 1123 * 2), { width: 1588, height: 2246 });
  assert.throws(
    () => designExportSize(policy, { customerName: 'Alex River' }, 'pdf', 1123, 794),
    /Harbour Shire Pricing Tribunal.*different orientation/,
  );
  assert.throws(
    () => designExportSize(policy, { customerName: 'Alex River' }, 'pdf', 1000, 1000),
    /different orientation/,
  );

  // Validation refuses an issuer form with empty name, responsive staging, or mixed orientations.
  assert.ok(validateDesignTool({ ...form, issuer: { name: '   ' } }).some(f => f.code === 'issuer'));
  assert.ok(validateDesignTool({
    ...form,
    responsive: { reference: [794, 1123], minType: '12pt', serves: { aspect: [0.5, 2], shortSide: 400 } },
  }).some(f => f.code === 'issuer-responsive'));
  assert.ok(validateDesignTool({
    ...form,
    variants: [
      form.variants[0]!,
      { ...form.variants[0]!, id: 'wide', label: 'Wide', width: 1123, height: 794 },
    ],
  }).some(f => f.code === 'orientation'));
});

test('guest fields write all five targets, enforce approved allowlist, flag low contrast and read standing guest tokens', async () => {
  const { expandDesignAuthoringDocument } = await import('../engine/src/design-authoring.ts');
  const { createTokenSet } = await import('../engine/src/tokens.ts');
  const { standingGuestsFromTokens } = await import('../engine/src/partner-kit.ts');
  const { evaluateDesignTool } = await import('../packages/core/src/design-tool-v1.ts');

  const doc = {
    $fields: {
      away: { label: 'Away club', type: 'guest', approved: ['kelp-bay-fc', 'harbour-shire'] },
      competition: { label: 'Competition', type: 'guest', role: 'competition' },
    },
    boxes: [
      { id: 'card', $artboard: true, x: 0, y: 0, w: 1200, h: 628, bg: '#ffffff' },
      { id: 'away-mark', $in: 'card', kind: 'image', x: 80, y: 80, w: 160, h: 160, image: 'guests/kelp-bay-fc/light', $field: 'away.mark' },
      { id: 'away-name', $in: 'card', kind: 'text', x: 80, y: 260, w: 400, h: 50, text: 'Kelp Bay Football Club', $field: 'away.name' },
      { id: 'away-short', $in: 'card', kind: 'text', x: 80, y: 320, w: 200, h: 40, text: 'KBFC', $field: 'away.short' },
      { id: 'away-bar', $in: 'card', kind: 'box', x: 80, y: 380, w: 400, h: 24, bg: '#1a4b8c', $field: { fill: 'away.colour.primary' } },
      { id: 'away-trim', $in: 'card', kind: 'box', x: 80, y: 410, w: 400, h: 12, bg: '#114422', $field: { fill: 'away.colour.secondary' } },
      { id: 'comp-name', $in: 'card', kind: 'text', x: 80, y: 460, w: 400, h: 40, text: 'Coastal Cup', $field: 'competition.name' },
    ],
  };

  // Standing guest tokens overridden per colourway.
  const tokenDoc = {
    base: { asset: { guest: { competition: { $type: 'other', $value: 'coastal-cup' } } } },
    finals: { asset: { guest: { competition: { $type: 'other', $value: 'harbour-finals' } } } },
    $themes: [
      { id: 'regular', name: 'Regular', group: 'colourway', selectedTokenSets: { base: 'enabled' } },
      { id: 'finals', name: 'Finals', group: 'colourway', selectedTokenSets: { base: 'enabled', finals: 'enabled' } },
    ],
  };
  const regularTokens = createTokenSet(tokenDoc, { theme: 'Regular' });
  const finalsTokens = createTokenSet(tokenDoc, { theme: 'Finals' });
  assert.equal(standingGuestsFromTokens(regularTokens).competition, 'coastal-cup');
  assert.equal(standingGuestsFromTokens(finalsTokens).competition, 'harbour-finals');

  const withFinals = expandDesignAuthoringDocument(doc, { tokens: finalsTokens });
  const compInput = withFinals.inputs.find(i => i.input.id === 'competition')!;
  assert.equal((compInput.input.default as { id?: string }).id, 'harbour-finals');

  // Approved kit writes all five targets cleanly; pale colour triggers guest.contrast (< 3:1).
  const paleFilled = expandDesignAuthoringDocument(doc, {
    fields: {
      away: {
        id: 'harbour-shire',
        name: 'Harbour Shire',
        short: 'HS',
        mark: 'guests/harbour-shire/light',
        colour: { primary: '#e8eef5', secondary: '#143b5c' },
      },
    },
  });
  const byId = (id: string) => paleFilled.rows.find(r => r.id === id)!;
  assert.equal(byId('away-mark').image, 'guests/harbour-shire/light');
  assert.equal(byId('away-name').text, 'Harbour Shire');
  assert.equal(byId('away-short').text, 'HS');
  assert.equal(byId('away-bar').bg, '#e8eef5');
  assert.equal(byId('away-trim').bg, '#143b5c');
  assert.ok(paleFilled.notes.some(n => n.code === 'guest.contrast'), JSON.stringify(paleFilled.notes));

  // Unapproved kit is refused.
  assert.throws(() => expandDesignAuthoringDocument(doc, {
    fields: { away: { id: 'northwind-it', name: 'Northwind IT' } },
  }), /designer-approved/);

  // Bare guest (no approved list) draws as name on its primary colour in the mark slot.
  const openDoc = {
    $fields: { away: { label: 'Away club', type: 'guest' } },
    boxes: [
      { id: 'card', $artboard: true, x: 0, y: 0, w: 600, h: 300, bg: '#ffffff' },
      { id: 'away-mark', $in: 'card', kind: 'image', x: 40, y: 40, w: 120, h: 120, image: 'guests/kelp-bay-fc/light', $field: 'away.mark' },
      { id: 'away-name', $in: 'card', kind: 'text', x: 180, y: 40, w: 300, h: 40, text: 'Kelp Bay Football Club', $field: 'away.name' },
    ],
  };
  const bare = expandDesignAuthoringDocument(openDoc, {
    fields: { away: { bare: true, name: 'Northwind IT', short: 'NWIT', colour: { primary: '#1f3a5f' } } },
  });
  const markRow = bare.rows.find(r => r.id === 'away-mark')!;
  assert.equal(markRow.kind, 'text');
  assert.equal(markRow.text, 'NWIT');
  assert.equal(markRow.bg, '#1f3a5f');
  assert.equal(markRow.fg, '#ffffff');

  // Direct evaluateDesignTool also emits guest.contrast finding.
  const draft = {
    schemaVersion: 1 as const,
    id: 'fixture-card',
    name: 'Fixture card',
    version: '1.0.0',
    presentation: 'sidebar' as const,
    formats: ['svg' as const],
    defaultVariant: 'card',
    variants: [{ id: 'card', label: 'Card', width: 600, height: 300, background: '#ffffff', boxes: [{ id: 'bar', kind: 'box', x: 0, y: 0, w: 600, h: 20, bg: '#112233' }] }],
    inputs: [{ input: { id: 'away', label: 'Away', type: 'text' as const }, guest: {}, targets: [{ variantId: 'card', layerId: 'bar', property: 'fill' as const, guest: 'colour.primary' as const }] }],
    choices: [],
    recipes: [],
  };
  const evaluated = evaluateDesignTool(draft, { away: { id: 'kelp-bay-fc', colour: { primary: '#f5f7fa' } } });
  assert.ok(evaluated.findings.some(f => f.code === 'guest.contrast'));
});

test('makeDesignInput preserves Shrink text to fit and accepts unlinked image frames', () => {
  const draft = rulesFixture();
  draft.variants[0]!.boxes.push(
    { id: 'fitted-head', kind: 'text', text: 'Harbour Exhibition', x: 20, y: 20, w: 400, h: 80, font: 'sans', fontSize: 42, fitText: true, plainText: true },
    { id: 'missing-link', kind: 'image', name: 'default.jpg', image: null, x: 20, y: 120, w: 300, h: 200, fit: 'cover' },
  );
  const textField = makeDesignInput(draft, 'fitted-head', 'text');
  assert.ok(textField);
  assert.deepEqual(textField.text, { mode: 'shrink', min: 21, max: 42, wrap: true });

  const imageField = makeDesignInput(draft, 'missing-link', 'image');
  assert.ok(imageField);
  assert.equal(imageField.input.type, 'asset');
  assert.equal(imageField.input.default, null);
});

test('typing into a compiled design tool preserves untouched image AssetRef identity across worker hooks', async () => {
  const { createNodeHookExecutor } = await import('@lolly-tools/node-shell/hook-worker');
  const photoRef = { source: 'user' as const, id: 'user/upload/cousteau', type: 'raster' as const, format: 'jpg', url: 'data:image/jpeg;base64,AAAA', width: 640, height: 480 };
  const draft = rulesFixture();
  draft.variants[0]!.boxes.push({ id: 'hero-photo', kind: 'image', name: 'Photo', image: photoRef, x: 40, y: 160, w: 320, h: 200, fit: 'cover' });
  const photoField = makeDesignInput(draft, 'hero-photo', 'image')!;

  const renderer = { source: await readFile('community/design/assets/rules-renderer.js', 'utf8'), styles: await readFile('community/design/styles.css', 'utf8') };
  const compiled = compileDesignTool(draft, renderer);
  const loaded = await loadTool(compiled.manifest.id, async path => String(compiled.files[path.slice(compiled.manifest.id.length + 1)] ?? ''), { trustClass: 'sideloaded-consented' });

  const host = createMockHost();
  host.assets.get = async () => photoRef;
  const runtime = await createRuntime(loaded, host, { [photoField.input.id]: photoRef }, { hookExecutor: createNodeHookExecutor({ strict: true }) });
  try {
    const beforePhoto = runtime.getModel().find(i => i.id === photoField.input.id)?.value;
    assert.ok(beforePhoto && typeof beforePhoto === 'object');

    await runtime.setInput('firstname', 'Harbour Exhibition Friday');
    const afterTypingPhoto = runtime.getModel().find(i => i.id === photoField.input.id)?.value;
    assert.equal(afterTypingPhoto, beforePhoto, 'untouched AssetRef keeps object identity across worker onInput');
  } finally {
    runtime.destroy();
  }

  // Also verify already-shared .lolly packages whose compiled hooks echoed all result.values across the Worker boundary.
  const legacyHooks = String(compiled.files['hooks.js']).replace(
    /changedResultValues\(ctx\.values,\s*result\.values\)/g,
    'result.values',
  );
  const legacyLoaded = await loadTool(compiled.manifest.id, async path => {
    const rel = path.slice(compiled.manifest.id.length + 1);
    return rel === 'hooks.js' ? legacyHooks : String(compiled.files[rel] ?? '');
  }, { trustClass: 'sideloaded-consented' });
  const legacyRuntime = await createRuntime(legacyLoaded, host, { [photoField.input.id]: photoRef }, { hookExecutor: createNodeHookExecutor({ strict: true }) });
  try {
    const beforeLegacyPhoto = legacyRuntime.getModel().find(i => i.id === photoField.input.id)?.value;
    await legacyRuntime.setInput('firstname', 'Harbour Exhibition Saturday');
    const afterLegacyPhoto = legacyRuntime.getModel().find(i => i.id === photoField.input.id)?.value;
    assert.equal(afterLegacyPhoto, beforeLegacyPhoto, 'legacy echoed AssetRef also keeps object identity across worker onInput');
  } finally {
    legacyRuntime.destroy();
  }
});
