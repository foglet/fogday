/* Pitch contour for /zhxx (replaces the bar visualizer on the card).
   Each clip is decoded at 16 kHz, its pitch (F0) tracked with YIN every 10 ms, cleaned (octave jumps, short blips,
   a 5-point median), then drawn in semitones scaled to the voice's own range, so every voice fills the height and the
   tone shape reads the same for high and low voices. The line draws in time with the audio and stays on screen after
   it ends, until the word changes. Gaps are unvoiced sounds (s, sh, x, pauses). */
(() => {
  const H = 96, RED = '#c41e3a', INK = '#1f5c4a', GRID = '#d9d3c4';
  canvas.style.height = H + 'px';
  canvas.style.maxWidth = '340px';
  canvas.style.margin = '0 auto';
  document.getElementById('bars').style.height = H + 'px';

  const cache = new Map();   // src -> Promise<track>
  let track = null, trackSrc = '', trackWord = '';

  function yin(x, sr){
    const W = Math.round(sr * .04), hop = Math.round(sr * .01), tMin = Math.floor(sr / 500), tMax = Math.ceil(sr / 65);
    const out = [], d = new Float32Array(tMax + 1);
    let peak = 0; for(let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
    for(let s = 0; s + W + tMax < x.length; s += hop){
      let e = 0; for(let i = 0; i < W; i++) e += x[s + i] * x[s + i];
      const rms = Math.sqrt(e / W), t = (s + W / 2) / sr;
      if(rms < peak * .025){ out.push({t, f: 0}); continue; }
      d[0] = 1; let run = 0, best = -1;
      for(let tau = 1; tau <= tMax; tau++){
        let sum = 0; for(let i = 0; i < W; i++){ const v = x[s + i] - x[s + i + tau]; sum += v * v; }
        run += sum; d[tau] = run ? sum * tau / run : 1;
      }
      for(let tau = tMin; tau <= tMax; tau++){
        if(d[tau] < .15){ while(tau + 1 <= tMax && d[tau + 1] < d[tau]) tau++; best = tau; break; }
      }
      if(best < 0){ out.push({t, f: 0}); continue; }
      const a = d[best - 1], b = d[best], c = d[best + 1] ?? b, den = a + c - 2 * b;
      const tau = den ? best + (a - c) / (2 * den) : best;
      out.push({t, f: sr / tau});
    }
    return out;
  }

  function clean(fr){
    let st = fr.map(p => p.f ? 12 * Math.log2(p.f / 100) : null);
    const voiced = st.filter(v => v != null).sort((a, b) => a - b);
    if(voiced.length < 5) return null;
    const med = voiced[voiced.length >> 1];
    /* Octave errors: a jump of about an octave from the previous voiced frame (within 60 ms) is folded back; anything
       still jumping more than 6 semitones in 10 ms, or far outside the voice's range, is dropped. Real tone moves
       (a 2nd tone rising, a 4th falling) are smooth, so they pass. */
    let prev = null, gap = 99;
    st = st.map(v => {
      if(v == null){ gap++; return null; }
      const ref = gap <= 6 && prev != null ? prev : med;
      for(const k of [-12, 12]) if(Math.abs(v + k - ref) < Math.abs(v - ref) - 6) v += k;
      if((gap <= 6 && prev != null && Math.abs(v - prev) > 6) || Math.abs(v - med) > 14){ gap++; return null; }
      prev = v; gap = 0; return v;
    });
    for(let i = 0; i < st.length;){   // drop voiced runs shorter than 40 ms
      if(st[i] == null){ i++; continue; }
      let j = i; while(j < st.length && st[j] != null) j++;
      if(j - i < 4) for(let k = i; k < j; k++) st[k] = null;
      i = j;
    }
    const sm = st.map((v, i) => { if(v == null) return null;
      const w = st.slice(Math.max(0, i - 2), i + 3).filter(x => x != null).sort((a, b) => a - b); return w[w.length >> 1]; });
    const vs = sm.filter(v => v != null).sort((a, b) => a - b);
    if(vs.length < 5) return null;
    const lo = vs[Math.floor(vs.length * .02)], hi = vs[Math.ceil(vs.length * .98) - 1];
    const first = sm.findIndex(v => v != null), last = sm.length - 1 - [...sm].reverse().findIndex(v => v != null);
    return {t: fr.map(p => p.t), st: sm, lo, hi: Math.max(hi, lo + 4), t0: Math.max(0, fr[first].t - .06), t1: fr[last].t + .06};
  }

  function analyse(src){
    if(!cache.has(src)) cache.set(src, (async () => {
      const buf = await (await fetch(src)).arrayBuffer();
      const oc = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 16000);
      const ab = await new Promise((ok, no) => { const p = oc.decodeAudioData(buf, ok, no); if(p && p.catch) p.catch(no); });
      return clean(yin(ab.getChannelData(0), ab.sampleRate));
    })().catch(e => { console.warn('pitch', e); return null; }));
    return cache.get(src);
  }

  const word = () => data[n][0];
  audio.addEventListener('play', () => {
    const src = audio.src, w = word();
    if(src === trackSrc) return;
    trackSrc = src; trackWord = w; track = null;
    analyse(src).then(tr => { if(trackSrc === src){ track = tr; if(!raf) drawWave(); } });
  });

  /* Replaces the page's bar drawing: the page calls drawWave() on play, on stop and on resize. */
  drawWave = function(){
    try{
      const w = canvas.clientWidth || 320, d = devicePixelRatio || 1;
      if(canvas.width !== Math.round(w * d) || canvas.height !== Math.round(H * d)){ canvas.width = Math.round(w * d); canvas.height = Math.round(H * d); }
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, H);
      if(trackWord !== word()){ track = null; trackSrc = ''; }   // a new word: clear the old line
      const pad = 8, top = pad, bot = H - pad;
      /* Five faint levels (Chao tone letters 1 low – 5 high) across the voice's own range. */
      ctx.strokeStyle = GRID; ctx.lineWidth = .5;
      for(let k = 0; k < 5; k++){ const y = Math.round(top + (bot - top) * k / 4) + .5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      if(!track){ if(playing) raf = requestAnimationFrame(drawWave); else raf = 0; return; }
      const {t, st, lo, hi, t0, t1} = track, X = s => (s - t0) / (t1 - t0) * w, Y = v => bot - (v - lo) / (hi - lo) * (bot - top);
      const now = playing && audio.duration ? audio.currentTime : Infinity;
      ctx.strokeStyle = RED; ctx.lineWidth = 2.5; ctx.lineJoin = ctx.lineCap = 'round';
      ctx.beginPath(); let on = false, hx = null, hy = null;
      for(let i = 0; i < t.length; i++){
        if(t[i] > now) break;
        if(st[i] == null){ on = false; continue; }
        const x = X(t[i]), y = Y(Math.min(hi, Math.max(lo, st[i])));
        if(on) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        on = true; hx = x; hy = y;
      }
      ctx.stroke();
      if(playing && hx != null){ ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(hx, hy, 3.5, 0, 7); ctx.fill(); }
      raf = playing ? requestAnimationFrame(drawWave) : 0;
    }catch(e){ console.warn('pitch draw', e); }
  };
  /* A new word clears the line at once. */
  const show0 = show; show = function(i){ show0(i); drawWave(); };
  drawWave();
  window.__pitch = {analyse};   // for testing
})();
