const appointmentStatuses = [
  'pending',
  'confirmed',
  'rejected',
  'completed',
  'cancelled',
];


// pagination
const getPagination = (query) {
    const page = Math.max(Number.parseInt(query))
    const limit = Math.min(Math.max(Number.parseInt(query.limit,10) || 20,1)),
    100
}
