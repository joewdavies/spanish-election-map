// On wide screens, the maps are offered as a column of small pictures beside the map, each a sketch of its technique.

const B = '#1d84ce'
const R = '#e30613'
const G = '#4e9a20'
const P = '#ff8258'
const Y = '#f2a900'
const L = '#e8e8e8'

const box = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const ramp = (colors) => colors.map((c, i) => box(2 + i * 8, 6, 7, 18, c)).join('')
const stripes = (x, y, r, id) =>
    `<clipPath id="c${id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><g clip-path="url(#c${id})">${box(x - r, y - r, r * 0.6, 2 * r, P)}${box(x - r * 0.4, y - r, r * 0.6, 2 * r, R)}${box(x + r * 0.2, y - r, r * 0.6, 2 * r, B)}${box(x + r * 0.8, y - r, r * 0.4, 2 * r, G)}</g>`
const hex = (x, y, fill) => `<polygon points="${[30, 90, 150, 210, 270, 330].map((a) => `${x + 4.2 * Math.cos((a * Math.PI) / 180)},${y + 4.2 * Math.sin((a * Math.PI) / 180)}`).join(' ')}" fill="${fill}"/>`
const land = 'M3 6 L14 3 L27 5 L37 9 L35 22 L24 27 L10 26 L4 18 Z'

