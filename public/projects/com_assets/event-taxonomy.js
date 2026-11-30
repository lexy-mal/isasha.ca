/**
 * Event-name taxonomy shared by com.html and results.html: age category, dance
 * style, dance, skill level and division, all parsed from the event name.
 * See AGE_CATEGORIES.md, SKILL_LEVELS.md and EVENT_DIVISIONS.md before changing
 * any mapping, and re-verify against every event name in every competition.
 *
 * Loaded as a classic script: top-level const/function declarations are shared
 * globals for the pages' inline scripts. test/extract-com-functions.js reads this
 * file alongside com.html's app script, so the unit tests still cover it.
 */

// Age-category codes embedded in event names (e.g. "AC-JV1 ...", "A-16+ ...").
// See com_assets/AGE_CATEGORIES.md for how this was derived — the codes here
// are a real dancesport age ladder, but AD1-AD5 and YO have no published exact
// boundaries for this competition and are best-effort estimates (flagged below).
// minAge sorts/filters by each bracket's lower bound; open-ended brackets like
// "16 & Over" sort by that same floor, not by an (unknown) upper limit.
const AGE_CATEGORY_MAP = {
    JV1: { label: 'Juvenile I — Under 10', minAge: 0, maxAge: 10 },
    JV2: { label: 'Juvenile II — Ages 10–11', minAge: 10, maxAge: 11 },
    JV:  { label: 'Juvenile — Under 12', minAge: 0, maxAge: 12 },
    JR1: { label: 'Junior I — Ages 12–13', minAge: 12, maxAge: 13 },
    JR:  { label: 'Junior — Ages 12–15', minAge: 12, maxAge: 15 },
    JR2: { label: 'Junior II — Ages 14–15', minAge: 14, maxAge: 15 },
    // Numeric brackets. The trailing +/- in the event name ("A-15-", "A-16+")
    // carries the direction but is dropped by the parse, so direction is fixed
    // per number here. Verified no number is used both ways in current data.
    '6U':  { label: '6 & Under', minAge: 0, maxAge: 6 },
    '7U':  { label: '7 & Under', minAge: 0, maxAge: 7 },
    '7':   { label: 'Ages 7–11', minAge: 7, maxAge: 11 },
    '9U':  { label: '9 & Under', minAge: 0, maxAge: 9 },
    '11U': { label: '11 & Under', minAge: 0, maxAge: 11 },
    U12:   { label: 'Under 12', minAge: 0, maxAge: 12 },
    '15': { label: '15 & Under', minAge: 0, maxAge: 15 },
    '15U': { label: '15 & Under', minAge: 0, maxAge: 15 },
    YTH: { label: 'Youth — Ages 16–18', minAge: 16, maxAge: 18 },
    Y:   { label: 'Youth — Ages 16–18', minAge: 16, maxAge: 18 },
    '12': { label: '12 & Over', minAge: 12 },
    '16': { label: '16 & Over', minAge: 16 },
    U21: { label: 'Under 21 — Ages 19–20', minAge: 19, maxAge: 20 },
    YO:  { label: 'Young Adult (approx.)', minAge: 19, maxAge: 25, approx: true },
    '19': { label: '19 & Over', minAge: 19 },
    AD:  { label: 'Adult (19+)', minAge: 19 },
    AD1: { label: 'Adult I (approx.)', minAge: 19, maxAge: 25, approx: true },
    AD2: { label: 'Adult II (approx.)', minAge: 26, maxAge: 35, approx: true },
    AD3: { label: 'Adult III (approx.)', minAge: 36, maxAge: 45, approx: true },
    AD4: { label: 'Adult IV (approx.)', minAge: 46, maxAge: 55, approx: true },
    AD5: { label: 'Adult V (approx.)', minAge: 56, approx: true },
    '30': { label: '30 & Over', minAge: 30 },
    '36': { label: '36 & Over', minAge: 36 },
    '40': { label: '40 & Over', minAge: 40 },
    '50': { label: '50 & Over', minAge: 50 }
};

// Codes that occupy the age slot but are NOT ages, so they must never be read as
// one. A–H/JB/JU are section/scheduling codes: checked across all 3885 events,
// every letter co-occurs with every proficiency (Bronze, Silver, Gold alike), so
// they encode neither age nor skill. PD ("AC-PD Amateur Pre-Bronze ...") sits in
// the same slot with no published meaning. See AGE_CATEGORIES.md.
// A1/A2/B1/B2/C1/C2/JN/JN1/JN2/S1/S2/S3 (canamgala2026) same story: each
// co-occurs with Bronze, Silver, AND Gold under the identical code, so they're
// CAN-AM's own block/section codes, not a skill ladder — excluded the same way.
// D2/G2 (tordance2026): D2 spans Newcomer→Gold, G2 Newcomer→Silver — same
// section-code signature as plain D/G, so excluded too.
const SKILL_LEVEL_CODES = new Set([
    'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'JB', 'JU', 'PD',
    'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'JN', 'JN1', 'JN2', 'S1', 'S2', 'S3',
    'D2', 'G2'
]);

