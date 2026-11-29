export const ALLOWED_STATUSES = [
  'Reported',
  'Under Review',
  'Investigating',
  'Resolved',
  'Closed',
];

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const buildIncidentFilter = (query = {}) => {
  const filter = {};
  if (query.category) filter.category = query.category;
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.trackingId) {
    filter.trackingId = String(query.trackingId).replace(/[^A-Z0-9-]/gi, '').toUpperCase();
  }
  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    filter.$or = [
      { trackingId: rx },
      { title: rx },
      { category: rx },
      { complainantName: rx },
    ];
  }
  return filter;
};

export default {
  ALLOWED_STATUSES,
  buildIncidentFilter,
};
