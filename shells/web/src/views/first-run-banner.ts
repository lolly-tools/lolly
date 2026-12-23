// SPDX-License-Identifier: MPL-2.0
/**
 * The gallery's one non-modal first-run slot: the privacy notice, for a person whose
 * visit has no greeting to carry it (components/welcome-hero.ts).
 *
 * While an admin is viewing the app as a partner (org/view-as.ts) there is no slot.
 * The notice belongs to this browser's own person: answering it would record a
 * dismissal on the partner's behalf.
 */
import { viewingAs } from '../org/view-as.ts';
import { privacyNoticeMarkup } from './privacy-notice.ts';

/** The banner markup for this visit, or '' when nothing takes the slot. */
export function firstRunBannerMarkup(): string {
  if (viewingAs()) return '';
  return privacyNoticeMarkup();
}
