// supabase.js (vendor) einmal je Seite laden, egal wer zuerst fragt (Konto oder Mehrspieler-Kanäle)
let laden = null;
export function supabaseLaden() {
  if (window.supabase) return Promise.resolve(window.supabase);
  laden ||= new Promise((ok, fehl) => {
    const s = document.createElement('script');
    s.src = new URL('../../../vendor/supabase.js', import.meta.url).href;
    s.onload = () => ok(window.supabase);
    s.onerror = () => { laden = null; fehl(new Error('supabase.js fehlt')); };
    document.head.appendChild(s);
  });
  return laden;
}
