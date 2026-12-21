(function(){
  var doc = document;

  /* ---------- home hero scroll ---------- */
  var hero = doc.querySelector('.hero');
  if(hero){
    var reduceHeroMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var heroTicking = false;
    var updateHero = function(){
      heroTicking = false;
      if(reduceHeroMotion) return;
      var y = window.pageYOffset || doc.documentElement.scrollTop || 0;
      var shift = Math.min(y * 0.32, window.innerHeight * 0.42);
      hero.style.setProperty('--hero-shift', shift.toFixed(1) + 'px');
    };
    if(!reduceHeroMotion){
      window.addEventListener('scroll', function(){
        if(!heroTicking){ heroTicking = true; requestAnimationFrame(updateHero); }
      }, {passive: true});
      window.addEventListener('resize', updateHero);
      updateHero();
    }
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
