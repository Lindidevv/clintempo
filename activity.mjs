import { translate } from './i18n.mjs';

export function summarizeActivity(visits, drafts, from, through) {
  const days = new Map();
  const patients = new Set();
  for (const visit of visits) {
    if (visit.day < from || visit.day > through) continue;
    patients.add(visit.patientId);
    const counts = days.get(visit.day) ?? { day: visit.day, planned: 0, completed: 0, open: 0 };
    counts.planned += 1;
    if (drafts[visit.id]?.finalizedAt) counts.completed += 1;
    else counts.open += 1;
    days.set(visit.day, counts);
  }
  const rows = [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
  return {
    rows,
    planned: rows.reduce((total, row) => total + row.planned, 0),
    completed: rows.reduce((total, row) => total + row.completed, 0),
    patients: patients.size,
  };
}

export function activityCsv(rows, locale = 'sq') {
  return [
    translate('Data,Vizita të planifikuara,Vizita të përfunduara,Vizita të hapura', locale),
    ...rows.map(({ day, planned, completed, open }) => [day, planned, completed, open].join(',')),
    '',
  ].join('\r\n');
}
