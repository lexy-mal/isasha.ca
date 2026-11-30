/**
 * Competition Manager - Handles switching between different dance competitions
 * Loads competition metadata and manages data paths
 */

class CompetitionManager {
  constructor() {
    this.competitions = [];
    this.activeCompetition = null;
    this.storageKey = 'danceActiveCompetition';
    this.defaultSeenKey = 'danceDefaultCompetitionSeen';
  }

  async load() {
    try {
      const res = await fetch('/projects/com_assets/competitions.json');
      const data = await res.json();
      this.competitions = data.competitions || [];

      // Default = competitions.json "defaultCompetition", else first non-archived.
      const defaultComp =
        this.competitions.find(c => c.id === data.defaultCompetition) ||
        this.competitions.find(c => !c.archived) ||
        this.competitions[0];

      // A saved pick only sticks while the default it was made under is unchanged:
      // when defaultCompetition moves to a new comp, every returning visitor is
      // switched to it once; after that, manual switches persist as before.
      const saved = localStorage.getItem(this.storageKey);
      const seenDefault = localStorage.getItem(this.defaultSeenKey);
      const savedComp = seenDefault === defaultComp?.id
        ? this.competitions.find(c => c.id === saved)
        : null;

      this.activeCompetition = savedComp || defaultComp;

      if (this.activeCompetition) {
        localStorage.setItem(this.storageKey, this.activeCompetition.id);
      }
      if (defaultComp) {
        localStorage.setItem(this.defaultSeenKey, defaultComp.id);
      }

      return this.competitions;
    } catch (e) {
      console.error('Failed to load competitions:', e);
      return [];
    }
  }

  getActive() {
    return this.activeCompetition;
  }

  setActive(competitionId) {
    const comp = this.competitions.find(c => c.id === competitionId);
    if (comp) {
      this.activeCompetition = comp;
      localStorage.setItem(this.storageKey, competitionId);
      return true;
    }
    return false;
  }

  getDataPath(filename) {
    if (!this.activeCompetition) return `/projects/com_assets/${filename}`;
    return `/projects/com_assets/${this.activeCompetition.id}/${filename}`;
  }

  // 'YYYY-MM-DD' parsed as a LOCAL date: new Date('2026-11-28') is UTC midnight,
  // which renders as Nov 27 anywhere west of Greenwich.
  static parseDate(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }

  // "Nov 28–29, 2026", "Aug 27 – Sep 2, 2026", "Dec 30, 2026 – Jan 2, 2027", "Jun 12, 2026"
  static formatDateRange(start, end) {
    const s = CompetitionManager.parseDate(start);
    const e = CompetitionManager.parseDate(end) || s;
    if (!s) return '';
    const mon = d => d.toLocaleDateString('en-US', { month: 'short' });
    if (s.getTime() === e.getTime()) return `${mon(s)} ${s.getDate()}, ${s.getFullYear()}`;
    if (s.getFullYear() !== e.getFullYear()) {
      return `${mon(s)} ${s.getDate()}, ${s.getFullYear()} – ${mon(e)} ${e.getDate()}, ${e.getFullYear()}`;
    }
    if (s.getMonth() === e.getMonth()) return `${mon(s)} ${s.getDate()}–${e.getDate()}, ${s.getFullYear()}`;
    return `${mon(s)} ${s.getDate()} – ${mon(e)} ${e.getDate()}, ${s.getFullYear()}`;
  }

  getActiveDateRange() {
    const c = this.activeCompetition;
    return c ? CompetitionManager.formatDateRange(c.startDate, c.endDate) : '';
  }

  // Competition with the latest startDate (ties/undated fall back to list order).
  getMostRecent() {
    let best = null;
    for (const c of this.competitions) {
      if (!best || (c.startDate || '') > (best.startDate || '')) best = c;
    }
    return best;
  }

  // True when the most recent competition already has published results — i.e.
  // nothing newer is still waiting to be danced. Probes the file rather than
  // trusting `hasResults`, because the daily scrape adds results without touching
  // competitions.json. Static hosts answer missing files with a 200 HTML fallback,
  // so content-type is the real existence check.
  async mostRecentHasResults() {
    const latest = this.getMostRecent();
    if (!latest) return false;
    try {
      const res = await fetch(`/projects/com_assets/${latest.id}/person_results.json`);
      if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return false;
      const data = await res.json();
      return Object.keys(data || {}).length > 0;
    } catch (e) {
      return false;
    }
  }

