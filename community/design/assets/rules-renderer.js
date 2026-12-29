"use strict";var LollyDesignRules=(()=>{var H=Object.defineProperty;var ie=Object.getOwnPropertyDescriptor;var re=Object.getOwnPropertyNames;var se=Object.prototype.hasOwnProperty;var oe=(t,r)=>{for(var l in r)H(t,l,{get:r[l],enumerable:!0})},ae=(t,r,l,i)=>{if(r&&typeof r=="object"||typeof r=="function")for(let o of re(r))!se.call(t,o)&&o!==l&&H(t,o,{get:()=>r[o],enumerable:!(i=ie(r,o))||i.enumerable});return t};var ue=t=>ae(H({},"__esModule",{value:!0}),t);var be={};oe(be,{DESIGN_GUEST_PARTS:()=>X,DESIGN_PROPERTY_INPUT_TYPES:()=>O,checkResponsiveVariant:()=>xe,designSelection:()=>L,designToolPolicy:()=>j,evaluateDesignTool:()=>ge,guestContrastRatio:()=>C,isDesignToolInputId:()=>K,prepareResponsiveVariant:()=>ye,validateDesignTool:()=>le,validateDesignValues:()=>F,writeDesignValue:()=>A,writeGuestValue:()=>Q});function U(t,r,l,i){let o=t.stories.find(s=>s.id===r.textStory);if(!o)throw new Error("The template text story is missing.");if(l==="text"){let s=String(i??"");if(s===o.source)return!0;if(s.length>64e3||s.includes("\uFFFC"))throw new Error("The supplied template text exceeds its supported source limits.");let f=o.paragraphs[0],x=o.spans.find(b=>b.start===0),I=[];for(let b of s.matchAll(/\r\n|[\r\n\v\f\u0085\u2028\u2029]/g))I.push({start:b.index,length:b[0].length,kind:b[0]==="\u2028"?"soft":"paragraph"});let v=0,e=0,n=[],d=new Set([f.id]),a=()=>{if(!e)return f.id;let b=`${o.id.slice(0,96)}-field-${e}`;for(;d.has(b);)b+="x";return d.add(b),b};for(let b of I.filter(w=>w.kind==="paragraph"))n.push({...f,id:a(),start:v,end:b.start}),v=b.start+b.length,e++;return n.push({...f,id:a(),start:v,end:s.length}),o.source=s,o.breaks=I,o.paragraphs=n,o.inlines=[],o.spans=s&&x?[{...x,start:0,end:s.length}]:[],o.revision++,!0}let c={fontSize:"size",weight:"weight",fg:"color",font:"font"}[l];if(!c)return!1;let u=l==="fontSize"||l==="weight"?Number(i):i;if(l==="font"){let s=t.fonts.find(f=>f.id===i||f.family===i);if(!s)throw new Error("Choose a font embedded in this template.");u=s.id}let g={[c]:u};function m(s,f=new Set){if(!s)return{};if(f.has(s)||f.size>=32)throw new Error("The template text style inheritance is invalid.");f.add(s);let x=t.styles.find(I=>I.id===s);if(!x)throw new Error("The template text style is missing.");return{...m(x.basedOn,f),...x.paragraph?.character?.axes,...x.character?.axes}}if(l==="weight"){for(let s of o.paragraphs)({...m(o.defaultStyle),...m(s.style),...s.paragraph?.character?.axes}).wght!==void 0&&(s.paragraph={...s.paragraph,character:{...s.paragraph?.character,axes:{...s.paragraph?.character?.axes,wght:Number(u)}}});for(let s of o.spans)({...m(s.style),...s.character?.axes}).wght!==void 0&&(s.character={...s.character,axes:{...s.character?.axes,wght:Number(u)}})}return o.paragraphs=o.paragraphs.map(s=>({...s,paragraph:{...s.paragraph,character:{...s.paragraph?.character,...g}}})),o.spans=o.spans.map(s=>({...s,character:{...s.character,...g}})),o.revision++,!0}var X=["mark","name","short","colour.primary","colour.secondary"],O={text:["text","longtext","select"],image:["asset"],fontSize:["number"],font:["select"],weight:["select","number"],fg:["color","select"],fill:["color","select"],fit:["select"],imageFraming:["vector"]},Z=new Set(["__proto__","prototype","constructor"]),ce=new Set(["boxes","layoutTracks","layoutReceipt","layoutBoxesJson","layoutSourceJson","layoutGridsJson","textDocument","exportVisibleText","customCss","background","transparentBg","font","fontSize","boxStyle","textStyle","mediaHtml","textHtml","designRows","designWidth","designHeight","designBackground","designIssues"]),de=/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;function K(t,r=[]){return de.test(t)&&!Z.has(t)&&!ce.has(t)&&!r.includes(t)&&!t.startsWith("__")}var R=(t,r)=>Object.hasOwn(t,r),P=t=>`${t.variantId}/${t.layerId}/${t.property}`;function j(t){return{schemaVersion:1,presentation:t.presentation,inputs:t.inputs,choices:t.choices,variants:t.variants.map(({id:r,label:l,width:i,height:o})=>({id:r,label:l,width:i,height:o})),defaultVariant:t.defaultVariant,formats:t.formats,...t.sourceTool?{sourceTool:t.sourceTool}:{},...t.responsive?{responsive:structuredClone(t.responsive)}:{},...t.communication?{communication:t.communication}:{},...t.issuer?{issuer:{name:t.issuer.name}}:{},...t.fixedTheme||t.issuer?{fixedTheme:!0}:{},...t.fixedOrientation||t.issuer?{fixedOrientation:!0}:{}}}function le(t,r=[]){let l=[],i=(e,n,d,a)=>{l.push({code:e,message:n,inputId:d,layerId:a})};t.schemaVersion!==1&&i("version","This rules version is not supported."),/^[a-z0-9][a-z0-9-]{2,95}$/.test(t.id)||i("identity","Use a valid permanent tool id."),(!t.name.trim()||!/^\d+\.\d+\.\d+$/.test(t.version))&&i("identity","Add a name and a three-part version."),t.description!==void 0&&(typeof t.description!="string"||t.description.length>2e3)&&i("description","Keep the instructions within 2000 characters."),["sidebar","on-canvas"].includes(t.presentation)||i("presentation","Choose Sidebar or On-canvas."),(!t.formats.length||t.formats.some(e=>!["png","svg","pdf"].includes(e)))&&i("formats","Choose PNG, SVG or PDF."),(!t.variants.length||t.variants.length>24||t.inputs.length>64||t.choices.length>4||t.recipes.length>64)&&i("limits","Use up to 24 artboards, 64 inputs and four choices.");let o=new Map(t.variants.map(e=>[e.id,e]));(o.size!==t.variants.length||!o.has(t.defaultVariant))&&i("artboards","Choose a valid default artboard and unique artboard ids.");for(let e of t.variants)(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(e.id)||![e.width,e.height].every(n=>Number.isFinite(n)&&n>=1&&n<=16384))&&i("artboard-size","Artboards need a size between 1 and 16384 pixels."),(e.boxes.length>1e3||new Set(e.boxes.map(n=>n.id)).size!==e.boxes.length)&&i("layers","Layers need unique, permanent ids.");if(t.responsive!==void 0){let e=t.responsive,n=a=>Array.isArray(a)&&a.length===2&&a.every(b=>typeof b=="number"&&Number.isFinite(b)&&b>0),d=e&&typeof e.minType=="string"?M(e.minType):null;!e||typeof e!="object"||!n(e.reference)||d===null||d<=0||!e.serves||!n(e.serves.aspect)||e.serves.aspect[0]>e.serves.aspect[1]||!(typeof e.serves.shortSide=="number"&&Number.isFinite(e.serves.shortSide)&&e.serves.shortSide>0)?i("responsive","Set valid reference dimensions, a minimum type size with a unit, and served proportions."):(t.sourceTool||t.variants.length!==1||t.variants[0].width!==e.reference[0]||t.variants[0].height!==e.reference[1]||t.variants[0].boxes.filter(a=>a.kind==="frame"&&(a.layout==="flex"||a.layout==="grid")).length!==1)&&i("responsive","A responsive rules tool needs one layout artboard at its reference size.")}t.communication!==void 0&&(typeof t.communication!="string"||!t.communication.trim()||[...t.communication].length>160)&&i("communication","Use a valid communication kind id.");let p=(e,n)=>Math.abs(e-n)<=.001?"square":e>n?"landscape":"portrait";if(t.issuer!==void 0&&((!t.issuer||typeof t.issuer!="object"||typeof t.issuer.name!="string"||!t.issuer.name.trim()||[...t.issuer.name].length>500)&&i("issuer","Name the body that issues this form."),t.responsive!==void 0&&i("issuer-responsive","An issued form scales in proportion and cannot use responsive staging.")),(t.issuer!==void 0||t.fixedOrientation)&&t.variants.length>1){let e=p(t.variants[0].width,t.variants[0].height);t.variants.some(n=>p(n.width,n.height)!==e)&&i("orientation","Keep one orientation across all artboards when orientation is fixed.")}let c=new Map(t.inputs.map(e=>[e.input.id,e])),u=new Set(t.choices.map(e=>e.inputId));(c.size!==t.inputs.length||u.size!==t.choices.length)&&i("duplicate-id","Each input and choice needs a unique id.");let g=new Map,m=new Map,s=new Map,f=(e,n)=>e==="mark"?n==="image":e==="name"||e==="short"?n==="text":n==="fill"||n==="fg",x=(e,n,d,a=!1)=>{if(!R(O,e.property)){i("property","This property cannot be made editable.",n,e.layerId);return}let b=o.get(e.variantId)?.boxes.find(h=>h.id===e.layerId);b||i("missing-layer","The linked object was removed. Relink this input.",n,e.layerId),typeof b?.line=="string"&&b.line&&!n.startsWith("recipe:")&&i("required-line","A required line cannot be an editable field.",n,e.layerId),a?(!e.guest||!X.includes(e.guest)||!f(e.guest,e.property))&&i("type","The guest target does not match its layer property.",n,e.layerId):d&&!O[e.property].includes(d)&&i("type","The input type does not match its property.",n,e.layerId);let w=g.get(P(e));w&&w!==n&&i("ownership","Two controls change the same property. Choose one owner.",n,e.layerId),g.set(P(e),n)};for(let e of t.inputs){let n=e.input;if(K(n.id,r)||i("input-id","Use a unique input id that is not a reserved setting.",n.id),["text","longtext","number","select","color","asset","vector",...t.sourceTool?["boolean","url","date","time","datetime-local"]:[]].includes(n.type)||i("input-type","This input type is not supported in a locked tool.",n.id),n.type==="select"&&(!n.options?.length||n.options.some(d=>!d.value||!d.label)||new Set(n.options.map(d=>d.value)).size!==n.options.length)&&i("options","Give each option a label and a unique value.",n.id),n.type==="number"&&(![n.min,n.max,n.step,n.default].every(d=>typeof d=="number"&&Number.isFinite(d))||Number(n.min)>Number(n.max)||Number(n.step)<=0)&&i("range","Set a finite minimum, maximum, default and positive step.",n.id),n.type==="asset"&&n.assetType!=="image"&&i("media","Editable images must use the image asset type.",n.id),n.type==="vector"){let d=n.fields;(!d?.length||d.length>3||new Set(d.map(a=>a.id)).size!==d.length||d.some(a=>!["x","y","zoom"].includes(a.id)||![a.min,a.max,a.step].every(Number.isFinite)||a.min>a.max||a.step<=0||a.min<(a.id==="zoom"?1:0)||a.max>(a.id==="zoom"?1e3:100)))&&i("framing-range","Set valid X/Y percentages and a bounded zoom range.",n.id)}!e.targets.length&&!t.sourceTool?.inputs[n.id]&&!u.has(n.id)&&!t.recipes.some(d=>d.parts.some(a=>"inputId"in a&&a.inputId===n.id))&&i("unlinked","Link this input to an object.",n.id),e.common&&(e.common.key==="headshot"?n.type!=="asset":!["text","longtext"].includes(n.type))&&i("common-type","Use an image for a headshot and text for other common fields.",n.id),e.image&&(n.type!=="asset"||[e.image.minWidth,e.image.minHeight].some(d=>d!==void 0&&(!Number.isInteger(d)||d<1||d>32768))||e.image.formats&&(!e.image.formats.length||e.image.formats.some(d=>!["png","jpeg","webp","avif","svg"].includes(d))))&&i("image-rule","Choose image formats and positive minimum pixel dimensions.",n.id),e.common?.source==="profile"&&(!["person","recipient","presenter"].includes(e.common.subject)||!["firstname","lastname","email"].includes(e.common.key))&&i("profile","Profile prefill is only available for a person\u2019s name or email.",n.id);for(let d of e.targets)x(d,n.id,n.type,!!e.guest),d.text&&(!(d.text.min>0)||!Number.isFinite(d.text.max)||d.text.max<d.text.min)&&i("text-fit","Review this object\u2019s font-size range.",n.id,d.layerId);e.text&&(!(e.text.min>0)||!Number.isFinite(e.text.max)||e.text.min>e.text.max||e.text.maxLines!==void 0&&(!Number.isInteger(e.text.maxLines)||e.text.maxLines<1))&&i("text-fit","Set a valid font-size range and line limit.",n.id)}if(t.sourceTool){let e=Object.entries(t.sourceTool.inputs);(!t.sourceTool.id||!t.sourceTool.version||e.length!==t.inputs.length||new Set(e.map(([,n])=>n)).size!==e.length||e.some(([n,d])=>!c.has(n)||!d||Z.has(d)||d.startsWith("__")))&&i("source-inputs","Choose distinct inputs from the source tool.")}let I=1,v=0;for(let e of t.choices){let n=c.get(e.inputId);(n?.input.type!=="select"||n.targets.length)&&i("choice","A choice needs its own select input.",e.inputId),I*=e.options.length,(!e.options.length||new Set(e.options.map(a=>a.value)).size!==e.options.length)&&i("choice-options","Give each choice option a unique value.",e.inputId),e.options.some(a=>a.variantId)&&v++;let d=new Set;for(let a of e.options){n?.input.options?.some(w=>w.value===a.value)||i("choice-option","Declare each choice option in the input.",e.inputId),a.variantId&&!o.has(a.variantId)&&i("choice-artboard","Choose an existing artboard.",e.inputId);for(let w of new Set([...a.fixedInputs??[],...Object.keys(a.defaults??{})])){let h=c.get(w);(!h||u.has(w))&&i("choice-field","Choose an existing content input.",e.inputId);let T=s.get(w);if(T&&T!==e.inputId&&i("ownership","Two choices set the same input. Choose one owner.",w),s.set(w,e.inputId),h&&R(a.defaults||{},w))for(let y of F({...j(t),choices:[],inputs:[h]},{[w]:a.defaults[w]}))l.push(y)}let b=new Set;for(let w of a.writes){let h=P(w),T=m.get(h);T&&T!==e.inputId&&i("ownership","Two choices control the same property.",e.inputId,w.layerId),m.set(h,e.inputId),b.has(h)&&i("choice-write","An option cannot write the same property twice.",e.inputId,w.layerId),b.add(h);let y=g.get(h);y&&y!==e.inputId&&!(a.fixedInputs??[]).includes(y)&&i("ownership","This option and a reader input both control this property.",y,w.layerId),y||x(w,e.inputId),d.add(h)}}}(I>128||v>1)&&i("choice-limits","Use one artboard choice and up to 128 option combinations.");for(let e of t.recipes){(e.target.property!=="text"||!e.parts.length||e.parts.length>16)&&i("recipe","Joined text needs a text target and up to 16 parts."),x(e.target,`recipe:${P(e.target)}`,"text");for(let n of e.parts)"inputId"in n&&!["text","longtext"].includes(c.get(n.inputId)?.input.type??"")&&i("recipe-input","Joined text can use only declared text inputs.",n.inputId)}for(let e of F(j(t),{},!0))l.push(e);return l}function L(t,r){let l=t.defaultVariant,i=new Set,o={},p=[];for(let c of t.choices){let u=R(r,c.inputId)?r[c.inputId]:t.inputs.find(m=>m.input.id===c.inputId)?.input.default,g=c.options.find(m=>m.value===u);if(g){g.variantId&&(l=g.variantId);for(let m of g.fixedInputs??[])i.add(m);Object.assign(o,g.defaults),p.push(...g.writes)}}return{variantId:l,fixed:i,defaults:o,writes:p}}function F(t,r,l=!1){let i=[],o=L(t,r);for(let p of t.inputs){let c=p.input;if(o.fixed.has(c.id))continue;let u=R(r,c.id)?r[c.id]:R(o.defaults,c.id)?o.defaults[c.id]:c.default,g=s=>{i.push({code:"value",message:`${c.label||c.id}: ${s}`,inputId:c.id})};if(u==null||u===""){l&&c.required&&g("add a value.");continue}if(p.guest){if(typeof u!="string"&&(!u||typeof u!="object"||Array.isArray(u)))g("choose a guest kit or supply guest values.");else if(typeof u=="object"){let f=u;f.colour?.primary!==void 0&&(typeof f.colour.primary!="string"||!/^#[\da-f]{3,8}$/i.test(f.colour.primary))&&g("choose a valid primary guest colour."),f.colour?.secondary!==void 0&&(typeof f.colour.secondary!="string"||!/^#[\da-f]{3,8}$/i.test(f.colour.secondary))&&g("choose a valid secondary guest colour.")}let s=typeof u=="string"?u:typeof u=="object"&&u&&"id"in u&&typeof u.id=="string"?u.id:"";p.approved?.length&&(!s||!p.approved.includes(s))&&g("choose a designer-approved value.");continue}if(["text","longtext","url","date","time","datetime-local"].includes(c.type))typeof u!="string"?g("enter text."):c.maxLength!==void 0&&u.length>c.maxLength&&g(`use up to ${c.maxLength} characters. The full value has been kept.`);else if(c.type==="boolean")typeof u!="boolean"&&g("choose on or off.");else if(c.type==="number"){let s=Number(u),f=c.min??0;(!["number","string"].includes(typeof u)||!Number.isFinite(s)||c.min!==void 0&&s<c.min||c.max!==void 0&&s>c.max||c.step!==void 0&&Math.abs((s-f)/c.step-Math.round((s-f)/c.step))>1e-7)&&g(`use a number${c.min===void 0?"":` from ${c.min}`}${c.max===void 0?"":` up to ${c.max}`}${c.step===void 0?"":`, in steps of ${c.step}`}.`)}else if(c.type==="select"&&!c.options?.some(s=>s.value===u))g("choose an approved option.");else if(c.type==="color"&&(typeof u!="string"||!/^#[\da-f]{3,8}$/i.test(u)))g("choose a valid colour.");else if(c.type==="asset"&&typeof u=="object"&&"type"in u&&(!["raster","vector"].includes(String(u.type))||"format"in u&&["gif","apng","html"].includes(String(u.format))))g("choose a still image.");else if(c.type==="vector"){let s=c.fields;if(!u||typeof u!="object"||!s?.length)g("set valid image positioning.");else for(let f of s){let x=Number(u[f.id]??c.default?.[f.id]);(!Number.isFinite(x)||x<f.min||x>f.max||f.step&&Math.abs((x-f.min)/f.step-Math.round((x-f.min)/f.step))>1e-7)&&g(`${f.id} must be between ${f.min} and ${f.max}, using its declared step.`)}}let m=typeof u=="object"&&u&&"id"in u?String(u.id):String(u);p.approved?.length&&!p.approved.includes(m)&&g("choose a designer-approved value.")}return i}function $(t){if(typeof t!="string")return null;let r=t.trim(),l=/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})(?:ff)?$/i.exec(r);if(l)return[parseInt(l[1],16),parseInt(l[2],16),parseInt(l[3],16)];let i=/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(r);return i?[parseInt(i[1]+i[1],16),parseInt(i[2]+i[2],16),parseInt(i[3]+i[3],16)]:null}function Y(t){let r=l=>{let i=l/255;return i<=.04045?i/12.92:((i+.055)/1.055)**2.4};return .2126*r(t[0])+.7152*r(t[1])+.0722*r(t[2])}function C(t,r){let l=$(t),i=$(r);if(!l||!i)return null;let o=Y(l),p=Y(i);return(Math.max(o,p)+.05)/(Math.min(o,p)+.05)}function fe(t){let r=C("#000000",t),l=C("#ffffff",t);return r!==null&&l!==null&&r>=l?"#000000":"#ffffff"}function pe(t,r,l){if(l==="fg"&&$(r.bg))return String(r.bg);let i=typeof r.frame=="string"?r.frame:typeof r.layoutOwner=="string"?r.layoutOwner:"",o=i?t.boxes.find(p=>p.id===i):void 0;return o&&$(o.bg)?String(o.bg):$(t.background)?t.background:null}function Q(t,r,l,i){if(r.variantId!==t.id||!r.guest||!l||typeof l!="object"||Array.isArray(l))return;let o=l,p=t.boxes.find(s=>s.id===r.layerId);if(!p)return;let c=r.guest;if(c==="mark"){if(o.mark!==void 0&&o.mark!==null&&o.mark!=="")A(t,r,o.mark);else if(o.bare||o.name||o.short){let s=o.short||o.name||"",f=o.colour?.primary||(typeof p.bg=="string"&&p.bg?p.bg:"#e2e8f0");p.kind="text",p.text=s,p.plainText=!0,p.bg=f,p.fg=fe(f),p.align="center",p.valign="middle",delete p.image}return}if(c==="name"){o.name!==void 0&&A(t,r,o.name);return}if(c==="short"){let s=o.short??o.name;s!==void 0&&A(t,r,s);return}let u=c==="colour.primary"?o.colour?.primary:o.colour?.secondary;if(!u)return;A(t,r,u);let g=pe(t,p,r.property),m=g?C(u,g):null;m!==null&&m<3&&i.findings&&i.findings.push({code:"guest.contrast",inputId:i.inputId,layerId:r.layerId,message:`${i.label||i.inputId}: guest colour ${u} has ${m.toFixed(2)}:1 contrast against ${g} (minimum 3:1).`})}function A(t,r,l){if(r.variantId!==t.id)return;let i=t.boxes.find(o=>o.id===r.layerId);if(i&&R(O,r.property)){if(i.textStory&&t.textDocument&&U(t.textDocument,i,r.property,l))return;i[r.property]=l,r.property==="fill"&&(i.bg=l),r.property==="text"&&(i.plainText=!0)}}function ge(t,r){let l=j(t),i=L(l,r),o=t.variants.find(e=>e.id===i.variantId);if(!o)throw new Error("The selected artboard is unavailable.");let p=JSON.parse(JSON.stringify(o)),c={},u={},g={},m={},s={},f={},x=F(l,r,!0),I=new Set(x.map(e=>e.inputId)),v=(e,n)=>A(p,e,n);for(let e of t.inputs){let n=e.input,d=!I.has(n.id)&&R(r,n.id)?r[n.id]:R(i.defaults,n.id)?i.defaults[n.id]:n.default;if(c[n.id]=i.fixed.has(n.id)?i.defaults[n.id]??n.default:d,!i.fixed.has(n.id))for(let a of e.targets)e.guest&&a.guest?Q(p,a,d,{inputId:n.id,label:n.label,findings:x}):v(a,d),a.variantId===p.id&&(g[a.layerId]??=n.id,a.property==="imageFraming"&&(m[a.layerId]=n.id),a.property==="image"&&e.image&&(f[a.layerId]=e.image),a.property==="text"&&e.text?.sharedSize&&(s[a.layerId]=n.id),e.text&&a.property==="text"&&(u[a.layerId]=a.text||e.text))}for(let e of t.recipes)if(v(e.target,e.parts.map(n=>"literal"in n?n.literal:String(c[n.inputId]??"")).join("")),e.target.variantId===p.id){let n=p.boxes.find(a=>a.id===e.target.layerId);typeof n?.line=="string"&&n.line&&(n.lineFields=Object.fromEntries(e.parts.flatMap(a=>"inputId"in a?[[a.inputId,c[a.inputId]]]:[])));let d=e.parts.find(a=>"inputId"in a);d&&"inputId"in d&&(g[e.target.layerId]=d.inputId),e.text&&(u[e.target.layerId]=e.text)}for(let e of i.writes)v(e,e.value);for(let e of t.inputs)if(e.input.type==="number"&&!i.fixed.has(e.input.id))for(let n of e.targets)n.variantId===p.id&&n.property==="fontSize"&&u[n.layerId]&&(u[n.layerId]={...u[n.layerId],min:Number(e.input.min),max:Number(e.input.max)});for(let e of p.boxes){let n=u[String(e.id)];if(e.fitText=!1,e.textStory&&p.textDocument&&n){let d=JSON.parse(String(e.textFrame));if(n.mode==="shrink"){if(p.textDocument.stories.find(b=>b.id===e.textStory).frameIds.length!==1)throw new Error("A linked story cannot shrink to fit. Use a fixed text rule.");d.shrink={minSize:n.min}}else delete d.shrink;e.textFrame=JSON.stringify(d);continue}n&&(e.fontSize=Math.min(n.max,Math.max(n.min,Number(e.fontSize)||n.max)))}return{variant:p,values:c,findings:x,textRules:u,inputMap:g,framingMap:m,fitGroups:s,imageRules:f}}var me=new Set(["x","y","w","h","fontSize","pad","radius","strokeW","strokeTop","strokeRight","strokeBottom","strokeLeft","rx","ry","shadowX","shadowY","layoutGapX","layoutGapY","layoutPadTop","layoutPadRight","layoutPadBottom","layoutPadLeft","layoutMarginTop","layoutMarginRight","layoutMarginBottom","layoutMarginLeft","layoutMinW","layoutMinH","layoutMaxW","layoutMaxH","layoutX","layoutY"]),he={px:1,pt:96/72,pc:16,in:96,cm:96/2.54,mm:96/25.4},z=/^(-?)(\d+(?:\.\d*)?|\.\d+)\s*(px|pt|pc|mm|cm|in)$/,_=t=>String(Math.round(t*100)/100),G=t=>t===!0||t==="true"||t===1||t==="1";function M(t){let r=z.exec(t.trim());if(!r)return null;let l=Number(r[2]);return l===0?0:(r[1]?-1:1)*l*he[r[3]]}function ye(t,r,l,i={}){let o=l&&l.width>0?l.width:r.reference[0],p=l&&l.height>0?l.height:r.reference[1],c=o/p,u=c<.9?"portrait":c>1.1?"landscape":"square",g=Math.sqrt(o*p/(r.reference[0]*r.reference[1])),m=M(r.minType)??0,s=[],f=JSON.parse(JSON.stringify(t)),x=f.boxes.find(h=>h.kind==="frame")??f.boxes[0],I=String(x?.id??"");(c<r.serves.aspect[0]||c>r.serves.aspect[1])&&s.push({code:"responsive.serves.aspect",layerId:I,message:`A width to height ratio of ${_(c)} is outside the ${r.serves.aspect.join(" to ")} this template serves.`}),Math.min(o,p)<r.serves.shortSide&&s.push({code:"responsive.serves.shortSide",layerId:I,message:`A short side of ${_(Math.min(o,p))}px is below the ${r.serves.shortSide}px this template serves.`});let v={},e=Number(x?.x??0),n=Number(x?.y??0),d=new Map;for(let h of f.boxes){let T=String(h.id);if(h.$when&&typeof h.$when=="object"&&!Array.isArray(h.$when)){let y=h.$when[u];y&&typeof y=="object"&&!Array.isArray(y)&&Object.assign(h,y),delete h.$when}d.set(T,{...h})}let a=f.boxes.map(h=>{let T=String(h.id),y=d.get(T),S=y.responsiveHeld&&typeof y.responsiveHeld=="object"&&!Array.isArray(y.responsiveHeld)?y.responsiveHeld:void 0,D={...h};delete D.responsiveHeld;let E=[];for(let V of me){let N=typeof S?.[V]=="string"?S[V]:typeof y[V]=="string"&&z.test(y[V].trim())?y[V]:null;if(N!==null){let k=M(N);if(k!==null){D[V]=k,(V==="w"||V==="h")&&E.push(V);continue}}if(D[V]!==void 0&&D[V]!==""){let k=Number(D[V]);Number.isFinite(k)&&(D[V]=k*g)}}if(E.length&&(v[T]=E),D.x=(Number(y.x??0)-e)*g,D.y=(Number(y.y??0)-n)*g,T===I)Object.assign(D,{x:0,y:0,w:o,h:p,layoutW:"fixed",layoutH:"fixed"});else{let V=d.get(String(y.layoutOwner||y.frame||""));if(G(y.layoutAbsolute)||!V||!["flex","grid","lockup"].includes(String(V.layout))){for(let[N,k,ee,te]of[["x","w",o,e],["y","h",p,n]]){let W=r.reference[N==="x"?0:1],q=typeof S?.[k]=="string"?S[k]:typeof y[k]=="string"&&z.test(y[k].trim())?y[k]:null,ne=q!==null?M(q)??0:Number(y[k]??0),B=Number(y[N]??0)-te+ne/2,J=Math.max(0,Math.min(2,Math.round(B/W*2)))/2;D[N]=J*ee+(B-J*W)*g-Number(D[k]??0)/2}G(D.layoutAbsolute)&&(delete D.layoutX,delete D.layoutY)}}return D}),b=(f.layoutTracks??[]).map(h=>({...h,...typeof h.track=="number"?{track:`${h.track*g}px`}:typeof h.track=="string"&&z.test(h.track.trim())?{track:`${M(h.track)??0}px`}:{}})),w={};for(let[h,T]of Object.entries(i)){let y=Math.max(m,T.min*g),S=Math.max(y,T.max*g);w[h]={...T,min:y,max:S}}return{variant:{...f,width:o,height:p,boxes:a,layoutTracks:b},scaledBoxes:a,heldBoxes:v,textRules:w,findings:s,minTypePx:m,frameId:I}}function xe(t,r,l,i,o,p,c){let u=[],g=(M(i.minType)??0)*72/96;for(let m of t){let s=String(m.id??"");if(G(m.hidden)||s===c)continue;let f=Number(m.w??0),x=Number(m.h??0),I=r.find(v=>String(v.id)===s);if(I)for(let[v,e]of[["W",f],["H",x]]){e+.02<Number(I[`layoutMin${v}`]??0)&&u.push({code:"responsive.minimum",layerId:s,message:`${v} is below layoutMin${v}.`});let n=v.toLowerCase();l[s]?.includes(n)&&Math.abs(e-Number(I[n]))>.02&&u.push({code:"responsive.held",layerId:s,message:`The held ${n} has no room.`})}if(!G(m.bleed)){let v=Number(m.rot??0)*Math.PI/180,e=(Math.abs(f*Math.cos(v))+Math.abs(x*Math.sin(v)))/2,n=(Math.abs(f*Math.sin(v))+Math.abs(x*Math.cos(v)))/2,d=Number(m.x??0)+f/2,a=Number(m.y??0)+x/2;(d-e<-.02||a-n<-.02||d+e>o+.02||a+n>p+.02)&&(u.push({code:l[s]?.length?"responsive.held":"responsive.bounds",layerId:s,message:"Content extends outside the artboard."}),I&&(Number(I.layoutMinW??0)>0||Number(I.layoutMinH??0)>0)&&u.push({code:"responsive.minimum",layerId:s,message:"The member minimum has no room inside the artboard."}))}if((m.kind==="text"||m.text)&&String(m.text??"")){let v=Number(m.fontSize)*72/96;v+.001<g&&u.push({code:"responsive.minType",layerId:s,message:`Type at ${_(v)}pt is below the template's smallest size, ${i.minType}.`})}}return u}return ue(be);})();

function inputsFrom(model) {
  var o = {};
  (model || []).forEach(function (i) { o[i.id] = i.value; });
  return o;
}

function num(v, d) {
  var x = typeof v === 'number' ? v : parseFloat(v);
  return isFinite(x) ? x : d;
}

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

// Only let a value through if it's a shape CSS colour can't be smuggled past -
// box fill/text colour come from colour inputs, but a hand-edited URL could carry
// anything, and these land inside a style="" attribute, so guard against
// property-injection via a stray ';'.

function safeColor(v, fallback) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return fallback;
  if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
  if (/^(rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)$/i.test(s)) return s;
  if (s.length <= 256 && /^(?:(?:ok)?(?:lab|lch)\([-+0-9.eE%\s/]+\)|color\((?:srgb|srgb-linear|display-p3|rec2020)\s+[-+0-9.eE%\s/]+\))$/i.test(s)) return s;
  if (/^[a-zA-Z]+$/.test(s)) return s; // named colour (e.g. "transparent", "tomato")
  // A brand-token CSS var with an OPTIONAL literal-colour fallback - the documented
  // brand-inheritance path (brand-vars.ts injects --brand-primary/… onto the canvas root,
  // so a template can carry var(--brand-primary, #hex)). Strict on purpose: a var name and
  // at most one hex / named / rgb / hsl fallback, so nothing (no ; " ' < > { } or a nested
  // function) can break out of the style="…" property this value is interpolated into.
  if (/^var\(\s*--[a-zA-Z0-9-]+\s*(,\s*(#[0-9a-fA-F]{3,8}|[a-zA-Z]+|(?:rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)))?\s*\)$/.test(s)) return s;
  return fallback;
}

// Coerce a manifest/URL boolean (real boolean, or "true"/"1"/"on" string) to a
// boolean, falling back to `dflt` for empty/unknown values.
function boolVal(v, dflt) {
  if (v === true || v === false) return v;
  if (v == null || v === '') return dflt;
  var s = String(v).toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes' || s === 'on') return true;
  if (s === 'false' || s === '0' || s === 'no' || s === 'off') return false;
  return dflt;
}

// Escape a string for safe inclusion in raw HTML output ({{{ }}} in the template).

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// JSON safe to drop verbatim into <script type="application/json">: kill the only
// tag-closing sequence ("</script") by escaping '<', plus the two JS line
// terminators U+2028/U+2029. esc() above is HTML-escaping and would corrupt the
// JSON (e.g. turn `"` into `&quot;`), so the deck model is serialised through THIS,
// exactly like deck-studio's own safeJson. (plan 95 route-a native-pptx emit.)
function safeJson(o) {
  return JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

// Inline emphasis on an ALREADY-escaped fragment: **bold** first, then *italic* /
// _italic_. The markers are literal chars in the escaped text and we only ever inject
// our own fixed <strong>/<em> tags, so this can't smuggle markup through.
// \* and \_ are literal-marker escapes (the WYSIWYG editor emits them for typed
// asterisks/underscores so "5 * 3 * 2" never italicises): park them in control
// chars while the emphasis regexes run, then restore the bare character.
function inlineMd(s) {
  s = s.replace(/\\\*/g, '\u0001').replace(/\\_/g, '\u0002');
  // Attribute runs: {#rrggbb|text}, {w600|text}, {mono|text}, {u|text}, {s|text}, or
  // any combination {#rrggbb w600 mono u|text}. The attrs are a space-separated list of
  // a validated colour (safeColor → only a real colour reaches style=""), a numeric
  // weight wNNN, a closed font token mono|sans, and/or the decoration flags u
  // (underline) / s (strikethrough); anything else leaves the {…|…} literal so ordinary
  // "{x|y}" copy is never swallowed. Only fixed, validated values reach style="" - no
  // token text is echoed - so this stays XSS-safe. The inner text still carries **/*,
  // handled just below. The vector export reads each run's computed colour, weight and
  // font-family (and draws underline/strike), so styled text outlines correctly.
  s = s.replace(/\{([^|{}]+)\|([^{}]*)\}/g, function (whole, attrs, inner) {
    var styles = [];
    var deco = [];
    var toks = attrs.trim().split(/\s+/);
    for (var i = 0; i < toks.length; i++) {
      var tok = toks[i];
      var sm = /^x(\d+(?:\.\d+)?|\.\d+)$/.exec(tok);
      var sc = sm ? Number(sm[1]) : NaN;
      if (/^#[0-9a-fA-F]{3,8}$/.test(tok)) {
        var c = safeColor(tok, '');
        if (!c) return whole;
        styles.push('color:' + c);
      } else if (/^w[1-9]00$/.test(tok)) {
        styles.push('font-weight:' + tok.slice(1));
      } else if (isFinite(sc) && sc >= 0.1 && sc <= 4) {
        styles.push('font-size:' + sc + 'em');
      } else if (tok === 'sup') {
        styles.push('vertical-align:super;line-height:0');
      } else if (tok === 'sub') {
        styles.push('vertical-align:sub;line-height:0');
      } else if (tok === 'mono' || tok === 'sans') {
        styles.push('font-family:' + fontFamily(tok));
      } else if (tok === 'u') {
        deco.push('underline');
      } else if (tok === 's') {
        deco.push('line-through');
      } else {
        return whole;
      }
    }
    if (deco.length) styles.push('text-decoration:' + deco.join(' '));
    return styles.length ? '<span style="' + styles.join(';') + '">' + inner + '</span>' : whole;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/(^|[^_\w])_([^_\n]+)_/g, '$1<em>$2</em>');
  return s.replace(/\u0001/g, '*').replace(/\u0002/g, '_');
}

// Semi-rich text → safe HTML. Escape first, then a tiny markdown subset: **bold**,
// *italic*/_italic_, and lines starting with - / * / • become "•"-prefixed bullets.
// Newlines are preserved (styles.css sets white-space:pre-wrap). Emphasis is emitted
// as inline <strong>/<em>; the SVG/PDF vector walkers recurse into inline runs and
// outline each with its OWN computed weight/style, so bold/italic survive vector
// export too (not just raster). Bullets are plain "•" text, so they're trivially safe.
function richLine(ln) {
  var mb = ln.match(/^(\s*)[-*•]\s+(.*)$/);
  if (mb) return mb[1] + '•  ' + inlineMd(mb[2]);
  // Ordered list: N. text (1-999) -> N.  text, numbers kept literal (like bullets).
  var mo = ln.match(/^(\s*)(\d{1,3})\.\s+(.*)$/);
  if (mo) return mo[1] + mo[2] + '.  ' + inlineMd(mo[3]);
  return inlineMd(ln);
}
function richText(raw) {
  return esc(raw).split('\n').map(richLine).join('\n');
}

// The same subset read into runs instead of HTML, for the native .pptx deck model
// (plan 275 section 7.2): one entry per line with its list marker, its indent and
// runs carrying bold, italic, underline, strike, colour, weight and face. It walks
// the SAME regexes inlineMd runs, with private-use markers in place of the tags, so a
// line lowers to the runs the canvas draws. engine/src/design-text.ts parseDesignText
// is its twin; tests/design-text.test.ts pins that the two agree.
var RICH_ATTR_RE = /\{([^|{}]+)\|([^{}]*)\}/g;
function richAttrs(attrs) {
  var toks = attrs.trim().split(/\s+/);
  var span = {};
  for (var i = 0; i < toks.length; i++) {
    var tok = toks[i];
    var sm = /^x(\d+(?:\.\d+)?|\.\d+)$/.exec(tok);
    var sc = sm ? Number(sm[1]) : NaN;
    if (/^#[0-9a-fA-F]{3,8}$/.test(tok)) span.color = tok;
    else if (/^w[1-9]00$/.test(tok)) span.weight = Number(tok.slice(1));
    else if (isFinite(sc) && sc >= 0.1 && sc <= 4) span.scale = sc;
    else if (tok === 'sup' || tok === 'sub') span.shift = tok;
    else if (tok === 'mono' || tok === 'sans') span.font = tok;
    else if (tok === 'u') span.underline = true;
    else if (tok === 's') span.strike = true;
    else return null;
  }
  return span;
}
function richRuns(src) {
  var spans = [];
  var s = String(src).replace(/[\u0001\u0002\uE000-\uE005]/g, '').replace(/\\\*/g, '\u0001').replace(/\\_/g, '\u0002');
  s = s.replace(RICH_ATTR_RE, function (whole, attrs, inner) {
    var span = richAttrs(attrs);
    if (!span) return whole;
    spans.push(span);
    return '\uE004' + String.fromCharCode(0xE100 + spans.length - 1) + inner + '\uE005';
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '\uE000$1\uE001');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1\uE002$2\uE003');
  s = s.replace(/(^|[^_\w])_([^_\n]+)_/g, '$1\uE002$2\uE003');
  var runs = [];
  var bold = 0, italic = 0, span = null, text = '';
  function flush() {
    if (!text) return;
    var run = { text: text.replace(/\u0001/g, '*').replace(/\u0002/g, '_') };
    if (bold > 0) run.bold = true;
    if (italic > 0) run.italic = true;
    if (span && span.underline) run.underline = true;
    if (span && span.strike) run.strike = true;
    if (span && span.color) run.color = span.color;
    if (span && span.weight != null) run.weight = span.weight;
    if (span && span.font) run.font = span.font;
    if (span && span.scale != null) run.scale = span.scale;
    if (span && span.shift) run.shift = span.shift;
    runs.push(run);
    text = '';
  }
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    if (ch === '\uE000') { flush(); bold++; }
    else if (ch === '\uE001') { flush(); bold = Math.max(0, bold - 1); }
    else if (ch === '\uE002') { flush(); italic++; }
    else if (ch === '\uE003') { flush(); italic = Math.max(0, italic - 1); }
    else if (ch === '\uE004') { flush(); span = spans[s.charCodeAt(i + 1) - 0xE100] || null; i++; }
    else if (ch === '\uE005') { flush(); span = null; }
    else text += ch;
  }
  flush();
  return runs;
}
function richParseLine(ln) {
  var mb = ln.match(/^(\s*)[-*•]\s+([\s\S]*)$/);
  if (mb) return { list: 'bullet', indent: mb[1].length, runs: richRuns(mb[2]) };
  var mo = ln.match(/^(\s*)(\d{1,3})\.\s+([\s\S]*)$/);
  if (mo) return { list: 'number', number: Number(mo[2]), indent: mo[1].length, runs: richRuns(mo[3]) };
  // A plain line keeps its leading spaces as text, which is what the canvas draws.
  return { indent: ln.match(/^ */)[0].length, runs: richRuns(ln) };
}
function richParse(raw) {
  return String(raw == null ? '' : raw).replace(/\r\n?/g, '\n').split('\n').map(richParseLine);
}
// Does a text use the subset at all? One that does not lowers exactly as it always has.
function richHasMarkup(raw) {
  var s = String(raw == null ? '' : raw);
  if (/[*_\\]/.test(s) || /\{[^|{}]+\|[^{}]*\}/.test(s)) return true;
  var lines = s.split('\n');
  for (var i = 0; i < lines.length; i++) if (/^(\s*)[-*•]\s+/.test(lines[i]) || /^(\s*)(\d{1,3})\.\s+/.test(lines[i])) return true;
  return false;
}

function radiusFor(shape, radius) {
  switch (shape) {
    case 'rounded': return Math.max(0, num(radius, 0)) + 'px';
    case 'pill': return '9999px';
    // A circle is an ellipse the editor keeps square (w === h); both round to 50%.
    case 'ellipse': case 'circle': return '50%';
    default: return '0';
  }
}

var H_JUSTIFY = { left: 'flex-start', center: 'center', right: 'flex-end' };
var V_ALIGN = { top: 'flex-start', middle: 'center', bottom: 'flex-end' };
// The deck-model equivalents (plan 95 route-a): a box's horizontal align → a deck
// paragraph align token, its vertical align → a deck text-box anchor. Same keys as
// the CSS maps above so the native pptx text box lands where the canvas paints it.
var DECK_ALIGN = { left: 'l', center: 'ctr', right: 'r' };
var DECK_ANCHOR = { top: 't', middle: 'ctr', bottom: 'b' };
// Any 100-step weight in the variable font's range. Sans stacks commonly cover
// 100–900; mono cuts rarely ship a Black, so cap mono at 800 - this keeps the
// browser render and the static-TTF vector export in agreement.
function weightOf(b) {
  var w = clamp(Math.round(num(b.weight, 700) / 100) * 100, 100, 900);
  if (/mono/i.test(String(b.font)) && w > 800) w = 800;
  return String(w);
}
// Text block font family. The sans stack leads with the brand font var (resolved
// on the canvas root when a brand sets it; the fallbacks keep headless/CLI renders
// identical without it). 'sans'/'mono' are closed keywords; any other value is a
// brand font family the user added to their kit (the font select's brandFonts
// option list), sanitised to safe chars before it reaches style="" so a family
// name can never inject CSS. Unknown/empty values fall back to sans.
// 'display' is the brand's HEADINGS face (brand-vars.ts FONT_SLOTS: --font-display,
// which itself falls back to --font-brand when a kit sets no separate headings face).
// A kit that names one gets it on every headline; a kit that does not renders exactly
// as 'sans' did, so the keyword is safe to make the default headline face.
var FONTS = {
  'mono': 'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)',
  'sans': "var(--font-brand, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif)",
  'display': 'var(--font-display, var(--font-brand, sans-serif))',
};
function fontFamily(v) {
  // An absent font is the brand face, not the literal family 'undefined' - a
  // box row with no `font` field used to emit font-family:'undefined', which
  // every browser skipped over to the var() fallback anyway, so this changes
  // the emitted CSS but not a rendered pixel.
  if (v == null || v === '') return FONTS.sans;
  var key = String(v);
  // Own-property, not bare truthiness - the SHADOW_TARGETS rule, applied to every enum
  // whitelist in this file: `font=constructor` from a hand-edited URL would otherwise
  // return Object and emit its source text as a font-family.
  if (Object.prototype.hasOwnProperty.call(FONTS, key)) return FONTS[key];
  var safe = key.replace(/[^\w \-]/g, '').trim(); // letters/digits/space/hyphen only
  return safe ? ("'" + safe + "', " + FONTS.sans) : FONTS.sans;
}
// A box font → the typeface the deck model names on the run (NOT fontFamily's CSS
// stack, which is a var()/fallback list unusable as a pptx font). The three slots are
// written as the custom property the canvas draws them in, and the exporter resolves
// each one against the exported node to that stack's first family: 'sans' (and no
// font) is the brand face, 'display' the headings face with the brand face behind it,
// 'mono' the mono face. So every run carries the face the canvas used, and a reader that
// does not follow the deck theme for a text box, such as LibreOffice, still sets the
// brand face. A slot that resolves to no family is left off, and the theme font applies. A
// brand family the user added carries a real name; sanitise it exactly as fontFamily()
// does before it reaches the pptx run.
var DECK_FONTS = {
  '': 'var(--font-brand)',
  'sans': 'var(--font-brand)',
  'display': 'var(--font-display, var(--font-brand))',
  'mono': 'var(--font-mono)',
};
function deckFont(b) {
  var key = String(b && b.font == null ? '' : b.font);
  if (Object.prototype.hasOwnProperty.call(DECK_FONTS, key)) return DECK_FONTS[key];
  var safe = key.replace(/[^\w \-]/g, '').trim();
  return safe || undefined;
}
// A deck run's weight, stated only when PowerPoint's bold flag cannot say it (anything
// but 400 and 700). The exporter writes the brand's static face for it ("SUSE Medium")
// when the pack ships one, and otherwise keeps `bold`, which stays as it always was.
function deckRunWeight(run, w) {
  var n = Number(w);
  if (isFinite(n) && n !== 400 && n !== 700) run.weight = n;
}
var FITS = { cover: 1, contain: 1, fill: 1, none: 1, 'scale-down': 1 };
// Whitelisted CSS object-position anchors - the free-canvas 3×3 picker writes one of
// these. The value lands in a style="" attr, so (like safeColor) only known keywords
// pass. 'center' is the CSS default, so it's emitted as nothing to keep URLs terse.
// Picks which edge/corner a contain-fitted image sits against, or which part of a
// cover-cropped image stays in frame. The vector exporter reads the computed value, so
// SVG (preserveAspectRatio) and PDF honour the same anchor.
var OBJPOS = {
  center: 1, 'center top': 1, 'center bottom': 1, 'left center': 1, 'right center': 1,
  'left top': 1, 'right top': 1, 'left bottom': 1, 'right bottom': 1,
  top: 1, bottom: 1, left: 1, right: 1,
};
// CSS mix-blend-mode keywords. Faithful in raster (PNG/JPG/WebP) export; the vector
// walkers (SVG/PDF) don't honour blend, so it flattens there - documented.
var BLENDS = {
  multiply: 1, screen: 1, overlay: 1, darken: 1, lighten: 1, 'color-dodge': 1,
  'color-burn': 1, 'hard-light': 1, 'soft-light': 1, difference: 1, exclusion: 1,
  hue: 1, saturation: 1, color: 1, luminosity: 1,
};

// ONE answer to "is this box audio?", shared by every place that has to leave no mark
// on the frame: the fill (boxCss), the shadow/clip/blur (compute), the text (compute)
// and the media element (mediaHtmlFor). Mirrors sequence-studio's predicate verbatim so
// Design and Sequence Studio decide identically. A box is audio when it SAYS so
// (kind:'audio' - what the Audio add-kind seeds and what the shell's timeline compositor
// keys its waveform lane off), or when the asset it carries is audio by type/extension.
// Both, because a catalog ref's url is an opaque `asset:`/blob id with no extension and a
// resolver may not fill in .type, so the kind is the only reliable signal for a library
// track - while the extension test still catches an audio file dropped onto an ordinary box.
function isAudioBox(b) {
  if (!b) return false;
  if (String(b.kind) === 'audio') return true;
  var img = b.image;
  if (!img) return false;
  if (img.type === 'audio') return true;
  var re = /\.(mp3|wav|ogg|m4a|flac)($|\?|#)/i;
  return re.test(String(img.url == null ? '' : img.url)) || re.test(String(img.id == null ? '' : img.id));
}

// plan 104 section 5.4 - "is this box a camera?". A camera is a non-visual TIMELINE citizen
// like an audio bed: it carries the scene's pose (its own `kf` track and `z`) and paints
// nothing at all. Keyed off `kind` ALONE, unlike isAudioBox: no asset can imply a camera,
// so there is no second signal to reconcile - a box is a camera because the Camera
// add-kind seeded it (or a hand-edited URL says so).
function isCameraBox(b) {
  return !!b && String(b.kind) === 'camera';
}

// plan 265 milestone 3 - "is this box a 3D scene?". Like a camera, keyed off `kind`
// ALONE: a scene carries no asset, only its `scene` field (the 3D Studio's own settings
// as a link query), so there is no second signal to reconcile. Unlike a camera it
// PAINTS, which is why it is not part of isBareBox below: the shell fills its marker
// with a poster, and the selected one with a live renderer.
function isSceneBox(b) {
  return !!b && String(b.kind) === '3d';
}

// plan 288 - "is this box a web page?". Keyed off `kind` alone, like a scene: its link
// lives in the `web` field and its poster in `image`. It PAINTS (fill, border, shadow
// and the poster), so it is not a bare box either.
function isWebBox(b) {
  return !!b && String(b.kind) === 'web';
}

// The host a person recognises in a web box's link, without `www.`. A regex rather than
// URL() so the hook reads the same on every host realm; the shell validates the link
// properly (engine/src/web-embed.ts) before any frame exists.
function webHostOf(link) {
  var m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@\/?#]*@)?([^\/?#:]+)/i.exec(String(link == null ? '' : link));
  return m ? m[1].replace(/^(www|m)\./i, '').toLowerCase() : '';
}

// What the placeholder card calls a web box's link: a Sandbox demo, another Lolly tool,
// or the site's host.
function webLabelOf(link) {
  var s = String(link == null ? '' : link);
  if (/#\/?tool\/sandbox(\?|$)/.test(s)) return 'Sandbox demo';
  var tool = /#\/?tool\/([a-z0-9-]+)/.exec(s);
  if (tool) return 'Lolly ' + tool[1];
  return webHostOf(s) || 'Web page';
}

// The boxes that leave NO MARK on the frame: an audio bed and a camera marker. One
// predicate so every "paints nothing" site (fill, gradient, clip, blur, shadow, text)
// stays in one vocabulary and a new bare kind is added in exactly one place.
function isBareBox(b) {
  return isAudioBox(b) || isCameraBox(b) || String(b && b.kind) === 'group';
}

// ── the two layer flags (plan 179 M4) ────────────────────────────────────────
//
// `hidden` is DOCUMENT truth, not an editor convenience: a hidden layer is not drawn
// and not exported, so it is skipped at every place this file walks the boxes - the
// artboard loop, a frame's children, the deck model, the Penpot document and the
// timeline attributes. A hidden FRAME takes its whole page with it. That single rule is
// what makes the flag safe to share in a link: whoever opens it sees what the author saw.
//
// `locked` is the opposite - EDITOR-ONLY. It changes no pixel and no export; it is
// stamped as data-locked="1" so the canvas overlay can refuse to hit-test the box, and
// nothing else in the render reads it.
//
// boolVal, not bare truthiness: a URL carries these as the STRINGS "1"/"false", and
// 'false' is truthy in JS - the trap every other boolean field here reads through the
// same helper to avoid.
function isHiddenBox(b) {
  return !!b && (boolVal(b.hidden, false) || b.__offPage === true);
}
function isLockedBox(b) {
  return !!b && boolVal(b.locked, false);
}

// Perspective tilt (plan 104 P2.1), clamped to the manifest's own min/max and rounded to
// 2dp. ONE expression, three callers (the static transform below, the data-t-rx/-ry
// attributes the timeline reads, and the deck's "can a flat .pptx element express this"
// predicate) so they can never disagree about the angle a box is wearing.
var TILT_MAX = 75;
function tiltDeg(v) { return f2(clamp(num(v, 0), -TILT_MAX, TILT_MAX)); }

// The scene perspective a box tilt pivots at, in px. MIRRORS the engine's
// DEFAULT_PERSPECTIVE (engine/src/keyframes.ts) - a tool hook cannot import the engine,
// so this is a hand-copied constant and the two must be changed together, or a static
// board and the same board under a camera would disagree about the vanishing point.
var TILT_PERSPECTIVE = 1200;

// ── stroke position and per-side widths ─────────────────────────────────────
//
// `strokeAlign` places a stroke on its outline: 'inside', 'center' or 'outside'. Empty keeps the default every document drew before the field existed: a
// box's stroke is a CSS border inside the box, and a pen path's is centred on the curve.
// A board's stroke always stays inside its page, because the page edge is the export
// edge. An own-property lookup, the same rule as every enum whitelist in this file.
var STROKE_ALIGNS = { inside: 1, center: 1, outside: 1 };
function strokeAlignOf(b) {
  var kind = String(b && b.kind);
  if (kind === 'frame') return 'inside';
  var a = b.strokeAlign == null ? '' : String(b.strokeAlign);
  if (Object.prototype.hasOwnProperty.call(STROKE_ALIGNS, a)) return a;
  return kind === 'path' ? 'center' : 'inside';
}
// How far past the outline a stroke reaches, as a fraction of its width.
function strokeOutFraction(align) { return align === 'outside' ? 1 : align === 'center' ? 0.5 : 0; }

// Per-side widths apply to a rectangle-like outline (a rectangle, rounded box, pill or
// board). An ellipse, a circle and a pen path draw one width all round.
function strokeSidesApply(b) {
  if (String(b && b.kind) === 'path') return false;
  var s = b.shape == null ? '' : String(b.shape);
  return s !== 'ellipse' && s !== 'circle';
}
function strokeSideOf(v, fallback) {
  if (v == null) return fallback;
  var s = String(v).trim();
  if (s === '') return fallback;
  var n = parseFloat(s);
  return isFinite(n) ? clamp(n, 0, 400) : fallback;
}
// The stroke widths [top, right, bottom, left] in px. An empty side uses `strokeW` (0
// hides a side), so a box with no side of its own reads four copies of its one width,
// exactly as it always drew.
function strokeSidesOf(b) {
  var w = num(b.strokeW, 0);
  if (!strokeSidesApply(b)) return [w, w, w, w];
  return [strokeSideOf(b.strokeTop, w), strokeSideOf(b.strokeRight, w), strokeSideOf(b.strokeBottom, w), strokeSideOf(b.strokeLeft, w)];
}
function strokeSidesEqual(s) { return s[0] === s[1] && s[0] === s[2] && s[0] === s[3]; }
function strokeSidesMax(s) { return Math.max(s[0], s[1], s[2], s[3]); }

// How far a box's stroke pushes its border box out past its own frame, [top, right,
// bottom, left] in px. All zero for an inside stroke, a path, a bare box or no stroke,
// which is every document written before `strokeAlign` existed. The frame placement of a
// member box and the clip polygon read this too, so all three agree on where the box is.
function strokeOutsetOf(b) {
  if (!b || String(b.kind) === 'path' || String(b.kind) === 'frame' || isBareBox(b)) return [0, 0, 0, 0];
  var frac = strokeOutFraction(strokeAlignOf(b));
  if (!frac || !safeColor(b.stroke, '')) return [0, 0, 0, 0];
  var s = strokeSidesOf(b);
  if (!(strokeSidesMax(s) > 0)) return [0, 0, 0, 0];
  return [Math.max(0, s[0]) * frac, Math.max(0, s[1]) * frac, Math.max(0, s[2]) * frac, Math.max(0, s[3]) * frac];
}

// The CSS border declarations for a stroke of these widths: the one-line shorthand every
// uniform stroke has always written, or the colour and style with four widths.
function strokeBorderCss(sides, dash, color) {
  if (strokeSidesEqual(sides)) return 'border:' + (Math.round(sides[0] * 100) / 100) + 'px ' + dash + ' ' + color + ';';
  return 'border-style:' + dash + ';border-color:' + color + ';border-width:' +
    f2(sides[0]) + 'px ' + f2(sides[1]) + 'px ' + f2(sides[2]) + 'px ' + f2(sides[3]) + 'px;';
}

// The corner radii of a box whose border box grows by `out` past its frame, as CSS
// `border-radius`. A sharp corner stays sharp; a rounded corner grows by the stroke on
// each axis so the curve stays parallel to the outline, the CSS border rule Penpot's
// renderer also follows. The radius is first fitted to the box as CSS fits it.
function grownRadiusCss(b, w, h, out) {
  var shape = String(b.shape == null ? '' : b.shape);
  if (shape === 'ellipse' || shape === 'circle') return '50%';
  var r = shape === 'pill' ? Math.min(w, h) / 2 : shape === 'rounded' ? Math.min(Math.max(0, num(b.radius, 0)), w / 2, h / 2) : 0;
  if (!(r > 0)) return radiusFor(b.shape, b.radius);
  if (out[0] === out[1] && out[0] === out[2] && out[0] === out[3]) return f2(r + out[0]) + 'px';
  // Corners clockwise from the top left: across, then down.
  return f2(r + out[3]) + 'px ' + f2(r + out[1]) + 'px ' + f2(r + out[1]) + 'px ' + f2(r + out[3]) + 'px / ' +
    f2(r + out[0]) + 'px ' + f2(r + out[0]) + 'px ' + f2(r + out[2]) + 'px ' + f2(r + out[2]) + 'px';
}

function boxCss(b, grad) {
  var x = Math.round(num(b.x, 0));
  var y = Math.round(num(b.y, 0));
  var w = Math.max(1, Math.round(num(b.w, 1)));
  var h = Math.max(1, Math.round(num(b.h, 1)));
  var rot = num(b.rot, 0);
  // Flip is a MIRROR, folded into the SAME transform as the rotation: a negative scale about
  // the box centre (transform-origin:50% 50% in styles.css). Composed AFTER the rotate as
  // `rotate() scale()` so the scale applies in the box's own frame (the artwork turns over in
  // place, and a rotated box mirrors about its own axes). Because the whole transform lands in
  // the box's inline style, the export walkers read it too - a 2-D affine, so the negative
  // scale survives as a mirror (engine isAxisAlignedMat) - so PNG/SVG/PDF flip, not just the
  // live canvas.
  var fh = boolVal(b.flipH, false);
  var fv = boolVal(b.flipV, false);
  var tf = (rot ? 'rotate(' + (Math.round(rot * 10) / 10) + 'deg)' : '')
    + ((fh || fv) ? (rot ? ' ' : '') + 'scale(' + (fh ? -1 : 1) + ',' + (fv ? -1 : 1) + ')' : '');
  // PERSPECTIVE TILT (plan 104 P2.1) - the box's own pitch/yaw, PREPENDED. CSS applies a
  // transform list right to left, so everything the box does in its own plane (the rotate
  // and the flip's negative scale) happens first and the tilt then pitches the finished
  // card: the same slot the sequence applier gives the camera homography, and the same
  // order the engine's fold composes in. Yaw before pitch, R = Ry(ry)*Rx(rx), the camera
  // channels' own pan/tilt-head convention (camRotationT), so a box and a camera wearing
  // the same angles never disagree.
  //
  // The perspective() FUNCTION is not optional and is not decoration: an orthographic
  // rotateX computes to a matrix3d whose perspective row is trivial, which is NOT
  // isNonAffineTransform, so the SVG/PDF walkers would take the bounding-box path and
  // emit the box unsquashed - the known gap engine/src/css-box.ts documents. It is a
  // transform function on the element itself, never an ancestor `perspective` property,
  // so the walkers' one-matrix-per-element rule still holds.
  var rx = tiltDeg(b.rx);
  var ry = tiltDeg(b.ry);
  if (rx || ry) {
    tf = 'perspective(' + TILT_PERSPECTIVE + 'px)'
      + (ry ? ' rotateY(' + ry + 'deg)' : '')
      + (rx ? ' rotateX(' + rx + 'deg)' : '')
      + (tf ? ' ' + tf : '');
  }
  var op = clamp(num(b.opacity, 100), 0, 100) / 100;
  // A path box's `bg` is the PATH's fill (see pathHtmlFor), so the div behind it
  // stays transparent - otherwise every pen shape would sit on an opaque rectangle
  // of its own fill colour. An audio box or a camera marker paints nothing at all (see
  // mediaHtmlFor), so their fill is dropped for the same reason: they must leave no mark
  // on the frame.
  var bare = isBareBox(b);
  var fill = (String(b.kind) === 'path' || bare) ? 'transparent' : safeColor(b.bg, 'transparent');
  var blend = Object.prototype.hasOwnProperty.call(BLENDS, String(b.blend)) ? String(b.blend) : '';
  // A centred or outside stroke grows the border box past the frame, so the padding box
  // (where the fill, the picture and the words sit) keeps its place: the box is drawn
  // `out` larger on each side, and every other reader of the frame stays on x/y/w/h.
  var out = strokeOutsetOf(b);
  var grown = out[0] > 0 || out[1] > 0 || out[2] > 0 || out[3] > 0;
  // Appearance keyframes (plans/328): null on every box whose track keys none of them,
  // and then every expression below is the one that shipped.
  var look = (String(b.kind) === 'path' || bare) ? null : kfLookOf(b);
  if (look && look.fill) fill = kfVar(KF_LOOK_VAR.fill, fill);
  var radius = grown ? grownRadiusCss(b, w, h, out) : radiusFor(b.shape, b.radius);
  if (look && look.radius && kfRadiusShape(b.shape)) radius = kfRadiusCss(b, out, grown);
  var css =
    (grown
      ? 'left:' + f2(x - out[3]) + 'px;top:' + f2(y - out[0]) + 'px;width:' + f2(w + out[1] + out[3]) + 'px;height:' + f2(h + out[0] + out[2]) + 'px;'
      : 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;') +
    (tf ? 'transform:' + tf + ';' : '') +
    (op !== 1 ? 'opacity:' + op + ';' : '') +
    (blend ? 'mix-blend-mode:' + blend + ';' : '') +
    'background:' + fill + ';' +
    // AFTER the `background` shorthand, which resets background-image. The gradient
    // paints over the flat fill, so a spec with a translucent stop composites onto it.
    (grad ? 'background-image:' + grad + ';' : '') +
    // .lolly-box clips its children, which is right for an image or text but wrong for a
    // path box: the frame is the curve's tight bbox, so a stroke legitimately paints half
    // its width outside it (see pathHtmlFor's stroke pad) and the div would cut it off
    // again. Inline rather than in styles.css so the CLI and the export walkers, which read
    // this string, agree with the browser.
    (String(b.kind) === 'path' ? 'overflow:visible;' : '') +
    'border-radius:' + radius + ';' +
    'justify-content:' + (H_JUSTIFY[b.align] || 'center') + ';' +
    'align-items:' + (V_ALIGN[b.valign] || 'center') + ';';
  // Stroke on a non-path box → a CSS border, with box-sizing border-box. An inside stroke
  // is the border itself; a centred or outside one is the same border on the grown box
  // above, so the stroke reaches half or all of its width past the frame. Per-side widths
  // are the border's own four widths, which is how CSS draws them. Path boxes stroke the
  // SVG path itself (pathHtmlFor), never the div.
  var sides = strokeSidesOf(b);
  var sc = safeColor(b.stroke, '');
  // A keyed stroke width moves the border of an INSIDE stroke only: a centred or outside
  // stroke grows the box past its frame by its width, and a width that tweened would have
  // to move the frame with it every frame (plans/328 leaves those at their own width).
  var keyedWidth = !!(look && look.width && !grown);
  if (String(b.kind) !== 'path' && !bare && sc && (strokeSidesMax(sides) > 0 || keyedWidth)) {
    var dash = String(b.strokeDash) === 'dashed' ? 'dashed' : String(b.strokeDash) === 'dotted' ? 'dotted' : 'solid';
    var clean = [Math.max(0, sides[0]), Math.max(0, sides[1]), Math.max(0, sides[2]), Math.max(0, sides[3])];
    if (kfTrimBox(b, look)) {
      // The outline is drawn by kfTrimBoxHtml instead of a border, and the padding keeps
      // the box's content exactly where the border kept it.
      css += 'padding:' + (keyedWidth ? kfVar(KF_LOOK_VAR.width, f2(clean[0]) + 'px') : f2(clean[0]) + 'px') + ';';
    } else if (look && (look.stroke || keyedWidth)) {
      var ref = num(b.strokeW, 0) > 0 ? num(b.strokeW, 0) : strokeSidesMax(clean);
      var wv = kfVar(KF_LOOK_VAR.width, f2(ref) + 'px');
      var widths = !keyedWidth
        ? f2(clean[0]) + 'px ' + f2(clean[1]) + 'px ' + f2(clean[2]) + 'px ' + f2(clean[3]) + 'px'
        : strokeSidesEqual(clean) ? wv
          : clean.map(function (v) { return 'calc(' + wv + ' * ' + (ref > 0 ? Math.round(v / ref * 10000) / 10000 : 1) + ')'; }).join(' ');
      css += 'border-style:' + dash + ';border-color:' + (look.stroke ? kfVar(KF_LOOK_VAR.stroke, sc) : sc) + ';border-width:' + widths + ';';
    } else {
      css += strokeBorderCss(clean, dash, sc);
    }
  }
  if (grown) {
    // The fill covers the box inside the stroke's inner edge: exactly the frame for an
    // outside stroke, and the frame less half the stroke for a centred one.
    css += 'background-clip:padding-box;';
    // Turn and mirror about the frame's centre, which an uneven stroke moves off the
    // centre of the grown box.
    if (out[1] !== out[3] || out[0] !== out[2]) css += 'transform-origin:' + f2(out[3] + w / 2) + 'px ' + f2(out[0] + h / 2) + 'px;';
  }
  // Backdrop blur ("frosted glass") - blurs whatever is painted BEHIND the box, as
  // opposed to `blur`, which blurs the box's own paint. Boxes only: a path box's
  // frame is the curve's bbox, so a rectangular frost behind an arbitrary outline
  // would be wrong. Same clamp + 1-decimal rounding discipline as blurCss, and the
  // -webkit- prefix rides alongside for Safari.
  //
  // Fidelity: the live canvas and SVG export carry it; the raster (PNG/JPG/WebP),
  // PDF and video paths cannot see a backdrop through their serialiser and export
  // the box frostless. The export panel warns when the chosen format drops it.
  var bgb = clamp(num(b.bgBlur, 0), 0, 300);
  if (String(b.kind) !== 'path' && !bare && bgb > 0) {
    var bgbPx = (Math.round(bgb * 10) / 10) + 'px';
    css += 'backdrop-filter:blur(' + bgbPx + ');-webkit-backdrop-filter:blur(' + bgbPx + ');';
  }
  return css;
}

// A tiled picture: the picture repeats at its own size, or at `tileW` px wide with its
// height following its shape, from the anchor the box's image position gives it (a tile
// sits on that anchor and the rest repeat outwards), on both axes or along one. A CSS
// background, because that is how CSS repeats a picture: the canvas, the raster exports
// and the SVG and PDF walkers all read the same four declarations, and the SVG walker
// writes them as a real <pattern>. Still pictures only: a video, a Lottie or an animated
// SVG reads `tile` as the default fit.
var TILE_AXES = { x: 'repeat-x', y: 'repeat-y' };
function isTileFit(b) { return !!b && String(b.fit) === 'tile'; }
function tileCss(b, url) {
  var at = 'center';
  if (b.imageFraming && typeof b.imageFraming === 'object') {
    at = f2(clamp(num(b.imageFraming.x, 50), 0, 100)) + '% ' + f2(clamp(num(b.imageFraming.y, 50), 0, 100)) + '%';
  } else {
    var pos = String(b.imgpos == null ? '' : b.imgpos).trim();
    if (OBJPOS[pos]) at = pos;
  }
  var w = clamp(num(b.tileW, 0), 0, 100000);
  // The address sits inside a quoted CSS url(), so the characters that could end
  // the string or the declaration are percent-encoded before esc() covers the attribute.
  var safe = String(url).replace(/["\\\n\r]/g, function (c) { return '%' + ('0' + c.charCodeAt(0).toString(16)).slice(-2).toUpperCase(); });
  return 'background-image:url("' + safe + '");' +
    'background-repeat:' + (TILE_AXES[String(b.tileAxis)] || 'repeat') + ';' +
    'background-size:' + (w > 0 ? f2(w) + 'px auto' : 'auto') + ';' +
    'background-position:' + at + ';';
}

function imgCss(b) {
  var fit = FITS[String(b.fit)] ? String(b.fit) : 'contain';
  if (b.imageFraming && typeof b.imageFraming === 'object') {
    var f = b.imageFraming;
    var x = clamp(num(f.x, 50), 0, 100);
    var y = clamp(num(f.y, 50), 0, 100);
    var zoom = Math.max(1, num(f.zoom, 100)) / 100;
    return 'object-fit:' + fit + ';object-position:' + x + '% ' + y + '%;transform-origin:' + x + '% ' + y + '%;transform:scale(' + zoom + ');';
  }
  var pos = String(b.imgpos == null ? '' : b.imgpos).trim();
  return 'object-fit:' + fit + ';' +
    (OBJPOS[pos] && pos !== 'center' ? 'object-position:' + pos + ';' : '');
}

// A box's media element. When its image is a Lottie asset, emit the marker div the
// web shell's lottie-mount enhancer plays (data-lottie-src → live <svg>; still
// formats snapshot a frame, gif/webm/mp4 capture the motion) - otherwise a plain
// <img>. Empty when the box has no (resolved) image. Asset refs are resolved before
// this hook runs, so b.image carries .type + .url (same shape lottie-digi-ad reads).
// Pure/string-only, mirroring textHtml, so the CLI produces the same markup - the
// marker div is simply inert there (no browser enhancer). The url is esc()'d for
// parity with the {{asset image}} Handlebars escaping it replaces.
var CHART_FALLBACK_PALETTE = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#64748b'];

function parseChartsInput(raw) {
  if (!raw) return {};
  if (typeof raw === 'string') {
    var trimmed = raw.trim();
    if (!trimmed || trimmed.charAt(0) !== '{') return {};
    try {
      var parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }
  return typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

function chartHtmlFor(b, chartsMap) {
  var w = Math.max(1, Math.round(num(b.w, 1)));
  var h = Math.max(1, Math.round(num(b.h, 1)));
  var cid = b.chartId == null ? '' : String(b.chartId).trim();
  var entry = cid && chartsMap ? chartsMap[cid] : null;
  var spec = entry && typeof entry === 'object' && entry.value && typeof entry.value === 'object' && !Array.isArray(entry.value)
    ? entry.value
    : entry && typeof entry === 'object' && !Array.isArray(entry)
      ? entry
      : null;
  if (!spec) {
    return '<svg class="lolly-box-chart lolly-box-chart-empty" width="' + w + '" height="' + h +
      '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<rect x="0.75" y="0.75" width="' + Math.max(0, w - 1.5) + '" height="' + Math.max(0, h - 1.5) +
      '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.45"/></svg>';
  }
  var theme = spec.theme && typeof spec.theme === 'object' ? spec.theme : {};
  var colours = theme.colours && typeof theme.colours === 'object' ? theme.colours : {};
  var acc = spec.accessibility && typeof spec.accessibility === 'object' ? spec.accessibility : {};
  var ink = safeColor(colours.ink, '#0f172a');
  var muted = safeColor(colours.muted, '#64748b');
  var edge = safeColor(colours.edge, '#cbd5e1');
  var palette = Array.isArray(colours.categorical) && colours.categorical.length
    ? colours.categorical.map(function (c, idx) { return safeColor(c, CHART_FALLBACK_PALETTE[idx % CHART_FALLBACK_PALETTE.length]); })
    : CHART_FALLBACK_PALETTE;
  var title = typeof acc.title === 'string' && acc.title.trim() ? acc.title.trim() : (typeof spec.title === 'string' ? spec.title.trim() : '');
  var rows = [];
  if (Array.isArray(spec.datasets) && spec.datasets[0] && Array.isArray(spec.datasets[0].rows)) rows = spec.datasets[0].rows;
  else if (spec.dataset && Array.isArray(spec.dataset.rows)) rows = spec.dataset.rows;
  var series = Array.isArray(spec.series) && spec.series.length ? spec.series[0] : null;
  var mark = String((series && series.mark) || spec.mark || 'bar');
  var xField = '';
  var yField = '';
  if (series && series.channels) {
    if (series.channels.x && series.channels.x.field) xField = String(series.channels.x.field);
    else if (series.channels.label && series.channels.label.field) xField = String(series.channels.label.field);
    if (series.channels.y && series.channels.y.field) yField = String(series.channels.y.field);
    else if (series.channels.size && series.channels.size.field) yField = String(series.channels.size.field);
  } else if (spec.encoding && typeof spec.encoding === 'object') {
    xField = spec.encoding.x && spec.encoding.x.field ? String(spec.encoding.x.field) : '';
    yField = spec.encoding.y && spec.encoding.y.field ? String(spec.encoding.y.field) : '';
  }
  var pts = [];
  for (var ri = 0; ri < rows.length; ri++) {
    var row = rows[ri];
    if (!row || typeof row !== 'object') continue;
    var keys = Object.keys(row);
    var cat = xField ? row[xField] : (keys[0] ? row[keys[0]] : ri + 1);
    var val = Number(yField ? row[yField] : (keys[1] ? row[keys[1]] : 0));
    pts.push({ label: String(cat == null ? ri + 1 : cat), value: isFinite(val) ? val : 0 });
  }
  var pad = Math.max(8, Math.min(24, Math.round(Math.min(w, h) * 0.05)));
  var headH = title ? 24 : 0;
  var plotX = pad + 28;
  var plotY = pad + headH + 4;
  var plotW = Math.max(12, w - pad * 2 - 32);
  var plotH = Math.max(12, h - pad * 2 - headH - 22);
  var plotBottom = plotY + plotH;
  var svg = [];
  if (title) {
    svg.push('<text x="' + pad + '" y="' + (pad + 14) + '" fill="' + esc(ink) + '" font-family="sans-serif" font-size="14" font-weight="700">' + esc(title) + '</text>');
  }
  if (mark === 'arc') {
    var total = 0;
    for (var ti = 0; ti < pts.length; ti++) if (pts[ti].value > 0) total += pts[ti].value;
    var cx = w / 2, cy = plotY + plotH / 2, rOut = Math.max(6, Math.min(plotW, plotH) * 0.44);
    var a0 = -Math.PI / 2;
    for (var ai = 0; ai < pts.length && total > 0; ai++) {
      if (!(pts[ai].value > 0)) continue;
      var sweep = Math.min(Math.PI * 2 - 0.001, (pts[ai].value / total) * Math.PI * 2);
      var a1 = a0 + sweep;
      var ox0 = f2(cx + rOut * Math.cos(a0)), oy0 = f2(cy + rOut * Math.sin(a0));
      var ox1 = f2(cx + rOut * Math.cos(a1)), oy1 = f2(cy + rOut * Math.sin(a1));
      var lg = sweep > Math.PI ? 1 : 0;
      svg.push('<path d="M' + f2(cx) + ' ' + f2(cy) + 'L' + ox0 + ' ' + oy0 + 'A' + f2(rOut) + ' ' + f2(rOut) + ' 0 ' + lg + ' 1 ' + ox1 + ' ' + oy1 + 'Z" fill="' + esc(palette[ai % palette.length]) + '" stroke="#ffffff" stroke-width="1"/>');
      a0 = a1;
    }
  } else {
    var maxV = 1;
    for (var mi = 0; mi < pts.length; mi++) if (pts[mi].value > maxV) maxV = pts[mi].value;
    for (var gi = 0; gi <= 4; gi++) {
      var gy = f2(plotBottom - (gi / 4) * plotH);
      svg.push('<path d="M' + f2(plotX) + ' ' + gy + 'L' + f2(plotX + plotW) + ' ' + gy + '" fill="none" stroke="' + esc(edge) + '" stroke-width="1" stroke-opacity="0.65"/>');
    }
    svg.push('<path d="M' + f2(plotX) + ' ' + f2(plotY) + 'L' + f2(plotX) + ' ' + f2(plotBottom) + 'L' + f2(plotX + plotW) + ' ' + f2(plotBottom) + '" fill="none" stroke="' + esc(muted) + '" stroke-width="1.25"/>');
    var nPts = Math.max(1, pts.length);
    var step = plotW / nPts;
    if (mark === 'line' || mark === 'area') {
      var coords = [];
      for (var li = 0; li < pts.length; li++) {
        var lx = pts.length === 1 ? plotX + plotW / 2 : plotX + (li / (pts.length - 1)) * plotW;
        var ly = plotBottom - (Math.max(0, pts[li].value) / maxV) * plotH;
        coords.push({ x: lx, y: ly });
      }
      if (coords.length >= 2) {
        if (mark === 'area') {
          var ad = 'M' + f2(coords[0].x) + ' ' + f2(plotBottom);
          for (var ari = 0; ari < coords.length; ari++) ad += 'L' + f2(coords[ari].x) + ' ' + f2(coords[ari].y);
          ad += 'L' + f2(coords[coords.length - 1].x) + ' ' + f2(plotBottom) + 'Z';
          svg.push('<path d="' + ad + '" fill="' + esc(palette[0]) + '" fill-opacity="0.22"/>');
        }
        var ld = '';
        for (var lpi = 0; lpi < coords.length; lpi++) ld += (lpi === 0 ? 'M' : 'L') + f2(coords[lpi].x) + ' ' + f2(coords[lpi].y);
        svg.push('<path d="' + ld + '" fill="none" stroke="' + esc(palette[0]) + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>');
      }
    } else if (mark === 'point') {
      for (var pi = 0; pi < pts.length; pi++) {
        var px = f2(plotX + (pi + 0.5) * step);
        var py = f2(plotBottom - (Math.max(0, pts[pi].value) / maxV) * plotH);
        svg.push('<circle cx="' + px + '" cy="' + py + '" r="4" fill="' + esc(palette[0]) + '"/>');
      }
    } else {
      var bw = Math.max(2, step * 0.68);
      for (var bi = 0; bi < pts.length; bi++) {
        var bx = plotX + bi * step + (step - bw) / 2;
        var bh = Math.max(1, (Math.max(0, pts[bi].value) / maxV) * plotH);
        var by = plotBottom - bh;
        svg.push('<path d="M' + f2(bx) + ' ' + f2(by) + 'H' + f2(bx + bw) + 'V' + f2(plotBottom) + 'H' + f2(bx) + 'Z" fill="' + esc(palette[0]) + '"/>');
      }
    }
  }
  return '<svg class="lolly-box-chart" data-chart-id="' + esc(cid) + '" width="' + w + '" height="' + h +
    '" viewBox="0 0 ' + w + ' ' + h + '" style="position:absolute;inset:0;display:block;pointer-events:none;"><g class="lolly-chart-fragment">' +
    svg.join('') + '</g></svg>';
}

function mediaHtmlFor(b, chartsMap) {
  if (b && String(b.kind) === 'chart') return chartHtmlFor(b, chartsMap);
  // A live webcam is a visual layer. Saved documents carry only its captured poster;
  // the shell owns the stream and starts it only after a person's explicit action.
  if (b && String(b.kind) === 'webcam') {
    var cameraPoster = b.image && b.image.url ? String(b.image.url) : '';
    var cameraStill = cameraPoster
      ? '<img class="lolly-box-img" src="' + esc(cameraPoster) + '" alt="Camera" draggable="false" style="' + imgCss(b) + '">'
      : '<div class="lolly-box-camera-card" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#ffffff;">' +
        '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h2l1.5-2h7L19 6h0a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/></svg></div>';
    return '<div class="lolly-box-img lolly-box-webcam" data-live-camera="' + esc(String(b.id || '')) +
      '" data-camera-style="' + esc(imgCss(b)) + '" data-camera-state="stopped">' + cameraStill + '</div>';
  }
  // plan 104 section 5.4 - a CAMERA box is a bare marker and nothing else: no fill (boxCss), no
  // media, no text, no shadow (compute). It exists so the scene's pose has somewhere to
  // live - the pose itself rides on the wrapper's data-t-kf/data-t-z, exactly like every
  // other timing attribute - and the marker is what the evaluators key their camera
  // branch off. Checked FIRST, before the `url` guard: a camera carries no image, so an
  // early return on "no url" would swallow the marker entirely. data-export-hide keeps it
  // out of every export walk (the same tag the editor's own chrome carries), on top of
  // styles.css hiding it.
  if (isCameraBox(b)) {
    return '<div class="lolly-box-cam" data-cam="1" data-export-hide aria-hidden="true"></div>';
  }
  // plan 265 milestone 3 - a 3D SCENE box. Checked before the `url` guard for the same
  // reason as the camera: a scene carries no asset, so an early return on "no url" would
  // swallow the marker. The div is the whole contract with the shell - it fills it with a
  // poster rendered through the studio's renderer pool, and with a live renderer while the
  // box is the selected one (data-scene-state says which). The CLI and a plain browser
  // render leave it inert and empty, exactly like the Lottie and audio markers. An empty
  // scene still emits the marker with an empty attribute: a freshly added box is a scene
  // box before anyone has edited it.
  if (isSceneBox(b)) {
    return '<div class="lolly-box-img lolly-box-scene" data-lolly-scene="' +
      esc(b.scene == null ? '' : b.scene) + '" data-scene-state="poster"></div>';
  }
  // plan 288 - a WEB PAGE box. Checked before the `url` guard: its link is not an asset.
  // The marker is the whole contract with the shell, as a scene's is. The link rides
  // inert in a data attribute, never as a src and never in an <iframe>: the shell checks
  // it (engine/src/web-embed.ts), turns it into what a frame loads, and mounts the frame
  // over the poster. The poster is the box's image; with none, a plain card names the
  // site. Either way every export, the CLI and a shell-less browser draw something true.
  if (isWebBox(b)) {
    var link = String(b.web == null ? '' : b.web).trim();
    var title = String(b.name == null ? '' : b.name).trim();
    var label = webLabelOf(link);
    var poster = b.image && b.image.url ? String(b.image.url) : '';
    var view = Math.max(0, Math.round(num(b.webView, 0)));
    var inner = poster && !/\.(json|mp4|m4v|mov|webm|mp3|wav|ogg|m4a)($|\?|#)/i.test(poster)
      ? '<img class="lolly-box-web-poster" src="' + esc(poster) + '" alt="' + esc(title || label) +
        '" draggable="false" style="' + imgCss(b) + '">'
      : '<div class="lolly-box-web-card">' +
        '<svg class="lolly-box-web-glyph" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 8.5h18" stroke="currentColor" stroke-width="1.6"/><circle cx="6" cy="6.3" r=".8" fill="currentColor"/><circle cx="8.6" cy="6.3" r=".8" fill="currentColor"/></svg>' +
        '<span class="lolly-box-web-label">' + esc(label) + '</span>' +
        (title && title !== label ? '<span class="lolly-box-web-title">' + esc(title) + '</span>' : '') +
        '</div>';
    return '<div class="lolly-box-web" data-lolly-web="' + esc(link) + '" data-web-view="' + view +
      '" data-web-load="' + esc(String(b.webLoad == null || b.webLoad === '' ? 'slide' : b.webLoad)) +
      '" data-web-title="' + esc(title || label) + '" data-web-state="poster"' +
      (b.webCss ? ' data-web-css="' + esc(String(b.webCss)) + '"' : '') +
      (boolVal(b.webHideCookies, false) ? ' data-web-hide-cookies="1"' : '') +
      (b.interact != null && b.interact !== '' && isFinite(Number(b.interact)) && Number(b.interact) >= 0
        ? ' data-interact="' + esc(String(Math.min(9999, Math.round(Number(b.interact))))) + '"' : '') +
      (b.interactOpts ? ' data-interact-opts="' + esc(String(b.interactOpts)) + '"' : '') + '>' + inner + '</div>';
  }
  var img = b && b.image;
  var url = img && img.url ? String(img.url) : '';
  if (!url) return '';
  var isLottie = (img && img.type === 'lottie') || /\.json($|\?|#)/i.test(url);
  var isVideo = (img && img.type === 'video') || /\.(mp4|m4v|mov|webm)($|\?|#)/i.test(url);
  var style = imgCss(b);
  // An audio box is a TIMELINE citizen, not an artboard one: a music bed or a voiceover
  // has no picture, so it paints nothing and a still export can never show a stray
  // rectangle where it sits (styles.css hides the marker; boxCss keeps the box
  // transparent and compute() drops its text). The marker div is the only trace, carrying
  // the src for the shell compositor's waveform + audio mix - inert in the CLI and a plain
  // browser render, exactly like the Lottie marker below. Checked BEFORE the lottie/video
  // branches so an asset typed 'audio' can never fall through to a broken <img>. Mirrors
  // sequence-studio's marker verbatim: class + data-audio-src (always), data-audio-dur
  // (only when the source's own length in ms is known - a procedural zzfxm bed omits it).
  if (isAudioBox(b)) {
    var adur = img && img.meta && Number(img.meta.durationMs);
    var adurAttr = (isFinite(adur) && adur > 0) ? ' data-audio-dur="' + Math.round(adur) + '"' : '';
    // Two marks the PRESENTER needs, and nothing else reads (plans/180 M-E). A deck must
    // never blare, so present-mode plays an audio box only when the document says it may:
    // data-present-audio="1" is the same opt-in the video branch below emits, and
    // data-narration="1" says this clip was made from the slide's own speaker notes, so it
    // is heard on its slide without a second opt-in. A flag, not the group value: the
    // narration group is model state and stays out of the markup.
    var apaAttr = boolVal(b.presentAudio, false) ? ' data-present-audio="1"' : '';
    var narrAttr = String(b.group == null ? '' : b.group).indexOf('narration:') === 0
      ? ' data-narration="1"' : '';
    return '<div class="lolly-box-audio" data-audio-src="' + esc(url) + '"' + adurAttr +
      apaAttr + narrAttr + ' aria-hidden="true"></div>';
  }
  if (isLottie) {
    var fit = String(b.fit) === 'cover' ? 'cover' : 'contain';
    return '<div class="lolly-box-img lolly-box-lottie" data-lottie-src="' + esc(url) +
      '" data-lottie-animation="' + esc(b.animationId || '') + '" data-lottie-edits="' + esc(b.animationEdits || '') + '" data-lottie-loop="0" data-lottie-autoplay="0" data-lottie-fit="' + fit +
      '" style="' + style + '"></div>';
  }
  // A video box: a muted, looping, autoplaying <video> (muted + playsinline are
  // required for autoplay, incl. Tauri mobile WebViews). object-fit rides in `style`
  // just like the <img>. Still exports snapshot the current frame (export.js swaps
  // <video> → an <img> still). data-video-key (the box id) lets the shell's
  // video-mount enhancer restore playback position across per-paint rebuilds so the
  // clip doesn't restart at 0 on every edit. Pure string like the other branches, so
  // the CLI emits identical markup (the <video> is simply inert there).
  if (isVideo) {
    var vkey = b && b.id != null ? esc(String(b.id)) : esc(url);
    // Present-mode audio opt-in (plan 112): data-present-audio="1" lets the presenter
    // unmute THIS box on its active slide. Always emitted muted for the editor/timeline.
    // Read through boolVal like every other boolean here: a URL carries the field as the
    // STRING "0"/"false", and both are truthy in JS, so bare truthiness would unmute a box
    // whose author had turned the opt-in off.
    var paAttr = boolVal(b && b.presentAudio, false) ? ' data-present-audio="1"' : '';
    return '<video class="lolly-box-img lolly-box-video" src="' + esc(url) +
      '" data-video-key="' + vkey + '"' + paAttr + ' muted loop autoplay playsinline style="' + style + '"></video>';
  }
  // An ANIMATED SVG (a CSS/SMIL-animated vector) is a motion source like Lottie, so it
  // earns the same live-marker treatment instead of a frozen <img>: emit the anim marker
  // div the web shell's anim-svg enhancer inlines as a LIVE sanitized <svg> (plays in
  // preview, seekable for frame-accurate export). A STATIC svg stays the <img> below -
  // inlining every svg would risk id collisions across boxes and a perf hit. This hook is
  // pure/sync and cannot fetch the file, so "animated" is gated on a signal the resolved
  // ref already carries: an svg (type 'vector' / format 'svg' / .svg url) whose meta says
  // so (meta.animated === true, or an 'animated' tag on meta.tags / the ref's own tags).
  // Mirrors the lottie marker above - fit → cover|meet (the anim enhancer's vocabulary),
  // url esc()'d, style shared with the other branches (data-anim-fit carries the real fit).
  var isSvg = (img && (img.type === 'vector' || img.format === 'svg')) || /\.svg($|\?|#)/i.test(url);
  var animTags = (img && (img.meta && img.meta.tags || img.tags)) || [];
  var isAnimSvg = isSvg && (
    !!(img && img.meta && img.meta.animated === true) ||
    (Array.isArray(animTags) && animTags.indexOf('animated') >= 0));
  // The marker holds the same picture as a POSTER <img> until the enhancer inlines the
  // live <svg> over it. Without one the box was empty for the beat between a repaint
  // and the async inline (every edit flashed it), and empty for good wherever nothing
  // inlines: the CLI, a plain browser render, an inline that failed. The poster carries
  // the fit as object-fit; an SMIL loop even plays inside it, since an <img> runs SMIL.
  if (isAnimSvg) {
    var afit = String(b.fit) === 'cover' ? 'cover' : 'meet';
    return '<div class="lolly-box-img lolly-box-anim" data-anim-src="' + esc(url) +
      '" data-anim-fit="' + afit + '" style="' + style + '"><img class="lolly-box-anim-poster" src="' + esc(url) +
      '" style="' + imgCss(b) + '" alt="" draggable="false"></div>';
  }
  if (isTileFit(b)) return '<div class="lolly-box-img lolly-box-tile" style="' + esc(tileCss(b, url)) + '"></div>';
  return '<img class="lolly-box-img" data-deep-source="' + esc(JSON.stringify(img)) + '" src="' + esc(url) + '" style="' + style + '" alt="" draggable="false">';
}

// ── vector path boxes ────────────────────────────────────────────────────────
//
// A `kind:'path'` box is a pen shape. Its geometry is NOT in this file: the box
// carries an AUTHORED path (nodes + handles + spline kind) in its `path` field,
// and the engine's geometry kernel - reached through host.geom, because tools may
// not import from the engine - decodes it and lowers it to cubics. That is what
// makes a pen shape render headlessly: a URL render, a CLI render and an export
// all run manifest -> inputs -> hooks -> template with no editor anywhere, so if
// the lowering lived in the overlay a shared link would arrive blank.
//
// Node coordinates are fractions of the BOX FRAME (see plans/pen-tool-and-vector-
// ops.md), so drag/resize/rotate act on a path box through x/y/w/h/rot exactly as
// they do on every other kind, without rewriting a node. They are mapped into
// box-local PIXELS here, before the lowering, for two reasons: the spline then
// solves in the same frame it is drawn in (so what the pen tool previews is what
// exports), and the emitted <svg> can carry a 1:1 viewBox. The alternative - a
// viewBox of "0 0 1 1" with preserveAspectRatio="none" - would scale the stroke
// non-uniformly with the box and leans on export-walker behaviour we don't rely on.

var FILL_RULES = { nonzero: 1, evenodd: 1 };
// Stroke decoration whitelists. Every one of these reaches an ATTRIBUTE VALUE in markup
// emitted through {{{ }}}, so a value is only ever a key of one of these maps - never the
// user's string with escaping applied on top, which would still let `stroke-dasharray`
// carry arbitrary numbers (and `NaN`) into the renderer.
var LINE_CAPS = { butt: 1, round: 1, square: 1 };
var LINE_JOINS = { miter: 1, round: 1, bevel: 1 };
var DASH_STYLES = { dashed: 1, dotted: 1 };
// Emitted explicitly with a miter join rather than left to each renderer's default (SVG
// says 4, PDF says 10), so the stroke pad below can bound the spike from a known number.
var MITER_LIMIT = 4;

// host.geom is OPTIONAL and additive (HostV1 v1.64), so feature-detect it the way
// the shipped tools feature-detect host.color - never assume, never throw.
function geomApi() {
  return typeof host !== 'undefined' && host && host.geom ? host.geom : null;
}

// Report through host.log, never by throwing: onInit/onInput errors are caught and
// DISCARDED by the runtime, so a throw here would make a path box vanish with
// nothing anywhere to say why.
function pathWarn(msg) {
  try {
    if (typeof host !== 'undefined' && host && host.log) host.log('warn', 'design: ' + msg);
  } catch (e) { /* a host without log is still a host */ }
}

// A box's GRADIENT fill as CSS, or '' for none.
//
// The value stored on the box is a Lolly gradient spec (`lin_90_30ba78-0_efefef-100`)
// - a terse string, because it has to survive the same round trip every other field
// does (editor → block row → shared URL → CLI). The engine turns it into a CSS
// gradient with its stops interpolated in OKLab and BAKED down to plain sRGB stops
// (host.color.gradientCss, HostV1 v1.68): a two-stop brand gradient that would look
// muddy through the middle in sRGB comes back with the intermediate stops that keep
// it clean, and because they are ordinary sRGB stops the SVG and PDF walkers render
// the identical thing (neither can read `linear-gradient(in oklab, …)`).
//
// OPTIONAL bridge method, so feature-detect exactly like geomApi above: on an older
// engine a gradient box degrades to its flat `bg` fill rather than throwing. And
// note what is NOT here - b.grad never reaches the style attribute itself. Only the
// engine's output does, which is hex stops and percentages by construction.
function gradCssFor(b) {
  // A path box's `bg` is the PATH's fill, not the div's (see pathHtmlFor), so a
  // gradient on it would paint a rectangle behind the curve. Shapes only for now.
  // An audio box or camera marker is invisible, so a gradient on it would print a stray
  // rectangle.
  if (!b || String(b.kind) === 'path' || isBareBox(b)) return '';
  var spec = b.grad == null ? '' : String(b.grad).trim();
  if (!spec) return '';
  var api = typeof host !== 'undefined' && host && host.color ? host.color : null;
  if (!api || typeof api.gradientCss !== 'function') return '';
  try {
    return api.gradientCss(spec) || '';
  } catch (e) {
    pathWarn('gradient spec could not be rendered: ' + spec);
    return '';
  }
}

// The honest degrade: a dashed outline of the box frame. A path we cannot draw is
// still a box the user placed, and an invisible element is the one answer that
// can't be acted on - this one says "there is a shape here and it did not draw",
// keeps the element selectable in the editor, and carries no geometry it made up.
// currentColor + fixed numbers, so nothing from the box can reach the markup.
function pathPlaceholder(w, h, why) {
  pathWarn(why);
  var d = 'M.75 .75H' + (w - 0.75) + 'V' + (h - 0.75) + 'H.75Z';
  return '<svg class="lolly-box-path lolly-box-path-undrawn" width="' + w + '" height="' + h +
    '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
    '<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="1.5"' +
    ' stroke-dasharray="6 4" opacity="0.45"></path></svg>';
}

// Stroke style -> an SVG dash array, in the same user units as stroke-width. The style is
// a KEYWORD (solid/dashed/dotted), not an authored array, and the pattern is derived from
// the stroke width, for three reasons: a keyword is whitelist-checkable so nothing the user
// types reaches the attribute; the dashes keep their proportions when the width or the box
// changes; and the compact blocks URL form cannot carry a comma or a tilde at all
// (encodeBlocksCompact refuses the whole compact string), so an authored "8, 4" would push
// every design link onto the lossless JSON fallback.
//
// Solid returns '' - no attribute at all, which is what keeps an existing shape's markup
// byte-identical to what it was before this field existed.
// `dashLen`/`gapLen` are the AUTHORED lengths (Penpot 2.17 exports them as strokeDash /
// strokeGap, absolute px). They are numbers, so they still cannot carry a comma or a
// tilde, and they only ever reach the attribute through f2(). 0 means "not authored" and
// keeps the width-proportional synthesis, so every shape made before these fields
// existed emits exactly the markup it emitted then. One of the two authored on its own
// is used for both, which is what Penpot's own per-input default does.
function dashArrayFor(style, w, cap, dashLen, gapLen) {
  if (!DASH_STYLES[style] || !(w > 0)) return '';
  if (style === 'dashed') {
    var dl = clamp(num(dashLen, 0), 0, 400), gl = clamp(num(gapLen, 0), 0, 400);
    if (!(dl > 0)) dl = gl;
    if (!(gl > 0)) gl = dl;
    if (dl > 0 && gl > 0) return f2(dl) + ' ' + f2(gl);
  }
  if (style === 'dotted') {
    // A round or square cap already paints a full w across the line, so the dot is a
    // ZERO-length dash and the gap is the whole period. A flat (butt) cap paints nothing
    // at zero length, so it needs a real w-long dash - which is a square dot, correctly.
    return cap === 'butt' ? f2(w) + ' ' + f2(w) : '0 ' + f2(w * 2);
  }
  return f2(w * 3) + ' ' + f2(w * 2);
}

// ── plan 96: one path primitive, so a path carries connector decorations ─────
//
// A spline, a line and a connector are the SAME thing here - an authored path - so the
// arrowheads that used to belong to a connector edge belong to any path box. The shapes
// and their geometry are the engine's (`edgeArrowHead`), reached through the host bridge
// so the editor, the export and a headless CLI draw one head, not three.
//
// Everything below is feature-detected and degrades to "no decoration", never to a throw:
// a path box on an engine that predates the primitive renders exactly the markup it
// rendered before these fields existed.

// The head vocabulary, whitelisted for the same reason the cap/join/dash keywords are:
// the value reaches a bridge call and, through it, an attribute in {{{ }}} markup. The
// membership test is an OWN-property lookup, not the bare `HEAD_KINDS[s]` truthiness test,
// because every object literal inherits truthy `constructor`/`__proto__`/`toString`/
// `valueOf` from Object.prototype - `headEnd=constructor` in a hand-edited URL would
// otherwise pass the gate and reach the engine, which draws a triangle for any name it
// doesn't recognise. Same posture as SHADOW_TARGETS, FONTS, BLENDS, TRANSITIONS, EASINGS
// and KF_EASES. NOT yet universal - FILL_RULES, LINE_CAPS, LINE_JOINS, DASH_STYLES, FITS,
// OBJPOS, H_JUSTIFY, V_ALIGN and the DECK_* maps still use the bare truthiness test. An
// inherited key there lands as a nonsense keyword in an attribute or a CSS declaration
// (inert: no Object.prototype key, and no function's source text, carries a quote or `<`),
// so converting them is a tidy-up rather than a hole - but it is still owed.
var HEAD_KINDS = { none: 1, triangle: 1, open: 1, circle: 1, diamond: 1, bar: 1 };
function headKind(v) {
  var s = String(v == null ? '' : v);
  return Object.prototype.hasOwnProperty.call(HEAD_KINDS, s) ? s : 'none';
}

// host.connectors is OPTIONAL and additive - feature-detect exactly like geomApi().
function connApi() {
  return typeof host !== 'undefined' && host && host.connectors ? host.connectors : null;
}

// The head's SIZE from the stroke width, and how far the SHAFT is pulled back so a filled
// head is not pierced by the line it terminates. Both mirror engine/src/connectors.ts
// (`Math.max(9, width * 4)` and `edgeHeadInset`) EXACTLY, because the head is drawn by that
// engine code and the pull-back is computed here: two formulas that must agree, so they are
// written to agree rather than guessed. An open chevron and a bar are strokes across the
// tip with nothing to pierce, so they pull back by nothing.
// The width is clamped to the SAME [0.5, 20] band `pathHeadSize` clamps it to before the
// engine sizes the head. Without that, a 40px stroke draws an 80px head (the engine's) and
// pulls its shaft back 144px (this one's), leaving the line visibly short of its own arrow.
function headSizeFor(w) { return Math.max(9, clamp(num(w, 2.5), 0.5, 20) * 4); }
function headInsetFor(kind, s) {
  if (kind === 'none' || kind === 'open' || kind === 'bar') return 0;
  if (kind === 'diamond') return 2 * s;
  if (kind === 'circle') return 2 * (0.42 * s);
  return s * 0.9;   // triangle
}

// One arrowhead as an SVG fragment, via the bridge. `angle` is RADIANS about the +x axis -
// atan2 order - and the primitive derives the head size from `width` the same way
// headSizeFor does. Absent primitive (older engine) → '' and the path simply has no head.
function headSvgFor(tip, ux, uy, kind, color, width) {
  var api = connApi();
  if (kind === 'none' || !api || typeof api.pathHeadSvg !== 'function') return '';
  try {
    return api.pathHeadSvg({
      tipX: tip.x, tipY: tip.y, angle: Math.atan2(uy, ux),
      head: kind, color: color, width: width,
    }) || '';
  } catch (e) {
    pathWarn('arrowhead render failed: ' + e);
    return '';
  }
}

// ── end tangents ─────────────────────────────────────────────────────────────
// A head needs a tip and a direction. On a routed connector the direction falls out of the
// route; on an AUTHORED path there is none, so it is read off the LOWERED curve - the only
// honest source, since the same nodes lower to different tangents under different spline
// kinds. Both vectors point OUT of the path: the way a head at that end faces.
// `curves` is the engine's cubic form: [x0,y0, c1x,c1y, c2x,c2y, x3,y3].
function unitBetween(ax, ay, bx, by) {
  var dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy);
  return L > 1e-9 ? { x: dx / L, y: dy / L } : null;
}
function endTangents(curves) {
  var s = null, e = null, i, c, legs, k;
  // A zero-length control leg is ordinary (a straight segment out of fromNodes has one), so
  // step over it rather than normalise it; only a wholly degenerate segment moves the walk
  // into its neighbour.
  for (i = 0; i < curves.length && !s; i++) {
    c = curves[i]; legs = [[2, 3], [4, 5], [6, 7]];
    for (k = 0; k < legs.length && !s; k++) s = unitBetween(c[legs[k][0]], c[legs[k][1]], c[0], c[1]);
  }
  for (i = curves.length - 1; i >= 0 && !e; i--) {
    c = curves[i]; legs = [[4, 5], [2, 3], [0, 1]];
    for (k = 0; k < legs.length && !e; k++) e = unitBetween(c[legs[k][0]], c[legs[k][1]], c[6], c[7]);
  }
  return s && e ? { start: s, end: e } : null;
}
function endPoints(curves) {
  var a = curves[0], z = curves[curves.length - 1];
  return { start: { x: a[0], y: a[1] }, end: { x: z[6], y: z[7] } };
}

// Pull the two END POINTS back along their own tangents, so the shaft stops short of a
// filled head instead of running out through its tip. Only the endpoint and the control
// point beside it move, by the same delta, so the tangent direction is untouched and the
// curve keeps its shape; the pull-back is capped at 40% of the segment's chord so a very
// short final segment cannot be turned inside out. Returns a NEW curves array.
function insetCurveEnds(curves, dirs, insetStart, insetEnd) {
  var out = [], i;
  for (i = 0; i < curves.length; i++) out.push(curves[i].slice());
  var first = out[0], last = out[out.length - 1];
  var capOf = function (c) {
    var dx = c[6] - c[0], dy = c[7] - c[1];
    return Math.sqrt(dx * dx + dy * dy) * 0.4;
  };
  if (insetStart > 0) {
    var ds = Math.min(insetStart, capOf(first));
    // start tangent points OUT of the path, so moving IN is +ds along it reversed.
    first[0] -= dirs.start.x * ds; first[1] -= dirs.start.y * ds;
    first[2] -= dirs.start.x * ds; first[3] -= dirs.start.y * ds;
  }
  if (insetEnd > 0) {
    var de = Math.min(insetEnd, capOf(last));
    last[6] -= dirs.end.x * de; last[7] -= dirs.end.y * de;
    last[4] -= dirs.end.x * de; last[5] -= dirs.end.y * de;
  }
  return out;
}

// ── authored dash arrays + corner fit ────────────────────────────────────────
//
// The keyword style (dashArrayFor above) derives its pattern from the stroke width. A power
// user wants the numbers, so `strokeDashArray` carries them as a SPACE-separated string -
// space because the compact blocks URL splits rows on '~' and fields on ',', and neither
// can be escaped inside a value. When it is set it WINS over the keyword.
//
// The parse is the engine's when the engine has one (host.connectors.dashFit.parse is the
// authority the editor validates against too), and this local one otherwise, so a hand-
// edited URL param is checked either way. Nothing but finite non-negative NUMBERS ever
// reaches the attribute - which is the whole reason a keyword was the only option before.
var DASH_MAX = 16;
function parseDashArrayText(v) {
  var text = String(v == null ? '' : v).trim();
  if (!text) return null;
  var api = connApi();
  if (api && api.dashFit && typeof api.dashFit.parse === 'function') {
    try { return api.dashFit.parse(text) || null; } catch (e) { /* fall through to the local parse */ }
  }
  var parts = text.split(/[\s,]+/), out = [], i, n;
  if (!parts.length || parts.length > DASH_MAX) return null;
  for (i = 0; i < parts.length; i++) {
    if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(parts[i])) return null;
    n = Number(parts[i]);
    if (!isFinite(n) || n < 0) return null;
    out.push(n);
  }
  for (i = 0; i < out.length; i++) if (out[i] > 0) return out;
  return null;   // all zeros paints nothing - not a pattern
}

// The length of one cubic, by chord sampling. Exact arc length of a cubic has no closed
// form; 16 chords is well inside a pixel at any size a layout canvas holds, and the number
// only ever feeds a dash-period fit, where being a fraction of a percent out is invisible.
function cubicLength(c) {
  var n = 16, prevX = c[0], prevY = c[1], total = 0, i, t, mt, x, y;
  for (i = 1; i <= n; i++) {
    t = i / n; mt = 1 - t;
    x = mt * mt * mt * c[0] + 3 * mt * mt * t * c[2] + 3 * mt * t * t * c[4] + t * t * t * c[6];
    y = mt * mt * mt * c[1] + 3 * mt * mt * t * c[3] + 3 * mt * t * t * c[5] + t * t * t * c[7];
    total += Math.sqrt((x - prevX) * (x - prevX) + (y - prevY) * (y - prevY));
    prevX = x; prevY = y;
  }
  return total;
}

// The lengths the dash pattern has to come out even over - Illustrator's "align dashes to
// corners and path ends". A CORNER is a node the curve actually turns at: every node on a
// polyline (`kind:'line'`), and a node marked `corner` on any other kind. A smooth spline
// has none, so its whole run is one span between its two ends; a CLOSED path has no ends,
// so a closed smooth loop is one span all the way round and a closed polyline is one span
// per side. Segment i runs node i → node i+1 (the engine's own indexing), wrapping on the
// last segment of a closed path.
function dashSpanLengths(curves, nodes, kind, closed) {
  if (!curves.length || nodes.length < 2) return [];
  var isCorner = [], i;
  for (i = 0; i < nodes.length; i++) {
    isCorner.push(kind === 'line' || String(nodes[i].continuity) === 'corner');
  }
  var spans = [], acc = 0, endNode;
  for (i = 0; i < curves.length; i++) {
    acc += cubicLength(curves[i]);
    endNode = (i + 1) % nodes.length;
    if (i === curves.length - 1 || isCorner[endNode]) { spans.push(acc); acc = 0; }
  }
  if (acc > 0) spans.push(acc);
  // On a closed path the run that starts at node 0 and the one that ends there are the SAME
  // span unless node 0 is itself a corner - otherwise a smooth loop would report a seam the
  // curve does not have.
  if (closed && !isCorner[0] && spans.length > 1) spans[0] += spans.pop();
  var out = [];
  for (i = 0; i < spans.length; i++) if (spans[i] > 0) out.push(spans[i]);
  return out;
}

// The pattern actually emitted: the authored one, adjusted so a whole number of periods
// fits each span when "Fit dashes to corners" is on. The fit is the ENGINE's arithmetic
// (host.connectors.dashFit.cornerFitDashArray) - absent, or refusing, and the authored
// pattern is emitted unchanged, which is the same drawing minus the corner alignment.
function fittedDashArray(pattern, spans) {
  var api = connApi();
  if (!spans.length || !api || !api.dashFit || typeof api.dashFit.cornerFitDashArray !== 'function') return pattern;
  try {
    var fit = api.dashFit.cornerFitDashArray(spans, pattern);
    return (fit && fit.length) ? fit : pattern;
  } catch (e) {
    pathWarn('corner-fit dashes failed: ' + e);
    return pattern;
  }
}

// numbers -> the attribute value. f2() is the only thing that ever writes it.
function dashArrayToAttr(nums) {
  var out = [], i;
  for (i = 0; i < nums.length; i++) {
    var n = num(nums[i], -1);
    if (!(n >= 0)) return '';        // a non-number anywhere voids the whole pattern
    out.push(f2(clamp(n, 0, 4000)));
  }
  return out.join(' ');
}

// A path box's inline <svg>, or '' for every other kind. Pure/string-only like
// mediaHtmlFor, so the CLI emits identical markup.
function pathHtmlFor(b) {
  if (String(b.kind) !== 'path') {
    // The one other thing this slot draws: a box shape whose track keys a trim has its
    // outline drawn here, first in the box, in place of the CSS border (plans/328).
    var boxLook = kfLookOf(b);
    return kfTrimBox(b, boxLook) ? kfTrimBoxHtml(b, boxLook) : '';
  }
  // A BOUND path is a connector: its shape is the route between two live rects, in CANVAS
  // coordinates, and a box <svg> can only draw inside its own frame. So it is drawn by
  // lineLayerFor() instead and nothing is emitted here - see the plan 96 P3 block below.
  if (isBoundPath(b)) return '';
  var w = Math.max(1, Math.round(num(b.w, 1)));
  var h = Math.max(1, Math.round(num(b.h, 1)));
  var raw = b.path == null ? '' : String(b.path);
  // Nothing authored yet (a freshly added box, or a cleared field). Not an error:
  // there is no shape, so there is nothing to draw and nothing to warn about.
  if (!raw) return '';

  var geom = geomApi();
  if (b.pathPaint) {
    if (!geom || !geom.paintAuthored) return pathPlaceholder(w, h, 'This host cannot render the vector paint.');
    var painted = geom.paintAuthored(raw, String(b.pathPaint), w, h, 'paint-' + String(b.id || 'path').replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 96));
    if (!painted.ok) return pathPlaceholder(w, h, painted.message);
    return painted.value;
  }
  if (!geom || !geom.decodeAuthored || !geom.fromNodes) {
    return pathPlaceholder(w, h, 'host.geom is unavailable, so a path box cannot be drawn (needs engine >= 1.64)');
  }
  var dec = geom.decodeAuthored(raw);
  if (!dec || !dec.ok) {
    return pathPlaceholder(w, h, 'path box: ' + ((dec && dec.message) || 'unreadable path field'));
  }
  // A value carries a LIST of contours, always - one for a pen-drawn shape, several
  // when a boolean punched a hole or split the shape into loops. Every contour is
  // lowered on its own and the subpaths are concatenated into ONE `d`, which is what
  // makes the hole a hole: fill-rule is a property of a path, so two <path>s can
  // never subtract, and one <path> with two subpaths does it for free.
  var srcs = dec.value;
  var ds = [];
  var soleNodes = null;   // the box-local nodes of a SINGLE-contour path (see below)
  for (var pi = 0; pi < srcs.length; pi++) {
    var src = srcs[pi];
    var nodes = [];
    for (var i = 0; i < src.nodes.length; i++) {
      var n = src.nodes[i];
      var out = { x: n.x * w, y: n.y * h };
      if (n.hInX != null) out.hInX = n.hInX * w;
      if (n.hInY != null) out.hInY = n.hInY * h;
      if (n.hOutX != null) out.hOutX = n.hOutX * w;
      if (n.hOutY != null) out.hOutY = n.hOutY * h;
      if (n.continuity) out.continuity = n.continuity;
      nodes.push(out);
    }
    if (srcs.length === 1) soleNodes = nodes;
    var res = geom.fromNodes({
      kind: src.kind, nodes: nodes, closed: src.closed === true,
      tension: src.tension, decimals: 3,
    });
    if (!res || !res.ok) {
      return pathPlaceholder(w, h, 'path box: ' + ((res && res.code) || 'error') + ' - ' + ((res && res.message) || 'could not lower the path'));
    }
    // ok with no geometry is an ANSWER, not a failure (fewer than two nodes lowers to
    // no curves), so an empty contour is skipped rather than treated as a refusal.
    if (res.d) ds.push(res.d);
  }
  // Nothing to draw at all: emit nothing rather than a placeholder crying wolf.
  if (!ds.length) return '';
  var d = ds.join(' ');

  // `bg` is the path's FILL for a path box (boxCss keeps the div transparent so the
  // shape is the only thing painted). Empty fill means an unfilled outline, which is
  // what a stroked pen path wants, so it maps to 'none' rather than to a colour.
  var fill = b.bg == null || String(b.bg).trim() === '' ? 'none' : safeColor(b.bg, 'none');
  var stroke = b.stroke == null || String(b.stroke).trim() === '' ? '' : safeColor(b.stroke, '');
  var sw = clamp(num(b.strokeW, 0), 0, 400);
  // Appearance keyframes (plans/328). The stroke ones need a stroke colour to act on;
  // a trim cannot carry arrowheads (they would hang off the ends of a line half drawn).
  // `lw` is the one that keys the stroke into existence from a width of 0, which is why
  // `stroked` below replaces every `sw > 0` test that decides whether a stroke is drawn.
  var look = kfLookOf(b);
  var lookWidth = !!(look && look.width && stroke);
  var lookTrim = !!(look && look.trim && stroke && headKind(b.headStart) === 'none' && headKind(b.headEnd) === 'none');
  var stroked = sw > 0 || lookWidth;
  var rule = FILL_RULES[String(b.fillRule)] ? String(b.fillRule) : 'nonzero';
  // Stroke decoration. Every one defaults to what this hook used to hard-code, so an
  // existing shape's markup is unchanged: round cap, round join, no dash array.
  var cap = LINE_CAPS[String(b.strokeCap)] ? String(b.strokeCap) : 'round';
  var join = LINE_JOINS[String(b.strokeJoin)] ? String(b.strokeJoin) : 'round';
  var dash = dashArrayFor(String(b.strokeDash == null ? '' : b.strokeDash), sw, cap,
    num(b.strokeDashLen, 0), num(b.strokeGapLen, 0));

  // ── plan 96 decorations: arrowheads + the authored dash pattern ────────────
  //
  // Both need the LOWERED curve - the tangent a head points along, and the arc lengths a
  // corner fit divides - and both are meaningful only on a path with two ends, so they
  // apply to a SINGLE OPEN contour. A closed loop has no ends; a multi-contour result (a
  // boolean, a traced glyph) has no single pair of them, and picking one arbitrarily would
  // put an arrow on whichever subpath happened to be first. Those keep today's markup.
  var headStart = headKind(b.headStart);
  var headEnd = headKind(b.headEnd);
  var authored = parseDashArrayText(b.strokeDashArray);
  var wantHeads = !!stroke && stroked && (headStart !== 'none' || headEnd !== 'none');
  var wantFit = !!authored && boolVal(b.dashFit, false);
  var sole = (srcs.length === 1 && soleNodes) ? srcs[0] : null;
  var curves = null;
  if ((wantHeads || wantFit) && sole && typeof geom.parse === 'function') {
    var pr = geom.parse(d);
    if (pr && pr.ok && pr.value && pr.value.length === 1) curves = pr.value[0].curves;
  }

  // An authored array WINS over the keyword: the numbers are the more specific statement,
  // and the keyword's control stays where it is so the pattern can be dropped again.
  if (authored) {
    var pattern = (wantFit && curves && curves.length)
      ? fittedDashArray(authored, dashSpanLengths(curves, soleNodes, String(sole.kind), sole.closed === true))
      : authored;
    var attr = dashArrayToAttr(pattern);
    if (attr) dash = attr;
  }

  var heads = '';
  var headReach = 0;
  if (wantHeads && curves && curves.length && !(sole.closed === true)) {
    var dirs = endTangents(curves);
    if (dirs) {
      var tips = endPoints(curves);
      var hsz = headSizeFor(sw);
      // Each head is BUILT FIRST and the shaft is pulled back only where one actually came
      // back. The primitive is feature-detected, so "no head" is a real outcome on an older
      // engine - and trimming for a head that was never drawn would leave the line visibly
      // short of its own endpoint with nothing there to explain it.
      var hs = headSvgFor(tips.start, dirs.start.x, dirs.start.y, headStart, stroke, sw);
      var he = headSvgFor(tips.end, dirs.end.x, dirs.end.y, headEnd, stroke, sw);
      heads = hs + he;
      if (heads) {
        var trimmed = insetCurveEnds(curves, dirs,
          hs ? headInsetFor(headStart, hsz) : 0,
          he ? headInsetFor(headEnd, hsz) : 0);
        // Re-serialising the pulled-back curve is the engine's job too, so the `d` the
        // browser reads is the `d` the SVG/PDF walkers read. No toPathData (or a refusal)
        // leaves the shaft at full length under its head - a cosmetic loss, not a wrong
        // drawing, so it is not worth a placeholder.
        if (typeof geom.toPathData === 'function') {
          var td = geom.toPathData([{ curves: trimmed, closed: false }], { decimals: 3 });
          if (td && td.ok && td.d) d = td.d;
        }
        // A head sits ON the frame edge and spreads across the tangent (a bar reaches
        // 0.62·size either side, the widest of the six), so the pad below has to cover it
        // or the outer <svg> clips the arrow off the shape it belongs to.
        headReach = hsz * 0.7 + sw / 2;
      }
    }
  }

  // The STROKE PAD. The frame is the curve's tight bounding box (the pen tool refits it to
  // exactly that), so a stroke straddles the frame edge and half of it falls outside - and
  // an outer <svg> clips to its viewport, so without a pad every stroked pen shape loses
  // half its outline all the way round. `overflow: visible` is NOT the fix: this markup is
  // read by three renderers (the browser, the SVG export walker, the PDF walker) and a
  // nested <svg> clips by default in SVG output too, so the geometry is made explicit
  // instead - the element is grown by `pad` on every side and offset by −pad, and the
  // viewBox is shifted to match, which leaves path coordinates mapping to 0..w / 0..h
  // exactly as before. A round cap and a round join both reach exactly half the stroke
  // width, so sw / 2 is sufficient for the defaults; the two decorations that reach FURTHER
  // size the pad up for themselves, because a pad that is merely usually right is a clipped
  // outline the user cannot explain:
  //   - a SQUARE cap's corner sits at sw/2 along the tangent AND sw/2 across it, i.e.
  //     sw/2·√2 from the endpoint;
  //   - a MITER join's spike is bounded by stroke-miterlimit · sw/2, and the limit is
  //     emitted explicitly below (4, SVG's default) precisely so this bound is a fact
  //     rather than a per-renderer default - PDF's own default is 10.
  //
  // The inline geometry also has to override styles.css's `inset: 0; width/height: 100%`,
  // which would otherwise pull the element back to the frame - hence `inset:auto` first.
  //   - an ARROWHEAD (plan 96) is the third: it sits ON the frame edge and spreads across
  //     the tangent, so `headReach` above sizes the pad for whichever head is on. A path
  //     with no head contributes 0 and the pad is byte-identical to what it was.
  //
  // The pad is rounded UP to a whole pixel. The browser snaps the element's fractional
  // offset to the pixel grid, so a pad of 0.5 (a 1 px round-capped stroke) or sw/2·√2 (a
  // square cap) moved the whole drawn path off its own coordinates by up to half a pixel.
  // A whole-pixel pad is never snapped, and a larger pad only grows the margin.
  //
  // STROKE POSITION. SVG only strokes centred, so on a closed outline an inside or an
  // outside stroke is drawn at twice the width and clipped: to the shape for inside, to
  // everything but the shape for outside, the method Penpot's own SVG renderer uses. An
  // open path has no inside, so it stays centred whatever the field says. An inside
  // stroke never reaches past the curve and needs no pad; an outside one reaches a whole
  // width out, so its pad is that of a stroke twice as wide.
  var align = strokeAlignOf(b);
  var closedAll = srcs.length > 0;
  for (var ci = 0; ci < srcs.length; ci++) if (srcs[ci].closed !== true) closedAll = false;
  var placed = (align === 'inside' || align === 'outside') && !!stroke && stroked && closedAll && !heads ? align : '';
  var reach = Math.max(cap === 'square' ? Math.SQRT2 / 2 : 0.5, join === 'miter' ? MITER_LIMIT / 2 : 0.5);
  // A keyed width pads for the widest it reaches, so the outer <svg> never clips it.
  var padW = lookWidth ? Math.max(sw, clamp(look.maxWidth, 0, 400)) : sw;
  var strokeReach = !stroke || !stroked || placed === 'inside' ? 0 : padW * reach * (placed === 'outside' ? 2 : 1);
  var pad = Math.ceil(Math.max(strokeReach, headReach));
  var vw = f2(w + pad * 2), vh = f2(h + pad * 2), o = f2(-pad);
  var strokeAttrs = stroke && stroked
    ? ' stroke="' + esc(stroke) + '" stroke-width="' + esc(f2(placed ? sw * 2 : sw)) +
      '" stroke-linejoin="' + esc(join) + '" stroke-linecap="' + esc(cap) + '"' +
      (join === 'miter' ? ' stroke-miterlimit="' + esc(MITER_LIMIT) + '"' : '') +
      (dash && !lookTrim ? ' stroke-dasharray="' + esc(dash) + '"' : '')
    : '';
  // The keyed paint, as inline style over those attributes (style outranks a
  // presentation attribute). Every part is '' unless the track keys that channel.
  var fillStyle = look && look.fill ? 'fill:' + kfVar(KF_LOOK_VAR.fill, fill) + ';' : '';
  var strokeStyle = '';
  if (stroke && stroked) {
    if (look && look.stroke) strokeStyle += 'stroke:' + kfVar(KF_LOOK_VAR.stroke, stroke) + ';';
    if (lookWidth || lookTrim) {
      var wBase = lookWidth ? kfVar(KF_LOOK_VAR.width, f2(sw) + 'px') : f2(sw) + 'px';
      var wMul = (placed ? ' * 2' : '') + (lookTrim ? ' * ' + kfVar(KF_LOOK_VAR.trimOn, '1') : '');
      strokeStyle += 'stroke-width:' + (wMul ? 'calc(' + wBase + wMul + ')' : wBase) + ';';
    }
    if (lookTrim) strokeStyle += 'stroke-dasharray:' + kfVar(KF_LOOK_VAR.trim, 'none') + ';stroke-dashoffset:' + kfVar(KF_LOOK_VAR.trimOffset, '0') + ';';
  }
  var styleAttr = function (css) { return css ? ' style="' + esc(css) + '"' : ''; };
  var body;
  if (lookTrim) {
    // A TRIMMED stroke is drawn per contour, each with a pathLength of 1, so a trim of
    // 0.25 draws the first quarter of every contour (Lottie's "simultaneously"); the fill
    // stays one path so a hole is still a hole. A dash pattern is set aside: the trim is
    // the dash. An inside or outside stroke keeps its clip, as below.
    var tcid = placed ? 'lly-sp-' + strokeClipHash(placed + '|' + rule + '|' + vw + '|' + vh + '|' + d) : '';
    var tFrame = 'M' + f2(o - 1) + ' ' + f2(o - 1) + 'H' + f2(o + vw + 1) + 'V' + f2(o + vh + 1) + 'H' + f2(o - 1) + 'Z ';
    body = (placed ? '<defs><clipPath id="' + esc(tcid) + '"><path d="' + esc(placed === 'outside' ? tFrame + d : d) +
      '" clip-rule="' + esc(placed === 'outside' ? 'evenodd' : rule) + '"></path></clipPath></defs>' : '') +
      '<path d="' + esc(d) + '" fill="' + esc(fill) + '" fill-rule="' + esc(rule) + '"' + styleAttr(fillStyle) + '></path>';
    for (var ti = 0; ti < ds.length; ti++) {
      body += '<path class="lolly-trim" d="' + esc(ds[ti]) + '" pathLength="1" fill="none"' + strokeAttrs + styleAttr(strokeStyle) +
        (placed ? ' clip-path="url(#' + esc(tcid) + ')"' : '') + '></path>';
    }
  } else if (placed) {
    // The clip's id hashes everything it draws, so two copies of one drawing in a page
    // share an id only when they share the geometry.
    var cid = 'lly-sp-' + strokeClipHash(placed + '|' + rule + '|' + vw + '|' + vh + '|' + d);
    var frameRect = 'M' + f2(o - 1) + ' ' + f2(o - 1) + 'H' + f2(o + vw + 1) + 'V' + f2(o + vh + 1) + 'H' + f2(o - 1) + 'Z ';
    body = '<defs><clipPath id="' + esc(cid) + '"><path d="' + esc(placed === 'outside' ? frameRect + d : d) +
      '" clip-rule="' + esc(placed === 'outside' ? 'evenodd' : rule) + '"></path></clipPath></defs>' +
      '<path d="' + esc(d) + '" fill="' + esc(fill) + '" fill-rule="' + esc(rule) + '"' + styleAttr(fillStyle) + '></path>' +
      '<path d="' + esc(d) + '" fill="none"' + strokeAttrs + styleAttr(strokeStyle) + ' clip-path="url(#' + esc(cid) + ')"></path>';
  } else {
    body = '<path d="' + esc(d) + '" fill="' + esc(fill) + '" fill-rule="' + esc(rule) + '"' + strokeAttrs + styleAttr(fillStyle + strokeStyle) + '></path>';
  }
  // Everything interpolated is esc()'d even though each value is already reduced to a
  // validated colour, a whitelisted keyword or a number: the extra is emitted through
  // {{{ }}}, which bypasses Handlebars' escaping, so the escape has to happen here.
  return '<svg class="lolly-box-path" width="' + esc(vw) + '" height="' + esc(vh) +
    '" viewBox="' + esc(o) + ' ' + esc(o) + ' ' + esc(vw) + ' ' + esc(vh) + '" preserveAspectRatio="none"' +
    (pad ? ' style="inset:auto;left:' + esc(o) + 'px;top:' + esc(o) + 'px;width:' + esc(vw) + 'px;height:' + esc(vh) + 'px"' : '') +
    '>' + body +
    // The heads follow the shaft so they paint over its end, and they are NOT esc()'d:
    // they are engine-built SVG fragments, not values - the engine escapes the one thing
    // in them that came from the box (the colour), exactly as it does for a connector.
    heads +
    '</svg>';
}

// FNV-1a over a string, in base 36: a short id that is the same wherever the same
// drawing is made, so ids stay stable across renders and shells.
function strokeClipHash(str) {
  var h = 0x811c9dc5;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

function rot2(px, py, deg) {
  var r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [px * c - py * s, px * s + py * c];
}
function f2(v) { return Math.round(v * 100) / 100; }

// Clip a box to ANOTHER box's silhouette (a clip-path mask). Expresses the mask
// box's shape in THIS box's unrotated local coordinate space (clip-path is applied
// pre-transform), so it stays correct when either box is rotated. Rect/rounded/pill
// masks use the 4 corners (rounding approximated as square); ellipse is sampled.
// Faithful in raster + SVG export (the SVG walker reads this polygon); PDF flattens.
function clipCss(b, byId) {
  var maskId = b.clip != null ? String(b.clip) : '';
  var selfId = b.id != null ? String(b.id) : '';
  if (!maskId || maskId === selfId) return '';
  var m = byId[maskId];
  if (!m) return '';
  var bw = Math.max(1, num(b.w, 1)), bh = Math.max(1, num(b.h, 1));
  var bcx = num(b.x, 0) + bw / 2, bcy = num(b.y, 0) + bh / 2, brot = num(b.rot, 0);
  var mw = Math.max(1, num(m.w, 1)), mh = Math.max(1, num(m.h, 1));
  var mcx = num(m.x, 0) + mw / 2, mcy = num(m.y, 0) + mh / 2, mrot = num(m.rot, 0);
  var world = [];
  if (String(m.shape) === 'ellipse' || String(m.shape) === 'circle') {
    for (var i = 0; i < 48; i++) {
      var t = i / 48 * 2 * Math.PI, w = rot2(Math.cos(t) * mw / 2, Math.sin(t) * mh / 2, mrot);
      world.push([mcx + w[0], mcy + w[1]]);
    }
  } else {
    var cs = [[-mw / 2, -mh / 2], [mw / 2, -mh / 2], [mw / 2, mh / 2], [-mw / 2, mh / 2]];
    for (var j = 0; j < 4; j++) { var w2 = rot2(cs[j][0], cs[j][1], mrot); world.push([mcx + w2[0], mcy + w2[1]]); }
  }
  // A centred or outside stroke grows the element past the frame (boxCss), and the
  // polygon is placed against the element's own top left.
  var out = strokeOutsetOf(b);
  var poly = world.map(function (p) {
    var lc = rot2(p[0] - bcx, p[1] - bcy, -brot);
    return f2(lc[0] + bw / 2 + out[3]) + 'px ' + f2(lc[1] + bh / 2 + out[0]) + 'px';
  }).join(',');
  return 'clip-path:polygon(' + poly + ');';
}

// Drop shadow. The `shadow` field picks WHAT the shadow follows, which decides the
// CSS property: 'box' → box-shadow (the box outline / radius), 'text' → text-shadow
// (on the text run), 'content' → filter:drop-shadow (the visible alpha silhouette,
// e.g. a transparent PNG / icon), 'depth' → the same drop-shadow, but DERIVED from the
// box's own `z` instead of the manual offsets (plan 104 section 5.3). Returns the fragments for
// each target element. Raster and SVG export are faithful. PDF reaches all four too, but
// by two different routes: 'box' and 'text' are true vector (the walker's Gaussian-CDF
// band fan), while 'content' and 'depth' follow the alpha silhouette, which no PDF
// operator describes, so that box takes the per-element raster escape hatch.
//
// An own-property lookup, not the bare `SHADOW_TARGETS[tgt]` truthiness test: every
// object literal inherits truthy `constructor`/`__proto__`/`toString`/`valueOf` from
// Object.prototype, so `shadow=constructor` in a hand-edited URL would otherwise select
// a shadow target that does not exist and fall through to the content branch. Same
// posture as isTransition below - one rule for every enum whitelist in this file.
var SHADOW_TARGETS = { box: 1, text: 1, content: 1, depth: 1 };
function isShadowTarget(v) {
  return Object.prototype.hasOwnProperty.call(SHADOW_TARGETS, v);
}
function shadowCss(b) {
  var tgt = String(b.shadow || 'none');
  if (!isShadowTarget(tgt)) return { box: '', text: '', filterFn: '' };
  // The depth shadow is a pure function of `z` - straight overhead light, alpha and
  // spread growing with the lift, so raising a box off the surface reads as height
  // rather than as a light direction (a baked down-right offset is an LTR assumption
  // that would be wrong in half of the 26 locales). The manual shadowColor/X/Y/Blur
  // stay as the OVERRIDE tier: pick 'box'/'text'/'content' to drive them by hand.
  // Blur is floored at 0 because a sunken box (z < 0) drives 10 + z·0.2 negative,
  // which is not a legal CSS length.
  if (tgt === 'depth') {
    var dz = clamp(num(b.z, 0), -300, 900);
    var dy = f2(dz * 0.15);
    var dbl = f2(clamp(10 + dz * 0.2, 0, 300));
    return { box: '', text: '', filterFn: 'drop-shadow(0px ' + dy + 'px ' + dbl + 'px #00000055)' };
  }
  var col = safeColor(b.shadowColor, '#00000055');
  var x = Math.round(clamp(num(b.shadowX, 0), -300, 300));
  var y = Math.round(clamp(num(b.shadowY, 0), -300, 300));
  var bl = Math.round(clamp(num(b.shadowBlur, 10), 0, 300));
  var off = x + 'px ' + y + 'px ' + bl + 'px ';
  // `textDrop` is the same shadow as a drop shadow, for a gradient text layer (see
  // textPaintCss). CSS blurs a text shadow by half its length and a drop shadow by all of it.
  if (tgt === 'text') return { box: '', text: 'text-shadow:' + off + col + ';', filterFn: '', textDrop: 'drop-shadow(' + x + 'px ' + y + 'px ' + f2(bl / 2) + 'px ' + col + ')' };
  if (tgt === 'box') return { box: 'box-shadow:' + off + col + ';', text: '', filterFn: '' };
  return { box: '', text: '', filterFn: 'drop-shadow(' + off + col + ')' };
}

// Layer blur - gaussian blur of the whole box as a CSS filter function (no
// property/terminator; compute() merges it with a content drop-shadow into one
// filter declaration, blur first so the shadow follows the blurred silhouette).
function blurCss(b) {
  var v = clamp(num(b.blur, 0), 0, 300);
  return v > 0 ? 'blur(' + (Math.round(v * 10) / 10) + 'px)' : '';
}

// Uniform letter-spacing ("kerning" in the UI) in px, and OpenType feature toggles:
// ligatures default ON (off → disable liga/clig), stylistic alternates default OFF
// (on → salt). Expressed through font-feature-settings ONLY (one property) so the
// browser render and the vector exporter - which reads the computed feature string
// and re-shapes via HarfBuzz - stay in agreement.
function typeFeatureCss(b) {
  var track = clamp(num(b.tracking, 0), -100, 400);
  var ligOff = !boolVal(b.ligatures, true);
  var altOn = boolVal(b.alternates, false);
  var feat = [];
  if (ligOff) feat.push('"liga" 0', '"clig" 0');
  if (altOn) feat.push('"salt" 1');
  return (
    (track ? 'letter-spacing:' + f2(track) + 'px;' : '') +
    (feat.length ? 'font-feature-settings:' + feat.join(', ') + ';' : '')
  );
}

// A text layer's GRADIENT fill as CSS, or '' for none. The same spec a box's `grad`
// holds, read through the same bridge method (see gradCssFor), in a field of its own
// (`textGrad`), because a box's `grad` already paints behind the words.
function textGradCssFor(b) {
  if (!b || String(b.kind) === 'path' || isBareBox(b)) return '';
  var spec = b.textGrad == null ? '' : String(b.textGrad).trim();
  if (!spec) return '';
  var api = typeof host !== 'undefined' && host && host.color ? host.color : null;
  if (!api || typeof api.gradientCss !== 'function') return '';
  try {
    return api.gradientCss(spec) || '';
  } catch (e) {
    pathWarn('text gradient spec could not be rendered: ' + spec);
    return '';
  }
}

// A text layer's fill and outline, beyond its flat colour. Empty for a layer that sets
// neither, so its style is the one that shipped.
//
// The gradient is the text block's own background, shown only through the letters
// (background-clip: text) with the letters' own fill made clear. So the gradient runs
// across the block the words sit in: the box's width, and the height of the lines with
// their padding. A browser paints a text shadow over that background, so a shadow on the
// words of a gradient layer is a drop shadow of the block instead (see compute).
//
// The outline is the browser's text stroke, which is centred on the letter's edge.
// Outside, the default, is a stroke twice as wide painted under the fill.
//
// A gradient fill is a background, which every stroke of the same element paints over.
// So gradient words draw their outline as a second copy of the text UNDER the filled
// copy (textUnderHtml): the under-copy carries the double-width stroke and the filled
// copy carries none, so no stroke crosses the fill. Gradient words are therefore always
// outlined outside. Text that arrives a unit at a time (a split tier on a timed box)
// cannot keep a still copy under moving letters, so there the outline stays one centred
// stroke over the fill.
var TEXT_STROKE_MAX = 200;
function textStrokeOf(b) {
  var color = safeColor(b.textStroke, '');
  var w = clamp(num(b.textStrokeW, 0), 0, TEXT_STROKE_MAX);
  if (!color || !(w > 0)) return null;
  return { color: color, width: w, outside: String(b.textStrokeAlign) !== 'center' };
}
// The outline of gradient words that is drawn as a copy under the fill, or null.
function textUnderOf(b, grad) {
  var stroke = grad ? textStrokeOf(b) : null;
  return stroke && !splitTierFor(b) ? stroke : null;
}
function textPaintCss(b, grad) {
  var css = '';
  if (grad) css += 'background-image:' + grad + ';-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;';
  var stroke = textUnderOf(b, grad) ? null : textStrokeOf(b);
  if (stroke) {
    var under = stroke.outside && !grad;
    css += '-webkit-text-stroke:' + f2(under ? stroke.width * 2 : stroke.width) + 'px ' + stroke.color + ';' + (under ? 'paint-order:stroke fill;' : '');
  }
  return css;
}
// The under-copy of gradient words: the same text, laid out as the box lays out its own
// text block (the box is a flex row that places the block by the two alignments, and the
// block is as wide as the box), filled and stroked in the outline's colour. `shade` is
// the words' shadow as a filter, which follows the outlined letters from here.
//
// The copy is decoration and nothing else: hidden from assistive technology, never a
// pointer or selection target, and marked `data-text-under` so everything that reads a
// layer's words (the emoji pass, the export text report, live PDF text) leaves the copy
// out. Its class is not the text block's, so the fit pass, the editor and the checks,
// which all find the block by `.lolly-box-text`, never meet the copy.
function textUnderHtml(b, grad, shade) {
  var stroke = textUnderOf(b, grad);
  if (!stroke || !b.text) return '';
  return '<div class="lolly-box-under" aria-hidden="true" data-text-under="1" style="position:absolute;inset:0;display:flex;' +
    'justify-content:' + (H_JUSTIFY[b.align] || 'center') + ';align-items:' + (V_ALIGN[b.valign] || 'center') + ';' +
    'pointer-events:none;-webkit-user-select:none;user-select:none;">' +
    '<div style="position:relative;width:100%;margin:0;box-sizing:border-box;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;' +
    textCss(b) + '-webkit-text-fill-color:' + stroke.color + ';-webkit-text-stroke:' + f2(stroke.width * 2) + 'px ' + stroke.color + ';' +
    (shade ? 'filter:' + shade + ';' : '') + '">' + textHtmlFor(b) + '</div></div>';
}

function textCss(b) {
  var size = Math.max(1, Math.round(num(b.fontSize, 48)));
  var weight = weightOf(b);
  var align = H_JUSTIFY[b.align] ? b.align : 'center';
  // Inner padding between the box edge and the text (all sides). Clamped so a
  // hand-edited URL can't push text absurdly far or negative.
  var pad = Math.round(clamp(num(b.pad, 8), 0, 400));
  return (
    'text-align:' + align + ';' +
    (b.textDirection === 'rtl' || b.textDirection === 'ltr' ? 'direction:' + b.textDirection + ';unicode-bidi:isolate;' : '') +
    'color:' + safeColor(b.fg, '#11141f') + ';' +
    'font-family:' + fontFamily(b.font) + ';' +
    // The authored size, multiplied by --fit (default 1, so this is inert unless the
    // box opted into shrink-to-fit). The fit pass in template.html measures the laid-out
    // text and writes ONE unitless --fit onto the box; a ratio is right at any canvas
    // scale (the stage previews small, the export scales the same DOM up). See boxFit.
    'font-size:calc(' + size + 'px * var(--fit, 1));' +
    'font-weight:' + weight + ';' +
    'line-height:' + clamp(num(b.lineHeight, 1.12), 0.5, 4) + ';' +
    'padding:' + pad + 'px;' +
    typeFeatureCss(b)
  );
}

// ── time model (phase 1: inert data only - no panel mounts this yet) ───────────
//
// Enter/exit transition keywords, mirroring record's tool.json transition options
// exactly. A hostile enum value (e.g. from a hand-edited URL) must never reach an
// HTML attribute unescaped, so timeAttrsFor only ever emits a value that's a member
// of this whitelist or a clamped number - never raw user text.
var TRANSITIONS = {
  fade: 1, pop: 1, grow: 1, rise: 1, drop: 1, 'slide-left': 1, 'slide-right': 1,
  'slide-up': 1, 'slide-down': 1, 'zoom-in': 1, 'zoom-out': 1, tilt: 1, swoop: 1,
  spin: 1, drift: 1, none: 1,
};

// Is `v` a value that parses to a finite number at all (as opposed to num()'s
// "finite, or fall back to a default")? Distinguishes "authored 0" from "empty" -
// start:"" means scenery (never timed), start:0 means "enters at the top".
function isFiniteNum(v) {
  if (v == null || v === '') return false;
  var x = typeof v === 'number' ? v : parseFloat(v);
  return isFinite(x);
}

// Ceiling (seconds) for every authored time value. An hour is far past anything a
// layout document should hold, and clamping EVERY time field to it - start included
// - keeps the emitted attribute a plain integer: 1e308 * 1000 is Infinity, and
// anything from 1e21 up stringifies exponentially ("1e+24"), both of which a
// parseInt on the phase-2 side would read as NaN / 1.
var MAX_TIME_S = 3600;

// The silence a narrated slide holds after its last word (plans/180 T1). The same number
// three files have to agree on: this manifest's `narrationTailMs` default, the shell's
// NARRATION_TAIL_MS in lib/motion-model, and present-mode's fallback when the document
// names none. Because they agree, the attribute is emitted only when an author moves it.
var NARRATION_TAIL_DEFAULT_MS = 600;

// Is `v` one of the whitelisted transition keywords? An own-property test, not the
// bare `TRANSITIONS[v]` truthiness check - every object literal inherits truthy
// `constructor` / `__proto__` / `toString` / `valueOf` from Object.prototype, so a
// hand-authored URL could otherwise smuggle any of those through as a "transition".
// The typeof guard also stops an object-valued field (?boxes= accepts raw JSON) from
// throwing on property-key coercion and aborting the whole compute().
function isTransition(v) {
  return typeof v === 'string' && v !== 'none'
    && Object.prototype.hasOwnProperty.call(TRANSITIONS, v);
}

// The named easing curves the shell implements (lib/transitions.ts EASINGS). 'smooth'
// and 'snappy' arrived with the keyframe grammar (plan 104 section 5.1) and are listed here for
// the same reason the other six are: the ease select offers every name in that table, and
// a name this whitelist did not know would be dropped on the way to the attribute and
// silently revert to the preset's built-in curve. One vocabulary, three copies of it.
var EASINGS = {
  linear: 1, 'ease-out': 1, 'ease-in': 1, 'ease-in-out': 1, overshoot: 1, anticipate: 1,
  smooth: 1, snappy: 1,
};

// ── split text animation (plans/175 WP-A) ─────────────────────────────────────
// The split tiers and orders, mirroring lib/transitions.ts SPLIT_TIERS/SPLIT_ORDERS
// (the same one-vocabulary rule as TRANSITIONS/EASINGS above). Own-property tests
// throughout - these values arrive from hand-editable URLs.
var SPLIT_TIERS = { word: 1, line: 1, letter: 1 };
var SPLIT_ORDERS = { reverse: 1, center: 1, random: 1 }; // '' (first-to-last) is the absence
var MAX_SPLIT_STAGGER_MS = 2000; // lib/transitions.ts MAX_SPLIT_STAGGER_MS
var MAX_SPLIT_UNITS = 240;       // lib/transitions.ts MAX_SPLIT_UNITS - the rest of the text becomes one final unit

// Hold effects (plans/175 WP-B), mirroring lib/transitions.ts HOLD_FX + the rate
// clamps - the same one-vocabulary rule as the tiers above.
var HOLD_FX = { pulse: 1, bob: 1, sway: 1, flicker: 1 };
var MIN_HOLD_RATE = 0.2;
var MAX_HOLD_RATE = 4;

// Contextually-joining scripts (Arabic and friends): per-letter spans break shaping
// (each letter would render its isolated form), so the letter tier degrades to word.
// Ranges: Arabic + supplements/extensions, Syriac (+supplement), Mongolian, and the
// Arabic presentation forms.
var JOINING_RE = /[؀-ۿ܀-ݏݐ-ݿࡀ-࡟ࢠ-ࣿ᠀-᢯ﭐ-﷿ﹰ-﻿]/;

// The one timed-box predicate, shared by timeAttrsFor's branch and the splitter:
// a box is a timeline citizen when it sits on the seq lane or authored a start.
function timedBox(b) {
  return b && (b.lane === 'seq' || isFiniteNum(b.start));
}

// The authored tier for a box that carries text, with the letter→word joining-script
// degrade - NO timing gate, because two consumers ask two different questions: the
// canvas splitter (below) animates only timed boxes, while the deck exporter
// (plans/175 WP-E) carries the tier to PowerPoint, where a click build animates
// untimed boxes too.
function splitTierOf(b) {
  var v = b == null || b.split == null ? '' : String(b.split);
  if (!Object.prototype.hasOwnProperty.call(SPLIT_TIERS, v)) return '';
  var txt = b.text == null ? '' : String(b.text);
  if (!txt) return '';
  if (v === 'letter' && JOINING_RE.test(txt)) return 'word';
  return v;
}

// The effective split tier for the CANVAS: gated to timed non-frame boxes.
function splitTierFor(b) {
  if (!timedBox(b) || String(b.kind) === 'frame') return '';
  return splitTierOf(b);
}

// Grapheme iteration: Intl.Segmenter keeps combining marks, ZWJ emoji sequences and
// precomposed ligature codepoints whole ("one character", the plans/175 decision);
// code-point iteration is the fallback where Segmenter is missing.
var GRAPHEME_SEG = (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function')
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
function graphemes(s) {
  if (!GRAPHEME_SEG) return Array.from(s);
  var out = [];
  var it = GRAPHEME_SEG.segment(s)[Symbol.iterator]();
  for (var r = it.next(); !r.done; r = it.next()) out.push(r.value.segment);
  return out;
}

// One displayed character of an escaped text run: an entity esc() emits (or any
// other named/numeric entity, defensively) counts as ONE unit char.
var ENTITY_RE = /^&(?:[a-zA-Z][a-zA-Z0-9]*|#[0-9]+|#x[0-9a-fA-F]+);/;

// Wrap the rendered HTML of ONE authored line in unit spans. Tag-aware: tags pass
// through untouched and a unit span only ever wraps text (and entities), so the
// output nests validly whatever inlineMd emitted. A word interrupted by a tag
// boundary ("wo**rd**") becomes two units - documented edge, valid HTML always.
// `u` is the box-wide counter object ({ n }); past MAX_SPLIT_UNITS everything joins
// the final unit (the untrusted-input cap).
function wrapLineUnits(html, tier, u) {
  var out = '';
  var i = 0;
  // Pending word, as TOKENS: plain-text runs and whole entities kept apart, so the
  // letter tier never runs grapheme segmentation over an entity's raw characters
  // ('&amp;' is ONE displayed char, not five).
  var wordToks = [];
  var flushWord = function () {
    if (!wordToks.length) return;
    var whole = '';
    for (var w = 0; w < wordToks.length; w++) whole += wordToks[w].s;
    if (tier === 'letter' && u.n < MAX_SPLIT_UNITS) {
      // Group the word's letters under a nowrap wrapper so inline-block letter
      // units can't take a line break mid-word.
      var inner = '';
      var over = '';
      for (var k = 0; k < wordToks.length; k++) {
        var tok = wordToks[k];
        var chars = tok.ent ? [tok.s] : graphemes(tok.s);
        for (var g = 0; g < chars.length; g++) {
          if (u.n >= MAX_SPLIT_UNITS) { over += chars[g]; continue; }
          inner += '<span class="lly-u" aria-hidden="true">' + chars[g] + '</span>';
          u.n++;
        }
      }
      out += '<span class="lly-w">' + inner + over + '</span>';
    } else if (u.n >= MAX_SPLIT_UNITS) {
      out += whole;
    } else {
      out += '<span class="lly-u" aria-hidden="true">' + whole + '</span>';
      u.n++;
    }
    wordToks = [];
  };
  while (i < html.length) {
    var ch = html.charAt(i);
    if (ch === '<') {
      var close = html.indexOf('>', i);
      if (close === -1) { wordToks.push({ s: html.slice(i) }); break; } // malformed - treat as text
      flushWord();
      out += html.slice(i, close + 1);
      i = close + 1;
      continue;
    }
    if (ch === '&') {
      var em = ENTITY_RE.exec(html.slice(i));
      if (em) {
        wordToks.push({ s: em[0], ent: true });
        i += em[0].length;
        continue;
      }
    }
    if (/\s/.test(ch)) {
      flushWord();
      out += ch;
      i++;
      continue;
    }
    var last = wordToks[wordToks.length - 1];
    if (last && !last.ent) last.s += ch;
    else wordToks.push({ s: ch });
    i++;
  }
  flushWord();
  return out;
}

// richText, split into animatable unit spans (plans/175 WP-A). Only reached when a
// tier is active, so every other box's markup stays byte-identical to richText's.
// The a11y shape is the field-tested SplitText pattern: the wrapper carries the
// whole string as aria-label, every unit span is aria-hidden.
function splitText(raw, tier, plain) {
  var u = { n: 0 };
  var lines = esc(raw).split('\n').map(function (ln) {
    var rendered = plain ? ln : richLine(ln);
    if (tier === 'line') {
      if (!rendered || u.n >= MAX_SPLIT_UNITS) return rendered;
      u.n++;
      return '<span class="lly-u" aria-hidden="true">' + rendered + '</span>';
    }
    return wrapLineUnits(rendered, tier, u);
  });
  return '<span class="lly-split" role="text" aria-label="' + esc(raw) + '">'
    + lines.join('\n') + '</span>';
}

// The box's rendered text: richText, or its split form when a tier is active.
function textHtmlFor(b) {
  var raw = (b && b.text) || '';
  var tier = splitTierFor(b);
  var plain = boolVal(b && b.plainText, false);
  return tier ? splitText(raw, tier, plain) : plain ? esc(raw) : richText(raw);
}

// An authored easing, canonicalised for the attribute: a whitelisted preset name, or
// a cubic-bezier re-emitted from its own PARSED numbers rather than from the user's
// string - which is what keeps arbitrary text out of an attribute this hook writes
// through {{{ }}}. The x controls are TIME and must stay inside 0..1 or the curve is
// not a function of progress (CSS refuses the same thing); y is unbounded on purpose,
// because that is the whole overshoot family. Anything else answers '' and the
// attribute is omitted entirely, so the preset keeps the built-in curve it has always
// had. Mirrors easingPoints/easingToWire in shells/web/src/lib/transitions.ts, which
// re-validates on the way back in - two guards, one vocabulary.
function easeAttr(v) {
  if (typeof v !== 'string') return '';
  var s = v.trim();
  if (Object.prototype.hasOwnProperty.call(EASINGS, s)) return s;
  var m = /^cubic-bezier\(([^)]*)\)$/i.exec(s);
  if (!m) return '';
  var raw = m[1].split(',');
  if (raw.length !== 4) return '';
  var n = [];
  for (var i = 0; i < 4; i++) {
    var x = Number(raw[i].trim());
    if (!isFinite(x)) return '';
    n.push(Math.round(x * 1000) / 1000);
  }
  if (n[0] < 0 || n[0] > 1 || n[2] < 0 || n[2] > 1) return '';
  return 'cubic-bezier(' + n.join(',') + ')';
}

// A box's start offset in seconds, clamped into range. One definition so the
// attribute and the derived sequence length can never disagree.
function startSeconds(b) {
  return clamp(num(b.start, 0), 0, MAX_TIME_S);
}

// ── plan 104 section 5.1: the keyframe track ──────────────────────────────────────────
//
// `kf` is a per-box TEXT field carrying a whole animation as one compact string:
// keyframes separated by '*', tokens within a keyframe by '_', the first token that
// keyframe's LOCAL time in ms (t1500), the rest channel values (x-40, s1.2, rx-8) plus
// at most one ease token for the segment leaving it (eo, or eb(0.32)(0)(0.67)(1)).
//
// It is free text, authorable from a hand-edited share URL, and it lands in an HTML
// attribute through {{{ }}} - so this hook NEVER emits the authored string. It PARSES the
// value and re-serialises its own: the easeAttr posture, one step further out. A track
// carrying `"><img` leaves no surviving token, so the attribute is omitted entirely
// rather than escaped - the same answer this file gives a non-whitelisted transition.
//
// The tables below are TRANSCRIBED from engine/src/keyframes.ts (KF_CHANNELS, KF_CLAMPS,
// KF_QUANTA, KF_EASE_PRESETS and the parse caps), because a hook cannot import the
// engine. So the grammar has two implementations - and tests/timeline-model.test.ts pins
// them to each other by asserting the emitted attribute equals the engine's own
// serialiseKf(parseKf(raw)) for a corpus of hostile and ordinary tracks. Change one side
// without the other and that test fails, which is exactly what it is for.
// 'v' is CLIP VOLUME (plans/165 WP-3) - audio automation riding the same grammar.
// 'w'/'h' are the keyed SIZE (plans/104 section 5.2) - absent from this table until
// 2026-09-01, which silently dropped keyed sizes on every re-serialise.
// The ten after it are the APPEARANCE channels (plans/328): fill colour cl/ca/cb and
// stroke colour ll/la/lb in OKLab, stroke width lw, corner radius cr, trim ts/te.
var KF_CHANNEL_ORDER = ['x', 'y', 'z', 's', 'r', 'rx', 'ry', 'o', 'b', 'f', 'a', 'p', 'w', 'h', 'v',
  'cl', 'ca', 'cb', 'll', 'la', 'lb', 'lw', 'cr', 'ts', 'te'];
// The same names LONGEST-FIRST, which is what makes 'rx-8' channel rx at −8 rather than
// channel r followed by junk. No channel is named 'e', so an ease token can never be read
// as a channel.
var KF_CHANNELS_BY_LEN = ['ca', 'cb', 'cl', 'cr', 'la', 'lb', 'll', 'lw', 'rx', 'ry', 'te', 'ts',
  'a', 'b', 'f', 'h', 'o', 'p', 'r', 's', 'v', 'w', 'x', 'y', 'z'];
// `z` spans ±12000 on the WIRE, which is NOT the z field's own −300…900: one kf grammar
// carries both a box's lift and the CAMERA's dolly, and camZ is the only zoom control
// there is. The field clamp still governs the z FIELD - see data-t-z below.
var KF_CLAMPS = {
  x: [-100000, 100000], y: [-100000, 100000], z: [-12000, 12000], s: [0.01, 100],
  r: [-3600, 3600], rx: [-180, 180], ry: [-180, 180], o: [0, 1], b: [0, 300],
  f: [-3000, 3000], a: [0, 1], p: [50, 12000], w: [0, 16384], h: [0, 16384], v: [0, 2],
  cl: [0, 1], ca: [-0.5, 0.5], cb: [-0.5, 0.5], ll: [0, 1], la: [-0.5, 0.5], lb: [-0.5, 0.5],
  lw: [0, 400], cr: [0, 16384], ts: [0, 1], te: [0, 1],
};
var KF_QUANTA = {
  x: 0.01, y: 0.01, z: 0.01, s: 0.001, r: 0.01, rx: 0.01, ry: 0.01,
  o: 0.001, b: 0.01, f: 0.01, a: 0.001, p: 0.01, w: 0.01, h: 0.01, v: 0.001,
  cl: 0.00001, ca: 0.00001, cb: 0.00001, ll: 0.00001, la: 0.00001, lb: 0.00001,
  lw: 0.01, cr: 0.01, ts: 0.0001, te: 0.0001,
};
// The eight named curves, by their wire token: linear, ease-in, ease-out, ease-in-out,
// overshoot, anticipate, smooth, snappy. 'eh' (hold) is an ease too but has no points.
var KF_EASES = {
  el: [0, 0, 1, 1], ei: [0.32, 0, 0.67, 0], eo: [0.33, 1, 0.68, 1],
  eio: [0.65, 0, 0.35, 1], ev: [0.34, 1.56, 0.64, 1], ea: [0.36, -0.4, 0.66, 1],
  es: [0.4, 0, 0.2, 1], ek: [0.4, 0, 0.6, 1],
};
var KF_HOLD_EASE = 'eh';
var KF_DEFAULT_EASE = 'eio'; // absent from the wire means this curve
var KF_BEZIER_Q = 0.001;
var KF_BEZIER_Y_MAX = 10;
var KF_MAX_KEYS = 256;   // parse caps - a blocks sub-field has no length limit of its own
// TRANSCRIBED from engine/src/keyframes.ts KF_MAX_CHARS - the ENGINE owns the
// derivation (256 keys at full pose over every channel, measured, with headroom;
// its comment carries the numbers). This used to be 40 960 from a hand-derived
// widest-keyframe figure that predated the rx/ry/w/h/v channels, so the hook
// truncated a max-density track ~6 KB before the engine would have - the two
// sides reading different keyframes off the same string. The pin-test corpus
// carries a track between the two old caps so a re-divergence fails loudly.
var KF_MAX_CHARS = 106496;
var KF_NUM = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/; // no exponent, no '+', no NaN/Infinity
// plans/329: a spring, esp(stiffness)(damping)(mass), optionally followed by a window
// (span)(from)(to) in ms, and a design-system ease, et(<token path>) followed by the
// value it had when bound. TRANSCRIBED from engine/src/kf-spring.ts (parseKfSpring,
// KF_SPRING_LIMITS: [min, max, quantum]) and engine/src/keyframes.ts (splitRef,
// normaliseRef, normaliseConcrete, KF_EASE_REF_MAX); the timeline-model test corpus pins
// the two spellings together.
var KF_SPRING = /^esp\(([^()]*)\)\(([^()]*)\)\(([^()]*)\)(?:\(([^()]*)\)\(([^()]*)\)\(([^()]*)\))?$/;
var KF_SPRING_LIMITS = { k: [1, 5000, 0.1], c: [0, 500, 0.01], m: [0.1, 100, 0.01], w: [0, 3600000, 0.01] };
var KF_REF_PATH = /^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*$/;
var KF_REF_MAX = 64;
var KF_T = /^t(-?(?:\d+(?:\.\d+)?|\.\d+))$/;
var KF_EB = /^eb\(([^()]*)\)\(([^()]*)\)\(([^()]*)\)\(([^()]*)\)$/;
// A path handle (plans/330): hi(dx)(dy) into a keyframe's position, ho(dx)(dy) out of it,
// px from that position, on the x/y clamp and quantum. TRANSCRIBED like the tables above.
var KF_HANDLE = /^h([io])\(([^()]*)\)\(([^()]*)\)$/;

// A handle held to the x/y clamp and quantum, or null when it is not two numbers or comes
// to (0, 0): a retracted handle and an absent one are the same wire.
function kfHandle(m) {
  var dx = kfNum(m[2]), dy = kfNum(m[3]);
  if (dx === null || dy === null) return null;
  dx = kfQuant(clamp(dx, KF_CLAMPS.x[0], KF_CLAMPS.x[1]), KF_QUANTA.x);
  dy = kfQuant(clamp(dy, KF_CLAMPS.y[0], KF_CLAMPS.y[1]), KF_QUANTA.y);
  return dx === 0 && dy === 0 ? null : [dx, dy];
}

// Round to a quantum whose inverse is an exact power of ten, so String() of the result is
// its shortest round-tripping spelling - and −0 never reaches the wire.
function kfQuant(v, q) {
  var inv = Math.round(1 / q);
  var n = Math.round(v * inv) / inv;
  return n === 0 ? 0 : n;
}

// Strict decimal parse, matching the engine's: null for anything else.
function kfNum(s) {
  if (!KF_NUM.test(s)) return null;
  var n = Number(s);
  return isFinite(n) ? n : null;
}

// One spring parameter held to its clamp and quantum.
function kfSpringParam(n, lim) {
  return kfQuant(clamp(n, lim[0], lim[1]), lim[2]);
}

// A spring token in canonical spelling, or ''. A window whose end does not come after
// its start describes no motion, so the whole token is junk.
function kfSpringEase(tok) {
  var m = KF_SPRING.exec(tok);
  if (!m) return '';
  var k = kfNum(m[1]), c = kfNum(m[2]), ms = kfNum(m[3]);
  if (k === null || c === null || ms === null) return '';
  var L = KF_SPRING_LIMITS;
  var head = 'esp(' + kfSpringParam(k, L.k) + ')(' + kfSpringParam(c, L.c) + ')(' + kfSpringParam(ms, L.m) + ')';
  if (m[4] === undefined) return head;
  var T = kfNum(m[4]), a = kfNum(m[5]), b = kfNum(m[6]);
  if (T === null || a === null || b === null) return '';
  var span = kfSpringParam(T, L.w);
  if (!(span >= 1)) return '';
  var from = kfQuant(clamp(a, 0, span), L.w[2]);
  var to = kfQuant(clamp(b, 0, span), L.w[2]);
  if (!(to > from)) return '';
  return head + '(' + span + ')(' + from + ')(' + to + ')';
}

// A concrete ease (preset, bezier or plain spring), or '': what a design-system ease may
// carry as its fallback. A reference is refused before it is parsed, which is what keeps
// a hostile et(a)et(a)et(a)... from recursing once per repetition.
function kfConcreteEase(tok) {
  if (tok.slice(0, 3) === 'et(') return '';
  var e = kfEase(tok);
  if (!e || e === KF_HOLD_EASE) return '';
  if (e.slice(0, 4) === 'esp(' && e.split('(').length > 4) return ''; // a window
  return e;
}

// A design-system ease in canonical spelling, or ''. The path is read only when its
// closing parenthesis is inside the length cap.
function kfRefEase(tok) {
  var close = tok.indexOf(')');
  if (close < 4 || close > 3 + KF_REF_MAX) return '';
  var path = tok.slice(3, close);
  if (!KF_REF_PATH.test(path)) return '';
  var rest = tok.slice(close + 1);
  var fb = rest === '' ? '' : kfConcreteEase(rest);
  return (fb === '' || fb === KF_DEFAULT_EASE) ? 'et(' + path + ')' : 'et(' + path + ')' + fb;
}

// An ease token in canonical spelling, or '' when it is not an ease at all. A custom
// bezier landing exactly on a preset's points comes back as that preset's name.
function kfEase(tok) {
  if (tok === KF_HOLD_EASE) return tok;
  if (Object.prototype.hasOwnProperty.call(KF_EASES, tok)) return tok;
  if (tok.slice(0, 4) === 'esp(') return kfSpringEase(tok);
  if (tok.slice(0, 3) === 'et(') return kfRefEase(tok);
  var m = KF_EB.exec(tok);
  if (!m) return '';
  var p = [];
  for (var i = 1; i <= 4; i++) {
    var n = kfNum(m[i]);
    if (n === null) return '';
    // The odd positions are the x controls: TIME, which must stay inside 0..1 or the
    // curve is not a function of progress (the rule easeAttr applies to cubic-bezier).
    // y is bounded only to keep the attribute finite - the overshoot family lives
    // outside 0..1 by design. Clamped, never rejected: the engine's parser clamps too,
    // and the two must agree on every input.
    var odd = (i % 2) === 1;
    p.push(kfQuant(clamp(n, odd ? 0 : -KF_BEZIER_Y_MAX, odd ? 1 : KF_BEZIER_Y_MAX), KF_BEZIER_Q));
  }
  for (var name in KF_EASES) {
    if (!Object.prototype.hasOwnProperty.call(KF_EASES, name)) continue;
    var q = KF_EASES[name];
    if (q[0] === p[0] && q[1] === p[1] && q[2] === p[2] && q[3] === p[3]) return name;
  }
  return 'eb(' + p[0] + ')(' + p[1] + ')(' + p[2] + ')(' + p[3] + ')';
}

// The whole track, parsed and re-serialised, or '' to omit the attribute entirely.
// Never throws: junk tokens are skipped, and a keyframe whose first token is not
// t<number> is skipped whole (the grammar puts time first, always).
function kfAttr(v) {
  if (typeof v !== 'string' || v === '') return '';
  var src = v.length > KF_MAX_CHARS ? v.slice(0, KF_MAX_CHARS) : v; // the excess is ignored
  var segs = src.split('*');
  var keys = [];
  for (var s = 0; s < segs.length && keys.length < KF_MAX_KEYS; s++) {
    if (segs[s] === '') continue;
    var raw = segs[s].split('_');
    var toks = [];
    for (var r = 0; r < raw.length; r++) { if (raw[r] !== '') toks.push(raw[r]); }
    if (!toks.length) continue;
    var tm = KF_T.exec(toks[0]);
    if (!tm) continue;
    var tRaw = kfNum(tm[1]);
    if (tRaw === null) continue;
    var ease = KF_DEFAULT_EASE;
    var vals = {};
    var hin = null, hout = null;
    for (var i = 1; i < toks.length; i++) {
      var tok = toks[i];
      if (tok.charAt(0) === 'e') {
        // Later tokens overwrite earlier ones - the wire reads as a list of assignments.
        var e = kfEase(tok);
        if (e) { ease = e; continue; }
      }
      // A path handle, tried before the channels because 'h' is one. The last one of each
      // kind wins, and one that comes to (0, 0) clears an earlier one, as the engine reads.
      var hm = KF_HANDLE.exec(tok);
      if (hm && kfNum(hm[2]) !== null && kfNum(hm[3]) !== null) {
        if (hm[1] === 'i') hin = kfHandle(hm); else hout = kfHandle(hm);
        continue;
      }
      for (var c = 0; c < KF_CHANNELS_BY_LEN.length; c++) {
        var ch = KF_CHANNELS_BY_LEN[c];
        if (tok.slice(0, ch.length) !== ch) continue;
        var n = kfNum(tok.slice(ch.length));
        if (n === null) continue; // a shorter channel name may still match
        vals[ch] = kfQuant(clamp(n, KF_CLAMPS[ch][0], KF_CLAMPS[ch][1]), KF_QUANTA[ch]);
        break;
      }
    }
    var hasPos = Object.prototype.hasOwnProperty.call(vals, 'x') && Object.prototype.hasOwnProperty.call(vals, 'y');
    // A handle bends the travel between two positions, so only a keyframe holding one keeps it.
    keys.push({ t: Math.round(clamp(tRaw, 0, MAX_TIME_S * 1000)), ease: ease, v: vals,
      hi: hasPos ? hin : null, ho: hasPos ? hout : null });
  }
  // Sorted by time, then last-wins at equal times: a re-keyed pose replaces the one it was
  // written over rather than leaving an unreachable twin behind. Array.sort is stable.
  keys.sort(function (a, b) { return a.t - b.t; });
  var out = [];
  for (var k = 0; k < keys.length; k++) {
    if (out.length && out[out.length - 1].t === keys[k].t) out[out.length - 1] = keys[k];
    else out.push(keys[k]);
  }
  var wire = [];
  for (var w = 0; w < out.length; w++) {
    var key = out[w];
    var parts = ['t' + key.t];
    if (key.ease !== KF_DEFAULT_EASE) parts.push(key.ease);
    for (var o = 0; o < KF_CHANNEL_ORDER.length; o++) {
      var cn = KF_CHANNEL_ORDER[o];
      if (!Object.prototype.hasOwnProperty.call(key.v, cn)) continue;
      parts.push(cn + key.v[cn]);
    }
    if (key.hi) parts.push('hi(' + key.hi[0] + ')(' + key.hi[1] + ')');
    if (key.ho) parts.push('ho(' + key.ho[0] + ')(' + key.ho[1] + ')');
    wire.push(parts.join('_'));
  }
  return wire.join('*');
}

// ── plans/328: appearance keyframes ─────────────────────────────────────────────
//
// A track may key a box's fill colour, stroke colour, stroke width, corner radius and
// trim. The hook never writes a keyed VALUE: it only writes the paint those channels
// replace as `var(<name>, <authored>)`, and the shell's applier poses the box by
// setting the custom property alone. Removing the property puts the box back exactly,
// and a box whose track keys none of them is emitted byte-identically to before.
// The names are TRANSCRIBED from engine/src/kf-look.ts KF_LOOK_VARS (pinned by
// tests/kf-look-hook.test.ts), as are the outline paths below (kfOutlinePath).
var KF_LOOK_VAR = {
  fill: '--lolly-kf-fill', stroke: '--lolly-kf-stroke', width: '--lolly-kf-sw', radius: '--lolly-kf-r',
  trim: '--lolly-kf-trim', trimOffset: '--lolly-kf-trim-off', trimOn: '--lolly-kf-trim-on',
};

// Which appearance channels a box's track keys, read off the canonical wire kfAttr
// writes; null when it keys none (every box before plans/328), and every caller below
// changes nothing on a null. A frame never carries a track (see timeAttrsFor).
function kfLookOf(b) {
  if (!b || b.kf == null || b.kf === '' || String(b.kind) === 'frame') return null;
  var wire = kfAttr(b.kf);
  if (!wire) return null;
  var out = { fill: false, stroke: false, width: false, maxWidth: 0, radius: false, trim: false };
  var any = false;
  var toks = wire.split(/[*_]/);
  for (var i = 0; i < toks.length; i++) {
    var p = toks[i].slice(0, 2);
    if (p === 'cl' || p === 'ca' || p === 'cb') out.fill = any = true;
    else if (p === 'll' || p === 'la' || p === 'lb') out.stroke = any = true;
    else if (p === 'cr') out.radius = any = true;
    else if (p === 'ts' || p === 'te') out.trim = any = true;
    else if (p === 'lw') {
      out.width = any = true;
      var n = parseFloat(toks[i].slice(2));
      if (n > out.maxWidth) out.maxWidth = n;
    }
  }
  return any ? out : null;
}

function kfVar(name, fallback) { return 'var(' + name + ', ' + fallback + ')'; }

// The box shapes a corner radius applies to: a rectangle (which a keyed radius rounds)
// and a rounded box. A pill, an ellipse and a circle draw their own curve.
function kfRadiusShape(shape) {
  var s = shape == null ? '' : String(shape);
  return s === '' || s === 'rect' || s === 'rounded';
}

// The border-radius of a box whose radius is keyed: the authored radius behind the
// custom property, plus the stroke's outset on a box that grows past its frame (the
// same per-corner shape grownRadiusCss writes).
function kfRadiusCss(b, out, grown) {
  var r = String(b.shape) === 'rounded' ? Math.max(0, num(b.radius, 0)) : 0;
  var v = kfVar(KF_LOOK_VAR.radius, f2(r) + 'px');
  if (!grown) return v;
  var at = function (o) { return o ? 'calc(' + v + ' + ' + f2(o) + 'px)' : v; };
  if (out[0] === out[1] && out[0] === out[2] && out[0] === out[3]) return at(out[0]);
  return at(out[3]) + ' ' + at(out[1]) + ' ' + at(out[1]) + ' ' + at(out[3]) + ' / ' +
    at(out[0]) + ' ' + at(out[0]) + ' ' + at(out[2]) + ' ' + at(out[2]);
}

// Can a box shape (not a pen path) show a keyed trim? Its outline is drawn as an SVG
// path in place of the CSS border, so only the stroke the border model and the path
// agree on qualifies: an inside, solid-coloured stroke of one width, on a box with no
// picture of its own (a picture fills the whole frame and would cover the outline).
function kfTrimBox(b, look) {
  if (!look || !look.trim || String(b.kind) === 'path' || isBareBox(b)) return false;
  if (!safeColor(b.stroke, '')) return false;
  if (b.image != null && b.image !== '') return false;
  if (strokeAlignOf(b) !== 'inside') return false;
  var sides = strokeSidesOf(b);
  if (!strokeSidesEqual(sides)) return false;
  return sides[0] > 0 || look.width;
}

// The outline a trimmed box shape is stroked along, inset by half the stroke so it stays
// inside the box as a border does. Starts at the end of the top-left corner (an ellipse
// at its rightmost point) and runs clockwise. TRANSCRIBED from engine kfOutlinePath.
function kfOutlinePath(shape, w, h, radius, inset) {
  var f3 = function (v) { return String(Math.round(v * 1000) / 1000); };
  var i = Math.max(0, isFinite(inset) ? inset : 0);
  var W = Math.max(0, w - 2 * i), H = Math.max(0, h - 2 * i);
  if (shape === 'ellipse' || shape === 'circle') {
    var rx = W / 2, ry = H / 2, cx = i + rx, cy = i + ry;
    var a = 'A' + f3(rx) + ' ' + f3(ry) + ' 0 0 1 ';
    return 'M' + f3(cx + rx) + ' ' + f3(cy) + a + f3(cx) + ' ' + f3(cy + ry) +
      a + f3(cx - rx) + ' ' + f3(cy) + a + f3(cx) + ' ' + f3(cy - ry) + a + f3(cx + rx) + ' ' + f3(cy) + 'Z';
  }
  var outer = shape === 'pill' ? Math.min(w, h) / 2 : (shape === 'rounded' || shape === 'rect') ? Math.max(0, radius) : 0;
  var r = Math.min(Math.max(0, outer - i), W / 2, H / 2);
  var x0 = i, y0 = i, x1 = i + W, y1 = i + H;
  if (!(r > 0)) return 'M' + f3(x0) + ' ' + f3(y0) + 'H' + f3(x1) + 'V' + f3(y1) + 'H' + f3(x0) + 'Z';
  var arc = function (x, y) { return 'A' + f3(r) + ' ' + f3(r) + ' 0 0 1 ' + f3(x) + ' ' + f3(y); };
  return 'M' + f3(x0 + r) + ' ' + f3(y0) + 'H' + f3(x1 - r) + arc(x1, y0 + r) + 'V' + f3(y1 - r) + arc(x1 - r, y1) +
    'H' + f3(x0 + r) + arc(x0, y1 - r) + 'V' + f3(y0 + r) + arc(x0 + r, y0) + 'Z';
}

// A trimmed box shape's outline: an SVG drawn FIRST inside the box (under its picture and
// words, as a border is), sized to the frame, with the dash the trim custom properties
// set over a pathLength of 1. The data-trim-* attributes are the authored outline, which
// the applier redraws from when a keyed size, radius or stroke width moves it.
function kfTrimBoxHtml(b, look) {
  var w = Math.max(1, Math.round(num(b.w, 1)));
  var h = Math.max(1, Math.round(num(b.h, 1)));
  var sw = Math.max(0, strokeSidesOf(b)[0]);
  var shape = String(b.shape == null || b.shape === '' ? 'rect' : b.shape);
  var r = shape === 'rounded' ? Math.max(0, num(b.radius, 0)) : 0;
  var sc = safeColor(b.stroke, '');
  var width = look.width ? kfVar(KF_LOOK_VAR.width, f2(sw) + 'px') : f2(sw) + 'px';
  var style = 'stroke:' + (look.stroke ? kfVar(KF_LOOK_VAR.stroke, sc) : sc) +
    ';stroke-width:calc(' + width + ' * ' + kfVar(KF_LOOK_VAR.trimOn, '1') + ')' +
    ';stroke-dasharray:' + kfVar(KF_LOOK_VAR.trim, 'none') + ';stroke-dashoffset:' + kfVar(KF_LOOK_VAR.trimOffset, '0');
  return '<svg class="lolly-box-trim" aria-hidden="true" data-trim-shape="' + esc(shape) + '" data-trim-r="' + esc(f2(r)) +
    '" data-trim-sw="' + esc(f2(sw)) + '" style="position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none">' +
    '<path d="' + esc(kfOutlinePath(shape, w, h, r, sw / 2)) + '" pathLength="1" fill="none" stroke-linecap="butt" style="' + esc(style) + '"></path></svg>';
}

// Author-supplied CSS class tokens for one box (the `cls` field, plan 112 M4).
//
// Returns '' or a string with a LEADING SPACE, so the template can write
// `class="lolly-box{{cls}}"` with no separator bookkeeping - the same shape the
// attribute helpers above use.
//
// Sanitising is a parse-and-re-serialise, never a pass-through: lowercase, keep only
// [a-z0-9_-] within a token, collapse whitespace, and drop anything that could not be a
// class name (a token starting with a digit, or empty after cleaning). Tokens are also
// refused by PREFIX - `lolly-`, `pr-`, `seq-`, `fc-` are the shell's own namespaces
// (the box/frame classes, the presenter's state contract, the sequence clock's off-gate,
// the free-canvas chrome), and a document that could mint `seq-off` on itself could make
// a box vanish from the timeline. Authors get every other name.
var CLASS_RESERVED_PREFIX = /^(lolly|pr|seq|fc)-/;
function classTokens(v) {
  if (v == null) return '';
  var raw = String(v).toLowerCase().split(/\s+/);
  var out = [];
  for (var i = 0; i < raw.length; i++) {
    var tok = raw[i].replace(/[^a-z0-9_-]/g, '');
    if (!tok || /^[0-9-]/.test(tok)) continue;            // not a usable class name
    if (CLASS_RESERVED_PREFIX.test(tok)) continue;        // the shell's own namespaces
    if (out.indexOf(tok) < 0) out.push(tok);
  }
  return out.length ? ' ' + out.join(' ') : '';
}

// A box's time attributes, or '' for a box with no timing, no depth and no keyframes.
// Pure; every value lands in an HTML attribute via {{{ }}}, so every emitted value is
// either a clamped NUMBER or a whitelisted enum token - never raw user text. `kf` is the
// one free-text field among them, and kfAttr parses and re-serialises it rather than
// passing it through, so the invariant holds unchanged.
// Each attribute string starts with a leading space so concatenation into a tag is
// safe with no manual separator bookkeeping.
// plans/174: an `ignored` (struck-through) clip is non-destructively SKIPPED from the
// played and exported sequence. A SEQ clip's span is compressed out - every later seq
// clip rides earlier by the removed duration, exactly as flattenIgnored's removeAndRipple
// re-packs the model - while an OVERLAY is simply hidden (overlays don't ripple). The
// RULER (timeline panel) still draws the full model, so the box stays visible/struck there.
function ignoredSeqSpans(boxes) {
  var out = [];
  for (var i = 0; i < boxes.length; i++) {
    var b = boxes[i];
    if (b && boolVal(b.ignored, false) && b.lane === 'seq' && isFiniteNum(b.dur)) {
      out.push({ s: startSeconds(b), d: clamp(num(b.dur, 0), 0.1, MAX_TIME_S) });
    }
  }
  return out;
}
// The seconds an earlier-ignored seq clip removes from `startS` (all ignored seq spans
// that start before it). Drift-free: it subtracts durations, it does not re-round starts.
function removedBeforeS(spans, startS) {
  var r = 0;
  for (var i = 0; i < spans.length; i++) if (spans[i].s < startS - 1e-6) r += spans[i].d;
  return r;
}
// A box's PLAYED/EXPORTED start: seq clips close the gaps left by earlier ignored clips;
// overlays keep their authored start.
function playedStartS(b, spans) {
  var s = startSeconds(b);
  return b.lane === 'seq' ? Math.max(0, s - removedBeforeS(spans, s)) : s;
}

function timeAttrsFor(b, spans) {
  var parts = [];
  if (typeof b.vectorSource === 'string' && b.vectorSource.length <= 1000000) {
    try { var source = JSON.parse(b.vectorSource); if (source.sourceCopy === true && boolVal(b.hidden, false)) parts.push(' data-export-hide=""'); else if (Array.isArray(source.sources) && source.sources.length) parts.push(' data-emoji-vector-sources="' + esc(JSON.stringify(source.sources)) + '"'); } catch (_) {}
  }
  // SCENERY (no lane, no start authored) carries no TIMING attributes - the contract
  // every document written before the time model still renders under. Depth and
  // keyframes are not timing: a scenery box on a sequence stage is visible throughout
  // and can still be lifted off the surface or animated, and an always-on camera is
  // exactly that box, so those two are emitted below for timed and untimed alike.
  if (b.lane === 'seq' || isFiniteNum(b.start)) {
    parts.push(' data-t-start="' + Math.round(playedStartS(b, spans || []) * 1000) + '"');
    // The reversible-cut marker: the sequence readers (clock, planner, mix) skip a box
    // carrying it, and the start above is already compressed so the survivors are gapless.
    if (boolVal(b.ignored, false)) parts.push(' data-t-ignored="1"');
    if (isFiniteNum(b.dur)) {
      parts.push(' data-t-dur="' + Math.round(clamp(num(b.dur, 0), 0.1, MAX_TIME_S) * 1000) + '"');
    }
    if (num(b.clipIn, 0) > 0) {
      parts.push(' data-clip-in="' + Math.round(clamp(num(b.clipIn, 0), 0, MAX_TIME_S) * 1000) + '"');
    }
    // f2 so an accumulated slider value (0.30000000000000004) doesn't leak float noise
    // into the attribute; re-test against 1 AFTER rounding so a no-op speed stays absent.
    var speed = f2(clamp(num(b.speed, 1), 0.25, 4));
    if (speed !== 1) {
      parts.push(' data-t-speed="' + speed + '"');
    }
    if (isTransition(b.enter)) {
      parts.push(' data-t-enter="' + b.enter + '" data-t-enter-ms="' + Math.round(clamp(num(b.enterMs, 400), 100, 3000)) + '"');
      // Only ever alongside a kind, and only when it survives easeAttr - an unauthored
      // or unparseable curve leaves the attribute absent, which is what every reader
      // treats as "the preset's own curve".
      var enterEase = easeAttr(b.enterEase);
      if (enterEase) parts.push(' data-t-enter-ease="' + enterEase + '"');
    }
    if (isTransition(b.exit)) {
      parts.push(' data-t-exit="' + b.exit + '" data-t-exit-ms="' + Math.round(clamp(num(b.exitMs, 400), 100, 3000)) + '"');
      var exitEase = easeAttr(b.exitEase);
      if (exitEase) parts.push(' data-t-exit-ease="' + exitEase + '"');
    }
    // Split text animation (plans/175 WP-A). Whitelisted tier + clamped integer +
    // whitelisted order - never raw user text into an attribute. Absent unless a
    // tier is active, so every box authored before the field renders byte-identically.
    var splitTier = splitTierFor(b);
    if (splitTier) {
      parts.push(' data-t-split="' + splitTier + '"');
      // The author asked for LETTER but a joining script degraded it to WORD: say so,
      // so a shell that can shape (host.text, plans/175 WP-D) still gives them
      // per-letter animation - on correctly joined glyphs, which HTML spans cannot.
      if (splitTier === 'word' && String(b.split) === 'letter') parts.push(' data-t-split-want="letter"');
      parts.push(' data-t-stagger="' + Math.round(clamp(num(b.stagger, 60), 0, MAX_SPLIT_STAGGER_MS)) + '"');
      var so = b.splitOrder == null ? '' : String(b.splitOrder);
      if (Object.prototype.hasOwnProperty.call(SPLIT_ORDERS, so)) {
        parts.push(' data-t-split-order="' + so + '"');
      }
    }
    if (boolVal(b.mute, false)) parts.push(' data-t-mute="1"');
    // Clip volume (plan 165 WP-1). Same f2-then-compare as speed above, for the same
    // float-noise reason: an absent attribute means unity, so a document written before
    // the field existed renders and sounds exactly as it always did.
    var gain = f2(clamp(num(b.gain, 1), 0, 2));
    if (gain !== 1) {
      parts.push(' data-t-gain="' + gain + '"');
    }
    // Stereo pan (plan 165 WP-5), same absent-at-default discipline: 0 is centred,
    // and a document written before the field existed sounds exactly as it did.
    var pan = f2(clamp(num(b.pan, 0), -1, 1));
    if (pan !== 0) {
      parts.push(' data-t-pan="' + pan + '"');
    }
    // Duck-to level under other audio (plan 165 WP-6). Absent at 1 = no ducking.
    var duck = f2(clamp(num(b.duck, 1), 0, 1));
    if (duck !== 1) {
      parts.push(' data-t-duck="' + duck + '"');
    }
    // Pitch transpose in semitones (plan 165 WP-7b). Absent at 0 = as recorded.
    var pitch = f2(clamp(num(b.pitch, 0), -12, 12));
    if (pitch !== 0) {
      parts.push(' data-t-pitch="' + pitch + '"');
    }
    // Tape-style varispeed (pitch follows speed) - absent = preserve pitch.
    if (boolVal(b.varispeed, false)) parts.push(' data-t-varispeed="1"');
    // The audio effect chain (plan 101 section 3.4): the grammar's own alphabet only,
    // capped, so nothing hostile can ride into the attribute. The engine parser
    // re-validates each token on read; this filter just keeps the markup clean.
    var fx = String(b.fx == null ? '' : b.fx).toLowerCase().replace(/[^a-z0-9().-]/g, '').slice(0, 200);
    if (fx) parts.push(' data-t-fx="' + fx + '"');
    if (b.lane === 'seq') parts.push(' data-t-lane="seq"');
  } else if (isTransition(b.enter) || isTransition(b.exit)) {
    // PRESENTER-ONLY motion (plan 179 M4, spec 1b). An UNTIMED box can still be given an
    // Enter/Exit - "animate when the slide arrives" - but those must not become data-t-*
    // here: the video compositor's sequence-plan reads data-t-enter off EVERY .lolly-box,
    // so widening the timed branch would silently change what a rendered video looks like.
    // They travel under their own data-pr-* names instead, which only present-mode reads:
    // it copies them onto data-t-* names on its own CLONE of the slide, where a local
    // clock starts at the slide's arrival. Emitted only when a kind is authored, so a box
    // with no motion renders byte-identically to before this existed.
    if (isTransition(b.enter)) {
      parts.push(' data-pr-enter="' + b.enter + '" data-pr-enter-ms="' + Math.round(clamp(num(b.enterMs, 400), 100, 3000)) + '"');
      var prEnterEase = easeAttr(b.enterEase);
      if (prEnterEase) parts.push(' data-pr-enter-ease="' + prEnterEase + '"');
    }
    if (isTransition(b.exit)) {
      parts.push(' data-pr-exit="' + b.exit + '" data-pr-exit-ms="' + Math.round(clamp(num(b.exitMs, 400), 100, 3000)) + '"');
      var prExitEase = easeAttr(b.exitEase);
      if (prExitEase) parts.push(' data-pr-exit-ease="' + prExitEase + '"');
    }
  }
  // plan 104 section 5.3 / section 5.1 - depth as a clamped number (the ±300 house clamp on one side,
  // 900 on the other so a deep lift stays clear of the behind-camera guard), and the
  // keyframe track as re-serialised tokens. Both stay absent unless authored, so a
  // document using neither renders byte-identically to before the feature landed.
  // NOT on a FRAME: section 5.4 scopes v1 to boxes on a [data-sequence] stage - "frame pages
  // are excluded from projection and cannot carry kf" - and frameGroupsFor stamps this
  // same string onto the [data-pdf-page] div. Excluded HERE, at the one place the
  // attribute is written, rather than left for every future reader to remember to skip.
  if (String(b.kind) !== 'frame') {
    var z = Math.round(clamp(num(b.z, 0), -300, 900));
    if (z !== 0) parts.push(' data-t-z="' + z + '"');
    // Perspective tilt (plan 104 P2.1) - the box's own base pitch/yaw, beside depth for
    // the same reason depth is here: a tilt is not timing, so a scenery box carries it
    // too, and it is excluded from a FRAME by the guard above. Clamped to the FIELD range
    // (±75, tiltDeg) and absent at 0, so a document authored before the feature renders
    // byte-identically. A keyed rx/ry in data-t-kf REPLACES this base for its segment,
    // exactly as it does for z.
    var rx = tiltDeg(b.rx);
    if (rx !== 0) parts.push(' data-t-rx="' + rx + '"');
    var ry = tiltDeg(b.ry);
    if (ry !== 0) parts.push(' data-t-ry="' + ry + '"');
    var kf = kfAttr(b.kf);
    if (kf) parts.push(' data-t-kf="' + kf + '"');
    // Hold effect (plans/175 WP-B). Beside z/kf rather than inside the timed
    // branch for the same reason those two sit here: a scenery box on a sequence
    // stage is visible throughout and can still pulse. Whitelisted kind + clamped
    // rate only; the rate is omitted at its default so an untouched box stays
    // byte-identical.
    var hold = b.hold == null ? '' : String(b.hold);
    if (Object.prototype.hasOwnProperty.call(HOLD_FX, hold)) {
      parts.push(' data-t-hold="' + hold + '"');
      var holdRate = f2(clamp(num(b.holdRate, 1), MIN_HOLD_RATE, MAX_HOLD_RATE));
      if (holdRate !== 1) parts.push(' data-t-hold-rate="' + holdRate + '"');
    }
  }
  return parts.join('');
}

var DEFAULT_SEQ_S = 5; // no box has an authored duration, but something is timed

// The sequence's total derived length in ms - single source of truth, reused
// verbatim by the phase-2 timeline panel. `dur` is TIMELINE seconds (the author's
// own trim, already reflecting any speed change), so it is never multiplied by
// speed here. Open-ended boxes (no dur authored) extend to fill this length.
function seqDurationMs(boxes) {
  // Ignored clips are compressed out, so they neither count toward the length nor leave
  // their gap in it - the played/exported total is shorter by exactly their duration.
  var spans = ignoredSeqSpans(boxes);
  var timedBoxes = boxes.filter(function (b) {
    return b && (b.lane === 'seq' || isFiniteNum(b.start)) && !boolVal(b.ignored, false);
  });
  var withDur = timedBoxes.filter(function (b) { return isFiniteNum(b.dur); });
  if (withDur.length) {
    var max = 0;
    withDur.forEach(function (b) {
      var end = (playedStartS(b, spans) + clamp(num(b.dur, 0), 0.1, MAX_TIME_S)) * 1000;
      if (end > max) max = end;
    });
    return Math.round(max);
  }
  return timedBoxes.length ? DEFAULT_SEQ_S * 1000 : 0;
}

// ── plan 96 P3–P5: bound paths, and ONE committed line layer ──────────────
//
// A path box with an endpoint ATTACHED to another box is a connector, and connector
// management takes over drawing it: the engine routes from the bound box's border toward
// the other end (another bound box, or the path's own free node as an `@x,y` point) and
// re-solves that route every render, so the line sticks to the boxes wherever they move.
//
// The route is chosen by the path's own SPLINE KIND - host.connectors.routeStyleForKind,
// the engine's single mapping (line→straight, a 3+-node polyline→elbow, spiro→arc, every
// other kind→the curved S) - overridden by the box's `route` field for the nine variants
// six kinds cannot name (elbow-v/-h/-src/-tgt, curved-v/-h, the arc bows). Heads, dashes
// and colour ride along as the box's own decoration fields.
//
// Everything below is feature-detected and degrades to "no layer", never to a throw:
// CONN_W/H are the artboard's native coordinate space, and the <svg> is CSS-stretched to
// the artboard (styles.css .lolly-connectors), so the viewBox maps box x/y 1:1.
var CONN_W = 1080, CONN_H = 1080;
// What a bound path falls back to when it carries no stroke of its own. Same pair the
// retired `canvas.connect` block declared, so a migrated edge with no colour looks the
// same as it did.
var CONN_COLOR = '#64748b', CONN_WIDTH = 3;

// One end's binding: the id of the box it is attached to, '' for a free end.
function bindOf(b, which) {
  var v = which === 'start' ? b.bindStart : b.bindEnd;
  return v == null ? '' : String(v).trim();
}
// Is this box a connector? One binding is enough - a path pinned at one end and loose at
// the other still routes, from the border toward the loose point.
function isBoundPath(b) {
  return String(b.kind) === 'path' && (bindOf(b, 'start') !== '' || bindOf(b, 'end') !== '');
}
// A free end as the engine's point sentinel. 2dp, like every other coordinate here.
function ptRef(p) { return '@' + f2(p.x) + ',' + f2(p.y); }

// A path box's spline kind, node count, and its two END POINTS in CANVAS coordinates.
// Nodes are stored NORMALISED to the frame, so the canvas position is the frame origin
// plus the normalised coordinate times the frame size. Rotation is deliberately ignored:
// a bound path is drawn between two rects and the router re-solves both ends anyway, so a
// rotated frame would only move a point that is about to be recomputed.
// null when there is no readable two-node-or-more path (an empty field, an older engine
// with no host.geom, an unreadable value).
function pathGeomFor(b) {
  var geom = geomApi();
  var raw = b.path == null ? '' : String(b.path);
  if (!geom || typeof geom.decodeAuthored !== 'function' || !raw) return null;
  var dec = geom.decodeAuthored(raw);
  if (!dec || !dec.ok || !dec.value || !dec.value.length) return null;
  var src = dec.value[0];
  var ns = src && src.nodes;
  if (!ns || ns.length < 2) return null;
  var x = num(b.x, 0), y = num(b.y, 0);
  var w = Math.max(1, num(b.w, 1)), h = Math.max(1, num(b.h, 1));
  var a = ns[0], z = ns[ns.length - 1];
  return {
    kind: String(src.kind == null ? '' : src.kind),
    nodes: ns.length,
    start: { x: x + num(a.x, 0) * w, y: y + num(a.y, 0) * h },
    end: { x: x + num(z.x, 0) * w, y: y + num(z.y, 0) * h },
  };
}

// One bound path as a row the engine's committed-line builder reads. null for anything
// that is not a connector, and for a HALF-bound path whose free end cannot be read: half a
// connector is worse than none, and guessing where the loose end goes would invent
// geometry. A both-ends-bound path needs no local geometry at all.
function boundPathRow(b) {
  if (!isBoundPath(b)) return null;
  var bs = bindOf(b, 'start'), be = bindOf(b, 'end');
  var g = pathGeomFor(b);
  if ((!bs || !be) && !g) return null;
  var api = connApi();
  var route = (api && typeof api.routeStyleForKind === 'function')
    ? api.routeStyleForKind(g ? g.kind : '', b.route, g ? g.nodes : 2)
    : 'straight';
  var sw = clamp(num(b.strokeW, 0), 0, 400);
  return {
    from: bs || ptRef(g.start),
    to: be || ptRef(g.end),
    style: route,
    headStart: headKind(b.headStart),
    headEnd: headKind(b.headEnd),
    dash: DASH_STYLES[String(b.strokeDash)] ? String(b.strokeDash) : 'solid',
    dashArray: parseDashArrayText(b.strokeDashArray),
    dashFit: boolVal(b.dashFit, false),
    color: safeColor(b.stroke, CONN_COLOR),
    width: sw > 0 ? clamp(sw, 0.5, 20) : CONN_WIDTH,
  };
}

// The committed line layer: every bound path in the document, routed + decorated by the
// engine (host.connectors.build, v1.106/v1.111) so the SAME geometry lands in the editor's
// live preview, the export, and a headless CLI. Export-safe by the engine's contract -
// filled <path> / chevron <line> heads and real <line> dash segments, never a <marker>,
// a <polygon> or a stroke-dasharray. '' on an older engine, and '' when nothing is bound,
// so a document with no connectors emits exactly the markup it always did.
function lineLayerFor(boxes) {
  var api = connApi();
  if (!api || typeof api.build !== 'function') return '';
  var rows = [], i, row;
  for (i = 0; i < boxes.length; i++) {
    // A hidden connector is not drawn, on the same terms as any other hidden layer.
    if (isHiddenBox(boxes[i])) continue;
    row = boundPathRow(boxes[i] || {});
    if (row) rows.push(row);
  }
  if (!rows.length) return '';
  var rectById = new Map();
  boxes.forEach(function (b, k) {
    var id = (b && b.id != null && b.id !== '') ? String(b.id) : String(k);
    rectById.set(id, { x: num(b && b.x, 0), y: num(b && b.y, 0), w: Math.max(1, num(b && b.w, 1)), h: Math.max(1, num(b && b.h, 1)) });
  });
  try {
    return api.build(rows, rectById, {
      fromField: 'from', toField: 'to', styleField: 'style',
      headStartField: 'headStart', headEndField: 'headEnd',
      colorField: 'color', dashField: 'dash', dashArrayField: 'dashArray',
      dashFitField: 'dashFit', widthField: 'width',
      defaultStyle: 'straight', defaultColor: CONN_COLOR, defaultWidth: CONN_WIDTH,
      width: CONN_W, height: CONN_H, layerClass: 'lolly-connectors',
    });
  } catch (e) {
    pathWarn('bound path render failed: ' + e);
    return '';
  }
}

// ── plan 96 P4: the plan-90 `connectors` edge input, migrated on load ─────────
//
// An edge {from,to,style,arrow,head,dash,color,width} becomes a TWO-NODE AuthoredPath box
// bound at both ends, carrying the same decorations. The input stays DECLARED so an old
// share link still parses, but nothing writes it again: this runs in compute(), returns
// the rewritten `boxes` plus an emptied `connectors` as an input patch, and is a no-op
// from the next render on.
//
// Lossless by construction. The edge's own `style` is written to the box's `route`
// override - six spline kinds cannot name thirteen routes, so an elbow-src edge would
// otherwise collapse to a plain elbow - and `arrow` + one shared `head` map onto the two
// per-end heads exactly as the engine's own edge reading does (`end` → a head at the end
// and none at the start, `both` → the same shape at each, anything else → neither). The
// result routes through the very same host.connectors.build call the edge layer used, so
// the migration is render-identical rather than nearly so (tests/org-chart-migration).
var MIGRATED_ID_PREFIX = 'ln';

// The wire form of a two-node straight AuthoredPath (engine/src/geom/authored-url.ts):
// `1` format version, the kind, `0` = open, then one `x!y` record per node, `_`-separated.
// Written here rather than through host.geom.encodeAuthored so the migration runs on any
// engine and produces a byte-stable value the tests can pin.
function twoNodePathValue(n0, n1) {
  return '1!line!0_' + f2(n0.x) + '!' + f2(n0.y) + '_' + f2(n1.x) + '!' + f2(n1.y);
}

// One edge → one path box, or null when either endpoint names no box (a dangling id drew
// nothing before the migration and draws nothing after it).

// The whole migration: null when there is nothing to do (the overwhelmingly common case,
// and the one that keeps compute() from writing inputs on every render), else the new
// `boxes` array with one path box appended per resolvable edge.

// An artboard's IMAGE fill (plan 179 A4) - a real <img> the page renders as its FIRST
// child, so it paints UNDER every member box (DOM order, no z-index) and the SVG/PDF
// walkers pick it up exactly like a box's own picture. The page is the positioned
// containing block, so 100%/100% is the page rect; `pointer-events:none` keeps it paint
// rather than a hit target for the editor overlay, and the frame's corner radius is
// repeated on it because a page with clipChildren:false has no overflow clip to do it.
// Fit + position come from imgCss, the SAME expression a box uses, so an artboard and a
// picture box crop identically.
//
// Still rasters and static vectors only: a Lottie, a video or an audio asset needs the
// shell's own enhancer/compositor, which mounts on .lolly-box media alone, so those
// degrade to NO layer rather than to a broken <img> stretched across the board.
function frameImgFor(b, radiusCss) {
  var img = b && b.image;
  var url = img && img.url ? String(img.url) : '';
  if (!url) return '';
  var type = img && img.type ? String(img.type) : '';
  if (type === 'lottie' || type === 'video' || type === 'audio') return '';
  if (/\.(json|mp4|m4v|mov|webm|mp3|wav|ogg|m4a)($|\?|#)/i.test(url)) return '';
  return '<img class="lolly-frame-img" src="' + esc(url) +
    '" style="position:absolute;left:0;top:0;width:100%;height:100%;' + imgCss(b) +
    (radiusCss !== '0' ? 'border-radius:' + radiusCss + ';' : '') +
    'pointer-events:none;" alt="" aria-hidden="true" draggable="false">';
}

// ── frame grouping (plan 93 F1a-part-2) ───────────────────────────────────────
//
// A box with kind==='frame' is a PAGE. Every OTHER box carries a STORED `frame`
// field = the id of its parent frame ("" = top-level scratch/pasteboard). When at
// least one frame-kind box exists we emit `frameGroups`: one entry per frame, ordered
// (order asc, then x asc - matching seedFrameOrder in free-canvas-math.ts), each
// holding the page's own style plus its member boxes re-wrapped at FRAME-LOCAL
// coordinates (left = box.x - frame.x, top = box.y - frame.y). Membership is READ from
// the stored box.frame - geometry is never re-resolved here (that resolution lives in
// the shell overlay, F1b). The per-box markup/style REUSES the same index-aligned
// arrays the artboard path already computed (boxStyle/textStyle/… in `ext`); only the
// wrapping and the frame-local left/top override are new. A scratch box (frame === "",
// or a frame id matching no page) is NOT put in any page here - it renders LOOSE on the
// editor pasteboard via pasteboardFor() (F1b-2), and a frame-kind box is the page
// container, never also rendered as a child. When NO frame exists we return undefined so
// the template's {{#if frameGroups}} is false and {{else}} renders today's single
// .artboard byte-for-byte.
// The per-frame slide transitions the presenter implements (manifest `slideTransition`).
// 'flight' is the Prezi-style camera move over the spatial layout; 'custom' means the
// frame's own timeline enter/exit are the truth. '' is absent from the pattern on
// purpose - it is "follow the deck", which is the absence of the attribute.
var FRAME_TRANSITION_RE = /^(slide|fade|morph|flight|none|custom)$/;

function frameGroupsFor(boxes, ext) {
  var hasFrame = false;
  for (var i = 0; i < boxes.length; i++) {
    if (boxes[i] && String(boxes[i].kind) === 'frame') { hasFrame = true; break; }
  }
  if (!hasFrame) return undefined;

  var frameEntries = [];
  for (var f = 0; f < boxes.length; f++) {
    var fb = boxes[f];
    if (!fb || String(fb.kind) !== 'frame') continue;
    // A hidden FRAME takes its whole page with it: no [data-pdf-page], so no slide in a
    // deck and no page in a paged export. Its MEMBERS go with it - pasteboardFor still
    // counts a hidden frame's id as a real page, so a member is never re-homed onto the
    // canvas as loose artwork just because its board was hidden.
    if (isHiddenBox(fb)) continue;
    frameEntries.push({ box: fb, idx: f, order: num(fb.order, 0), x: num(fb.x, 0) });
  }
  // An EMPTY array, never undefined, when every frame is hidden: frames still exist, so
  // the document stays in frames mode (an empty canvas plus its pasteboard) instead of
  // falling through to the single-artboard branch, which would explode every member box
  // onto one page at its global coordinates.
  // Page order: ascending `order`, tie-break ascending x (left→right) - the exact rule
  // seedFrameOrder() uses so a headless render matches the editor's frame numbering.
  frameEntries.sort(function (a, b) { return (a.order - b.order) || (a.x - b.x); });

  var paintOrder = hierarchyPaintIndices(boxes);
  return frameEntries.map(function (fe) {
    var fb = fe.box;
    // Round exactly as boxCss does, so a child's frame-local left/top lines up with the
    // global left/top the reused boxStyle string already carries.
    var fx = Math.round(num(fb.x, 0));
    var fy = Math.round(num(fb.y, 0));
    var fw = Math.max(1, Math.round(num(fb.w, 1)));
    var fh = Math.max(1, Math.round(num(fb.h, 1)));
    var fid = (fb.id != null && fb.id !== '') ? String(fb.id) : String(fe.idx);
    var clip = boolVal(fb.clipChildren, true);
    // Free-placed pages: each frame is absolutely positioned at its authored (x,y) so
    // multi-frame docs render side by side / anywhere (not stacked in block flow). The
    // overlay reads back these offsetLeft/offsetTop to drive frame-local drag (F1b). fx/fy
    // are already rounded, matching the frame-local left/top baked onto member boxes.
    // A frame is a BOARD, so a frame with NO authored bg must still read as a surface -
    // not the transparent hole it used to be, which on a dark canvas showed only the
    // editor's shadow/ring (chrome that never exports). The default is the theme-aware
    // --lolly-frame-surface token (styles.css: light paper / dark raised surface) with a
    // concrete #ffffff fallback so a headless/CLI render, which has no brand vars, still
    // gets a visible board deterministically. This is REAL page fill, so the SVG/PDF/raster
    // walkers export it faithfully. An authored bg still wins - safeColor returns it and
    // the token is never emitted.
    // A frame is a BOARD, so like a box shape it can carry a REAL border (stroke colour
    // + width), not just the editor-only shadow/ring. Same safeColor/num/dash discipline
    // boxCss uses, with box-sizing:border-box so it is an INSIDE stroke - the border sits
    // within fw/fh, keeping the frame's OUTER box (fw×fh at fx,fy) unmoved. Emitted only
    // when authored (colour + positive width); the SVG/PDF/raster walkers export it
    // faithfully.
    //   box-sizing keeps the frame's outer size right, but it does NOT stop the border
    // from insetting the CONTAINING BLOCK of the page's absolutely-positioned children:
    // an abs child resolves left/top against the page's PADDING box, which the border
    // pushes in by border-width on every side. So a child authored at frame-local (lx,ly)
    // would paint at (lx+bw, ly+bw) - a persistent strokeW-px drift off the model
    // coordinate that selection chrome, live drag and connectors all anchor at. We cancel
    // it by subtracting the border widths (frameBL, frameBT) from each child's frame-local origin
    // below, so painted position == model position for any strokeW. (An edge-flush child's
    // stroke-band is then covered/clipped by the inside stroke - the correct semantics of
    // an inside stroke - instead of the whole child sliding inward.)
    // Per-side widths are the border's own four widths; the left and top ones are what
    // the containing block is pushed in by, so they are what a member is pulled back by.
    var fsides = strokeSidesOf(fb);
    var fsc = safeColor(fb.stroke, '');
    var fstroked = !!fsc && strokeSidesMax(fsides) > 0;
    var frameBL = fstroked ? (Math.round(Math.max(0, fsides[3]) * 100) / 100) : 0;
    var frameBT = fstroked ? (Math.round(Math.max(0, fsides[0]) * 100) / 100) : 0;
    var frameBorder = fstroked
      ? 'box-sizing:border-box;' + strokeBorderCss([Math.max(0, fsides[0]), Math.max(0, fsides[1]), Math.max(0, fsides[2]), Math.max(0, fsides[3])],
        (String(fb.strokeDash) === 'dashed' ? 'dashed' : String(fb.strokeDash) === 'dotted' ? 'dotted' : 'solid'), fsc)
      : '';
    // A board wears the same PAINT a box does (plan 179 A3/A4). The inspector has always
    // offered an artboard a gradient, a picture, opacity, a blend, a corner radius and a
    // shadow; this emitter dropped every one of them, so a slide with a gradient or a photo
    // background rendered as flat colour and the controls lied. Each is built with the SAME
    // expression boxCss/shadowCss use, so a board and a box wearing the same fields paint the
    // same thing, and each is emitted ONLY when authored - a plain artboard serialises
    // byte-for-byte as it did before (the golden frame tests pin that string).
    //
    // Everything stays INLINE on the page element on purpose: the SVG/PDF/raster walkers
    // read the style attribute, so a rule in styles.css would export as nothing.
    var fgrad = gradCssFor(fb);
    var fop = clamp(num(fb.opacity, 100), 0, 100) / 100;
    var fblend = Object.prototype.hasOwnProperty.call(BLENDS, String(fb.blend)) ? String(fb.blend) : '';
    var frad = radiusFor(fb.shape, fb.radius);
    // Box shadow only. A page has no text run of its own, and the alpha-silhouette targets
    // ('content'/'depth') describe a shape's outline - on a full rectangle they would be the
    // box shadow by a slower route - so a frame answers to the 'box' target and nothing else.
    var fshadow = shadowCss(fb).box;
    var pageStyle =
      'position:absolute;left:' + fx + 'px;top:' + fy + 'px;' +
      'width:' + fw + 'px;height:' + fh + 'px;' +
      'background:' + safeColor(fb.bg, 'var(--lolly-frame-surface, #ffffff)') + ';' +
      // AFTER the `background` shorthand, which resets background-image - boxCss's rule,
      // and the reason a translucent gradient stop composites onto the flat fill.
      (fgrad ? 'background-image:' + fgrad + ';' : '') +
      frameBorder +
      (clip ? 'overflow:hidden;' : 'overflow:visible;') +
      (frad !== '0' ? 'border-radius:' + frad + ';' : '') +
      (fop !== 1 ? 'opacity:' + fop + ';' : '') +
      (fblend ? 'mix-blend-mode:' + fblend + ';' : '') +
      fshadow;
    var pageImgHtml = frameImgFor(fb, frad);
    var children = [];
    for (var at = 0; at < paintOrder.length; at++) {
      var j = paintOrder[at], cb = boxes[j];
      if (!cb || String(cb.kind) === 'frame' || String(cb.kind) === 'group') continue;              // a frame is a page, never a child
      if (String(cb.frame == null ? '' : cb.frame) !== fid) continue; // scratch / other frame omitted
      if (isHiddenBox(cb)) continue;                                  // hidden: not drawn, not exported
      // Frame-local position OVERRIDES the global left/top already in boxStyle[j]: a
      // later same-property declaration wins in an inline style attribute. frameBL and
      // frameBT cancel the inside border's containing-block inset (see the frameBorder note
      // above) so the child paints at its model coordinate, not model+strokeW. A child
      // whose own stroke is centred or outside is drawn grown past its frame (boxCss), so
      // its element starts that much further up and to the left.
      var cout = strokeOutsetOf(cb);
      var lx = Math.round(num(cb.x, 0)) - fx - frameBL;
      var ly = Math.round(num(cb.y, 0)) - fy - frameBT;
      if (cout[3]) lx = f2(lx - cout[3]);
      if (cout[0]) ly = f2(ly - cout[0]);
      // Presentation build step (plan 112): a positive `build` makes this child a
      // fragment revealed on advance; the presenter reads data-build. Empty = always shown.
      var cbBuild = Number(cb.build);
      var buildAttr = (isFinite(cbBuild) && cbBuild >= 1) ? ' data-build="' + Math.round(cbBuild) + '"' : '';
      var pptxAnim = deckAnimFor(cb, fb);
      if (pptxAnim) buildAttr += ' data-pptx-anim="' + esc(JSON.stringify(pptxAnim)) + '"';
      // Explicit morph match key (plan 112 M5): data-match links a box to another on the
      // next/previous slide so the Morph transition animates one into the other.
      var cbMatch = (cb.matchOf != null) ? String(cb.matchOf).trim() : '';
      var matchAttr = cbMatch ? ' data-match="' + esc(cbMatch) + '"' : '';
      children.push({
        flatIndex: j,
        id: (cb.id != null && cb.id !== '') ? cb.id : j,
        fit: ext.boxFit[j],
        cls: ext.boxCls[j],
        boxStyle: ext.boxStyle[j] + 'left:' + lx + 'px;top:' + ly + 'px;',
        timeAttrs: ext.timeAttrs[j],
        lockAttr: ext.lockAttrs[j],
        buildAttr: buildAttr,
        matchAttr: matchAttr,
        pathHtml: ext.pathHtml[j],
        mediaHtml: ext.mediaHtml[j],
        textStyle: ext.textStyle[j],
        textHtml: ext.textHtml[j],
      });
    }
    // Frames-as-scenes (plan 92): when a frame has been SEQUENCED (lane==='seq' or a
    // finite start - the same scenery guard timeAttrsFor uses), stamp the timeline
    // attributes onto the frame PAGE div so the sequence clock's [data-t-start] selector
    // gates it: the page whose [start,start+dur) contains the playhead stays visible, the
    // rest get .seq-off (display:none) - one slide at a time. A frame with NO timing gets
    // no data-t-start → never selected → every frame shows (spatial view); the depth and
    // keyframe attributes are outside that guard (plan 104) but the CLOCK gates on
    // data-t-start alone, so an untimed frame is still never selected. fb carries the
    // timeline fields already, so this is the same emission the artboard boxes get.
    var pageTimeAttrs = timeAttrsFor(fb);
    // Stamp the frame id onto the page div (template: data-frame-id). Presentation
    // mode (plan 112) reads it to deep-link a slide; it also gives the timeline a real
    // id to resolve so a frame's labelFor stops falling back to a generic "Clip".
    // data-frame-dur (ms) is the frame's own dwell for present-mode kiosk auto-advance -
    // emitted whenever the frame has a positive dur, INDEPENDENT of sequencing (the
    // timeline's data-t-dur only appears for a sequenced frame; a spatial deck has none).
    var fdur = fb ? Number(fb.dur) : NaN;
    var frameDurAttr = (isFinite(fdur) && fdur > 0) ? ' data-frame-dur="' + Math.round(fdur * 1000) + '"' : '';
    // Presentation state tokens (plan 112 M4): sanitise to [a-z0-9 -], stamp data-frame-state
    // on the page so Custom CSS can target `[data-frame-state~="dark"] .lolly-box`; present
    // also lifts these onto the presenter root while the frame is active (reveal data-state).
    var fstate = (fb && fb.state != null) ? String(fb.state).toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, ' ').trim() : '';
    var frameStateAttr = fstate ? ' data-frame-state="' + fstate + '"' : '';
    // Speaker notes (plan 112 M5): free text the presenter reads while a frame is active,
    // stamped attribute-escaped as data-frame-notes; NEVER rendered on the slide itself, only
    // shown in the speaker view. HTML-attribute-escape (& " < >) since it's arbitrary text.
    var fnotes = (fb && fb.notes != null) ? String(fb.notes) : '';
    var frameNotesAttr = fnotes
      ? ' data-frame-notes="' + fnotes.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '"'
      : '';
    // Sub-slide stacks (plan 112 M5): stackOf names the column-head frame this one
    // stacks UNDER for present-mode's 4-arrow nav. Id-safe characters only, so the
    // attribute can never carry markup.
    var fstack = (fb && fb.stackOf != null) ? String(fb.stackOf).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) : '';
    var frameStackAttr = fstack ? ' data-frame-stack="' + fstack + '"' : '';
    // The board's own NAME (plan 179 A10). `name` is the blocks input's labelField, so the
    // sidebar, the design importer and the PPTX importer all write it - and until now
    // nothing on the canvas could read it back, which is why every board was labelled
    // "Artboard N" by x-position. Stamped attribute-escaped, exactly like data-frame-notes,
    // since it is arbitrary user text; absent when empty so an unnamed board's markup and
    // the label fallback are both unchanged.
    var fname = (fb && fb.name != null) ? String(fb.name).trim() : '';
    var frameNameAttr = fname
      ? ' data-frame-name="' + fname.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '"'
      : '';
    // This board's OWN transition to the next one (plan 179 M4), overriding the
    // document's Slide transition. A closed whitelist, exactly like the head-kind and
    // hold-effect enums: a hand-edited URL can put any string in the field, and only a
    // value the presenter implements ever reaches the attribute. '' (follow the deck)
    // and junk both emit nothing, so a document authored before this field renders
    // byte-identically. 'custom' travels too - it is the presenter's instruction to use
    // the frame's own timeline enter/exit and derive nothing.
    var ftr = (fb && fb.slideTransition != null) ? String(fb.slideTransition) : '';
    var frameTransitionAttr = FRAME_TRANSITION_RE.test(ftr) ? ' data-frame-transition="' + ftr + '"' : '';
    return { pageStyle: pageStyle, pageImgHtml: pageImgHtml, pageTimeAttrs: pageTimeAttrs, children: hierarchyMarkupEntries(boxes, children), frameId: fid, frameDurAttr: frameDurAttr, frameStateAttr: frameStateAttr, frameNotesAttr: frameNotesAttr, frameStackAttr: frameStackAttr, frameNameAttr: frameNameAttr, frameTransitionAttr: frameTransitionAttr };
  });
}

// Editor pasteboard (plan 93 F1b-2): the scratch boxes frameGroupsFor omits from every
// page. A non-frame box is loose when its stored `frame` matches NO existing frame id
// (frame === "", or an orphan id whose frame was deleted). It renders at its GLOBAL x/y -
// ext.boxStyle[j] already carries the global left/top from boxCss, so (unlike a page
// child) NO frame-local override is appended. The template drops these directly under
// .lolly-frames, OUTSIDE every [data-pdf-page]; the per-page export path walks
// [data-pdf-page] nodes only, so a pasteboard box is visible in the editor and excluded
// from the exported pages by construction. Frame ids are derived exactly as the children
// loop derives `fid` (own id, else flat index as a string) so membership agrees.
function pasteboardFor(boxes, ext) {
  var frameIds = Object.create(null);   // null-proto: a frame id like "constructor" can't leak a truthy hit
  for (var f = 0; f < boxes.length; f++) {
    var fb = boxes[f];
    if (!fb || String(fb.kind) !== 'frame') continue;
    frameIds[(fb.id != null && fb.id !== '') ? String(fb.id) : String(f)] = true;
  }
  var loose = [];
  var paintOrder = hierarchyPaintIndices(boxes);
  for (var at = 0; at < paintOrder.length; at++) {
    var j = paintOrder[at], cb = boxes[j];
    if (!cb || String(cb.kind) === 'frame' || String(cb.kind) === 'group') continue;           // a frame is a page, never loose
    if (frameIds[String(cb.frame == null ? '' : cb.frame)]) continue; // belongs to a page → rendered inside it
    if (isHiddenBox(cb)) continue;                               // hidden: not drawn, not exported
    loose.push({
      flatIndex: j,
      id: (cb.id != null && cb.id !== '') ? cb.id : j,
      fit: ext.boxFit[j],
      cls: ext.boxCls[j],
      boxStyle: ext.boxStyle[j],   // GLOBAL left/top from boxCss - no frame-local override
      timeAttrs: ext.timeAttrs[j],
      lockAttr: ext.lockAttrs[j],
      pathHtml: ext.pathHtml[j],
      mediaHtml: ext.mediaHtml[j],
      textStyle: ext.textStyle[j],
      textHtml: ext.textHtml[j],
    });
  }
  return hierarchyMarkupEntries(boxes, loose);
}

// ── native PowerPoint deck model (plan 95 route-a, "route a") ──────────────────
//
// The DUAL of frameGroupsFor: when frames exist, lower the SAME frames + members to
// a deck-studio-shaped model { size:{w,h}, slides:[{ bg, elements:[…] }] }. The
// export bridge (shells/web/src/bridge/export-pptx.ts → pptx-deck.ts, UNCHANGED)
// reads it off <script data-pptx-deck> and builds an EDITABLE .pptx - real text
// boxes / rects / pictures, not a rasterised picture of the DOM (which needs a live
// browser). Because it re-runs frameGroupsFor's frame filter, the SAME
// order-asc-then-x sort, the SAME fid derivation and the SAME lx/ly frame-local
// arithmetic, every slide stays 1:1 with the rendered [data-pdf-page]. Only the
// lowering differs: RAW numbers + css-colour strings (pptx-deck.ts does px→EMU and
// parses hex/rgb), never the CSS strings the artboard arrays carry.
//
// v1 maps the kinds the flat deck model can EXPRESS: text → an editable text box,
// box → a rect, a still image → a picture. Anything the model cannot carry emits
// NOTHING native here - a path (pen) box, a lottie/video image, and any box wearing
// rotation, a radial or conic gradient fill, a clip mask, layer/backdrop blur, a blend
// mode or a shadow (since plan 291 M4 a linear gradient on a box, and a mirrored or
// translucent picture, are carried). Rasterise-to-image for those is a documented FOLLOW-UP; it does NOT block
// the deck (the missing element just isn't in the .pptx). A single no-frames design
// emits no model at all and still exports via export-pptx's DOM-walk fallback.

// Effects/transforms the axis-aligned, solid-fill deck element cannot represent.
// A box wearing any of these is skipped native in v1 (rasterise follow-up), so it is
// never emitted mispositioned/mis-styled. Mirrors the CSS the artboard would apply
// (boxCss rotation + opacity, gradCssFor, clipCss, blurCss, BLENDS, shadowCss) so
// "expressible natively" and "plain enough to have no extra CSS" stay the same predicate.
function deckInexpressible(b, byId) {
  if (!b) return true;
  var bk = String(b.kind == null ? '' : b.kind);
  // A box, a path and a text box turn in the deck as on the canvas, about their centre, by
  // the rot on their transform (plan 275 decision 32: a turned chart). A picture carries
  // none, so a turned picture is still skipped native.
  if (num(b.rot, 0) !== 0 && !DECK_TURNS[bk]) return true;
  // A flip is a negative scale in boxCss's transform. A box's rectangle is the same
  // mirrored, and a path's mirror is written into its outline; anything else would be
  // emitted UNFLIPPED, so it is skipped native and rasterised (mirror intact).
  if ((boolVal(b.flipH, false) || boolVal(b.flipV, false)) && !DECK_MIRRORS[bk]) return true;
  // A perspective tilt is a projective transform in boxCss; a deck element is axis-aligned
  // and flat and carries no vanishing point of its own, so a tilted box is skipped native
  // and rasterised with its tilt intact - never emitted as an UNTILTED rect/text/picture,
  // which is the same silent wrong picture the rotation and flip guards exist to stop.
  if (tiltDeg(b.rx) !== 0 || tiltDeg(b.ry) !== 0) return true;
  // boxCss emits opacity:<1. A box with no outline and a path fold it into the alpha of
  // their own colours (plan 275 decision 32: a chart's translucent labels and gridlines);
  // anything else carries no alpha in the flat deck element (rasterise follow-up).
  if (clamp(num(b.opacity, 100), 0, 100) !== 100 && !deckOpacityFolds(b)) return true;
  // A linear gradient on a flat, unturned box is a native gradFill (plan 291 M4: a scrim
  // over a photo); radial and conic, and a gradient on anything but a box, are skipped.
  if (b.grad != null && String(b.grad).trim() !== '' && !deckLinearGrad(b)) return true;
  // A deck text run is one flat colour with no outline, and a deck picture is fitted, never
  // repeated: gradient words, a text outline and a tiled picture are skipped native, as a
  // radial gradient is.
  if (b.text && ((b.textGrad != null && String(b.textGrad).trim() !== '') || textStrokeOf(b))) return true;
  if (isTileFit(b) && b.image) return true;
  if (num(b.blur, 0) > 0 || num(b.bgBlur, 0) > 0) return true;
  if (Object.prototype.hasOwnProperty.call(BLENDS, String(b.blend))) return true;
  // Every shadow target, 'depth' included: a .pptx element carries no filter, so a
  // depth shadow is skipped native exactly like the other three (rasterise follow-up).
  if (isShadowTarget(String(b.shadow))) return true;
  var mid = b.clip != null ? String(b.clip) : '';
  var selfId = b.id != null ? String(b.id) : '';
  if (mid && mid !== selfId && byId[mid]) return true; // an actual clip mask (matches clipCss)
  return false;
}

// One non-frame member box → one deck element at frame-LOCAL (lx, ly), or null to
// emit nothing native (a skipped kind/effect). RAW numbers + css colours only.
// A literal hex colour with an opacity folded into its alpha, as #rrggbbaa, or null for
// a colour that is not a literal hex (a token var, a named colour), which cannot carry it.
function deckAlphaHex(v, opacity) {
  var s = String(v == null ? '' : v).trim();
  var m = /^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.exec(s);
  if (!m) return null;
  var h = m[1];
  if (h.length <= 4) h = h.split('').map(function (c) { return c + c; }).join('');
  var a = (h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1) * clamp(opacity, 0, 1);
  if (a >= 1) return '#' + h.slice(0, 6);
  return '#' + h.slice(0, 6) + ('0' + Math.round(a * 255).toString(16)).slice(-2);
}

// Row kinds a deck element turns (rot on its transform) and mirrors (a box is symmetric,
// a path's outline takes the mirror, a picture flips on its own transform, plan 291 M4).
// Mirrors design-pptx.ts TURNS and MIRRORS.
var DECK_TURNS = { '': 1, box: 1, path: 1, text: 1 };
var DECK_MIRRORS = { '': 1, box: 1, path: 1, image: 1 };

// Whether a box's `grad` lowers natively: a box (not text, a picture or a path) that is
// not turned, whose spec is linear by its head (`lin`, `linear`, with any `.space`
// modifier), the call engine/src/gradient-spec.ts parseGradientSpec makes. A turned
// gradient would need the fill to turn with its shape, so it stays skipped. Mirrors
// design-pptx.ts linearGradBox and pptx-deck.ts isLinearGradSpec.
function deckLinearGrad(b) {
  var kind = String(b.kind == null ? '' : b.kind);
  if (kind !== '' && kind !== 'box') return false;
  if (num(b.rot, 0) !== 0) return false;
  var parts = String(b.grad == null ? '' : b.grad).trim().split('_').filter(function (p) { return p.length > 0; });
  var head = String(parts[0] || '').toLowerCase().split('.')[0];
  return head === 'lin' || head === 'linear';
}

// Whether a box's partial opacity can ride on its colours in the flat deck element, as it
// does in design-pptx.ts: text carries it as the alpha of every run, and a box or a path
// as the alpha of its fill and line, when those colours are literal hex values the alpha
// can be folded into.
function deckOpacityFolds(b) {
  var kind = String(b.kind == null ? '' : b.kind);
  if (kind === 'text') return true;
  // A picture carries it as its own alpha (alphaModFix, plan 291 M4).
  if (kind === 'image') return true;
  var bg = String(b.bg == null ? '' : b.bg).trim();
  var sc = String(b.stroke == null ? '' : b.stroke).trim();
  var stroked = !!sc && num(b.strokeW, 0) > 0;
  // A gradient over a fill of its own is two deck rectangles, and two translucent
  // rectangles blend differently from one translucent box, so that one is skipped.
  if (bg && b.grad != null && String(b.grad).trim() !== '') return false;
  if (bg && !deckAlphaHex(bg, 1)) return false;
  if (kind === 'path' || kind === '' || kind === 'box') return !stroked || !!deckAlphaHex(sc, 1);
  return false;
}

// The turn a deck element carries, set on it only when there is one.
function deckTurn(el, b) {
  var rot = num(b.rot, 0);
  if (rot !== 0 && isFinite(rot)) el.rot = rot;
  return el;
}

// A deck line, with a dashed or dotted outline said on it so the export can name the
// solid line it draws instead.
function deckLineOf(color, w, b) {
  var line = { color: color, w: w };
  var dash = String(b.strokeDash == null ? '' : b.strokeDash);
  if (dash === 'dashed' || dash === 'dotted') line.dash = dash;
  // Arrowheads ride a path's own line ends, on the same terms the canvas draws them: a
  // single open contour only (a loop has no ends, and a multi-contour path no single
  // pair). A 'bar' end has no DrawingML form and is left off.
  if (String(b.kind) === 'path' && (headKind(b.headStart) !== 'none' || headKind(b.headEnd) !== 'none')) {
    var geom = geomApi();
    var dec = geom && geom.decodeAuthored ? geom.decodeAuthored(b.path == null ? '' : String(b.path)) : null;
    if (dec && dec.ok && dec.value.length === 1 && dec.value[0].closed !== true) {
      var hs = DECK_LINE_ENDS[headKind(b.headStart)];
      var he = DECK_LINE_ENDS[headKind(b.headEnd)];
      if (hs) line.head = hs;
      if (he) line.tail = he;
    }
  }
  return line;
}
// Design's head vocabulary → DrawingML line-end types ('bar' has none). Looked up only
// with a value headKind() already whitelisted, so no inherited key can reach it.
var DECK_LINE_ENDS = { triangle: 'triangle', open: 'arrow', circle: 'oval', diamond: 'diamond' };

// A path box's outline at w by h px as one SVG path d, the same lowering pathHtmlFor
// draws with, or '' when host.geom is missing or the value does not decode. A mirrored
// box is drawn mirrored inside its own box, so the deck element needs no flip of its own.
function deckPathData(b, w, h) {
  var fx = boolVal(b.flipH, false) ? -1 : 1;
  var fy = boolVal(b.flipV, false) ? -1 : 1;
  var raw = b.path == null ? '' : String(b.path);
  var geom = geomApi();
  if (!raw || !geom || !geom.decodeAuthored || !geom.fromNodes) return '';
  var dec = geom.decodeAuthored(raw);
  if (!dec || !dec.ok) return '';
  var ds = [];
  for (var pi = 0; pi < dec.value.length; pi++) {
    var src = dec.value[pi];
    var nodes = [];
    for (var i = 0; i < src.nodes.length; i++) {
      var n = src.nodes[i];
      var out = { x: (fx < 0 ? 1 - n.x : n.x) * w, y: (fy < 0 ? 1 - n.y : n.y) * h };
      if (n.hInX != null) out.hInX = n.hInX * w * fx;
      if (n.hInY != null) out.hInY = n.hInY * h * fy;
      if (n.hOutX != null) out.hOutX = n.hOutX * w * fx;
      if (n.hOutY != null) out.hOutY = n.hOutY * h * fy;
      if (n.continuity) out.continuity = n.continuity;
      nodes.push(out);
    }
    var res = geom.fromNodes({ kind: src.kind, nodes: nodes, closed: src.closed === true, tension: src.tension, decimals: 3 });
    if (!res || !res.ok) return '';
    if (res.d) ds.push(res.d);
  }
  return ds.join(' ');
}

function deckElementFor(cb, byId, lx, ly) {
  // An audio box is invisible and has no picture, so it lowers to NOTHING native - never
  // the fallback deck rect below (which would print a stray rectangle where the bed sits).
  // A .pptx has no audio track in this model, so a music bed simply isn't in the deck.
  // A camera marker is invisible for the same reason, and a deck has no camera either.
  if (isBareBox(cb)) return null;
  if (deckInexpressible(cb, byId)) return null;
  var cw = Math.max(1, Math.round(num(cb.w, 1)));
  var ch = Math.max(1, Math.round(num(cb.h, 1)));
  var kind = String(cb.kind);
  if (kind === 'webcam' && cb.image && cb.image.url) kind = 'image';
  var op = clamp(num(cb.opacity, 100), 0, 100) / 100;
  if (kind === 'path') {
    // A path is native custom geometry (plan 275 decision 32): its outline at the box's
    // own size, in the box's own px, with its opacity folded into the fill and line
    // alpha. A multi-colour vector (pathPaint) keeps the DOM walk, which draws it whole.
    if (cb.pathPaint) return null;
    var d = deckPathData(cb, cw, ch);
    if (!d) return null;
    var pel = { t: 'path', x: lx, y: ly, w: cw, h: ch, d: d };
    var pfill = String(cb.bg == null ? '' : cb.bg).trim();
    if (pfill && pfill !== 'none') {
      var pf = deckAlphaHex(pfill, op) || (op === 1 ? safeColor(pfill, '') : '');
      if (pf) pel.fill = pf;
    }
    var psw = num(cb.strokeW, 0);
    var psc = String(cb.stroke == null ? '' : cb.stroke).trim();
    if (psc && psw > 0) {
      var pl = deckAlphaHex(psc, op) || (op === 1 ? safeColor(psc, '') : '');
      if (pl) pel.line = deckLineOf(pl, psw, cb);
    }
    return deckTurn(pel, cb);
  }
  if (kind === 'text') {
    // sizePt = px * 0.75 (matches export-pptx's pptxRunStyle and deck-studio's pt↔cqw
    // inverse); colour/weight/font reuse the exact reads textCss/weightOf/deckFont use,
    // so the run matches the preview. Plain text is one paragraph and one run, as it
    // always was; text in the subset (plan 275) lowers line by line to paragraphs with
    // their list marker and level, and each run keeps the bold, italic, underline,
    // strike and colour the canvas draws, so no marker reaches the .pptx as a character.
    var raw = cb.text == null ? '' : String(cb.text);
    var rowWeight = Number(weightOf(cb));
    var rowBold = rowWeight >= 600;
    var rowColor = safeColor(cb.fg, '#11141f');
    var sizePt = f2(num(cb.fontSize, 48) * 0.75);
    // The canvas line-height is a multiple of the font size, so it travels as an exact
    // pitch in points: a percentage would scale PowerPoint's own single spacing, which
    // differs by face and between a face's Mac and Windows metrics.
    var pitchPt = f2(clamp(num(cb.lineHeight, 1.12), 0.5, 4) * num(cb.fontSize, 48) * 0.75);
    var fnt = deckFont(cb);
    var al = H_JUSTIFY[cb.align] ? String(cb.align) : 'center';
    var paras;
    // A line indented by two or more spaces is an outline level, so it takes the
    // subset path too: its spaces become the paragraph's level, not characters.
    if (!richHasMarkup(raw) && !/(^|\n) {2,}\S/.test(raw)) {
      var run = { text: raw, sizePt: sizePt, color: rowColor, bold: rowBold };
      deckRunWeight(run, rowWeight);
      // A translucent text box carries its opacity as the alpha of every run.
      if (op < 1) run.alpha = op;
      if (fnt) run.font = fnt;
      paras = [{ align: DECK_ALIGN[al], runs: [run], lineSpacingPt: pitchPt }];
    } else {
      var lines = richParse(raw);
      var listed = lines.some(function (line) { return !!line.list; });
      paras = lines.map(function (line) {
        // A plain line's indent is its level (a paragraph of an outline, or the line
        // after a soft break), so its leading spaces leave the words.
        var strip = line.list ? 0 : Math.floor(line.indent / 2) * 2;
        var parts = [];
        line.runs.forEach(function (r) {
          if (strip <= 0) { parts.push(r); return; }
          var lead = r.text.length - r.text.replace(/^ +/, '').length;
          var cut = Math.min(strip, lead);
          strip = cut < r.text.length ? 0 : strip - cut;
          if (cut < r.text.length) parts.push(Object.assign({}, r, { text: r.text.slice(cut) }));
        });
        var runs = parts.map(function (r) {
          var out = {
            text: r.text,
            sizePt: r.scale != null ? f2(sizePt * r.scale) : sizePt,
            color: r.color ? safeColor(r.color, rowColor) : rowColor,
            bold: r.weight != null ? r.weight >= 600 : (r.bold === true || rowBold),
          };
          // A `**` run is Bold 700 even inside a Medium row, so it keeps the family and b=1.
          deckRunWeight(out, r.weight != null ? r.weight : (r.bold === true ? 700 : rowWeight));
          if (op < 1) out.alpha = op;
          if (r.italic) out.italic = true;
          if (r.underline) out.underline = true;
          if (r.strike) out.strike = true;
          if (r.shift) out.baseline = r.shift;
          var face = r.font ? deckFont({ font: r.font }) : fnt;
          if (face) out.font = face;
          return out;
        });
        if (!runs.length) {
          runs = [{ text: '', sizePt: sizePt, color: rowColor, bold: rowBold }];
          deckRunWeight(runs[0], rowWeight);
          if (op < 1) runs[0].alpha = op;
        }
        var para = { align: DECK_ALIGN[al], runs: runs, lineSpacingPt: pitchPt };
        if (line.list === 'bullet') para.bullet = true;
        else if (line.list === 'number') para.bullet = 'number';
        // A plain line among list items, or one set in, says so, so a placeholder's own
        // bullets never mark it.
        var level = Math.min(8, Math.floor(line.indent / 2));
        if (!line.list && (listed || level > 0)) para.bullet = false;
        if (level > 0) para.level = level;
        return para;
      });
    }
    return deckTurn({
      t: 'text', x: lx, y: ly, w: cw, h: ch,
      anchor: DECK_ANCHOR[String(cb.valign)] || 'ctr',
      paras: paras,
    }, cb);
  }
  // A web page box lowers to its poster, a still picture like an image box's; with no
  // poster it falls through to the rectangle below (plan 288).
  if (kind === 'image' || (kind === 'web' && cb.image && cb.image.url)) {
    // Asset refs are resolved by the runtime BEFORE this hook, so cb.image already
    // carries { type, url } - the same shape mediaHtmlFor reads. STILL images only:
    // a lottie/video source is skipped (rasterise-to-image FOLLOW-UP), reusing
    // mediaHtmlFor's own motion test so the deck's decision matches the canvas.
    var img = cb.image;
    var url = img && img.url ? String(img.url) : '';
    if (!url) return null;
    var isLottie = (img && img.type === 'lottie') || /\.json($|\?|#)/i.test(url);
    var isVideo = (img && img.type === 'video') || /\.(mp4|m4v|mov|webm)($|\?|#)/i.test(url);
    if (isLottie || isVideo) return null;
    var iel = { t: 'image', x: lx, y: ly, w: cw, h: ch, src: url, fit: FITS[String(cb.fit)] ? String(cb.fit) : 'contain' };
    // What the canvas does to the picture inside its box, each key only when it is set,
    // so a plain picture's element is unchanged (plan 291 M4). The exporter crops a cover
    // fit from the picture's own pixels, mirrors and fades it, and names it after the row.
    var iname = cb.name == null ? '' : String(cb.name).trim();
    if (iname) iel.name = iname.slice(0, 255);
    if (cb.imageFraming && typeof cb.imageFraming === 'object') {
      iel.imageFraming = {
        x: clamp(num(cb.imageFraming.x, 50), 0, 100),
        y: clamp(num(cb.imageFraming.y, 50), 0, 100),
        zoom: Math.max(1, num(cb.imageFraming.zoom, 100)),
      };
    } else {
      var ipos = String(cb.imgpos == null ? '' : cb.imgpos).trim();
      if (OBJPOS[ipos] && ipos !== 'center') iel.imgpos = ipos;
    }
    if (kind === 'image' && boolVal(cb.flipH, false)) iel.flipH = true;
    if (kind === 'image' && boolVal(cb.flipV, false)) iel.flipV = true;
    if (kind === 'image' && op < 1) iel.alpha = op;
    return iel;
  }
  // kind 'box' (the rectangle; 'circle' is a box+shape) → a deck rect. 'transparent'
  // fill is dropped by deckFill (no fill), matching boxCss. A 'rounded' shape carries
  // its own radius. A 'pill' rounds by 9999px in CSS, which clamps to half the short
  // side, so it carries exactly that radius (a full roundRect in PowerPoint). An
  // 'ellipse' or 'circle' is 50% on both axes, which no single radius draws, so it
  // asks for PowerPoint's ellipse preset instead. A stroke → the rect's line.
  var rect = { t: 'rect', x: lx, y: ly, w: cw, h: ch, fill: op < 1 ? (deckAlphaHex(cb.bg, op) || 'transparent') : safeColor(cb.bg, 'transparent') };
  var shp = String(cb.shape);
  if (shp === 'rounded') rect.radius = num(cb.radius, 0);
  else if (shp === 'pill') rect.radius = Math.min(cw, ch) / 2;
  else if (shp === 'ellipse' || shp === 'circle') rect.geom = 'ellipse';
  var sc = safeColor(cb.stroke, '');
  // PowerPoint draws a shape's line centred on its edge, one width all round. A centred
  // stroke is exactly that; an outside stroke moves the shape out by half the width, so
  // the line lands outside the box; per-side widths travel as a shape of their own (see
  // deckStrokeBand). An inside stroke keeps the centred line older exports wrote.
  var dsides = strokeSidesOf(cb);
  var sw = strokeSidesMax(dsides);
  var band = null;
  // A translucent box's outline takes the same alpha as its fill.
  if (sc && sw > 0) {
    var lineColor = op < 1 ? (deckAlphaHex(cb.stroke, op) || sc) : sc;
    var dalign = strokeAlignOf(cb);
    if (!strokeSidesEqual(dsides)) band = deckStrokeBand(cb, lx, ly, cw, ch, dsides, dalign, lineColor);
    else {
      if (dalign === 'outside') {
        rect.x = f2(lx - sw / 2); rect.y = f2(ly - sw / 2); rect.w = f2(cw + sw); rect.h = f2(ch + sw);
        if (rect.radius > 0) rect.radius = f2(rect.radius + sw / 2);
      }
      rect.line = deckLineOf(lineColor, sw, cb);
    }
  }
  // A linear gradient (plan 291 M4) travels as its spec, with the box's mirror and
  // opacity beside it; the exporter lowers it to a gradFill with one alpha per stop.
  // boxCss paints the flat fill under the gradient, so a box with both is two
  // rectangles, the fill first and the gradient over it carrying the outline.
  if (deckLinearGrad(cb)) {
    var gfill = { gradSpec: String(cb.grad).trim() };
    if (boolVal(cb.flipH, false)) gfill.flipH = true;
    if (boolVal(cb.flipV, false)) gfill.flipV = true;
    if (op < 1) gfill.opacity = op;
    var base = safeColor(cb.bg, '');
    var under = null;
    if (base && base !== 'transparent') {
      under = {};
      for (var rk in rect) if (Object.prototype.hasOwnProperty.call(rect, rk) && rk !== 'line') under[rk] = rect[rk];
      under.fill = base;
    }
    rect.fill = gfill;
    if (band) return under ? [deckTurn(under, cb), deckTurn(rect, cb), deckTurn(band, cb)] : [deckTurn(rect, cb), deckTurn(band, cb)];
    return under ? [deckTurn(under, cb), deckTurn(rect, cb)] : deckTurn(rect, cb);
  }
  return band ? [deckTurn(rect, cb), deckTurn(band, cb)] : deckTurn(rect, cb);
}

// One rounded rectangle as SVG path data in cubics, from eight corner radii (each corner
// across then down, clockwise from the top left). Clockwise on screen, or the other way
// round when `back` is set, so a hole winds against its outline.
function deckRoundRectD(x, y, w, h, c, back) {
  var k = 0.5522847498307936;
  var pts = [];
  var tl = c[0] > 0 && c[1] > 0, tr = c[2] > 0 && c[3] > 0, br = c[4] > 0 && c[5] > 0, bl = c[6] > 0 && c[7] > 0;
  // Clockwise: each step is a line to a point, or a corner as [control, control, end].
  pts.push(['M', x + (tl ? c[0] : 0), y]);
  pts.push(['L', x + w - (tr ? c[2] : 0), y]);
  if (tr) pts.push(['C', x + w - c[2] + c[2] * k, y, x + w, y + c[3] - c[3] * k, x + w, y + c[3]]);
  pts.push(['L', x + w, y + h - (br ? c[5] : 0)]);
  if (br) pts.push(['C', x + w, y + h - c[5] + c[5] * k, x + w - c[4] + c[4] * k, y + h, x + w - c[4], y + h]);
  pts.push(['L', x + (bl ? c[6] : 0), y + h]);
  if (bl) pts.push(['C', x + c[6] - c[6] * k, y + h, x, y + h - c[7] + c[7] * k, x, y + h - c[7]]);
  pts.push(['L', x, y + (tl ? c[1] : 0)]);
  if (tl) pts.push(['C', x, y + c[1] - c[1] * k, x + c[0] - c[0] * k, y, x + c[0], y]);
  if (!back) {
    return pts.map(function (p) { return p[0] + p.slice(1).map(f2).join(' '); }).join(' ') + ' Z';
  }
  // Walk the same outline backwards: each segment's end becomes the next start.
  var out = [], at = pts[pts.length - 1];
  var endOf = function (p) { return [p[p.length - 2], p[p.length - 1]]; };
  var cur = endOf(at);
  out.push('M' + f2(cur[0]) + ' ' + f2(cur[1]));
  for (var i = pts.length - 1; i > 0; i--) {
    var seg = pts[i], prev = endOf(pts[i - 1]);
    if (seg[0] === 'C') out.push('C' + [seg[3], seg[4], seg[1], seg[2], prev[0], prev[1]].map(f2).join(' '));
    else out.push('L' + f2(prev[0]) + ' ' + f2(prev[1]));
  }
  return out.join(' ') + ' Z';
}

// A per-side stroke as a deck element of its own: PowerPoint draws one line width all
// round, so the stroke travels as the ring between its outer and inner edges, filled
// with the stroke colour, the CSS border geometry boxCss draws. The element's frame is
// the box grown evenly by the widest outside reach, so it turns about the box's own centre.
function deckStrokeBand(cb, lx, ly, cw, ch, sides, align, color) {
  var o = strokeOutFraction(align), i = 1 - o;
  // A mirror swaps the sides it turns over, since the band is drawn already mirrored.
  var t = Math.max(0, sides[0]), r = Math.max(0, sides[1]), b = Math.max(0, sides[2]), l = Math.max(0, sides[3]);
  if (boolVal(cb.flipH, false)) { var sl = l; l = r; r = sl; }
  if (boolVal(cb.flipV, false)) { var st = t; t = b; b = st; }
  var m = Math.max(t, r, b, l) * o;
  var shp = String(cb.shape);
  var rad = shp === 'pill' ? Math.min(cw, ch) / 2 : shp === 'rounded' ? Math.min(Math.max(0, num(cb.radius, 0)), cw / 2, ch / 2) : 0;
  var across = [l, r, r, l], down = [t, t, b, b], outer = [], inner = [];
  for (var c = 0; c < 4; c++) {
    var ox = rad > 0 ? rad + across[c] * o : 0, oy = rad > 0 ? rad + down[c] * o : 0;
    outer.push(ox, oy);
    inner.push(Math.max(0, ox - across[c]), Math.max(0, oy - down[c]));
  }
  var d = deckRoundRectD(m - l * o, m - t * o, cw + (l + r) * o, ch + (t + b) * o, outer, false);
  var iw = cw - (l + r) * i, ih = ch - (t + b) * i;
  if (iw > 0 && ih > 0) d += ' ' + deckRoundRectD(m + l * i, m + t * i, iw, ih, inner, true);
  return { t: 'path', x: f2(lx - m), y: f2(ly - m), w: f2(cw + 2 * m), h: f2(ch + 2 * m), d: d, fill: color };
}

// Build the whole deck model, or undefined when no frame exists (same gate as
// frameGroupsFor). Re-runs the frame filter + order-asc-then-x sort + fid derivation
// so slide order == page order; a pptx deck has ONE slide size, taken from the first
// frame (matches export-pptx reading page 0's size). The slide bg uses a CONCRETE hex
// fallback (#ffffff), never the var(--lolly-frame-surface,…) CSS string the page
// render uses - deckColor parses only hex/rgb.
// Native PPTX animation (plans/175 WP-E): one deck element's animation fields, RAW -
// Lolly's own vocabulary, verbatim off the box. The shell's pptx-deck.ts owns the
// mapping onto PowerPoint's preset subset (and logs each degrade); this stays a dumb
// carrier so the two vocabularies never drift inside tool data. Undefined when nothing
// animates, so a still deck's JSON stays byte-identical to before this existed.
function deckAnimFor(cb, fb) {
  var hasEnter = isTransition(cb.enter);
  var hasExit = isTransition(cb.exit);
  var split = splitTierOf(cb);
  var build = num(cb.build, 0);
  var click = (isFinite(build) && build >= 1) ? Math.round(build) : 0;
  var holdK = cb.hold == null ? '' : String(cb.hold);
  var hasHold = Object.prototype.hasOwnProperty.call(HOLD_FX, holdK);
  // Three things PowerPoint cannot express at all, carried so the export bridge can SAY
  // it dropped them instead of the difference passing silently (plan 179 M4, spec 2c):
  // a keyframe track, an explicit morph match key, and the frame's own state token.
  // Each is a plain flag - the vocabulary itself never crosses into OOXML.
  var hasKf = !!kfAttr(cb.kf);
  var hasMatch = (cb.matchOf != null) && String(cb.matchOf).trim() !== '';
  var frameState = (fb && fb.state != null)
    ? String(fb.state).toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, ' ').trim()
    : '';
  if (!hasEnter && !hasExit && !split && !hasHold && click < 1 && !hasKf && !hasMatch && !frameState) return undefined;
  // Slide-local time: a frames-as-scenes page carries its own start; a spatial deck
  // reads box offsets against 0 (its one implicit scene).
  var fbStartMs = isFiniteNum(fb && fb.start) ? Math.round(startSeconds(fb) * 1000) : 0;
  var a = {};
  if (hasEnter || split || click >= 1) {
    // 'none' still travels when a build or a split needs a trigger to hang off -
    // pptx-deck maps it to Appear (a click fragment / the native typewriter).
    a.enter = hasEnter ? String(cb.enter) : 'none';
    a.enterMs = Math.round(clamp(num(cb.enterMs, 400), 100, 3000));
    var ee = easeAttr(cb.enterEase);
    if (ee && Object.prototype.hasOwnProperty.call(EASINGS, ee)) a.enterEase = ee;
    if (isFiniteNum(cb.start)) a.delayMs = Math.max(0, Math.round(startSeconds(cb) * 1000) - fbStartMs);
  }
  if (hasExit) {
    a.exit = String(cb.exit);
    a.exitMs = Math.round(clamp(num(cb.exitMs, 400), 100, 3000));
    var xe = easeAttr(cb.exitEase);
    if (xe && Object.prototype.hasOwnProperty.call(EASINGS, xe)) a.exitEase = xe;
    // An exit needs a concrete moment to fire at - the timed box's own end,
    // slide-local, minus its own length so it FINISHES there. Without one,
    // pptx-deck skips the exit (an exit at t=0 would hide content on arrival).
    if (isFiniteNum(cb.start) && isFiniteNum(cb.dur)) {
      var endMs = Math.round((startSeconds(cb) + clamp(num(cb.dur, 0), 0.1, MAX_TIME_S)) * 1000) - fbStartMs;
      a.exitDelayMs = Math.max(0, endMs - a.exitMs);
    }
  }
  if (split) {
    a.split = split;
    a.stagger = Math.round(clamp(num(cb.stagger, 60), 0, MAX_SPLIT_STAGGER_MS));
    var so = cb.splitOrder == null ? '' : String(cb.splitOrder);
    if (Object.prototype.hasOwnProperty.call(SPLIT_ORDERS, so)) a.order = so;
  }
  // A hold effect (plans/175 WP-B) has no OOXML form - carried so pptx-deck can
  // say so in its degrade notes rather than the difference passing silently.
  if (hasHold) a.hold = holdK;
  if (click >= 1) a.click = click;
  // '1' rather than true for `kf`: it is a PRESENCE marker for the drop note, not the
  // track (which no deck element could carry), and the string keeps the JSON in one
  // shape with the other carried-for-the-note values. matchOf/state are plain booleans.
  if (hasKf) a.kf = '1';
  if (hasMatch) a.matchOf = true;
  if (frameState) a.state = true;
  return a;
}

// The deck transition ONE slide plays into the next, resolved (plan 179 M4). The
// inheritance is the whole rule, in one expression so the presenter, the .pptx writer and
// the "Place in order" derivation can never disagree:
//   an authored value wins; '' means "follow the deck"; and 'custom' ALSO means the deck
//   here, because custom says "the frame's own timeline enter/exit are the truth" and a
//   .pptx slide transition cannot express a per-box timeline anyway.
// Anything unrecognised falls back to the document value, and a document with no legal
// transition of its own resolves to '' - which the caller turns into `undefined`, so a
// deck authored before this field serialises exactly as it did.
function resolveFrameTransition(frameValue, docTransition) {
  var doc = String(docTransition == null ? '' : docTransition);
  var docOk = FRAME_TRANSITION_RE.test(doc) && doc !== 'custom' ? doc : '';
  var own = String(frameValue == null ? '' : frameValue);
  if (!FRAME_TRANSITION_RE.test(own) || own === 'custom') return docOk;
  return own;
}

function deckModelFor(boxes, byId, docTransition, pages) {
  var frameEntries = [];
  for (var f = 0; f < boxes.length; f++) {
    var fb = boxes[f];
    if (!fb || String(fb.kind) !== 'frame') continue;
    if (isHiddenBox(fb)) continue;   // a hidden board is not a slide - frameGroupsFor's rule
    frameEntries.push({ box: fb, idx: f, order: num(fb.order, 0), x: num(fb.x, 0) });
  }
  if (!frameEntries.length) return undefined;
  var pageOrder = new Map((pages || []).map(function(page, n) { return [String(page.id), n]; }));
  frameEntries.sort(function (a, b) { return ((pageOrder.get(String(a.box.pageId)) || 0) - (pageOrder.get(String(b.box.pageId)) || 0)) || (a.order - b.order) || (a.x - b.x); });

  var first = frameEntries[0].box;
  var size = { w: Math.max(1, Math.round(num(first.w, 1))), h: Math.max(1, Math.round(num(first.h, 1))) };

  var paintOrder = hierarchyPaintIndices(boxes);
  var slides = frameEntries.map(function (fe) {
    var fbx = fe.box;
    var fx = Math.round(num(fbx.x, 0));
    var fy = Math.round(num(fbx.y, 0));
    var fid = (fbx.id != null && fbx.id !== '') ? String(fbx.id) : String(fe.idx);
    var elements = [];
    for (var at = 0; at < paintOrder.length; at++) {
      var j = paintOrder[at], cb = boxes[j];
      if (!cb || String(cb.kind) === 'frame' || String(cb.kind) === 'group') continue;               // a frame is a page, never a child
      if (String(cb.frame == null ? '' : cb.frame) !== fid) continue; // scratch / other frame omitted
      if (isHiddenBox(cb)) continue;                                   // hidden: not drawn, not exported
      var lx = Math.round(num(cb.x, 0)) - fx;
      var ly = Math.round(num(cb.y, 0)) - fy;
      var el = deckElementFor(cb, byId, lx, ly);
      if (el) {
        var an = deckAnimFor(cb, fbx);
        // A box with a fill under its gradient is two elements, which move as one.
        var els = Array.isArray(el) ? el : [el];
        for (var ei = 0; ei < els.length; ei++) {
          if (an) els[ei].anim = an;
          elements.push(els[ei]);
        }
      }
    }
    // Speaker notes reach PowerPoint (plan 179 P1). The deck model had no `notes` key at
    // all, so every note the author wrote was dropped on export and the whole notesSlide
    // machinery in engine/src/pptx.ts was unreachable from this tool. Same sanitisation as
    // the data-frame-notes stamp: PLAIN TEXT, no markup - a pptx notes slide is a text
    // body, not HTML. `undefined` (never '') for a note-less slide, so the deck JSON of a
    // deck with no notes is byte-identical to what it was.
    var fnotes = (fbx.notes != null) ? String(fbx.notes).trim() : '';
    // This slide's transition INTO the next one, already resolved against the document's
    // own. `undefined` (never '') when nothing resolves, so a deck whose document
    // transition is unset serialises byte-for-byte as it did before this key existed.
    var ftrans = resolveFrameTransition(fbx.slideTransition, docTransition);
    return { bg: safeColor(fbx.bg, '#ffffff'), elements: elements, notes: fnotes || undefined, transition: ftrans || undefined };
  });
  return { size: size, slides: slides };
}

// Doc-level Custom CSS (plan 112 M4). Sanitise ONLY - the shell's scopeTemplateStyles
// scopes the emitted <style> to the canvas (handling top-level @keyframes), and the
// present-mode conductor re-scopes it onto its clones. Two breakouts are neutralised:
// `</style` (the one HTML escape out of the <style> element) and `@import` (an external
// fetch - this tool is offline-first). Everything else is inert data: the hook never
// eval()s or fetches it, so a hostile value is at worst a broken rule. No wrapping scope
// here (unlike deck-builder) so real @keyframes can live at the top level; CLI emits the
// same sanitised (unscoped) <style>.
function buildUserCss(v) {
  var css = (v == null) ? '' : String(v);
  if (!css.trim()) return '';
  return css.replace(/<\/(style)/gi, '<\\/$1').replace(/@import[^;]*;?/gi, '');
}

function textWrapContextFor(boxes) {
  var objects = boxes.filter(function (box) { return box && box.textWrap && !boolVal(box.hidden, false); });
  if (!objects.length) return undefined;
  function pose(box) { return { id: String(box.id), scope: String(box.frame || ''), x: Math.round(Number(box.x) || 0), y: Math.round(Number(box.y) || 0), width: Math.max(1, Math.round(Number(box.w) || 1)), height: Math.max(1, Math.round(Number(box.h) || 1)), rotation: Math.round((Number(box.rot) || 0) * 10) / 10, flipX: boolVal(box.flipH, false), flipY: boolVal(box.flipV, false) }; }
  return { placements: boxes.filter(function (box) { return box && box.textStory; }).map(pose), objects: objects.map(function (box) {
    if (typeof box.textWrap !== 'string' || box.textWrap.length > 4096) throw new Error('The text wrap settings are invalid.');
    var settings = JSON.parse(box.textWrap);
    if (Number(box.rx) || Number(box.ry)) throw new Error('Text wrap supports flat objects. Remove the perspective tilt before wrapping text.');
    if (settings.mode === 'contour' && (box.pathPaint || box.clip || box.kind === 'image' || ['rect','ellipse','circle','pill',undefined,''].indexOf(box.shape) < 0 && box.kind !== 'path')) throw new Error('This object needs bounding-box text wrap. Its visible contour is not supported.');
    return Object.assign(pose(box), { mode: settings.mode, offset: settings.offset, geometry: { kind: box.kind === 'path' ? 'path' : ['ellipse','circle'].indexOf(String(box.shape)) >= 0 ? 'ellipse' : 'rect', radius: box.shape === 'pill' ? 100000 : Number(box.radius) || 0 } }, box.kind === 'path' ? { geometry: { kind: 'path', radius: Number(box.radius) || 0, path: String(box.path || '') } } : {});
  }) };
}

// One settled layout per story, reused while nothing it depends on changes. Every
// render recomposed every story, so a long document (dozens of stories across many
// pages) spent seconds per edit and ran past the export hook's time budget. The key
// holds everything a layout reads: the story, the document's styles and font pins,
// its frames as placed, the page's wrap context and whether it is a hidden backup.
// A layout is kept the moment it is done, not only when the whole document is, so an
// edit made while a long document is still laying out reuses what is finished, and a
// layout still in progress is shared rather than started twice (storyLayoutPending).
// Only keys used by the latest composition are kept, so memory tracks the open document.
var storyLayoutMemo = new Map();
var storyLayoutPending = new Map();
// Part of every key. A new emoji set bumps it, so a layout that was still in flight
// under the old set can never be reused under the new one.
var storyLayoutEpoch = 0;
// The composition that started last; only that one prunes the memo to its own keys.
var storyLayoutRun = 0;
// How soon, and how often, a long first composition shows the pages it has finished.
// A document done inside the first wait shows once, complete.
var STORY_PROGRESS_FIRST_MS = 250;
var STORY_PROGRESS_EVERY_MS = 800;

function storyLayoutFor(key, request) {
  var remembered = storyLayoutMemo.get(key);
  if (remembered) return Promise.resolve(remembered);
  var pending = storyLayoutPending.get(key);
  if (pending) return pending;
  pending = host.text.layoutRuns(request).then(function (layout) {
    if (storyLayoutPending.get(key) === pending) storyLayoutPending.delete(key);
    storyLayoutMemo.set(key, layout);
    return layout;
  }, function (error) {
    if (storyLayoutPending.get(key) === pending) storyLayoutPending.delete(key);
    throw error;
  });
  storyLayoutPending.set(key, pending);
  return pending;
}

// Composed stories have one source; boxes own only placement and frame settings.
//
// Stories are laid out in reading order - the first page's first - and, when the
// caller passes `report` (onInit), each finished page is shown as it lands: the first
// report says the document is ready to open, and later ones follow at most every
// STORY_PROGRESS_EVERY_MS. The result itself is assembled in document order, exactly
// as a single pass built it, so the order of work never changes what is delivered.
function composeDesignStories(model, inp, exporting, report, finish, view) {
  if (!host.text || typeof host.text.layoutRuns !== 'function') throw new Error('This engine cannot compose this text document.');
  var doc = JSON.parse(inp.textDocument);
  var boxes = Array.isArray(inp.boxes) ? inp.boxes : [];
  var used = new Map();
  var shared = JSON.stringify([doc.styles, (doc.fonts || []).map(function (font) { return [font.id, font.sha256, font.faceIndex]; })]);
  var byId = Object.create(null), composed = Object.create(null), textPreflight = { frames: [], issues: [] };
  boxes.forEach(function (box) {
    if (box && box.textStory) {
      if (byId[box.id]) throw new Error('Text frame ids must be unique.');
      if (box.text) throw new Error('Composed text also contains a legacy source.');
      byId[box.id] = box;
    }
  });
  if (!doc || !Array.isArray(doc.stories)) throw new Error('Invalid text document.');
  var run = ++storyLayoutRun, started = Date.now(), lastReport = 0, reports = 0;
  var wrap = textWrapContextFor(boxes);
  var plans = doc.stories.map(function (story, index) {
    var frames = story.frameIds.map(function (id) {
      var box = byId[id];
      if (!box || box.textStory !== story.id) throw new Error('The text story names a missing frame.');
      var settings = JSON.parse(box.textFrame);
      if (!settings || ['id','storyId','width','height'].some(function (key) { return Object.prototype.hasOwnProperty.call(settings, key); })) throw new Error('Text frame identity and size belong to the box.');
      return Object.assign({}, settings, { id: id, storyId: story.id, width: Number(box.w), height: Number(box.h), hidden: boolVal(box.hidden, false), locked: boolVal(box.locked, false) });
    });
    var sourceCopy = story.frameIds.length && story.frameIds.every(function (id) { var box = byId[id], value = box.vectorSource; try { return boolVal(box.hidden, false) && value && JSON.parse(value).sourceCopy === true; } catch (_) { return false; } });
    // Hidden editable backups retain their source without loading fonts to paint it.
    // An unplaced validation request still enforces the complete document schema.
    var layoutDoc = sourceCopy ? Object.assign({}, doc, { stories: doc.stories.map(function (item) { return item === story ? Object.assign({}, item, { frameIds: [] }) : item; }) }) : doc;
    return {
      index: index, frames: frames, sourceCopy: sourceCopy,
      key: JSON.stringify([story, frames, wrap, sourceCopy, storyLayoutEpoch]) + shared,
      request: { document: layoutDoc, storyId: story.id, frames: sourceCopy ? [] : frames, wrap: wrap, includeSvg: true },
    };
  });
  // Reading order: visible pages by the page rule frameGroupsFor uses (order, then x),
  // then hidden pages, then text outside any page, then hidden backups.
  var pages = [];
  boxes.forEach(function (box) { if (box && String(box.kind) === 'frame') pages.push({ id: String(box.id), hidden: isHiddenBox(box) ? 1 : 0, order: num(box.order, 0), x: num(box.x, 0) }); });
  pages.sort(function (a, b) { return (a.hidden - b.hidden) || (a.order - b.order) || (a.x - b.x); });
  var pageIndex = Object.create(null);
  pages.forEach(function (page, i) { pageIndex[page.id] = i; });
  function pageOf(plan) {
    if (plan.sourceCopy || !plan.frames.length) return pages.length + 1;
    var first = byId[plan.frames[0].id], at = first && first.frame != null ? pageIndex[String(first.frame)] : undefined;
    return at === undefined ? pages.length : at;
  }
  var order = plans.slice().sort(function (a, b) { return (pageOf(a) - pageOf(b)) || (a.index - b.index); });
  var layouts = new Array(plans.length);
  // What the stories finished so far draw, in the same shape the final pass builds.
  function composedSoFar() {
    var partial = Object.create(null);
    plans.forEach(function (plan) {
      var layout = layouts[plan.index];
      if (!layout) return;
      if (plan.sourceCopy) plan.frames.forEach(function (frame) { partial[frame.id] = { id: frame.id, width: frame.width, height: frame.height, svg: '' }; });
      layout.frames.forEach(function (frame) { partial[frame.id] = frame; });
    });
    return partial;
  }
  return order.reduce(function (pending, plan, position) {
    return pending.then(function () {
      return storyLayoutFor(plan.key, plan.request).then(function (layout) {
        layouts[plan.index] = layout;
        used.set(plan.key, layout);
        var next = order[position + 1];
        // A page boundary, with more still to come (the result itself follows the last).
        if (!report || exporting || !next || pageOf(next) === pageOf(plan)) return;
        var now = Date.now();
        if (now - started < STORY_PROGRESS_FIRST_MS || reports && now - lastReport < STORY_PROGRESS_EVERY_MS) return;
        reports++; lastReport = now;
        report(compute(model, composedSoFar(), undefined, undefined, view), reports === 1 ? { ready: true } : undefined);
      });
    });
  }, Promise.resolve()).then(function () {
    if (run === storyLayoutRun) storyLayoutMemo = used;
    plans.forEach(function (plan) {
      var layout = layouts[plan.index], frames = plan.frames, sourceCopy = plan.sourceCopy;
      if (sourceCopy) frames.forEach(function (frame) { composed[frame.id] = { id: frame.id, width: frame.width, height: frame.height, svg: '' }; });
      if (!sourceCopy) textPreflight.issues = textPreflight.issues.concat(layout.diagnostics.filter(function (notice) { return notice.severity === 'error'; }).map(function (notice) { return notice.message; }));
      layout.frames.forEach(function (frame) {
        if (!boolVal(byId[frame.id].hidden, false) && !sourceCopy) {
          var stamp = /data-text-layout="([a-f0-9]+)"/.exec(frame.svg || '');
          if (!stamp) throw new Error('The composed text layout has no export receipt.');
          textPreflight.frames.push({ id: frame.id, stamp: stamp[1] });
        }
      });
      if (exporting) {
        if (!sourceCopy) {
          var problems = layout.diagnostics.filter(function (notice) { return notice.severity === 'error' && !(inp.exportVisibleText === true && ['overset','story-unplaced','line-width'].indexOf(notice.code) >= 0); });
          if (problems.length) throw new Error('Text export needs attention: ' + problems.map(function (notice) { return notice.message; }).join(' ') + ' Review the story or choose Export visible text only.');
        }
        var nodes = exporting.node && exporting.node.querySelectorAll ? Array.from(exporting.node.querySelectorAll('[data-text-frame]')) : [];
        if (exporting.node && exporting.node.matches && exporting.node.matches('[data-text-frame]')) nodes.push(exporting.node);
        var scopeBoxes = exporting.node && exporting.node.querySelectorAll ? Array.from(exporting.node.querySelectorAll('[data-box-id]')) : [];
        if (exporting.node && exporting.node.matches && exporting.node.matches('[data-box-id]')) scopeBoxes.push(exporting.node);
        var scopePage = exporting.node && exporting.node.closest && exporting.node.closest('[data-frame-id]');
        var pageId = scopePage && scopePage.getAttribute('data-frame-id');
        layout.frames.forEach(function (frame) {
          var copies = nodes.filter(function (node) { return node.getAttribute('data-text-frame') === frame.id; });
          var inScope = scopeBoxes.some(function (node) { return node.getAttribute('data-box-id') === frame.id; }) || !scopeBoxes.length && (!pageId || String(byId[frame.id].frame || '') === pageId);
          if (!sourceCopy && !boolVal(byId[frame.id].hidden, false) && inScope && !copies.length) throw new Error('Text layout is still changing. Wait for the current text to appear, then export again.');
          var expected = /data-text-layout="([a-f0-9]+)"/.exec(frame.svg || '');
          copies.forEach(function (node) {
            if (!expected || node.getAttribute('data-text-layout') !== expected[1]) throw new Error('Text layout is still changing. Wait for the current text to appear, then export again.');
          });
        });
      }
      layout.frames.forEach(function (frame) { composed[frame.id] = frame; });
    });
    Object.keys(byId).forEach(function (id) { if (!composed[id]) throw new Error('A text frame has no owning story.'); });
    return Promise.resolve(finish ? finish(composed, textPreflight) : compute(model, composed, undefined, undefined, view)).then(function(output) {
      output.textPreflight = textPreflight;
      return output;
    });
  });
}

// Layout receipts bind the painted geometry to the current authored rules.
function designLayoutStamp(value) {
  var s = JSON.stringify(value), a = 2166136261, b = 2246822507;
  for (var i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619); b = Math.imul(b ^ s.charCodeAt(i), 3266489909); }
  return (a >>> 0).toString(16) + ':' + (b >>> 0).toString(16);
}
// Ownership changes only the render projection; source rows keep their own flags.
function hierarchyPaintIndices(boxes) {
  if (!boxes.some(function(box) { return box && box.kind === 'group'; })) return boxes.map(function(_box, n) { return n; });
  var groups = new Map(), members = new Map(), roots = [], result = [], seen = new Set();
  boxes.forEach(function(box, n) { if (box.kind === 'group') groups.set(String(box.id), n); });
  boxes.forEach(function(box, n) { var parent = String(box.group || ''); if (groups.has(parent)) { var list = members.get(parent) || []; list.push(n); members.set(parent, list); } else roots.push(n); });
  function stackPosition(n) { var children = members.get(String(boxes[n].id)); return boxes[n].kind === 'group' && children && children.length ? Math.min(n, Math.max.apply(null, children)) : n; }
  roots.sort(function(a,b) { return stackPosition(a)-stackPosition(b); });
  members.forEach(function(children) { children.sort(function(a,b) { return stackPosition(a)-stackPosition(b); }); });
  var pending = roots.slice().reverse();
  while (pending.length) {
    var n = pending.pop(); if (seen.has(n)) continue;
    seen.add(n); result.push(n);
    var children = members.get(String(boxes[n].id)) || [];
    for (var j = children.length - 1; j >= 0; j--) pending.push(children[j]);
  }
  return result;
}
var hierarchyMarkupCache = new WeakMap();
// Group wrappers share their frame's coordinate origin; child geometry stays global.
function hierarchyMarkupEntries(boxes, entries) {
  var byId = hierarchyMarkupCache.get(boxes);
  if (!byId) {
    byId = new Map();
    boxes.forEach(function(box) { if (box && box.id) byId.set(String(box.id), box); });
    hierarchyMarkupCache.set(boxes, byId);
  }
  var prior = [], painted = [];
  entries.forEach(function(entry) {
    var box = boxes[entry.flatIndex], chain = [], current = box, depth = 0;
    if (!box || box.kind === 'group' || box.kind === 'frame' || isHiddenBox(box)) { painted.push(entry); return; }
    while (current && depth++ < 65) {
      var group = byId.get(String(current.group || ''));
      var owner = group && group.kind === 'group' ? group : byId.get(String(current.layoutOwner || current.frame || ''));
      if (!owner || owner.kind === 'frame') break;
      if (owner.kind === 'group') chain.unshift(owner);
      current = owner;
    }
    var common = 0;
    while (common < prior.length && common < chain.length && prior[common].id === chain[common].id) common++;
    var before = '</div>'.repeat(prior.length - common);
    for (var n = common; n < chain.length; n++) {
      var g = chain[n], op = clamp(num(g.opacity, 100), 0, 100) / 100;
      var blend = Object.prototype.hasOwnProperty.call(BLENDS, String(g.blend)) ? String(g.blend) : '';
      var css = 'position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;';
      if (op !== 1 || blend) css += 'isolation:isolate;';
      if (op !== 1) css += 'opacity:' + op + ';';
      if (blend) css += 'mix-blend-mode:' + blend + ';';
      before += '<div data-design-group="' + esc(String(g.id)) + '" data-box-id="' + esc(String(g.id)) + '" style="' + css + '">';
    }
    painted.push(Object.assign({}, entry, { groupBefore: before, groupAfter: '' }));
    prior = chain;
  });
  if (painted.length) painted[painted.length - 1].groupAfter = '</div>'.repeat(prior.length);
  return painted;
}
function hierarchyProjection(boxes, pages, view) {
  if (!boxes.some(function(b) { return b && (b.kind === 'group' || b.pageId); }) && (!pages || !pages.length)) return boxes;
  if (boxes.length > 20000 || pages && pages.length > 256) throw new Error('A document supports up to 20,000 layers and 256 pages.');
  var byId = new Map(), pageIds = new Set(), first = pages && pages.length ? String(pages[0].id) : 'page-1';
  (pages || []).forEach(function(page) {
    var id = String(page && page.id || '');
    if (!id || id.length > 160 || pageIds.has(id)) throw new Error('Pages require unique permanent IDs.');
    pageIds.add(id);
  });
  if (!pageIds.size) pageIds.add(first);
  var active = view && view.pageId != null ? String(view.pageId) : '';
  if (active && !pageIds.has(active)) active = first;
  boxes.forEach(function(b) {
    if (!b || !b.id || byId.has(String(b.id))) throw new Error('Layers require unique permanent IDs.');
    byId.set(String(b.id), b);
  });
  return boxes.map(function(b) {
    var row = Object.assign({}, b), seen = new Set(), current = b, page = '', frame = '';
    while (current) {
      var id = String(current.id);
      if (seen.has(id) || seen.size > 64) throw new Error('Layer ownership contains a cycle or exceeds 64 ancestors.');
      seen.add(id);
      if (boolVal(current.hidden, false)) row.hidden = true;
      if (boolVal(current.locked, false)) row.locked = true;
      if (current.kind === 'group' && (current.clip || current.shadow && current.shadow !== 'none' || num(current.blur, 0) > 0 || num(current.bgBlur, 0) > 0)) throw new Error('Group masks, shadows and blur require a composited image. Import an SVG copy to retain that appearance.');
      if (current.kind === 'frame' && current !== b && !frame) frame = id;
      var declared = String(current.pageId || '');
      if (declared) {
        if (!pageIds.has(declared) || page && page !== declared) throw new Error('A layer and its ancestors must belong to one existing page.');
        page = declared;
      }
      var group = byId.get(String(current.group || ''));
      var owner = group && group.kind === 'group' ? group.id : current.layoutOwner || current.frame;
      current = owner ? byId.get(String(owner)) : null;
      if (owner && !current) throw new Error('The owning layer is missing.');
    }
    row.pageId = page || first;
    if (frame) row.frame = frame;
    if (active && row.pageId !== active) row.__offPage = true;
    return row;
  });
}
function needsLayoutEvaluation(rows) {
  return rows.some(function(b) { return b && (b.layout === 'flex' || b.layout === 'grid' || b.kind === 'group' && (b.layoutW === 'hug' || b.layoutH === 'hug')); });
}
function compute(model, composed, report, exporting, view) {
  var inp = inputsFrom(model);
  var source = Array.isArray(inp.boxes) ? inp.boxes : [];
  if (!needsLayoutEvaluation(source)) {
    var clear = function(out) { out.layoutBoxesJson = ''; out.layoutSourceJson = ''; out.layoutGridsJson = ''; out.layoutReceipt = ''; return out; };
    var staticResult = computePlaced(model, composed, report, view);
    return staticResult && typeof staticResult.then === 'function' ? staticResult.then(clear) : clear(staticResult);
  }
  if (!host.layout) throw new Error('This design needs the layout capability. Update the engine before editing or exporting.');
  var tracks = inp.layoutTracks || [];
  function evaluate(frames) {
    var measured = frames ? source.map(function(b) {
      var f = frames[b.id];
      return f ? Object.assign({}, b, b.layoutW === 'hug' ? {w:f.width} : {}, b.layoutH === 'hug' ? {h:f.height} : {}) : b;
    }) : source;
    return host.layout.evaluate({boxes:measured, tracks:tracks}).then(function(result) {
      if (result.findings.length) throw new Error(result.findings.map(function(f) { return f.message; }).join('\n'));
      return result;
    });
  }
  function geometry(result) { return JSON.stringify(result.boxes.map(function(b) { return [b.id,b.x,b.y,b.w,b.h,b.rot]; })); }
  function placed(result) { return model.map(function(i) { return i.id === 'boxes' ? Object.assign({}, i, {value:result.boxes}) : i; }); }
  function paint(result, frames, preflight) {
    var out = computePlaced(placed(result), frames, undefined, view);
    delete out.boxes;
    out.layoutBoxesJson = safeJson(result.boxes);
    out.layoutSourceJson = safeJson(source);
    out.layoutGridsJson = safeJson(result.grids || []);
    if (out.penpotDocJson) {
      var penpot = JSON.parse(out.penpotDocJson), sourceById = Object.create(null);
      source.forEach(function(b) { sourceById[b.id] = b; });
      penpot.boxes = penpot.boxes.map(function(b) { return Object.assign({}, sourceById[b.id], {x:b.x,y:b.y,w:b.w,h:b.h,rot:b.rot}); });
      out.penpotDocJson = safeJson(penpot);
    }
    out.layoutReceipt = designLayoutStamp([source,tracks,result.boxes,preflight && preflight.frames]);
    if (exporting) {
      var node = exporting.node, roots = node && node.querySelectorAll ? Array.from(node.querySelectorAll('[data-layout-receipt]')) : [];
      if (node && node.matches && node.matches('[data-layout-receipt]')) roots.push(node);
      if (!roots.length && node && node.closest) { var root = node.closest('[data-layout-receipt]'); if (root) roots.push(root); }
      if (!roots.length || roots.some(function(root) { return root.getAttribute('data-layout-receipt') !== out.layoutReceipt; })) throw new Error('Layout is still changing. Wait for the current layout to appear, then export again.');
      if (exporting.opts.sourceDocument) exporting.opts.sourceDocument.values.boxes = result.boxes;
    }
    return out;
  }
  function settle(result, pass) {
    if (!inp.textDocument) return paint(result, composed);
    var placedModel = placed(result);
    return composeDesignStories(placedModel, inputsFrom(placedModel), undefined, undefined, function(frames, preflight) {
      return evaluate(frames).then(function(next) {
        if (geometry(result) !== geometry(next)) {
          if (pass >= 7) throw new Error('Text and layout did not settle within eight passes. Review the sizing rules.');
          return settle(next, pass + 1);
        }
        if (exporting) return composeDesignStories(placedModel, inputsFrom(placedModel), exporting, undefined, function(checkedFrames, checkedPreflight) { return paint(result, checkedFrames, checkedPreflight); }, view);
        return paint(result, frames, preflight);
      });
    }, view);
  }
  return evaluate(composed).then(function(result) { return settle(result, 0); });
}
// Detached document exports give loose editor pages their own PDF/PPTX surface.
function exportPageProjection(boxes, pages, inp, view) {
  if (!pages || !pages.length || view && view.pageId != null) return boxes;
  var frames = new Set(), ids = new Set(), sizes = new Map(), owners = new Map(), added = [];
  boxes.forEach(function(box) {
    ids.add(String(box.id));
    var pageId = String(box.pageId), size = sizes.get(pageId) || [num(view && view.width, num(inp.width, 1080)), num(view && view.height, num(inp.height, 1080))];
    size[0] = Math.max(size[0], num(box.x, 0) + num(box.w, 0)); size[1] = Math.max(size[1], num(box.y, 0) + num(box.h, 0)); sizes.set(pageId, size);
    if (box.kind === 'frame') frames.add(pageId);
  });
  pages.forEach(function(page, order) {
    var pageId = String(page.id);
    if (frames.has(pageId)) return;
    var id = '__page-export:' + pageId;
    while (ids.has(id)) id += '_';
    ids.add(id); owners.set(pageId, id);
    var size = sizes.get(pageId) || [num(view && view.width, num(inp.width, 1080)), num(view && view.height, num(inp.height, 1080))];
    added.push({ id: id, kind: 'frame', pageId: pageId, name: page.name, x: 0, y: 0, w: size[0], h: size[1], order: order, bg: inp.transparentBg === true ? 'transparent' : inp.background, clipChildren: true });
  });
  return boxes.map(function(box) { var frame = owners.get(String(box.pageId)); return frame ? Object.assign({}, box, { frame: frame }) : box; }).concat(added);
}
function computePlaced(model, composed, report, view) {
  var inp = inputsFrom(model);
  if (inp.textDocument && !composed) return composeDesignStories(model, inp, undefined, report, undefined, view);
  if (!inp.textDocument && Array.isArray(inp.boxes) && inp.boxes.some(function (box) { return box && box.textStory; })) throw new Error('This design is missing its text document.');
  var authoredBoxes = Array.isArray(inp.boxes) ? inp.boxes : [];
  var boxes = hierarchyProjection(authoredBoxes, inp.pages, view);
  var resizedText = false;
  if (composed) boxes = boxes.map(function (box) {
    var frame = box && composed[box.id];
    if (!frame || box.w === frame.width && box.h === frame.height) return box;
    resizedText = true;
    return Object.assign({}, box, { w: frame.width, h: frame.height });
  });
  // plan 96 P4 - any plan-90 `connectors` edge becomes a bound path box before anything
  // else reads `boxes`, so every surface below (the per-box arrays, the frame groups, the
  // deck model, the committed line layer) sees ONE model with no edges in it.
  var transparent = inp.transparentBg === true;
  var byId = {};
  boxes.forEach(function (b) { if (b && b.id != null && b.id !== '') byId[String(b.id)] = b; });
  // An audio box or a camera marker renders NOTHING visible: no fill (boxCss), no media
  // (mediaHtmlFor emits a display:none marker), no text, and - the part that is easy to
  // miss - no shadow, no clip and no blur either. `shadow`/`blur` are plain sidebar fields
  // with no showFor restriction, so a bare box can carry one, and box-shadow/drop-shadow/
  // blur paint OUTSIDE the (transparent) box: without this they would print a stray
  // rectangle of colour exactly where the music bed or the camera sits, which is the one
  // thing this contract promises never happens.
  var NO_SHADOW = { box: '', text: '', filterFn: '' };
  var shadows = boxes.map(function (b) { return isBareBox(b) ? NO_SHADOW : shadowCss(b || {}); });
  var boxStyle = boxes.map(function (b, i) {
    var bare = isBareBox(b);
    var fx = [];
    var bl = bare ? '' : blurCss(b || {});
    if (bl) fx.push(bl);
    if (shadows[i].filterFn) fx.push(shadows[i].filterFn);
    var composedSize = composed && composed[b.id] ? 'width:' + composed[b.id].width + 'px;height:' + composed[b.id].height + 'px;' + (b.textFrame && JSON.parse(b.textFrame).mode === 'path' ? 'overflow:visible;' : '') : '';
    return boxCss(b || {}, bare ? '' : gradCssFor(b || {})) + composedSize + (bare ? '' : clipCss(b || {}, byId)) + shadows[i].box +
      (fx.length ? 'filter:' + fx.join(' ') + ';' : '');
  });
  var textStyle = boxes.map(function (b, i) {
    if (composed && composed[b.id]) return 'position:absolute;inset:0;display:block;padding:0;line-height:0;overflow:visible;';
    var tgrad = isBareBox(b) ? '' : textGradCssFor(b || {});
    var shade = tgrad && shadows[i].textDrop ? 'filter:' + shadows[i].textDrop + ';' : shadows[i].text;
    // With an under-copy the shadow follows the outlined letters, so the copy carries the shadow.
    if (!isBareBox(b) && textUnderOf(b || {}, tgrad)) shade = '';
    return textCss(b || {}) + (isBareBox(b) ? '' : textPaintCss(b || {}, tgrad)) + shade;
  });
  var textHtml = boxes.map(function (b) { return composed && composed[b.id] ? composed[b.id].svg : isBareBox(b) ? '' : textHtmlFor(b); });
  // The under-copy of gradient words rides with the media, which the template writes
  // before the text block: so the copy is painted first and the filled words over the copy.
  var chartsMap = parseChartsInput(inp.charts);
  var mediaHtml = boxes.map(function (b, i) {
    var under = isBareBox(b) || (composed && composed[b.id]) ? '' : textUnderHtml(b || {}, textGradCssFor(b || {}), shadows[i].textDrop || '');
    return mediaHtmlFor(b || {}, chartsMap) + under;
  });
  var pathHtml = boxes.map(function (b) { return pathHtmlFor(b || {}); });
  // Which boxes opted into shrink-to-fit ("1" marks a fit root for the template's fit
  // pass; "" is ignored). Off by default so grow-to-fit (the editor's box-grows-to-text
  // behaviour) stays the norm; a box turns this on to instead shrink the text to a fixed box.
  var boxFit = boxes.map(function (b) { return composed && composed[b.id] ? '' : boolVal(b && b.fitText, false) ? '1' : ''; });
  // Per-box CSS class names (plan 112 M4, the slides.com "per-block class" affordance):
  // the author's own hook for Custom CSS, so a rule can say `.callout { … }` instead of
  // addressing a ULID. Emitted as EXTRA class tokens on .lolly-box, so it styles the
  // editor, every export and presentation alike - one document, one truth.
  var boxCls = boxes.map(function (b) { return classTokens(b && b.cls); });
  // The two layer flags (plan 179 M4), index-aligned with the arrays above.
  //   boxHide - '1' for a hidden row. The template's single-artboard branch iterates the
  //     RAW boxes input (it needs @index for data-canvas-input), so the skip has to be
  //     expressible there; every other surface below filters in this file instead.
  //   lockAttrs - the editor-only ' data-locked="1"' stamp. It changes no pixel: the
  //     canvas overlay reads it to refuse a hit-test, and nothing else reads it at all.
  var boxHide = boxes.map(function (b) { return isHiddenBox(b) || b.kind === 'group' ? '1' : ''; });
  var lockAttrs = boxes.map(function (b) { return isLockedBox(b) ? ' data-locked="1"' : ''; });
  // Time model (phase 1 - inert data; nothing reads these attributes yet, the
  // phase-2 panel does). timeAttrs is index-aligned with boxStyle/boxFit/etc.
  var seqSpans = ignoredSeqSpans(boxes);
  // A hidden row carries NO timeline attributes: it is not on the stage, so it must not
  // gate the clock, hold a lane open or lengthen the sequence.
  var timeAttrs = boxes.map(function (b) { return isHiddenBox(b) ? '' : timeAttrsFor(b || {}, seqSpans); });
  var seqMs = seqDurationMs(boxes.filter(function (b) { return !isHiddenBox(b); }));
  var projectFps = [24, 25, 30, 50, 60].indexOf(Number(inp.projectFps)) >= 0 ? Number(inp.projectFps) : 30;
  var seqAttrs = [seqMs > 0 ? ' data-sequence data-seq-ms="' + seqMs + '" data-seq-fps="' + projectFps + '" data-seq-marks="' + esc(String(inp.sequenceMarks || '')) + '"' : ''];
  // Auto-advance is EXPLICIT (plan 179 T3). A frame's `dur` also stamps data-frame-dur, and
  // "Place in order" writes `dur` on every frame to lay them out on the timeline - which
  // silently turned a click-advanced deck into a 3-second kiosk. The dwell attribute keeps
  // its meaning ("how long this slide lasts"); whether the PRESENTER acts on it is this
  // one document-level flag, stamped on the render root so a presenter clone carries it.
  // Off by default, so an unset document emits nothing and every existing link presents
  // click-advanced.
  // boolVal, not bare truthiness: a URL carries `autoAdvance=1` / `=false` as a STRING, and
  // the string 'false' is truthy in JS - the trap every other boolean field in this file
  // reads through the same helper to avoid.
  var rootAttrs = boolVal(inp.autoAdvance, false) ? ' data-auto-advance="1"' : '';
  // The other two DOCUMENT-level presenter settings (plans/180 T9 and section 4). Both are
  // read off this same root by present-mode, so a setting that never reaches the markup is
  // a setting the podium cannot honour - which is what "Show captions when presenting" was
  // before it was stamped here. Neither changes the picture; they tell the presenter what
  // the author asked for.
  //
  // Each is emitted only when it says something the presenter does not already assume:
  // captions when they are turned ON, the tail when it differs from the 600 ms the manifest
  // defaults to and present-mode falls back to. So a document that leaves them alone renders
  // exactly the bytes it rendered before they existed.
  if (boolVal(inp.showCaptionsWhenPresenting, false)) rootAttrs += ' data-present-captions="1"';
  var tailMs = Math.round(clamp(num(inp.narrationTailMs, NARRATION_TAIL_DEFAULT_MS), 0, 5000));
  if (tailMs !== NARRATION_TAIL_DEFAULT_MS) rootAttrs += ' data-narration-tail="' + tailMs + '"';
  // The deck's Slide transition (plans/184 R2), for the video compositor. The presenter
  // reads it off the model, but an export reads only the markup, and a sequenced deck's
  // mp4 cut where the podium faded. Emitted only when it differs from the manifest default
  // ('slide', the presenter's own fallback), so a document that left it alone renders the
  // bytes it rendered before. Whitelisted like data-frame-transition; 'custom' is a
  // frame's word, not the deck's.
  var deckTr = String(inp.transition == null ? '' : inp.transition);
  if (FRAME_TRANSITION_RE.test(deckTr) && deckTr !== 'custom' && deckTr !== 'slide') rootAttrs += ' data-deck-transition="' + deckTr + '"';
  // Hand-authored frames (plan 93 F1a-part-2). undefined when no kind:'frame' box
  // exists → {{#if frameGroups}} false → the template's {{else}} renders today's single
  // artboard byte-identically. Reuses the index-aligned per-box arrays above.
  var frameArrays = {
    boxStyle: boxStyle, textStyle: textStyle, textHtml: textHtml,
    mediaHtml: mediaHtml, pathHtml: pathHtml, boxFit: boxFit, timeAttrs: timeAttrs,
    boxCls: boxCls, lockAttrs: lockAttrs,
  };
  // NULL, never undefined, when there are no frames: mergePatch SKIPS undefined
  // keys (darkroom's videoLook cache leans on that), so an undefined here would
  // keep the PREVIOUS run's frameGroups alive - a doc that left frames mode (the
  // chooser swapping a framed blank canvas for the frameless Video template) kept
  // rendering its old empty artboard forever, and nothing drawn ever painted.
  // null is stored, and {{#if frameGroups}} reads it as absent.
  var pageBoxes = exportPageProjection(boxes, inp.pages, inp, view);
  var frameGroups = frameGroupsFor(pageBoxes, frameArrays) || null;
  if (frameGroups && inp.pages && inp.pages.length) {
    var pageOrder = new Map(inp.pages.map(function(page, n) { return [String(page.id), n]; }));
    var framePage = new Map(pageBoxes.filter(function(box) { return box.kind === 'frame'; }).map(function(box) { return [String(box.id), String(box.pageId)]; }));
    frameGroups.sort(function(a, b) { return (pageOrder.get(framePage.get(a.frameId)) || 0) - (pageOrder.get(framePage.get(b.frameId)) || 0); });
  }
  // Pasteboard only when frames exist: without a frame the single {{else}} artboard
  // renders every box already, so it stays null and no loose copy is emitted.
  var pasteboard = frameGroups ? pasteboardFor(pageBoxes, frameArrays) : null;
  // Native-pptx deck model (plan 95 route-a): emitted ONLY when frames exist, so a
  // no-frames design stays byte-identical and uses export-pptx's DOM-walk fallback.
  // `deckJson` collides with no input id (inputs: background/transparentBg/connectors/
  // boxes + box fields) so the runtime routes it to extras; the template reads
  // {{{deckJson}}} into <script data-pptx-deck>, exactly like deck-studio.
  // `frameGroups.length` rather than bare truthiness: frames every one of which is hidden
  // give an EMPTY page list, and a deck with no slides is no deck.
  var deckJson = (!composed && !boxes.some(function (box) { return box.pathPaint; }) && frameGroups && frameGroups.length) ? safeJson(deckModelFor(pageBoxes, byId, inp.transition, inp.pages)) : null;
  // Penpot document model (plan 178 section 3.2). The RAW boxes, not the deck: a .penpot
  // file carries paths, ellipses, rotation, gradients, blur and shadow, all of which the
  // deck lowering drops by design, so the export bridge lowers the boxes themselves
  // (engine boxesToPenpotDoc, the inverse of nodeToBox). Emitted with OR without frames,
  // unlike deckJson - a frameless artboard becomes one board the size of the canvas.
  // `penpotDocJson` collides with no input id (background/customCss/transition/boxes),
  // so the runtime routes it to extras and the template reads {{{penpotDocJson}}}.
  // Legacy snapshots keep their 4000-row cap. Page/group documents keep all bounded
  // rows; the native writer refuses its lower shape ceiling before building an archive. A bare box (audio bed,
  // camera marker) paints nothing and the writer skips it anyway, so it never reaches
  // the model - a still export must not carry a camera's text even inside a <script>.
  var penpotBoxes = [];
  var preserveLayout = !!(inp.pages && inp.pages.length) || authoredBoxes.some(function(b) { return b && (b.layout === 'flex' || b.layout === 'grid' || b.kind === 'group'); });
  var hierarchyLimit = inp.pages && inp.pages.length || authoredBoxes.some(function(box) { return box.kind === 'group'; }) ? 20000 : 4000;
  for (var pb = 0; pb < authoredBoxes.length && penpotBoxes.length < hierarchyLimit; pb++) {
    if (authoredBoxes[pb] && (!isBareBox(authoredBoxes[pb]) || authoredBoxes[pb].kind === 'group') && (!isHiddenBox(authoredBoxes[pb]) || preserveLayout)) penpotBoxes.push(authoredBoxes[pb]);
  }
  var penpotDocJson = composed || boxes.some(function (box) { return box.pathPaint; }) ? null : safeJson({
    background: transparent ? 'transparent' : safeColor(inp.background, '#ffffff'),
    boxes: penpotBoxes,
    layoutTracks: inp.layoutTracks || [],
    pages: inp.pages || [],
  });
  var out = {
    renderBoxes: hierarchyMarkupEntries(boxes, hierarchyPaintIndices(boxes).map(function(index) { return {id:boxes[index].id,flatIndex:index}; })),
    boxStyle: boxStyle,
    textStyle: textStyle,
    textHtml: textHtml,
    mediaHtml: mediaHtml,
    pathHtml: pathHtml,
    boxFit: boxFit,
    boxCls: boxCls,
    boxHide: boxHide,
    lockAttrs: lockAttrs,
    timeAttrs: timeAttrs,
    seqAttrs: seqAttrs,
    // Document-level attributes for the render ROOT (.lolly-frames in frames mode, the
    // single .artboard without frames) - today just the auto-advance flag. `rootAttrs`
    // collides with no input id, so the runtime routes it to extras.
    rootAttrs: rootAttrs,
    // Frames mode: the root .artboard is just the PASTEBOARD - each page paints its
    // own surface (fb.bg → --lolly-frame-surface), so a full-rect doc background here
    // would render a phantom page behind the artboards (plans/141). No-frames docs
    // keep the doc background on the root, byte-identical to before.
    bgStyle: [frameGroups ? 'transparent' : (transparent ? 'transparent' : safeColor(inp.background, '#ffffff'))],
    connectorSvg: lineLayerFor(boxes),
    // Is this document in FRAMES mode? `frameGroups` alone can no longer answer it: with
    // every frame hidden the page list is empty, and Handlebars reads an empty array as
    // absent - which would drop the document into the single-artboard branch and paint
    // every member box loose at its global coordinates. This flag is the branch, so the
    // canvas stays empty (plus its pasteboard) instead. '' / '1' rather than a boolean so
    // it reads the same way through the URL wire as every other emitted flag.
    frameMode: frameGroups ? '1' : '',
    frameGroups: frameGroups,
    pasteboard: pasteboard,
    deckJson: deckJson,
    penpotDocJson: penpotDocJson,
    userCss: buildUserCss(inp.customCss),
  };
  // The migration's INPUT patch (plan 96 P4). `boxes` and `connectors` are declared input
  // ids, so the runtime WRITES them rather than treating them as extras - which is what
  // makes this a one-time conversion: the next compute() sees no edges and adds neither
  // key. The keys are ASSIGNED, never set to undefined: the runtime's patch merge keys off
  // key PRESENCE, so `{ boxes: undefined }` does not mean "no opinion", it blanks the
  // input - and a hook that blanks `boxes` on every render empties the whole document.
  if (resizedText) out.boxes = authoredBoxes.map(function(box, i) { return composed && composed[box.id] ? Object.assign({}, box, {w:boxes[i].w,h:boxes[i].h}) : box; });
  return out;
}
