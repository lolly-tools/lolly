// SPDX-License-Identifier: MPL-2.0
/** Navigation hints only. Work checks the current grant and resource on every request. */
export interface ConsoleAccess {
  views?: Record<string, boolean>;
  actions?: string[];
}

type Entry = { href: string; label: string };
const tasks = [
  ['approvals', 'Approvals', 'approval.act'],
  ['design', 'Design system', 'brand.edit', 'brand.switch'],
  ['brand-pages', 'Brand pages', 'brand.page.publish'],
  ['catalog', 'Catalogue', 'catalog.edit', 'catalog.publish', 'catalog.hold', 'catalog.collection.manage'],
  ['support', 'Support', 'user.invite', 'message.send'],
  ['programmes', 'Programmes', 'programme.manage', 'programme.contain'],
  ['grants', 'Permissions', 'grant.edit'],
  ['audit', 'Audit log', 'audit.export'],
  ['tools', 'Tools', 'policy.edit'],
] as const;

/** Fixed local routes. A readable view alone, such as Approvals, is not a decision grant. */
export function consoleEntry(role: string | undefined, access?: ConsoleAccess, designOnly = false): Entry | null {
  const admin = role === 'admin' || role === 'owner';
  if (admin && (!designOnly || access === undefined)) return { href: '/admin', label: 'Admin' };
  if (!access?.views || !Array.isArray(access.actions)) return null;
  const allowed = new Set(access.actions);
  const matches = tasks.filter(([view, , ...actions]) => (!designOnly || view === 'design')
    && access.views?.[view] === true && actions.some(action => allowed.has(action)));
  if (matches.length > 1) return { href: '/admin#/home', label: 'Instance console' };
  const task = matches[0];
  return task ? { href: '/admin#/' + task[0], label: task[1] } : null;
}