  getCompetitionName() {
    return this.activeCompetition?.name || 'Dance Competition';
  }

  // Render a competition selector UI
  renderSelector(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    let html = '<select id="competitionSelect" onchange="window.competitionManager.onSelectChange()" style="padding:8px 12px;background:var(--bg-secondary);border:1px solid var(--bg-tertiary);border-radius:4px;color:var(--text-primary);cursor:pointer;font-size:0.9em;">';

    this.competitions.forEach(comp => {
      const selected = comp.id === (this.activeCompetition?.id) ? 'selected' : '';
      const archived = comp.archived ? ' (archive)' : '';
      const dates = CompetitionManager.formatDateRange(comp.startDate, comp.endDate);
      html += `<option value="${comp.id}" ${selected}>${comp.name}${dates ? ' · ' + dates : ''}${archived}</option>`;
    });

    html += '</select>';
    container.innerHTML = html;
  }

  onSelectChange() {
    const select = document.getElementById('competitionSelect');
    if (select) {
      const newCompId = select.value;
      if (this.setActive(newCompId)) {
        // Update title immediately
        document.getElementById('competitionTitle').textContent = this.getCompetitionName();
        // Reload data
        if (window.loadData) {
          window.loadData();
        }
      } else {
        // Revert dropdown if setActive failed
        this.renderSelector('competitionSelector');
      }
    }
  }
}

/**
 * Favorite competitors, shared by com.html and results.html. Keyed by name and
 * NOT per competition: the same dancers show up across competitions, so a
 * favorite made at one should stay pinned at the next.
 */
const Favorites = {
  key: 'danceFavoriteCompetitors',
  _cache: null,   // Set of stored display names (what localStorage holds)
  _keys: null,    // Set of normalized match keys derived from _cache
  // Match key: the same dancer is sometimes spelled with/without accents or
  // hyphens across competitions ("Malashenko, André" / "Malashenko, Andre",
  // "Ann-Marie" / "Ann Marie"), so compare on letters only. Deliberately NOT
  // fuzzy: "Kovalenko, Maria" and "Kovalenko, Daria" are different people.
  norm(name) {
    return String(name).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z,]/g, '');
  },
  all() {
    if (this._cache) return this._cache;
    let list = [];
    try { list = JSON.parse(localStorage.getItem(this.key) || '[]'); } catch (e) { /* private mode */ }
    this._cache = new Set(Array.isArray(list) ? list : []);
    this._keys = new Set([...this._cache].map(n => this.norm(n)));
    return this._cache;
  },
  has(name) { this.all(); return this._keys.has(this.norm(name)); },
  toggle(name) {
    const set = this.all();
    const k = this.norm(name);
    if (this._keys.has(k)) {
      // Unstar every stored spelling of this person, not just this one.
      for (const n of [...set]) if (this.norm(n) === k) set.delete(n);
      this._keys.delete(k);
    } else {
      set.add(name);
      this._keys.add(k);
    }
    try { localStorage.setItem(this.key, JSON.stringify([...set])); } catch (e) { /* session-only */ }
    return this._keys.has(k);
  },
  // Stable partition: favorites first, each group keeping the caller's order —
  // so pinning never fights the active sort (alphabetical, medals, …).
  pinFirst(items, nameOf = x => x) {
    const fav = [], rest = [];
    for (const it of items) (this.has(nameOf(it)) ? fav : rest).push(it);
    return fav.concat(rest);
  },
  starHtml(name, extraClass = '') {
    const on = this.has(name);
    const safe = String(name).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
    return `<button type="button" class="fav-star${on ? ' on' : ''}${extraClass ? ' ' + extraClass : ''}" ` +
      `title="${on ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${on}" ` +
      `onclick="event.stopPropagation(); window.onFavoriteToggle && window.onFavoriteToggle('${safe}')">${on ? '★' : '☆'}</button>`;
  },
};
window.Favorites = Favorites;

// Global instance
window.competitionManager = new CompetitionManager();
