// The results of every province (or community) as a table below the map: sortable, and a row takes the map to its
// place. It is also the data behind the map for anyone who cannot see it.

/**
 * @param {HTMLElement} element where to write it
 * @param {object} now { election, meta, rows } of a province (or community) file
 * @param {string} kind 'provinces' or 'ccaa'
 * @param {(code: string, name: string) => void} [go] what a chosen row does
 * @param {(code: string) => string} [nameOf] names where the file has none
 */
function drawTable(element, { meta, rows }, kind, go, nameOf = (code) => code) {
    const parties = [...meta.parties, { id: 'other', label: t('Others', 'Otros'), color: meta.otherColor }]
    const national = (id) => d3.sum(rows, (r) => +r[id] || 0)
    // the parties with most votes, the rest left to the tooltips
    const shown = parties.filter((p) => p.id !== 'other').sort((a, b) => national(b.id) - national(a.id)).slice(0, 5)
    const seats = rows[0]?.seats_other !== undefined
    const label = (id) => parties.find((p) => p.id === id)?.label || t('Tie', 'Empate')
    const color = (id) => parties.find((p) => p.id === id)?.color || '#444444'
    const records = rows.map((r) => ({
        code: r.code,
        name: kind === 'provinces' ? provinceName(r.code).join(' ').replace('- ', '') : shortName(r.name || nameOf(r.code)),
        winner: r.winner,
        shares: Object.fromEntries(shown.map((p) => [p.id, (100 * (+r[p.id] || 0)) / (+r.valid_votes || 1)])),
        turnout: +r.census ? (100 * +r.voters) / +r.census : null,
        seats: seats ? d3.sum(parties, (p) => +r['seats_' + p.id] || 0) : null,
        valid: +r.valid_votes || 0,
    }))
    const columns = [
        { key: 'name', title: kind === 'provinces' ? t('Province', 'Provincia') : t('Community', 'Comunidad'), value: (r) => r.name, text: true },
        { key: 'winner', title: t('Winner', 'Ganador'), value: (r) => label(r.winner), text: true },
        // a party which did not stand there: a dash, not 0%
        ...shown.map((p) => ({ key: p.id, title: p.label, value: (r) => r.shares[p.id], format: (v) => (v ? `${formatNumber(v, 1)}%` : '–'), color: p.color })),
        { key: 'turnout', title: t('Turnout', 'Particip.'), value: (r) => r.turnout, format: (v) => (v === null ? '–' : `${formatNumber(v, 1)}%`) },
        ...(seats ? [{ key: 'seats', title: t('Seats', 'Escaños'), value: (r) => r.seats, format: (v) => formatNumber(v) }] : []),
        { key: 'valid', title: t('Valid votes', 'Votos válidos'), value: (r) => r.valid, format: (v) => formatNumber(v) },
    ]
    let sort = { key: 'valid', descending: true }

    const render = () => {
        const column = columns.find((c) => c.key === sort.key)
        const sorted = [...records].sort((a, b) => {
            const [x, y] = [column.value(a), column.value(b)]
            const order = column.text ? String(x).localeCompare(String(y), LOCALE) : (x ?? -1) - (y ?? -1)
            return sort.descending ? -order : order
        })
        const head = columns
            .map((c) => {
                const state = c.key === sort.key ? (sort.descending ? 'descending' : 'ascending') : 'none'
                const swatch = c.color ? `<i style="background:${c.color}"></i>` : ''
                return `<th scope="col" aria-sort="${state}"${c.text ? '' : ' class="number"'}><button type="button" data-key="${c.key}">${swatch}${escapeHtml(c.title)}</button></th>`
            })
            .join('')
        const body = sorted
            .map(
                (r) => `<tr data-code="${r.code}" data-name="${escapeHtml(r.name)}">${columns
                    .map((c) => {
                        if (c.key === 'name') return `<th scope="row">${go ? `<button type="button" class="place">${escapeHtml(r.name)}</button>` : escapeHtml(r.name)}</th>`
                        if (c.key === 'winner') return `<td><i style="background:${color(r.winner)}"></i>${escapeHtml(label(r.winner))}</td>`
                        return `<td class="number">${c.format(c.value(r))}</td>`
                    })
                    .join('')}</tr>`
            )
            .join('')
        element.querySelector('.scroll').innerHTML = `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`
    }

    const title = kind === 'provinces' ? t('Results by province', 'Resultados por provincia') : t('Results by community', 'Resultados por comunidad')
    element.innerHTML = `<details><summary>${title}</summary>
        <p class="note">${t('Shares of valid votes. Choose a name to see it on the map; choose a heading to sort.', 'Porcentajes de votos válidos. Elija un nombre para verlo en el mapa y un encabezado para ordenar.')}</p>
        <div class="scroll"></div></details>`
    element.addEventListener('click', (event) => {
        const header = event.target.closest('th button[data-key]')
        if (header) {
            const key = header.dataset.key
            sort = { key, descending: sort.key === key ? !sort.descending : !columns.find((c) => c.key === key).text }
            render()
            element.querySelector(`th button[data-key="${key}"]`).focus()
            return
        }
        const place = event.target.closest('button.place')
        if (place && go) {
            const row = place.closest('tr')
            document.getElementById('map-container').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
            go(row.dataset.code, row.dataset.name)
        }
    })
    render()
    element.hidden = false
}
