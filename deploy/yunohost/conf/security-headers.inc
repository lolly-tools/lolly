# Security headers for every Lolly response, as `more_set_headers` lines: a
# YunoHost domain sets its own baseline (HSTS, X-Frame-Options, a permissive
# Content-Security-Policy, Referrer-Policy same-origin) at server level with the
# same module, and its directives run first. For a header both set, the later
# one - this file's - wins, so Lolly's policy replaces the permissive defaults
# while the baseline headers Lolly does not set (HSTS, X-Frame-Options) stay.
# Verified against nginx 1.22 + headers-more on Debian 12 (YunoHost 12).
#
# With no extra storage origins, the set is byte-identical to the hosted
# deployment. tests/yunohost-package.test.ts checks the rendered default against
# vercel.json. The saved csp_extra_connect_src setting extends only connect-src.
#
# Every nginx location that sets a header of its own includes this file again.
# That is not strictly required with this module (unlike nginx's own header
# directive, whose inherited entries vanish in such a location), but it keeps
# the policy next to every Cache-Control and costs nothing.
#
# The CSP is not strict on purpose: tool hooks run through `new Function`
# (engine/src/runtime.ts) so script-src carries 'unsafe-eval'. The directive doing
# connect-src restricts browser requests to listed origins. Provider account access
# still depends on provider permissions and deployment policy.
# script-src also carries blob: for the Rondocode utility's editor, whose audio
# engine is an AudioWorklet module made from a blob: URL in an opaque-origin frame
# (worklets follow script-src, not worker-src).
# The two Google Fonts hosts serve the opt-in brand-editor font picker and
# lolli.li serves the on-device ML models; an instance that wants neither can
# drop those hosts and the features fail closed. An install that keeps its models
# on this server (models_source = local) leaves that host out, so the policy
# no longer admits lolli.li at all.
more_set_headers "Content-Security-Policy: default-src 'self'; script-src 'self' blob: 'unsafe-eval' 'wasm-unsafe-eval' 'unsafe-inline'; style-src 'self' blob: 'unsafe-inline'; connect-src 'self' blob: data: https://lolly.ing wss://lolly.ing__LOLLY_CSP_MODELS_HOST__ https://www.googleapis.com https://fonts.googleapis.com https://fonts.gstatic.com https://api.somafm.com https://registry.color.org https://www.color.org https://geocoding-api.open-meteo.com https://api.dropboxapi.com https://content.dropboxapi.com https://login.microsoftonline.com https://graph.microsoft.com https://api.onedrive.com https://sheets.googleapis.com https://api.airtable.com__LOLLY_CSP_EXTRA_CONNECT_SRC__; img-src 'self' data: blob:; media-src 'self' blob: data: https://*.somafm.com; font-src 'self' data: blob:; worker-src 'self' blob:; child-src 'self' blob:; frame-src 'self' blob: https://www.youtube-nocookie.com https://player.vimeo.com https://www.loom.com https://www.google.com https://www.figma.com https://wikipedia.org https://*.wikipedia.org https://commons.wikimedia.org https://upload.wikimedia.org https://www.wikidata.org https://www.mediawiki.org https://www.openstreetmap.org; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
more_set_headers "Referrer-Policy: no-referrer";
more_set_headers "X-Content-Type-Options: nosniff";
more_set_headers "Cross-Origin-Opener-Policy: same-origin";
more_set_headers "Cross-Origin-Embedder-Policy: credentialless";
more_set_headers "Permissions-Policy: camera=(self), microphone=(self), display-capture=(self), geolocation=()";
