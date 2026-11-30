// Concierge inbox: what the website assistant answered, booked or passed to WhatsApp, newest first.
import { page, stats, stat, panel, table, pill, esc, slice, dateLabel, timeLabel, bar, empty, dayFromToday } from './kit.js';

const TONE = { Booked: 'confirmed', 'Sent to WhatsApp': 'requested', Answered: 'completed' };
const valid = iso => typeof iso === 'string' && Number.isFinite(Date.parse(iso));

export default {
  id: 'concierge', label: 'Concierge inbox', icon: '✦', group: 'Clients & growth',

  render() {
    const list = slice('concierge').filter(Boolean).sort((a, b) => (valid(b.at) ? Date.parse(b.at) : 0) - (valid(a.at) ? Date.parse(a.at) : 0));
    const week = list.filter(c => valid(c.at) && c.at.slice(0, 10) >= dayFromToday(-6));
    const count = outcome => list.filter(c => c.outcome === outcome).length;
    const share = n => list.length ? `${Math.round(n / list.length * 100)}% of all chats` : 'No chats yet';
    const topics = Object.entries(list.reduce((m, c) => { const t = String(c.topic || 'Other').trim() || 'Other'; m[t] = (m[t] || 0) + 1; return m; }, {}))
      .sort((a, b) => b[1] - a[1]);
    return page({
      eyebrow: 'CLIENTS & GROWTH', title: 'Your assistant, day and night.', sub: 'Every chat from the website, in one place.',
      intro: 'Questions and bookings the website assistant handled for you, day and night, with anything it passed to WhatsApp.',
      actions: '<a class="secondary" href="../index.html" target="_blank" rel="noopener">Try the assistant ↗</a>',
    })
      + stats([
        stat('Chats this week', week.length, `${list.length} in total`, '✦'),
        stat('Bookings made', count('Booked'), share(count('Booked')), '✓'),
        stat('Sent to WhatsApp', count('Sent to WhatsApp'), 'Passed to the team to finish', '↗'),
        stat('Answered without staff', count('Answered'), share(count('Answered')), '◎'),
      ])
      + panel('Conversations', table(['WHEN', 'VISITOR', 'TOPIC', 'WHAT HAPPENED', 'OUTCOME'], list.map(c => [
        valid(c.at) ? `${dateLabel(c.at)}<br><small class="fx-muted">${timeLabel(c.at)}</small>` : '–',
        esc(c.visitor || 'Website visitor'), `<span class="fx-tag">${esc(c.topic || 'Other')}</span>`, esc(c.summary || ''),
        pill(c.outcome || 'Answered', TONE[c.outcome] || 'completed'),
      ]), 'No chats yet. They will appear here as visitors talk to the assistant.'), { sub: 'Newest first' })
      + panel('Top questions', topics.length
        ? `<div class="fx-pad">${topics.map(([t, n]) => bar(esc(t), n, topics[0][1], `${n} chat${n === 1 ? '' : 's'}`)).join('')}</div>`
        : empty('No questions yet.'), { sub: 'What visitors ask about most' });
  },
};
