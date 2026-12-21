(function(){
  var doc = document;

  /* ---------- home scroll: title lifts, then volumes rise ---------- */
  var homeHero = doc.querySelector('.home .hero');
  if(homeHero){
    var volumes = doc.querySelector('.volumes');
    var volumesWrap = volumes ? volumes.querySelector('.wrap') : null;
    var reduceHomeMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var homeTicking = false;
    var updateHomeScroll = function(){
      homeTicking = false;
      if(reduceHomeMotion) return;
      var y = window.pageYOffset || doc.documentElement.scrollTop || 0;
      var vh = window.innerHeight || doc.documentElement.clientHeight;
      var heroH = homeHero.offsetHeight || vh;
      var p = Math.max(0, Math.min(1, y / heroH));
      var rise = p * Math.min(heroH * 0.78, vh * 0.78);
      homeHero.style.setProperty('--hero-rise', rise.toFixed(1) + 'px');
      if(volumes && volumesWrap){
        var top = volumes.getBoundingClientRect().top;
        var vp = Math.max(0, Math.min(1, 1 - top / vh));
        var volRise = (1 - vp) * Math.min(64, vh * 0.07);
        volumes.style.setProperty('--vol-rise', volRise.toFixed(1) + 'px');
      }
    };
    if(!reduceHomeMotion){
      window.addEventListener('scroll', function(){
        if(!homeTicking){ homeTicking = true; requestAnimationFrame(updateHomeScroll); }
      }, {passive: true});
      window.addEventListener('resize', updateHomeScroll);
      updateHomeScroll();
    }
  }

  /* ---------- wing-triggered site index ---------- */
  var indexDrawer = doc.getElementById('siteIndex');
  var indexTrigger = doc.getElementById('wingTrigger');
  if(indexDrawer && indexTrigger){
    var indexPanel = indexDrawer.querySelector('.site-index__panel');
    var indexLastFocus = null;
    var openIndex = function(){
      indexLastFocus = doc.activeElement;
      indexDrawer.classList.add('is-open');
      indexDrawer.setAttribute('aria-hidden', 'false');
      indexTrigger.setAttribute('aria-expanded', 'true');
      doc.documentElement.classList.add('index-open');
      if(indexPanel) indexPanel.focus();
    };
    var closeIndex = function(){
      indexDrawer.classList.remove('is-open');
      indexDrawer.setAttribute('aria-hidden', 'true');
      indexTrigger.setAttribute('aria-expanded', 'false');
      doc.documentElement.classList.remove('index-open');
      if(indexLastFocus && indexLastFocus.focus) indexLastFocus.focus();
    };
    indexTrigger.addEventListener('click', function(){
      if(indexDrawer.classList.contains('is-open')) closeIndex(); else openIndex();
    });
    indexDrawer.addEventListener('click', function(e){
      if(e.target.closest && e.target.closest('[data-index-close]')) closeIndex();
    });
    doc.addEventListener('keydown', function(e){
      if(!indexDrawer.classList.contains('is-open')) return;
      if(e.key === 'Escape'){ closeIndex(); return; }
      if(e.key === 'Tab' && indexPanel){
        var focusable = Array.prototype.slice.call(indexPanel.querySelectorAll('a[href], button:not([disabled])'));
        if(!focusable.length) return;
        var firstEl = focusable[0], lastEl = focusable[focusable.length - 1];
        if(e.shiftKey && doc.activeElement === firstEl){ e.preventDefault(); lastEl.focus(); }
        else if(!e.shiftKey && doc.activeElement === lastEl){ e.preventDefault(); firstEl.focus(); }
      }
    });
  }

  /* ---------- accessible tabs ---------- */
  doc.querySelectorAll('[data-tabs]').forEach(function(root){
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    if(!tabs.length) return;
    var panels = tabs.map(function(t){ return doc.getElementById(t.getAttribute('aria-controls')); });

    function select(index, focus){
      tabs.forEach(function(t, j){
        var on = j === index;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if(panels[j]) panels[j].hidden = !on;
      });
      if(focus) tabs[index].focus();
    }

    tabs.forEach(function(t, i){
      t.addEventListener('click', function(){ select(i, false); });
      t.addEventListener('keydown', function(e){
        var next = null;
        if(e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % tabs.length;
        else if(e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + tabs.length) % tabs.length;
        else if(e.key === 'Home') next = 0;
        else if(e.key === 'End') next = tabs.length - 1;
        if(next !== null){ e.preventDefault(); select(next, true); }
      });
    });

    var initial = 0;
    tabs.forEach(function(t, i){ if(t.getAttribute('aria-selected') === 'true') initial = i; });
    select(initial, false);
  });

  /* ---------- seasonal ingredient picker ---------- */
  doc.querySelectorAll('.veg').forEach(function(list){
    list.addEventListener('click', function(e){
      var btn = e.target.closest ? e.target.closest('.veg__item') : null;
      if(!btn) return;
      var panel = list.closest('.tabpanel');
      if(!panel) return;
      var card = panel.querySelector('.side-card');
      if(!card) return;
      var name = btn.getAttribute('data-veg') || btn.textContent.trim();
      var info = (window.VEG_INFO && window.VEG_INFO[name]) || '';
      list.querySelectorAll('.veg__item').forEach(function(b){
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      var nameEl = card.querySelector('[data-veg-name]');
      var descEl = card.querySelector('[data-veg-desc]');
      if(nameEl) nameEl.textContent = name;
      if(descEl) descEl.textContent = info;
      var photo = window.VEG_PHOTO && window.VEG_PHOTO[name];
      var media = card.querySelector('[data-veg-media]');
      var img = card.querySelector('[data-veg-img]');
      if(media && img){
        if(photo){
          img.src = photo.src;
          img.alt = photo.alt;
          media.hidden = false;
        } else {
          media.hidden = true;
        }
      }
      if(window.matchMedia && window.matchMedia('(max-width:900px)').matches && card.scrollIntoView){
        card.scrollIntoView({behavior: 'smooth', block: 'center'});
      }
    });
  });

  /* ---------- reveal on load ---------- */
  /* ---------- team selection ---------- */
  doc.querySelectorAll('.people').forEach(function(group){
    var people = Array.prototype.slice.call(group.querySelectorAll('.person'));
    var timer = null;
    function clearAll(){
      people.forEach(function(p){ p.setAttribute('aria-pressed', 'false'); });
      timer = null;
    }
    function select(person){
      people.forEach(function(p){ p.setAttribute('aria-pressed', p === person ? 'true' : 'false'); });
      if(timer) clearTimeout(timer);
      timer = setTimeout(clearAll, 1000);
    }
    people.forEach(function(p){
      p.addEventListener('click', function(){ select(p); });
      p.addEventListener('keydown', function(e){
        if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); select(p); }
      });
    });
  });

  /* ---------- reveal on load ---------- */
  var items = doc.querySelectorAll('.reveal');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function showAll(){ items.forEach(function(el){ el.classList.add('is-in'); }); }
  if(reduce){ showAll(); }
  else { requestAnimationFrame(function(){ requestAnimationFrame(showAll); }); }

  /* ---------- current year ---------- */
  doc.querySelectorAll('[data-year]').forEach(function(el){ el.textContent = String(new Date().getFullYear()); });
})();
