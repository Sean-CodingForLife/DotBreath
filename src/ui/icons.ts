const wrap = (content: string, viewBox = '0 0 24 24') =>
  `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${content}</svg>`

export const icons = {
  play: wrap('<path d="M8 5.2v13.6L19 12 8 5.2Z" fill="currentColor" stroke="none"/>'),
  pause: wrap(
    '<path d="M8 5.5v13" stroke-width="3"/><path d="M16 5.5v13" stroke-width="3"/>',
  ),
  restart: wrap(
    '<path d="M4.5 10.2A8 8 0 1 1 5 16.2"/><path d="M4.2 5.6v4.8h4.8"/>',
  ),
  stepBack: wrap(
    '<path d="M19 5.5v13L10 12l9-6.5Z" fill="currentColor" stroke="none"/><path d="M6 5.5v13" stroke-width="2"/>',
  ),
  stepForward: wrap(
    '<path d="M5 5.5v13L14 12 5 5.5Z" fill="currentColor" stroke="none"/><path d="M18 5.5v13" stroke-width="2"/>',
  ),
  undo: wrap('<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>'),
  redo: wrap('<path d="m15 7 5 5-5 5"/><path d="M20 12H10a6 6 0 0 0-6 6"/>'),
  shuffle: wrap(
    '<path d="M3.5 7h3c4.5 0 5.5 10 10 10h4"/><path d="m17.5 14 3 3-3 3"/><path d="M3.5 17h3c1.2 0 2.1-.7 2.9-1.6"/><path d="M14 8.5c.8-.9 1.6-1.5 2.5-1.5h4"/><path d="m17.5 4 3 3-3 3"/>',
  ),
  share: wrap(
    '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.8 7.4-4.3M8.3 13.2l7.4 4.3"/>',
  ),
  download: wrap('<path d="M12 3v12"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 20h14"/>'),
  chevron: wrap('<path d="m8 10 4 4 4-4"/>'),
  close: wrap('<path d="m6 6 12 12M18 6 6 18"/>'),
  save: wrap(
    '<path d="M5 4.5h11.5L20 8v11.5H5z"/><path d="M8 4.5v6h8v-6"/><path d="M8 19.5v-5h8v5"/>',
  ),
  trash: wrap(
    '<path d="M4.5 7h15"/><path d="M9 7V4.5h6V7"/><path d="m6.5 7 1 13h9l1-13"/><path d="M10 11v5.5M14 11v5.5"/>',
  ),
  pencil: wrap(
    '<path d="m4 20 4.2-1 10.5-10.5a2.1 2.1 0 0 0-3-3L5.2 16 4 20Z"/><path d="m13.5 7.5 3 3"/>',
  ),
  image: wrap(
    '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.7"/><path d="m5 17 5-5 3.5 3.5 2-2 3.5 3.5"/>',
  ),
  link: wrap(
    '<path d="M10 14a4 4 0 0 0 5.7 0l2.6-2.6a4 4 0 0 0-5.7-5.7L11.3 7"/><path d="M14 10a4 4 0 0 0-5.7 0l-2.6 2.6a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
  ),
  code: wrap('<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5"/>'),
  chip: wrap(
    '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 1.8V6M15 1.8V6M9 18v4.2M15 18v4.2M1.8 9H6M1.8 15H6M18 9h4.2M18 15h4.2"/>',
  ),
  keyboard: wrap(
    '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M6.5 14h.01M9.5 14h5M17.5 14h.01"/>',
  ),
  focus: wrap(
    '<path d="M8 3.5H3.5V8M16 3.5h4.5V8M8 20.5H3.5V16M16 20.5h4.5V16"/>',
  ),
  grid: wrap(
    '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/>',
  ),
  hash: wrap('<path d="M9.5 3 7 21M17 3l-2.5 18M4 8.5h17M3 15.5h17"/>'),
  heat: wrap(
    '<path d="M12 21c4 0 6.5-2.7 6.5-6.2 0-4.6-4.8-7.2-4.2-12.3-2.7.8-4.5 3.2-4.5 5.7 0 1.6.8 2.8.8 2.8s-1.5-.9-2.4-2.2C6.8 10.2 5.5 12 5.5 14.8 5.5 18.3 8 21 12 21Z"/>',
  ),
  reset: wrap(
    '<path d="M4.5 10.2A8 8 0 1 1 5 16.2"/><path d="M4.2 5.6v4.8h4.8"/>',
  ),
  plus: wrap('<path d="M12 5v14M5 12h14"/>'),
  check: wrap('<path d="m4.5 12.5 5 5 10-11"/>'),
  copy: wrap(
    '<rect x="8" y="8" width="11.5" height="11.5" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  ),
  arrowLeft: wrap('<path d="m14 6-6 6 6 6"/>'),
  settings: wrap(
    '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M18.5 5.5l-1.4 1.4M6.9 17.1l-1.4 1.4"/>',
  ),
  eye: wrap(
    '<path d="M2.8 12s3.2-6 9.2-6 9.2 6 9.2 6-3.2 6-9.2 6-9.2-6-9.2-6Z"/><circle cx="12" cy="12" r="2.6"/>',
  ),
  spark: wrap(
    '<path d="M12 2.8 14 9l6.2 2-6.2 2-2 6.2-2-6.2L3.8 11 10 9l2-6.2Z"/>',
  ),
} as const

export type IconName = keyof typeof icons

export function icon(name: IconName): string {
  return icons[name] ?? ''
}