function getEventAgeCategory(eventName) {
    const match = eventName.match(/^[A-Z]+-([A-Za-z0-9]*)/);
    const code = match ? match[1] : '';
    if (!code || SKILL_LEVEL_CODES.has(code)) return null;
    const cat = AGE_CATEGORY_MAP[code];
    return cat ? { ...cat, code } : null;
}

// Discipline the event is danced in. The four main words are mutually exclusive
// across all 3879 events in both competitions (verified — no event contains more
// than one), so first-match order doesn't matter for them. CLUB and TANGO STYLE are
// a second, separate vocabulary (Hustle/Samba/West Coast Swing under CLUB; Milonga/
// Argentine Tango/Tango Vals under TANGO STYLE) that never co-occurs with the first
// four either. About 8% of events (round-robin combos, freestyle-titled solos) use
// neither and fall through to null, shown in the UI as "Other".
const DANCE_STYLES = [
    { code: 'BALLROOM', label: 'Ballroom', re: /\bBALLROOM\b/i },
    { code: 'LATIN', label: 'Latin', re: /\bLATIN\b/i },
    { code: 'SMOOTH', label: 'Smooth', re: /\bSMOOTH\b/i },
    { code: 'RHYTHM', label: 'Rhythm', re: /\bRHYTHM\b/i },
    { code: 'CLUB', label: 'Club', re: /\bCLUB\b/i },
    { code: 'TANGO_STYLE', label: 'Tango Style', re: /\bTANGO STYLE\b/i }
];

function getEventDanceStyle(eventName) {
    const style = DANCE_STYLES.find(s => s.re.test(eventName));
    return style ? { code: style.code, label: style.label } : null;
}

// The specific dance named in the event (as opposed to the discipline above). Order
// matters: more specific phrases must be checked before the shorter dance name they
// contain (Viennese Waltz before Waltz, Argentine Tango and Tango Vals before Tango),
// same precedence pattern as SKILL_LEVELS. "Chacha"/"Cha Cha" are both spellings used
// in the source data for the same dance and are merged under one canonical label.
// About 22% of events name a multi-dance round ("(W/T/Q)") or a themed freestyle solo
// instead of one dance and fall through to null, shown in the UI as "Multi-Dance".
const DANCES = [
    { code: 'VIENNESE_WALTZ', label: 'Viennese Waltz', re: /\bViennese Waltz\b/i },
    { code: 'ARGENTINE_TANGO', label: 'Argentine Tango', re: /\bArgentine Tango\b/i },
    { code: 'TANGO_VALS', label: 'Tango Vals', re: /\bTango Vals\b/i },
    { code: 'TANGO', label: 'Tango', re: /\bTango\b/i },
    { code: 'WALTZ', label: 'Waltz', re: /\bWaltz\b/i },
    { code: 'FOXTROT', label: 'Foxtrot', re: /\bFoxtrot\b/i },
    { code: 'QUICKSTEP', label: 'Quickstep', re: /\bQuickstep\b/i },
    { code: 'CHA_CHA', label: 'Cha Cha', re: /\bCha[- ]?Cha\b/i },
    { code: 'RUMBA', label: 'Rumba', re: /\bRumba\b/i },
    { code: 'SAMBA', label: 'Samba', re: /\bSamba\b/i },
    { code: 'JIVE', label: 'Jive', re: /\bJive\b/i },
    { code: 'PASO_DOBLE', label: 'Paso Doble', re: /\bPaso Doble\b/i },
    { code: 'MAMBO', label: 'Mambo', re: /\bMambo\b/i },
    { code: 'BOLERO', label: 'Bolero', re: /\bBolero\b/i },
    { code: 'SALSA', label: 'Salsa', re: /\bSalsa\b/i },
    { code: 'BACHATA', label: 'Bachata', re: /\bBachata\b/i },
    { code: 'MILONGA', label: 'Milonga', re: /\bMilonga\b/i },
    { code: 'MERENGUE', label: 'Merengue', re: /\bMerengue\b/i },
    { code: 'WEST_COAST_SWING', label: 'West Coast Swing', re: /\bWest Coast Swing\b/i },
    { code: 'HUSTLE', label: 'Hustle', re: /\bHustle\b/i },
    { code: 'TWO_STEP', label: '2 Step', re: /\b2 Step\b/i }
];

function getEventDanceName(eventName) {
    const dance = DANCES.find(d => d.re.test(eventName));
    return dance ? { code: dance.code, label: dance.label } : null;
}

