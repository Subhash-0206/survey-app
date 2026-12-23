export const STATUS_COLOR = { DRAFT: 'default', PUBLISHED: 'success', CLOSED: 'warning', ARCHIVED: 'secondary' };

export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

export const formatDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export function formatDuration(seconds) {
  if (seconds == null) return '—';
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** ISO instant -> value for <input type="datetime-local"> in the user's timezone. */
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Value from <input type="datetime-local"> -> ISO instant (or null). */
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);

export const publicUrl = (slug) => `${window.location.origin}/s/${slug}`;

export const CHART_COLORS = ['#3f51b5', '#00897b', '#f9a825', '#e53935', '#8e24aa', '#039be5', '#6d4c41', '#7cb342'];
