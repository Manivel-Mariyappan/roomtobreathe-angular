import {
  AllCommunityModule,
  ICellRendererParams,
  ModuleRegistry,
  themeQuartz,
} from 'ag-grid-community';

ModuleRegistry.registerModules([AllCommunityModule]);

export const adminGridTheme = themeQuartz.withParams({
  accentColor: '#1e5aa8',
  fontFamily: 'Inter, system-ui, sans-serif',
  headerBackgroundColor: '#f4f6fa',
  headerFontWeight: 600,
  borderColor: '#e2e8f0',
  wrapperBorder: false,
  wrapperBorderRadius: 0,
  // match the form checkboxes in admin-styles.scss
  checkboxBorderRadius: 5,
  checkboxCheckedBackgroundColor: '#1e5aa8',
  checkboxCheckedBorderColor: '#1e5aa8',
  checkboxUncheckedBorderColor: '#cbd5e1',
});

export interface RowButton<T> {
  label: string;
  className: string;
  onClick: (row: T) => void;
}

// Buttons for the actions column. `buttonsFor` can return different buttons per row.
export function rowButtons<T>(buttonsFor: (row: T) => RowButton<T>[]) {
  return (p: ICellRendererParams<T>) => {
    const wrap = document.createElement('div');
    wrap.className = 'd-flex gap-1 align-items-center h-100';
    if (!p.data) return wrap;
    const row = p.data;
    for (const button of buttonsFor(row)) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `btn btn-sm ${button.className}`;
      el.textContent = button.label;
      el.onclick = () => button.onClick(row);
      wrap.append(el);
    }
    return wrap;
  };
}

// Round initial followed by the name.
export function nameWithInitial(name: string, sub = ''): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'd-flex align-items-center gap-2 h-100';
  const avatar = document.createElement('span');
  avatar.className =
    'rounded-circle bg-body-secondary text-body-secondary fw-semibold d-grid flex-shrink-0';
  avatar.style.cssText = 'width: 34px; height: 34px; place-items: center';
  avatar.textContent = name.charAt(0).toUpperCase();
  const text = document.createElement('span');
  text.className = 'text-truncate lh-sm';
  text.textContent = name;
  if (sub) {
    const small = document.createElement('small');
    small.className = 'd-block text-body-secondary';
    small.textContent = sub;
    text.append(small);
  }
  wrap.append(avatar, text);
  return wrap;
}

// On phones a pinned column takes too much room, so only pin on wider screens.
export function pinRightOnWideScreens(): 'right' | null {
  return matchMedia('(min-width: 768px)').matches ? 'right' : null;
}

// Badge from a { key: { label, color } } map; the cell value is the key.
export function badge(map: Record<string, { label: string; color: string }>) {
  return (p: ICellRendererParams) => {
    if (p.value === null || p.value === undefined || p.value === '') return '';
    const item = map[String(p.value)];
    const span = document.createElement('span');
    span.className = `badge rounded-pill text-bg-${item?.color ?? 'secondary'}`;
    span.textContent = item?.label ?? String(p.value);
    return span;
  };
}

// e.g. 24 Oct 2026, 8:25 pm
export const formatDateTime = (iso: string | null | undefined): string =>
  iso
    ? new Date(iso).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      })
    : '';

// yyyy-mm-dd -> 24 Oct 2026
export const formatDate = (iso: string | null | undefined): string =>
  iso
    ? new Date(iso.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : '';