/** A sketch of each kind of map, 40 x 30. */
const SKETCHES = {
    winner: `<clipPath id="lw"><path d="${land}"/></clipPath><g clip-path="url(#lw)">${box(0, 0, 20, 14, B)}${box(20, 0, 20, 14, R)}${box(0, 14, 14, 16, R)}${box(14, 14, 26, 16, B)}${box(28, 3, 12, 8, G)}</g>`,
    flipped: `<clipPath id="lx"><path d="${land}"/></clipPath><g clip-path="url(#lx)">${box(0, 0, 40, 30, '#fff')}${box(6, 4, 9, 8, B)}${box(22, 15, 10, 9, R)}${box(12, 17, 7, 7, B)}</g><path d="${land}" fill="none" stroke="#8c8578" stroke-width="0.8"/>`,
    nobody: ramp(['#f6f2f7', '#dfd2e6', '#c3abd1', '#7c549a', '#522d73']),
    mushroom: [[13, 16, 9, 6], [29, 13, 6, 8], [27, 25, 3, 2.5]].map(([x, y, a, b]) => `<path d="M${x - a} ${y} A${a} ${a} 0 0 1 ${x + a} ${y} Z" fill="${B}"/><path d="M${x - b} ${y} A${b} ${b} 0 0 0 ${x + b} ${y} Z" fill="${R}"/>`).join(''),
    swingometer: `<path d="M5 6 A15 15 0 0 0 20 21" fill="none" stroke="${R}" stroke-width="4"/><path d="M20 21 A15 15 0 0 0 35 6" fill="none" stroke="${B}" stroke-width="4"/><path d="M20 6 L29 17" stroke="#333" stroke-width="2"/><path d="M32 21 L25 18 L30 14 Z" fill="#333"/>`,
    share: ramp(['#fde3e4', '#f8a5a9', '#ef5a61', '#e30613', '#a5040e']),
    turnout: ramp(['#f2f0f7', '#cbc9e2', '#9e9ac8', '#6a51a3', '#3f007d']),
    striped: `${stripes(12, 16, 9, 's1')}${stripes(30, 11, 6, 's2')}${stripes(30, 24, 4, 's3')}`,
    pie: `<path d="M14 16 L14 6 A10 10 0 0 1 23 20 Z" fill="${B}"/><path d="M14 16 L23 20 A10 10 0 0 1 5 20 Z" fill="${R}"/><path d="M14 16 L5 20 A10 10 0 0 1 14 6 Z" fill="${G}"/>${dot(31, 21, 5, R)}${dot(31, 8, 3, B)}`,
    dorling: `${dot(16, 15, 8, B)}${dot(28, 11, 4, R)}${dot(27, 21, 5, R)}${dot(7, 25, 3, B)}${dot(35, 18, 2.5, B)}${dot(6, 8, 2.5, G)}`,
    stripes: `<clipPath id="ls"><path d="${land}"/></clipPath><g clip-path="url(#ls)">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<path d="M${i * 6 - 10} 30 L${i * 6 + 10} 0" stroke="${[B, R, P][i % 3]}" stroke-width="3.5"/>`).join('')}</g>`,
    dots: [[7, 9, B], [10, 12, B], [13, 8, R], [9, 17, B], [15, 13, B], [19, 10, R], [18, 17, B], [22, 15, R], [25, 11, G], [24, 20, B], [28, 17, R], [12, 22, R], [16, 23, B], [31, 13, B], [29, 23, P], [21, 24, R], [33, 19, B], [8, 24, G]].map(([x, y, c]) => dot(x, y, 1.5, c)).join(''),
    faded: `<clipPath id="lf"><path d="${land}"/></clipPath><g clip-path="url(#lf)">${box(0, 0, 20, 14, B)}${box(20, 0, 20, 14, '#f5b5b8')}${box(0, 14, 14, 16, R)}${box(14, 14, 26, 16, '#a9cdeb')}</g>`,
    blend: `<polygon points="20,3 37,27 3,27" fill="${G}"/><polygon points="20,15 37,27 3,27" fill="#d9a3a3"/><polygon points="3,27 11.5,15 20,27" fill="${R}"/><polygon points="20,27 28.5,15 37,27" fill="${B}"/>`,
    contiguous: `<path d="M4 7 Q12 2 20 6 Q30 1 37 8 Q33 16 37 25 Q24 30 12 26 Q2 22 6 15 Z" fill="${B}"/><path d="M20 6 Q30 1 37 8 Q33 16 27 15 Q22 12 20 6 Z" fill="${R}"/>`,
    seats: [[8, 8, B], [16, 8, B], [24, 8, R], [12, 15, B], [20, 15, R], [28, 15, R], [8, 22, G], [16, 22, P], [24, 22, R], [32, 22, B]].map(([x, y, c]) => hex(x, y, c)).join(''),
    tiles: [[2, 2], [14, 2], [26, 2], [8, 15], [20, 15]].map(([x, y], i) => box(x, y, 11, 11, L) + stripes(x + 5.5, y + 5.5, [4.5, 3, 3.5, 4, 2.5][i], 't' + i)).join(''),
    tileseats: [[2, 2], [14, 2], [26, 2], [8, 15], [20, 15]].map(([x, y], i) => box(x, y, 11, 11, L) + [[3, 3, B], [8, 3, R], [3, 8, R], [8, 8, G]].slice(0, [4, 2, 3, 4, 1][i]).map(([a, b, c]) => dot(x + a, y + b, 2, c)).join('')).join(''),
    multiples: `${box(2, 2, 17, 12, '#bcd8ef')}${box(5, 5, 6, 6, B)}${box(21, 2, 17, 12, '#f8c3c5')}${box(29, 5, 6, 6, R)}${box(2, 16, 17, 12, '#d3e8c4')}${box(8, 19, 6, 6, G)}${box(21, 16, 17, 12, '#f6c8df')}${box(26, 19, 6, 6, P)}`,
    change: ramp(['#5c3a1e', '#b9936c', '#f4f4f4', '#7fb3e2', '#14588f']),
    swing: `<path d="M8 24 L16 12" stroke="${B}" stroke-width="3"/><path d="M13 10 L19 9 L18 15 Z" fill="${B}"/><path d="M30 24 L24 14" stroke="${R}" stroke-width="3"/><path d="M21 13 L23 9 L27 13 Z" fill="${R}"/>`,
}

/** @param {[string, object][]} available the maps of this election: [id, { label }] */
function drawViewList(available, current) {
    const list = document.getElementById('views')
    if (!list) return
    const offered = available.map(([id]) => id)
    const items = available.map(([id, view]) => {
        const group = groupOf(id)
        const members = group ? group.maps.filter((m) => offered.includes(m)) : [id]
        // one entry for a group, where its first map would come: it leads to the map of the group shown, else its first
        if (id !== available.find(([m]) => members.includes(m))[0]) return ''
        const shown = members.includes(current) ? current : members[0]
        const { label, technique } = members.length > 1 ? group : view
        const address = new URLSearchParams(location.search)
        for (const key of ['level', 'dorling', 'measure', 'names', 'party', 'shade', 'compare', 'how', 'swipe', 'joined']) address.delete(key)
        address.set('map', shown)
        const here = shown === current ? ' aria-current="page"' : ''
        return `<li><a href="?${address}"${here}><svg viewBox="0 0 40 30" width="40" height="30" aria-hidden="true">${SKETCHES[members[0]] || ''}</svg><span>${escapeHtml(label)}<em>${escapeHtml(technique)}</em></span></a></li>`
    })
    list.innerHTML = `<h2>${t('Maps', 'Mapas')}</h2><ul>${items.join('')}</ul>`
}
