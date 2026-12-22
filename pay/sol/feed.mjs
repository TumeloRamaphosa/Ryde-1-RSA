// Turns payment events into cards for the Studio HQ pixel dashboard (new-one, design/studio-hq).
// A card carries only the public booking ref, amount, network and chain signature: no names.
const EXPLORER = 'https://explorer.solana.com/tx/';

export function eventToCard(event) {
  const cluster = event.network === 'devnet' ? '?cluster=devnet' : '';
  switch (event.type) {
    case 'booking.created':
      return { id: event.id, source: 'ryde', tag: 'Ryde', column: 'Doing', lamp: 'on',
        text: 'Ride ' + event.ref + ' awaiting ' + event.amountSol + ' SOL', who: 'Payments', at: event.at };
    case 'booking.paid':
      return { id: event.id, source: 'ryde', tag: 'Ryde', column: 'Done', lamp: 'on',
        text: 'Ride ' + event.ref + ' paid · ' + event.amountSol + ' SOL', who: 'Payments', at: event.paidAt || event.at,
        link: EXPLORER + encodeURIComponent(event.signature) + cluster };
    case 'booking.review':
      return { id: event.id, source: 'ryde', tag: 'Ryde', column: 'Needs Tumi', lamp: 'stuck',
        text: 'Ride ' + event.ref + ' payment needs a check', who: 'Payments', at: event.at, detail: event.reason };
    default: return null;
  }
}

// Latest card per booking ref, newest first: what the Task Wall shows.
export function cardsFromEvents(events) {
  const byRef = new Map();
  for (const e of events) { const card = eventToCard(e); if (card) byRef.set(e.ref, card); }
  return [...byRef.values()].sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
