// SPDX-License-Identifier: MPL-2.0
/** File kinds shared by the asset picker and library upload surfaces. */
export const UPLOAD_ACCEPT =
  '.mogrt,.mxf,.otf,.ttf,.woff,.woff2,.glb,.gltf,.stl,.obj,.3mf,model/3mf,application/vnd.ms-package.3dmanufacturing-3dmodel+xml,model/gltf-binary,model/gltf+json,.hdr,.exr,image/vnd.radiance,image/x-exr,image/svg+xml,image/png,image/tiff,.tif,.tiff,.dng,.cr2,.cr3,.nef,.nrw,.arw,.srf,.sr2,.pef,.orf,.rw2,.raf,image/x-adobe-dng,image/apng,image/jpeg,image/webp,image/gif,image/avif,image/jxl,.jxl,image/heic,image/heif,image/bmp,.bmp,image/x-icon,image/vnd.microsoft.icon,.ico,.cur,.svgz,video/mp4,video/webm,video/x-matroska,.mp4,.webm,.mov,.mkv,audio/*,.mp3,.wav,.ogg,.oga,.opus,.m4a,.aac,.flac,.mid,.midi,.mod,.xm,.it,.s3m,.stm,.mtm,application/json,.json,.lottie,application/pdf,.pdf,application/illustrator,.ai,application/vnd.openxmlformats-officedocument.presentationml.presentation,.pptx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx,.xlsx,.csv,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/*,.txt,.md,.markdown,.text,.js,.jsx,.mjs,.cjs,.ts,.tsx,.py,.rb,.go,.rs,.java,.c,.h,.hpp,.cc,.cpp,.cs,.swift,.kt,.kts,.php,.pl,.lua,.sql,.scala,.sh,.bash,.zsh,.fish,.yaml,.yml,.toml,.ini,.cfg,.conf,.css,.scss,.less,.html,.htm,.xml,.vue,.svelte,.astro,.log,.jsonl,.ndjson';

/** Assets and Projects can also unpack folders of files. */
export const LIBRARY_UPLOAD_ACCEPT = `${UPLOAD_ACCEPT},.zip,.tar,.tgz,.gz`;

/** PDF-compatible Illustrator files use the PDF importer. */
export const isPdfUpload = (file: File): boolean =>
  /\.(pdf|ai)$/i.test(file.name) || /^application\/(pdf|illustrator)$/i.test(file.type);

/** A Photoshop document (.psd or .psb), which Rebrand reads as one slide (plans/289 D2). */
export const isPsdUpload = (file: File): boolean =>
  /\.(psd|psb)$/i.test(file.name) || /^image\/(vnd\.adobe\.photoshop|x-photoshop)$/i.test(file.type);

export const isPptxUpload = (file: File): boolean =>
  /\.pptx$/i.test(file.name) ||
  file.type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

export const isDocxUpload = (file: File): boolean =>
  /\.docx$/i.test(file.name) ||
  file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export const isSpreadsheetUpload = (file: File): boolean =>
  /\.(xlsx|csv|tsv)$/i.test(file.name) ||
  /^(?:text\/(?:csv|tab-separated-values)|application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet)$/i.test(file.type);
