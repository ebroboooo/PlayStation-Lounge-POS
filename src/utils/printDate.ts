// Printed slips are laid out left-to-right with English labels. Arabic locale date
// strings carry bidi marks that reorder and wrap on paper, so slips use this fixed
// dd/mm/yyyy HH:mm form instead.
export const formatSlipDate = (ts: number | string | Date): string => {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
