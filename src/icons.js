const stroke = 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';

export const icons = {
  star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M12 2.7l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.9l-5.8 3.3 1.4-6.4L2.7 9.4l6.5-.7z"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M12 20.2S3.8 15.4 3.8 9.3A4.5 4.5 0 0112 6.8a4.5 4.5 0 018.2 2.5c0 6.1-8.2 10.9-8.2 10.9z"/></svg>`,
  bell: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M6.2 16.6c1.1-1 1.4-2.4 1.4-4.4 0-3 1.6-5.2 4.4-5.2s4.4 2.2 4.4 5.2c0 2 .3 3.4 1.4 4.4zM10.2 19.3a1.9 1.9 0 003.6 0M12 7V4.6M10.6 4.4h2.8"/></svg>`,
  flame: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M12 3.2c.6 3 4.6 4.9 4.6 9.6a4.6 4.6 0 11-9.2 0c0-2 1-3.1 2-4.2.3 1.4 1 2.4 1.8 2.8-.2-3 .7-5.7.8-8.2z"/><path ${stroke} d="M12 16.3c-1 0-1.8.8-1.8 1.8 0 .7.4 1.3 1 1.6"/></svg>`,
  key: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8.2" cy="12" r="3.9" ${stroke}/><path ${stroke} d="M12.1 12h8.1M17.3 12v3.1M20.2 12v2.3"/></svg>`,
  gift: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M4.4 10.8h15.2v8.8a1 1 0 01-1 1H5.4a1 1 0 01-1-1zM3.6 7.4h16.8v3.4H3.6zM12 7.4v13.2M12 7.4C9.6 7.4 7.4 4.4 9.2 3.3c1.6-.9 2.8 1.4 2.8 4.1zM12 7.4c2.4 0 4.6-3 2.8-4.1-1.6-.9-2.8 1.4-2.8 4.1z"/></svg>`,
  snowflake: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M12 2.8v18.4M4 7.4l16 9.2M20 7.4L4 16.6M9.3 4.6L12 7.1l2.7-2.5M9.3 19.4L12 16.9l2.7 2.5M4.5 10.9l3.6.4-1.3-3.4M19.5 13.1l-3.6-.4 1.3 3.4M6.8 16.1l1.3-3.4-3.6-.4M17.2 7.9l-1.3 3.4 3.6.4"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M4 9.6h3.4L12 5.6v12.8l-4.6-4H4zM15.4 9a4.3 4.3 0 010 6M18 6.7a7.8 7.8 0 010 10.6"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M4 9.6h3.4L12 5.6v12.8l-4.6-4H4zM15.6 9.6l4.8 4.8M20.4 9.6l-4.8 4.8"/></svg>`,
  shake: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M5.2 9.3A7.4 7.4 0 0118 7.4M18.8 14.7A7.4 7.4 0 016 16.6"/><path ${stroke} d="M18.4 4.6v3.3h-3.3M5.6 19.4v-3.3h3.3"/><circle cx="12" cy="12" r="2.6" ${stroke}/></svg>`,
  close: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>`,
  sparkle: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M12 3.2c.6 4.6 2.6 7.1 8 8.8-5.4 1.7-7.4 4.2-8 8.8-.6-4.6-2.6-7.1-8-8.8 5.4-1.7 7.4-4.2 8-8.8z"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M4.5 12h14M13.5 7l5 5-5 5"/></svg>`,
  save: `<svg viewBox="0 0 24 24" aria-hidden="true"><path ${stroke} d="M12 4v10.5M7.8 10.6L12 14.8l4.2-4.2M5 19.2h14"/></svg>`,
  sprig: `<svg viewBox="0 0 64 64" aria-hidden="true"><path ${stroke} d="M12 52C24 40 38 26 52 12M20 44l-2-10M27 37l11 .5M32 32l-2-9M39 25l10 .5M43 21l-2-8"/><circle cx="18" cy="33" r="2.2" fill="currentColor"/><circle cx="42" cy="37" r="2.2" fill="currentColor"/><circle cx="34" cy="17" r="2.2" fill="currentColor"/></svg>`,
};

export function icon(name) {
  return icons[name] || '';
}
