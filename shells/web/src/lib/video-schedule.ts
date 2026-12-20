// SPDX-License-Identifier: MPL-2.0
import { t } from '../i18n.ts';
import { escapeHtml } from './html.ts';
import { resourceJobs, type Schedule } from './jobs.ts';

export function videoScheduleHtml(): string {
  const current = resourceJobs().find(j => j.heavy && j.status === 'running');
  const notice = escapeHtml(t('Keep this tab open until the video appears in Assets.'));
  if (!current) return `<p>${notice}</p>`;
  return `<p>${notice} ${escapeHtml(t('Running'))} · ${escapeHtml(current.title)}</p>
    <select class="field-select" data-video-schedule aria-label="${escapeHtml(t('Render order'))}">
      <option value="add_to_queue">${escapeHtml(t('Add to queue'))}</option>
      <option value="queue_next">${escapeHtml(t('Queue next'))}</option>
    </select>`;
}

export function videoSchedule(root: HTMLElement): Schedule {
  const select = root.querySelector<HTMLSelectElement>('[data-video-schedule]');
  return select ? select.value === 'queue_next' ? 'queue_next' : 'add_to_queue' : 'render_now';
}
