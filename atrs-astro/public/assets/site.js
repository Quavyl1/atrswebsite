/* Site behaviour: services dropdown, scroll reveal, accordions, filtering, service finder, reading progress.
   Everything works without JavaScript except the animations and the finder. */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // 1. Services dropdown: click the arrow to toggle, Escape closes, arrow keys move between items.
  $$('[data-dd]').forEach(function (dd) {
    var btn = dd.querySelector('.dd-btn'), items = $$('.dd-item, .dd-all', dd);
    function setOpen(open) { dd.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); }
    btn.addEventListener('click', function () { dd.classList.remove('closed'); setOpen(!dd.classList.contains('open')); });
    dd.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'mouse') return; dd.classList.remove('closed'); btn.setAttribute('aria-expanded', 'true'); });
    dd.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'mouse') return; dd.classList.remove('closed'); setOpen(false); btn.setAttribute('aria-expanded', 'false'); });
    dd.addEventListener('focusout', function (e) { if (!dd.contains(e.relatedTarget)) { dd.classList.remove('closed'); setOpen(false); } });
    dd.addEventListener('keydown', function (e) {
      var i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { dd.classList.add('closed'); setOpen(false); btn.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); dd.classList.remove('closed'); (items[i + 1] || items[0]).focus(); }
      else if (e.key === 'ArrowUp' && i >= 0) { e.preventDefault(); (items[i - 1] || btn).focus(); }
    });
    document.addEventListener('click', function (e) { if (!dd.contains(e.target)) setOpen(false); });
  });

  // 2. Scroll reveal with a gentle stagger.
  var targets = [];
  $$('[data-stagger]').forEach(function (g) { Array.prototype.forEach.call(g.children, function (c, i) { c.style.setProperty('--i', i); c.classList.add('reveal'); }); });
  targets = $$('.reveal');
  function show(el) { el.classList.add('in'); setTimeout(function () { el.classList.remove('reveal'); }, 1100); }
  if (!('IntersectionObserver' in window) || reduce) { targets.forEach(show); }
  else {
    var io = new IntersectionObserver(function (entries) { entries.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }); }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    targets.forEach(function (t) { io.observe(t); });
  }

  // 3. "What you receive" accordions.
  $$('[data-acc]').forEach(function (b) {
    b.addEventListener('click', function () {
      var open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(open));
      document.getElementById(b.getAttribute('aria-controls')).classList.toggle('open', open);
    });
  });

  // 4. Filter by pillar, with cards fading out and popping back in.
  var cards = $$('.svc-card');
  function filter(f) {
    var shown = 0;
    cards.forEach(function (c) {
      var match = f === 'all' || c.dataset.pillar === f, hidden = c.classList.contains('hidden');
      if (match && hidden) { c.classList.remove('hidden', 'is-leaving'); c.style.setProperty('--i', shown); if (!reduce) { c.classList.add('is-entering'); setTimeout(function () { c.classList.remove('is-entering'); }, 700); } }
      else if (!match && !hidden) { if (reduce) { c.classList.add('hidden'); } else { c.classList.add('is-leaving'); setTimeout(function () { c.classList.add('hidden'); }, 220); } }
      if (match) shown++;
    });
  }
  $$('[data-filter]').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-filter]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      filter(b.dataset.filter);
    });
  });

  // 5. "Not sure where to start?" finder: highlights the matching service and links to it.
  var result = document.getElementById('finder-result');
  $$('[data-need]').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-need]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      cards.forEach(function (c) { c.classList.remove('is-match'); });
      var card = document.getElementById('svc-' + b.dataset.need);
      if (!card) return;
      var all = document.querySelector('[data-filter="all"]'); if (all && all.getAttribute('aria-pressed') !== 'true') all.click();
      setTimeout(function () {
        card.classList.add('is-match');
        card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
        var name = card.querySelector('h2').textContent;
        if (result) result.innerHTML = 'Start with <strong>' + name + '</strong>.<a href="#/services/' + b.dataset.need + '/">Open the service page &rarr;</a>';
        var link = result && result.querySelector('a'); if (link && window.__routeLink) link.setAttribute('href', window.__routeLink(link.getAttribute('href')));
      }, 260);
    });
  });

  // 6. Reading progress bar on service pages.
  var bars = $$('.progress span');
  if (bars.length && !reduce) {
    var ticking = false;
    var update = function () {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight, p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      bars.forEach(function (s) { if (s.offsetParent !== null) s.style.transform = 'scaleX(' + p + ')'; });
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('hashchange', function () { setTimeout(update, 50); });
  }

  // 7. Animated figures: numbers count up and the ticks, road and dots fill as each frame scrolls into view.
  var stats = $$('[data-stat]');
  function runStat(box) {
    box.classList.add('run');
    $$('[data-count]', box).forEach(function (el) {
      var end = +el.dataset.count, suffix = el.dataset.suffix || '', dur = 1900, t0 = null;
      if (reduce) { el.textContent = end + suffix; return; }
      (function step(t) { if (t0 === null) t0 = t; var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(end * e) + (p < 1 ? '' : suffix); if (p < 1) requestAnimationFrame(step); })(performance.now());
    });
    var pieces = $$('.ticks i, .dots i', box);
    pieces.forEach(function (i, n) { setTimeout(function () { i.classList.add('lit'); }, reduce ? 0 : 150 + n * (1500 / pieces.length)); });
  }
  if (stats.length) {
    stats.forEach(function (b) { if (!reduce) $$('[data-count]', b).forEach(function (el) { el.textContent = '0' + (el.dataset.suffix || ''); }); });
    if (reduce || !('IntersectionObserver' in window)) { stats.forEach(runStat); }
    else {
      var so = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { runStat(e.target); so.unobserve(e.target); } }); }, { threshold: 0.45 });
      stats.forEach(function (b) { so.observe(b); });
    }
  }
})();

