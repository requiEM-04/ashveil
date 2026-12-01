// Nachbau des Supabase-Clients für lokale Tests: Konten (mit Metadaten), wisp_spielstand, wisp_speichern.
(function () {
  const L = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
  };
  const warte = (ms = 15) => new Promise(r => setTimeout(r, ms));
  function createClient(url, key, opts) {
    const sk = opts.auth.storageKey;
    const uid = () => L.get(sk, null)?.user?.id;
    const auth = {
      async getSession() { return { data: { session: L.get(sk, null) } }; },
      async signUp({ email, password, options }) {
        await warte(60);
        const users = L.get('fake.users', {});
        if (users[email]) return { data: {}, error: { message: 'User already registered' } };
        const id = crypto.randomUUID();
        users[email] = { id, password, meta: options.data };
        L.set('fake.users', users);
        const session = { user: { id, email, user_metadata: options.data } };
        L.set(sk, session);
        return { data: { session, user: session.user }, error: null };
      },
      async signInWithPassword({ email, password }) {
        await warte(60);
        const u = L.get('fake.users', {})[email];
        if (!u || u.password !== password) return { data: {}, error: { message: 'Invalid login credentials' } };
        const session = { user: { id: u.id, email, user_metadata: u.meta } };
        L.set(sk, session);
        return { data: { session, user: session.user }, error: null };
      },
      async signOut() { localStorage.removeItem(sk); return { error: null }; },
      onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; },
    };
    function from(table) {
      const api = {
        select() { return api; },
        maybeSingle() {
          return (async () => {
            await warte();
            if (table !== 'wisp_spielstand') return { data: null, error: { message: 'unbekannte Tabelle ' + table } };
            const r = L.get('fake.wisp_spielstand', {})[uid()];
            return { data: r || null, error: null };
          })();
        },
      };
      return api;
    }
    return {
      auth, from,
      async rpc(name, a) {
        await warte();
        if (!uid()) return { data: null, error: { message: 'Nicht angemeldet' } };
        if (name === 'wisp_speichern') {
          const alle = L.get('fake.wisp_spielstand', {}), alt = alle[uid()];
          if (JSON.stringify(a.p_daten).length > 200000) return { data: null, error: { message: 'Spielstand zu groß' } };
          if (alt && Date.now() - new Date(alt.gespeichert).getTime() < 3000) return { data: null, error: { message: 'Zu schnell gespeichert' } };
          alle[uid()] = { daten: a.p_daten, version: a.p_version, gespeichert: new Date().toISOString() };
          L.set('fake.wisp_spielstand', alle);
          L.set('fake.speicherungen', L.get('fake.speicherungen', 0) + 1);
          return { data: new Date().toISOString(), error: null };
        }
        return { data: null, error: { message: 'unbekannte Funktion ' + name } };
      },
    };
  }
  window.supabase = { createClient };
})();
