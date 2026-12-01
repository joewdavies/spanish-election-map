// The results of one place as shown on hovering it: a bar per party for its share of the valid votes and, when an
// earlier election is loaded, a thinner grey bar below for its share then, with the change in points.

/**
 * A party's votes at the earlier election. A candidacy which did not stand then is compared with the parties it brings
 * together, as grouped in config/comparison.json (e.g. Frente Amplio with Sumar and Podemos).
 *
 * @returns {number|undefined} undefined when there is nothing to compare with
 */
function votesBefore(party, record, { before, groups }) {
    const stood = (id) => before.votes[id] > 0
    if (party.id === 'other') return before.votes.other
    const group = groups.find((g) => g.parties.includes(party.id))
    // with it, those of its group which are not standing on their own now (as when two parties join forces)
    const absorbed = group ? group.parties.filter((id) => id !== party.id && stood(id) && !(record.votes[id] > 0)) : []
    if (!stood(party.id) && !absorbed.length) return undefined
    return d3.sum([party.id, ...absorbed], (id) => before.votes[id] || 0)
}

/** Whether a place is Navarre, or one of its municipalities (whose codes start with the province's). */
const inNavarre = ({ code, name }) => (code.length === 5 ? code.startsWith('31') : /^(Comunidad Foral de )?Navarra$/.test(name))

/**
 * @param {object} record results of the place
 * @param {object[]} parties the parties of the election shown
 * @param {object} [earlier] { election, record, groups }: the same place at the previous election
 * @returns {string} the table of results, with the turnout
 */
function resultsTable(record, parties, earlier) {
    const before = earlier?.record
    const rows = parties
        .filter((p) => record.votes[p.id] > 0)
        .sort((a, b) => (a.id === 'other') - (b.id === 'other') || record.votes[b.id] - record.votes[a.id])
        .map((p) => {
            const votes = before && votesBefore(p, record, { before, groups: earlier.groups })
            return { party: p, share: (100 * record.votes[p.id]) / record.valid, then: votes === undefined ? undefined : (100 * votes) / before.valid }
        })
    // bars to the scale of the longest of this place
    const longest = d3.max(rows, (r) => Math.max(r.share, r.then || 0)) || 1
    const width = (share) => `${Math.max(share ? 1 : 0, (100 * share) / longest).toFixed(1)}%`
    const body = rows
        .map(({ party, share, then }) => {
            const change = then === undefined ? '–' : signed(share - then)
            return `<tr><td>${escapeHtml(party.label)}</td>
                <td class="bars"><span class="bar" style="width:${width(share)};background:${party.color}"></span>${
                    before ? `<span class="bar earlier" style="width:${width(then || 0)}"></span>` : ''
                }</td>
                <td>${formatNumber(share, 1)}%</td>${before ? `<td class="change">${change}</td>` : ''}<td>${formatNumber(record.votes[party.id])}</td>
                ${record.seats ? `<td>${record.seats[party.id] || ''}</td>` : ''}</tr>`
        })
        .join('')
    const turnout = record.census ? `${t('Turnout', 'Participación')} ${percent(record.voters, record.census)}` : ''
    const turnoutThen = turnout && before?.census ? ` (${earlier.election}: ${percent(before.voters, before.census)})` : ''
    const note = before
        ? `<div class="summary"><span class="bar earlier key"></span>${earlier.election} · ${t('change in percentage points', 'cambio en puntos porcentuales')}</div>`
        : ''
    // where the PP's votes are those of a joint list (an election with UPN standing alone has a column of its own)
    const joint =
        !('upn' in record.votes) && record.votes.pp > 0 && inNavarre(record)
            ? `<div class="summary">${t('PP here: UPN–PP, its joint list with Unión del Pueblo Navarro', 'Aquí el PP es UPN–PP, su lista conjunta con Unión del Pueblo Navarro')}</div>`
            : ''
    return `<table class="results"><thead><tr><th></th><th></th><th>${t('Share', '%')}</th>${before ? `<th>±</th>` : ''}<th>${t('Votes', 'Votos')}</th>${
        record.seats ? `<th>${t('Seats', 'Escaños')}</th>` : ''
    }</tr></thead><tbody>${body}</tbody></table>${note}${joint}
        <div class="summary">${turnout}${turnoutThen}${turnout ? ' · ' : ''}${formatNumber(record.valid)} ${t('valid votes', 'votos válidos')}</div>`
}