// Proficiency ladder. The letter code after the first dash (A–H, JB, JU) is NOT a
// proficiency — checked against all 3885 events, every letter co-occurs with every
// metal, so it is a scheduling/section code. The real level is the word in the event
// text. Matching is done on the English half of the bilingual pairs ("Or / Gold",
// "Argent / Silver", "Ouvert / Open"), verified to always be present; Débutant is the
// one French token that can stand alone, so it is matched directly.
const SKILL_LEVELS = [
    { rank: 0, label: 'Newcomer / Beginner', re: /\b(?:Newcomer|Beginner|D[ée]butant)\b/i },
    // Must be its own tier below Bronze: "Pre-Bronze" contains a word-boundary
    // "Bronze", so without this it silently ranked identical to Bronze (158 events).
    { rank: 1, label: 'Pre-Bronze',          re: /\bPr[ée]-?\s*Br(?:onze|\.)/i },
    { rank: 2, label: 'Bronze',              re: /\bBronze\b/i },
    { rank: 3, label: 'Silver',              re: /\b(?:Silver|Argent)\b/i },
    { rank: 4, label: 'Gold',                re: /\bGold\b/i },
    { rank: 5, label: 'Novice',              re: /\bNovice\b/i },
    { rank: 6, label: 'Pre-Championship',    re: /\bPre-?Champ/i },
    // openIsTheLevel: at this tier "Open" is the level itself, not a modifier, so
    // it must not also be reported as one (that read "Open (Open)"). Flagged on the
    // entry rather than compared against a hardcoded rank number, which silently
    // broke once already when inserting a tier renumbered the ladder underneath it.
    { rank: 7, label: 'Open',                re: /\b(?:Open|Ouvert)\b/i, openIsTheLevel: true },
    // Top competitive tier. Only reached when no metal is named — a metal always
    // wins, so "...Pro-Am CLUB Salsa Championship" stays Bronze (the word is just
    // title decoration there), while a bare 'AMATEUR BALLROOM "NATIONAL CHAMP"'
    // lands here instead of falling through to unranked.
    { rank: 8, label: 'Championship',        re: /\b(?:Championships?|Championnat|NATIONAL CHAMP)\b/i },
    { rank: 9, label: 'Five Star',           re: /\bFive Star\b/i }
];

// Evaluation order ≠ rank order, and the order encodes three precedence rules:
//   1. A syllabus metal beats the Open/Closed modifier AND beats a "Championship"
//      in the title, so "Open Bronze" and "…Salsa Championship" both rank as Bronze.
//   2. Pre-Bronze before Bronze, and Pre-Championship before Championship, since
//      each of those pairs is a substring of the other.
//   3. Championship before bare Open, so "Open Amateur … Championship" ranks as
//      Championship (an Open Championship is the pinnacle, not a plain Open).
// Bare Open is tested last: it's the graduated post-syllabus tier, only reached
// when nothing more specific is named.
const SKILL_LEVEL_LOOKUP_ORDER = [9, 6, 5, 0, 1, 2, 3, 4, 8, 7];

function getEventSkillLevel(eventName) {
    for (const idx of SKILL_LEVEL_LOOKUP_ORDER) {
        const level = SKILL_LEVELS[idx];
        if (!level.re.test(eventName)) continue;
        // Sub-levels like "Bronze 1" / "Bronze 2" step within the same metal.
        const subMatch = eventName.match(new RegExp(level.re.source + '\\s*(\\d)', 'i'));
        // Closed sits below Open at the same metal (Bronze, Open Bronze, Silver…).
        const isOpen = /\b(?:Open|Ouvert)\b/i.test(eventName);
        // See openIsTheLevel in SKILL_LEVELS above.
        const isOpenTheLevel = level.openIsTheLevel === true;
        return {
            rank: level.rank,
            label: level.label,
            sublevel: subMatch ? parseInt(subMatch[1], 10) : 0,
            openRank: isOpen ? 1 : 0,
            modifier: isOpenTheLevel ? null
                : (isOpen ? 'Open' : (/\b(?:Closed|Ferm[ée])\b/i.test(eventName) ? 'Closed' : null))
        };
    }
    return null;
}

function getEventDivision(eventName) {
    // Classify events into divisions: Standard, NATIONAL, Championship, Five Star,
    // CLUB, PRO, Rising Star, Prechamp
    // Order matters: "Championship" is frequently just title decoration on an
    // event whose real division is Five Star or CLUB ("...Pro-Am Five Star LATIN
    // Championship"). Checking it first mislabelled 28 of 50 matches, so the
    // specific markers are tested first and the generic word is the last resort.
    if (eventName.startsWith('PRO ')) return 'PRO';
    if (/Five Star/.test(eventName)) return 'Five Star';
    if (/\bCLUB\b/.test(eventName)) return 'CLUB';
    if (/NATIONAL/.test(eventName)) return 'NATIONAL';
    if (/Rising Star/.test(eventName)) return 'Rising Star';
    if (/Prechamp|Pre-Champ/.test(eventName)) return 'Prechamp';
    if (/Championship|Championnat/.test(eventName)) return 'Championship';
    return 'Standard';
}
