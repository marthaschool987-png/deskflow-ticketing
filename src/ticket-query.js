export function queryTickets(tickets, { status = 'All', priority = 'All', category = 'All', search = '', sort = 'updated' } = {}) {
  const query = search.trim().toLowerCase();
  const ranks = { High: 0, Medium: 1, Low: 2 };
  return tickets.filter(ticket =>
    (status === 'All' || ticket.status === status) &&
    (priority === 'All' || ticket.priority === priority) &&
    (category === 'All' || ticket.category === category) &&
    `${ticket.id} TKT-${String(ticket.id).padStart(4,'0')} ${ticket.title} ${ticket.description} ${ticket.category} ${ticket.requester_name} ${ticket.resolution}`.toLowerCase().includes(query)
  ).sort((a,b) => {
    if (sort === 'priority') return ranks[a.priority] - ranks[b.priority] || a.created_at.localeCompare(b.created_at) || a.id-b.id;
    if (sort === 'oldest') return a.created_at.localeCompare(b.created_at) || a.id-b.id;
    if (sort === 'newest') return b.created_at.localeCompare(a.created_at) || b.id-a.id;
    return b.updated_at.localeCompare(a.updated_at) || b.id-a.id;
  });
}
