// The title of each map says its main message, in about ten words or fewer, as recommended by the data.europa.eu data
// visualisation guide (/guidelines-for-visualisation-titles). What is shown, where and when is left to the subtitle.
// Every figure in a title is counted from the results, which change while the count goes on.

/** The sentence of the page's language. */
const say = (english, spanish, german, french) => ({ en: english, es: spanish, de: german, fr: french })[LANG]

// parties which take an article: [Spanish, German, French]
const ARTICLES = { pp: ['el', 'die', 'le'], psoe: ['el', 'die', 'le'], pnv: ['el', 'der', 'le'], bng: ['el', 'der', 'le'] }

/** A party as the subject of a sentence, or within one. */
function subject(party, start = true) {
    const article = ARTICLES[party.id]?.[{ es: 0, de: 1, fr: 2 }[LANG]]
    if (!article) return party.label
    return `${start ? article.charAt(0).toUpperCase() + article.slice(1) : article} ${party.label}`
}

const UNITS = {
    municipalities: () => say('municipalities', 'municipios', 'Gemeinden', 'communes'),
    provinces: () => say('provinces', 'provincias', 'Provinzen', 'provinces'),
    ccaa: () => say('regions', 'comunidades', 'Regionen', 'régions'),
}

const whole = (v) => formatNumber(v, 0)
const tenth = (v) => formatNumber(v, 1)
const percentOf = (v, decimals = 0) => formatNumber(v, decimals) + (LANG === 'en' ? '%' : ' %')

/** The figures of the whole country, from the rows of the provinces. */
function countryOf(rows, parties) {
    const sum = (key) => d3.sum(rows, (r) => +r[key] || 0)
    return {
        valid: sum('valid_votes'),
        census: sum('census'),
        voters: sum('voters'),
        votes: Object.fromEntries(parties.map((p) => [p.id, sum(p.id)])),
        seats: Object.fromEntries(parties.map((p) => [p.id, sum(`seats_${p.id}`)])),
    }
}

/** The party first in the most areas, and in how many. */
function leader(results, parties) {
    const counts = d3.rollup([...results.values()], (g) => g.length, (r) => r.winner)
    const party = d3.greatest(parties.filter((p) => p.id !== 'other'), (p) => counts.get(p.id) || 0)
    return { party, areas: counts.get(party.id) || 0 }
}

/** "in all 52 provinces", or "in 40 of 52 provinces". */
function inAreas(count, total, level) {
    const unit = UNITS[level]()
    if (count === total) return say(`in all ${whole(total)} ${unit}`, `en ${level === 'municipalities' ? 'los' : 'las'} ${whole(total)} ${unit}`, `in allen ${whole(total)} ${unit}`, `dans les ${whole(total)} ${unit}`)
    return say(`in ${whole(count)} of ${whole(total)} ${unit}`, `en ${whole(count)} de ${whole(total)} ${unit}`, `in ${whole(count)} von ${whole(total)} ${unit}`, `dans ${whole(count)} ${unit} sur ${whole(total)}`)
}

/** How far something moved in the whole country, and in how many areas it moved that way (or mostly the other). */
function movement(name, national, changes, level) {
    const up = changes.filter((v) => v > 0).length
    const down = changes.filter((v) => v < 0).length
    const mostlyUp = up >= down
    const against = mostlyUp !== national > 0
    const amount = tenth(Math.abs(national))
    const where = inAreas(mostlyUp ? up : down, changes.length, level)
    const first = national > 0 ? say(`up ${amount} points`, `sube ${amount} puntos`, `${amount} Punkte mehr`, `${amount} points de plus`) : say(`down ${amount} points`, `baja ${amount} puntos`, `${amount} Punkte weniger`, `${amount} points de moins`)
    const direction = mostlyUp ? say('rising', 'con subidas', 'Zuwachs', 'en hausse') : say('falling', 'con bajadas', 'Verlust', 'en baisse')
    return `${name}${LANG === 'fr' ? ' ' : ''}: ${first}, ${against ? say('but ', 'pero ', 'aber ', 'mais ') : ''}${direction} ${where}`
}