;
// Forms: validate, then post to the server. Proposal requests send files as multipart form data; the newsletter sends JSON.
(function () {
  var MAX_BYTES = 10 * 1024 * 1024, MAX_FILES = 5, OK = /\.(pdf|docx?|xlsx?|zip)$/i;
  function size(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // File picker: list the chosen files, flag problems, and accept drag and drop.
  document.querySelectorAll('input[type=file]').forEach(function (input) {
    var field = input.closest('.field'), list = field.querySelector('.file-list'), drop = field.querySelector('.drop');
    function render() {
      var files = Array.prototype.slice.call(input.files), problems = 0;
      list.innerHTML = files.map(function (f, i) {
        var bad = !OK.test(f.name) || f.size > MAX_BYTES || i >= MAX_FILES; if (bad) problems++;
        var note = !OK.test(f.name) ? 'Unsupported file type' : f.size > MAX_BYTES ? 'Over 10 MB' : i >= MAX_FILES ? 'Too many files' : size(f.size);
        return '<li class="' + (bad ? 'bad' : '') + '"><span>' + esc(f.name) + '</span><span>' + note + '</span></li>';
      }).join('');
      input.setCustomValidity(problems ? 'Please remove the files marked in red.' : '');
    }
    input.addEventListener('change', render);
    if (drop) {
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
      drop.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files.length) { input.files = e.dataTransfer.files; render(); } });
    }
    input.form.addEventListener('reset', function () { setTimeout(render, 0); });
  });

  document.querySelectorAll('form[data-form]').forEach(function (form) {
    var status = form.querySelector('[data-status]'), button = form.querySelector('button[type=submit]'), kind = form.dataset.form;
    function say(msg, state) { if (status) { status.textContent = msg; status.dataset.state = state; } }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); say('Please complete the highlighted fields.', 'err'); return; }
      var fd = new FormData(form);
      if (fd.get('website')) { form.reset(); say('Thank you.', 'ok'); return; } // honeypot
      var SB = 'https://ulufugwhojiuqcgemkpf.supabase.co/rest/v1/', KEY = 'sb_publishable_qSzFJB9DA8dr8YKDHPZjbg_eH47ywPt';
      var table, data;
      if (kind === 'proposal') { table = 'proposal_requests'; data = { name: fd.get('name'), organisation: fd.get('organisation'), email: fd.get('email'), message: fd.get('message') }; }
      else if (kind === 'capability') { table = 'capability_requests'; data = { email: fd.get('email') }; }
      else { table = 'newsletter_subscribers'; data = { email: fd.get('email'), topics: fd.getAll('fields') }; }
      button.disabled = true; say('Sending...', 'ok');
      fetch(SB + table, { method: 'POST', headers: { 'apikey': KEY, 'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' }, body: JSON.stringify(data) })
        .then(function (r) {
          if (r.ok) {
            if (typeof window.gtag === 'function' && window.__atrsAnalyticsAllowed === true) {
              window.gtag('event', kind === 'proposal' ? 'generate_lead' : kind === 'capability' ? 'capability_download' : 'newsletter_signup', { form_type: kind, page_path: window.location.pathname });
            }
            form.reset();
            if (kind === 'proposal') {
              say('Thank you. A lead engineer will reply within 24 hours. If you have ToR or tender documents, please email them to info@atrseng.co.ke.', 'ok');
            } else if (kind === 'capability') {
              say('Thank you! Your download is starting now...', 'ok');
              try {
                var dl = document.createElement('a');
                dl.href = '/capability-statement.pdf';
                dl.download = 'ATRS-Capability-Statement.pdf';
                dl.target = '_blank';
                document.body.appendChild(dl);
                dl.click();
                setTimeout(function () { document.body.removeChild(dl); }, 500);
              } catch (e) {
                window.open('/capability-statement.pdf', '_blank');
              }
            } else {
              say('Thank you. You are subscribed.', 'ok');
            }
          }
          else if (r.status === 409) { say('This email is already subscribed.', 'ok'); form.reset(); }
          else { say('Something went wrong. Please try again or email us directly.', 'err'); }
        })
        .catch(function () { say('We could not reach the server. Please try again or email info@atrseng.co.ke.', 'err'); })
        .finally(function () { button.disabled = false; });
    });
  });
})();

;
(function(){var cards=[].slice.call(document.querySelectorAll('.prj-card'));
document.querySelectorAll('[data-pfilter]').forEach(function(b){b.addEventListener('click',function(){
document.querySelectorAll('[data-pfilter]').forEach(function(x){x.setAttribute('aria-pressed',String(x===b));});
var f=b.dataset.pfilter;cards.forEach(function(c){c.hidden=f!=='all'&&(' '+c.dataset.tags+' ').indexOf(' '+f+' ')===-1;});});});})();
;(function(){
  var tiles = [].slice.call(document.querySelectorAll('.prj-tile'));
  if (!tiles.length) return;
  function closeAll(except){ tiles.forEach(function(t){ if(t!==except) t.classList.remove('open'); }); }
  tiles.forEach(function(t){
    t.addEventListener('click', function(e){
      if (e.target.closest('a')) return;
      var opening = !t.classList.contains('open');
      closeAll(t); t.classList.toggle('open', opening);
    });
    t.addEventListener('keydown', function(e){
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t.classList.toggle('open'); }
      if (e.key === 'Escape') t.classList.remove('open');
    });
  });
  document.addEventListener('click', function(e){ if(!e.target.closest('.prj-tile')) closeAll(); });
})();
