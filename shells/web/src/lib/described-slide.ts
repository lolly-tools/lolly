// SPDX-License-Identifier: MPL-2.0
/**
 * A slide described in words (plan 442), for the New slide chooser.
 *
 * The engine's plain rules read the words first, at once and with no model. What they
 * leave goes to a model the operating system or browser already has, when there is one:
 * nothing is downloaded, the AI policy decides first, and the answer passes the same
 * gate, which refuses any figure or address the person did not type. Its layouts carry
 * an "AI" caption, and nothing is on the canvas until one is picked.
 */
import type { SlideMasterV1 } from '@lolly-tools/core';
import {
  LAYOUT_BRIEF_MAX, LAYOUT_BRIEF_SCHEMA, layoutBriefPrompt, layoutsForBrief, readBriefAnswer, readBriefWords,
  type LayoutBrief,
} from '../../../../engine/src/layout-brief.ts';
import { t } from '../i18n.ts';
import { tryOsFastRouteIntent } from './os-ai-fastpath.ts';
import type { DescribedLayouts } from './slide-structures-ui.ts';

/** Fewer words than this are a layout's name, typed so far. */
const MIN_WORDS = 3;
/** A model is asked once the typing stops. */
const ASK_AFTER_MS = 700;

let latest = '';
/** The model's answer to the last words asked about, so the slide made is the one offered. */
let asked: { words: string; brief: Promise<LayoutBrief | null> } | null = null;

function askModel(words: string): Promise<LayoutBrief | null> {
  if (asked?.words === words) return asked.brief;
  const brief = tryOsFastRouteIntent(layoutBriefPrompt(words), LAYOUT_BRIEF_SCHEMA)
    .then((raw) => readBriefAnswer(raw, words)).catch(() => null);
  asked = { words, brief };
  return brief;
}

/** What the words say, by rule or from the answer already given for them. */
export async function readDescription(words: string): Promise<LayoutBrief | null> {
  return readBriefWords(words) ?? (asked?.words === words ? asked.brief : null);
}

export function describedLayouts(words: string, master: SlideMasterV1): DescribedLayouts | Promise<DescribedLayouts | null> | null {
  latest = words;
  if (words.length > LAYOUT_BRIEF_MAX || words.split(/\s+/).length < MIN_WORDS) return null;
  const read = readBriefWords(words);
  if (read) return { ids: layoutsForBrief(read, master) };
  return new Promise((done) => setTimeout(() => {
    if (latest !== words) { done(null); return; }
    void askModel(words).then((brief) => done(brief && { ids: layoutsForBrief(brief, master), caption: t('AI') }));
  }, ASK_AFTER_MS));
}