/**
 * @param {object} view
 * @param {string} view.type the map drawn
 * @param {object} [view.measure] what a map of change compares: turnout, a party or group, or two sides
 * @param {Map} view.results, @param {object} [view.previous] { election, results } by area, at the level shown
 * @param {object} view.now, @param {object} [view.before] the figures of the whole country (countryOf)
 * @param {Map} view.areas the results of the provinces (or communities), for naming a party's strongest
 * @param {Function} view.areaName code -> name of one of those
 * @param {boolean} view.swiping the winners are swiped between two elections
 */
function headline({ type, versus, measure, level, parties, party, groups = [], results, previous, now, before, areas, areaName, swiping }) {
    const share = (country, ids) => (100 * d3.sum(ids, (id) => country.votes[id] || 0)) / country.valid
    const turnout = (country) => (100 * country.voters) / country.census

    // a party's map swiped between two elections is about its change, counted with the company it stood in
    if (type === 'share' && swiping && previous) {
        const group = groups.find((g) => g.parties.includes(party.id))
        type = 'change'
        measure = { id: group?.id || party.id, parties: group?.parties || [party.id], label: party.label }
    }

    if (type === 'change' || type === 'swing') {
        const values = (fn) => [...results.keys()].map((id) => fn(results.get(id), previous.results.get(id))).filter((v) => v !== ':')
        if (measure.left) {
            const changes = values((a, b) => swingIn(measure, a, b))
            const right = changes.filter((v) => v > 0).length >= changes.filter((v) => v < 0).length
            const count = changes.filter((v) => (right ? v > 0 : v < 0)).length
            const side =
                measure.id === 'blocs'
                    ? right
                        ? say('to the right', 'hacia la derecha', 'nach rechts', 'vers la droite')
                        : say('to the left', 'hacia la izquierda', 'nach links', 'vers la gauche')
                    : (() => {
                          const to = parties.find((p) => p.id === (right ? measure.right : measure.left)[0])
                          return say(`to ${to.label}`, `hacia ${subject(to, false)}`, `zur ${to.label}`, `vers ${subject(to, false)}`)
                      })()
            return `${say('Swing', 'Giro', 'Verschiebung', 'Basculement')} ${side} ${inAreas(count, changes.length, level)}`
        }
        const changes = values((a, b) => changeIn(measure, a, b))
        if (measure.id === 'turnout') return movement(say('Turnout', 'La participación', 'Wahlbeteiligung', 'Participation'), turnout(now) - turnout(before), changes, level)
        // short names for the groups of parties; a party's own name without what the list of measures adds to it
        const short = {
            pp: 'PP',
            left_alt: say('Sumar/Frente Amplio and allies', 'Sumar/Frente Amplio y aliados', 'Sumar/Frente Amplio und Verbündete', 'Sumar/Frente Amplio et alliés'),
            erc_bildu_all: say('ERC and EH Bildu', 'ERC y EH Bildu', 'ERC und EH Bildu', 'ERC et EH Bildu'),
        }
        const name = short[measure.id] || parties.find((p) => p.id === measure.id)?.label || measure.label.split(':')[0].trim()
        return movement(name, share(now, measure.parties) - share(before, measure.parties), changes, level)
    }

    if (type === 'turnout') {
        const at = percentOf(turnout(now), 1)
        if (!before) return say(`${at} of registered voters cast a ballot`, `Votó el ${at} del censo`, `${at} der Wahlberechtigten haben gewählt`, `${at} des inscrits ont voté`)
        const moved = turnout(now) - turnout(before)
        const amount = tenth(Math.abs(moved))
        return moved >= 0
            ? say(`Turnout climbs ${amount} points to ${at}`, `La participación sube ${amount} puntos, al ${at}`, `Wahlbeteiligung steigt um ${amount} Punkte auf ${at}`, `La participation grimpe de ${amount} points, à ${at}`)
            : say(`Turnout falls ${amount} points to ${at}`, `La participación baja ${amount} puntos, al ${at}`, `Wahlbeteiligung sinkt um ${amount} Punkte auf ${at}`, `La participation recule de ${amount} points, à ${at}`)
    }

    if ((type === 'share' && versus) || type === 'mushroom') {
        const ahead = [...results.values()].filter((r) => r.votes.pp > r.votes.psoe).length
        const where = inAreas(ahead, results.size, level)
        return say(`PP outpolls PSOE ${where}`, `El PP supera al PSOE ${where}`, `Die PP liegt ${where} vor der PSOE`, `Le PP devance le PSOE ${where}`)
    }

    if (type === 'share') {
        const shareIn = (r) => (r.valid ? (r.votes[party.id] || 0) / r.valid : 0)
        const best = d3.greatest([...areas.values()], shareIn)
        // "Coruña, A" reads "A Coruña", and the autonomous cities go by their own names
        const area = areaName(best.code).replace(/^Ciudad( Autónoma)? de /, '').replace(/^([^,/]+), ([^,/]+)$/, '$2 $1')
        // (many provinces share their name with a city)
        const place = level === 'ccaa' || ['51', '52'].includes(best.code) ? area : say(`${area} province`, `la provincia de ${area}`, `der Provinz ${area}`, `${area} (province)`)
        const at = percentOf(100 * shareIn(best))
        const name = party.label
        if (party.id === 'other') return say(`Other parties do best in ${place}, at ${at}`, `Otros partidos: máximo apoyo en ${place}, con el ${at}`, `Sonstige: stärkster Rückhalt in ${place} (${at})`, `Autres partis : meilleur score, ${place} (${at})`)
        return say(`${name} support peaks in ${place}, at ${at}`, `${name}: máximo apoyo en ${place}, con el ${at}`, `${name}: stärkster Rückhalt in ${place} (${at})`, `${name} : meilleur score, ${place} (${at})`)
    }

    if (type === 'seats' || type === 'tileseats') {
        const first = d3.greatest(parties.filter((p) => p.id !== 'other'), (p) => now.seats[p.id])
        const seats = now.seats[first.id]
        const total = d3.sum(Object.values(now.seats))
        const short = Math.floor(total / 2) + 1 - seats
        const who = subject(first)
        if (short <= 0) return say(`${who} wins a majority: ${seats} of ${total} seats`, `${who} logra la mayoría: ${seats} de ${total} escaños`, `${who} holt die Mehrheit: ${seats} von ${total} Sitzen`, `${who} obtient la majorité : ${seats} sièges sur ${total}`)
        return say(`${who} leads with ${seats} seats, ${short} short of majority`, `${who} gana con ${seats} escaños, a ${short} de la mayoría`, `${who} vorn mit ${seats} Sitzen, ${short} unter der Mehrheit`, `${who} en tête : ${seats} sièges, à ${short} de la majorité`)
    }

    if (['striped', 'pie', 'stripes', 'tiles'].includes(type)) {
        const top = parties.filter((p) => p.id !== 'other').sort((a, b) => now.votes[b.id] - now.votes[a.id]).slice(0, 3)
        const [a, b, c] = top.map((p) => p.label)
        const at = percentOf(share(now, top.map((p) => p.id)))
        return say(`${a}, ${b} and ${c} take ${at} of votes`, `${a}, ${b} y ${c} suman el ${at} de votos`, `${a}, ${b} und ${c} holen ${at} der Stimmen`, `${a}, ${b} et ${c} réunissent ${at} des voix`)
    }

    if (type === 'nobody' || type === 'nobodysize') return say('What if ‘nobody’ was on the ballot?', '¿Y si ‘nadie’ fuera candidato?', 'Und wenn ‚niemand‘ zur Wahl stünde?', 'Et si « personne » se présentait ?')

    if (type === 'swingblocs') {
        const swings = [...results.values()].map((r) => swingIn(BLOCS, r, previous.results.get(r.code))).filter((v) => v !== ':')
        const right = swings.filter((v) => v > 0).length >= swings.filter((v) => v < 0).length
        const count = swings.filter((v) => (right ? v > 0 : v < 0)).length
        const where = inAreas(count, swings.length, level)
        return right ? say(`Swing to the right ${where}`, `Giro hacia la derecha ${where}`, `Verschiebung nach rechts ${where}`, `Basculement vers la droite ${where}`) : say(`Swing to the left ${where}`, `Giro hacia la izquierda ${where}`, `Verschiebung nach links ${where}`, `Basculement vers la gauche ${where}`)
    }

    if (type === 'swingometer') {
        const swings = [...results.values()].map((r) => swingIn({ left: ['psoe'], right: ['pp', 'upn'] }, r, previous.results.get(r.code))).filter((v) => v !== ':')
        const right = swings.filter((v) => v > 0).length >= swings.filter((v) => v < 0).length
        const count = swings.filter((v) => (right ? v > 0 : v < 0)).length
        const to = parties.find((p) => p.id === (right ? 'pp' : 'psoe'))
        const where = inAreas(count, swings.length, level)
        return say(`Swing to ${to.label} ${where}`, `Giro hacia ${subject(to, false)} ${where}`, `Verschiebung zur ${to.label} ${where}`, `Basculement vers ${subject(to, false)} ${where}`)
    }

    if (type === 'flipped') {
        const asNow = (id) => (id === 'upn' ? 'pp' : id)
        const flips = (from, to) => [...results.values()].filter((r) => r.winner === to && asNow(previous.results.get(r.code)?.winner) === from).length
        const [gained, lost] = [flips('psoe', 'pp'), flips('pp', 'psoe')].map(whole)
        const unit = UNITS[level]()
        return say(`${gained} ${unit} flip to PP, ${lost} to PSOE`, `${gained} ${unit} pasan al PP y ${lost} al PSOE`, `${gained} ${unit} wechseln zur PP, ${lost} zur PSOE`, `${gained} ${unit} basculent vers le PP, ${lost} vers le PSOE`)
    }

    if (type === 'blend') return say('Where PP, PSOE or Vox beat their average', 'Dónde PP, PSOE o Vox superan su media', 'Wo PP, PSOE oder Vox über ihrem Schnitt liegen', 'Où PP, PSOE ou Vox dépassent leur moyenne')
    if (type === 'multiples') return say('See where the biggest parties are strongest', 'Vea dónde son más fuertes los grandes partidos', 'Sehen Sie, wo die großen Parteien stark sind', 'Voyez où les grands partis sont les plus forts')
    if (type === 'dots') return say('Votes crowd into big cities and along coasts', 'El voto se concentra en las ciudades y las costas', 'Die Stimmen ballen sich in Städten und an Küsten', 'Les voix se concentrent dans les villes et les côtes')

    // maps which weigh places by their people: how many votes come from where a party is first
    if (['faded', 'dorling', 'contiguous'].includes(type)) {
        const held = d3.rollup([...results.values()], (g) => d3.sum(g, (r) => r.valid), (r) => r.winner)
        const first = d3.greatest(parties.filter((p) => p.id !== 'other'), (p) => held.get(p.id) || 0)
        const at = percentOf((100 * (held.get(first.id) || 0)) / d3.sum([...held.values()]))
        const who = subject(first, false)
        return say(`Places where ${first.label} won account for ${at} of votes`, `Donde gana ${who} se emite el ${at} del voto`, `Wo ${who} vorn liegt: ${at} aller Stimmen`, `Là où ${who} est en tête : ${at} des voix`)
    }

    // the map of winners
    const { party: first, areas: count } = leader(results, parties)
    const who = subject(first)
    if (swiping && previous) {
        // and those won by a party which stands within its lists now
        const joined = (groups.find((g) => g.parties.includes(first.id))?.parties || []).filter((id) => !parties.some((p) => p.id === id))
        const earlier = [...previous.results.values()].filter((r) => [first.id, ...joined].includes(r.winner)).length
        const unit = UNITS[level]()
        const a = whole(count)
        const b = whole(earlier)
        if (count > earlier) return say(`${who} leads in ${a} ${unit}, up from ${b}`, `${who} gana en ${a} ${unit}, frente a ${b}`, `${who} vorn in ${a} ${unit}, zuvor ${b}`, `${who} en tête dans ${a} ${unit}, contre ${b}`)
        if (count < earlier) return say(`${who} leads in ${a} ${unit}, down from ${b}`, `${who} gana en ${a} ${unit}, frente a ${b}`, `${who} vorn in ${a} ${unit}, zuvor ${b}`, `${who} en tête dans ${a} ${unit}, contre ${b}`)
    }
    const where = inAreas(count, results.size, level)
    return say(`${who} leads ${where}`, `${who} gana ${where}`, `${who} liegt ${where} vorn`, `${who} en tête ${where}`)
}
