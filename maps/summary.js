// The national result below the map: one stacked bar of seats (or of votes, without seat figures), with the previous
// election's as a thinner bar for comparison. It is part of the page, not of the map or its exported image.

/** White or black writing on a colour, whichever is easier to read (WCAG contrast). */
function inkOn(color) {
    const luminance = (c) => {
        const { r, g, b } = d3.rgb(c)
        const channel = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    }
    const background = luminance(color)
    return 1.05 / (background + 0.05) >= (background + 0.05) / (luminance('#000000') + 0.05) ? '#ffffff' : '#000000'
}

/** National totals from the rows of a province file. */
function nationalTotals(rows, parties) {
    const votes = Object.fromEntries(parties.map((p) => [p.id, d3.sum(rows, (r) => +r[p.id] || 0)]))
    const seats = rows[0]?.seats_other === undefined ? null : Object.fromEntries(parties.map((p) => [p.id, d3.sum(rows, (r) => +r['seats_' + p.id] || 0)]))
    return { votes, seats, valid: d3.sum(rows, (r) => +r.valid_votes || 0), census: d3.sum(rows, (r) => +r.census || 0), voters: d3.sum(rows, (r) => +r.voters || 0) }
}

/**
 * @param {HTMLElement} element where to write it
 * @param {object} now { election, meta, rows } of the election shown
 * @param {object} [before] the same for the previous one
 */
function drawSummary(element, now, before, groups = []) {
    const read = ({ election, meta, rows }) => {
        const parties = [...meta.parties, { id: 'other', label: t('Others', 'Otros'), color: meta.otherColor }]
        return { election, parties, ...nationalTotals(rows, parties) }
    }
    const current = read(now)
    const earlier = before && read(before)
    // seats when both elections shown have them
    const useSeats = !!current.seats
    const values = (e) => (useSeats && e.seats ? e.seats : e.votes)
    const total = (e) => d3.sum(Object.values(values(e)))
    const amount = (e, id) => values(e)[id] || 0
    // largest first, the same order in both bars; the rest together at the end
    const order = [...current.parties].sort((a, b) => (a.id === 'other') - (b.id === 'other') || amount(current, b.id) - amount(current, a.id) || current.votes[b.id] - current.votes[a.id])
    const unit = useSeats ? t('seats', 'escaños') : t('of valid votes', 'de los votos válidos')

    const bar = (e, list, small) => {
        const sum = total(e)
        const segments = list
            .filter((p) => amount(e, p.id) > 0)
            .map((p) => {
                const share = amount(e, p.id) / (useSeats && e.seats ? sum : e.valid)
                const value = useSeats && e.seats ? formatNumber(amount(e, p.id)) : formatNumber(100 * share, 1) + '%'
                const detail = `${p.label}, ${e.election}: ${useSeats && e.seats ? `${value} ${amount(e, p.id) === 1 ? t('seat', 'escaño') : unit}, ` : ''}${formatNumber((100 * e.votes[p.id]) / e.valid, 1)}% ${t('of valid votes', 'de los votos válidos')}`
                // a number inside the segments with room for it
                const inside = !small && share > (useSeats ? 0.028 : 0.06) ? value : ''
                return `<span class="segment" role="img" tabindex="0" style="flex-grow:${amount(e, p.id)};background:${p.color};color:${inkOn(p.color)}" title="${escapeHtml(detail)}" aria-label="${escapeHtml(detail)}">${inside}</span>`
            })
            .join('')
        return `<div class="row"><span class="year">${e.election}</span><div class="stack${small ? ' earlier' : ''}">${segments}${
            useSeats && e.seats && !small ? `<i class="majority" style="left:${(100 * (Math.floor(sum / 2) + 1)) / sum}%"></i>` : ''
        }</div></div>`
    }
    // parties of the earlier election which are not in this one still have their place in its bar
    const earlierOrder = earlier && [...order.filter((p) => earlier.parties.some((q) => q.id === p.id)).map((p) => earlier.parties.find((q) => q.id === p.id)), ...earlier.parties.filter((q) => !order.some((p) => p.id === q.id))]
    // a party of the earlier election which now stands within another's lists, as UPN did with the PP: the change of
    // that one is counted from the two together
    const joined = (id) =>
        (groups.find((g) => g.parties.includes(id))?.parties || []).filter((other) => other !== id && earlier && amount(earlier, id) && amount(earlier, other) && !current.parties.some((p) => p.id === other))
    const within = new Set(current.parties.flatMap((p) => joined(p.id)))
    const legend = [...order, ...(earlierOrder || []).filter((q) => !order.some((p) => p.id === q.id))]
        .filter((p) => !within.has(p.id) && (amount(current, p.id) > 0 || (earlier && amount(earlier, p.id) > 0)))
        .map((p) => {
            const value = amount(current, p.id)
            const text = useSeats ? formatNumber(value) : formatNumber((100 * value) / current.valid, 1) + '%'
            const then = earlier ? d3.sum([p.id, ...joined(p.id)], (id) => amount(earlier, id)) : 0
            const change = earlier && (!useSeats || earlier.seats) && amount(earlier, p.id) ? (useSeats ? value - then : (100 * value) / current.valid - (100 * then) / earlier.valid) : undefined
            const moved = change === undefined ? '' : ` <small>${change > 0 ? '+' : change < 0 ? '−' : '±'}${formatNumber(Math.abs(change), useSeats ? 0 : 1)}</small>`
            return `<li><span class="swatch" style="background:${p.color}"></span>${escapeHtml(p.label)} <b>${text}</b>${moved}</li>`
        })
        .join('')
    const majority = useSeats ? `<p class="note">${t('Mark: majority', 'Marca: mayoría')} (${Math.floor(total(current) / 2) + 1} ${unit})</p>` : ''
    const turnout = current.census ? `${t('Turnout', 'Participación')} ${formatNumber((100 * current.voters) / current.census, 1)}%` : ''
    const provisional = now.meta.status === 'provisional' ? ` · ${t('Provisional results', 'Resultados provisionales')}` : ''
    // (said when this election has no column for UPN: its list with the PP is counted as the PP's)
    const navarre = !current.parties.some((p) => p.id === 'upn') && now.rows.find((r) => r.code === '31')
    const shared = navarre && +navarre.seats_pp
    const joint = shared
        ? `<p class="note">${t(`PP includes the ${shared} seats of UPN–PP, its joint list in Navarre`, `El PP incluye los ${shared} escaños de UPN–PP, su lista conjunta en Navarra`)}</p>`
        : ''
    element.innerHTML = `<h2>${escapeHtml(t(now.meta.title, now.meta.titleEs || now.meta.title))}: ${useSeats ? t('seats in Congress', 'escaños en el Congreso') : t('share of valid votes', 'porcentaje de votos válidos')}</h2>
        ${bar(current, order)}${earlier && (!useSeats || earlier.seats) ? bar(earlier, earlierOrder, true) : ''}
        <ul>${legend}</ul>${majority}${joint}<p class="note">${turnout}${provisional}</p>`
    element.hidden = false
}
