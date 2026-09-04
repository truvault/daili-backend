document.addEventListener('DOMContentLoaded', function () {
  var burger = document.getElementById('burger');
  var navMobile = document.getElementById('navMobile');

  if (burger && navMobile) {
    burger.addEventListener('click', function () {
      var isOpen = navMobile.classList.toggle('open');
      burger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    navMobile.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        navMobile.classList.remove('open');
        burger.setAttribute('aria-expanded', 'false');
      });
    });
  }

  var yearEl = document.getElementById('year');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // Dropdown menus (Product / Contact) — click-to-toggle, works alongside hover on desktop
  var dropdowns = document.querySelectorAll('.nav__dropdown');
  dropdowns.forEach(function (dd) {
    var trigger = dd.querySelector('.nav__dropdown-trigger');
    if (!trigger) return;
    trigger.addEventListener('click', function (e) {
      e.stopPropagation();
      var isOpen = dd.classList.contains('open');
      dropdowns.forEach(function (other) { other.classList.remove('open'); });
      if (!isOpen) {
        dd.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
      } else {
        trigger.setAttribute('aria-expanded', 'false');
      }
    });
  });
  document.addEventListener('click', function () {
    dropdowns.forEach(function (dd) {
      dd.classList.remove('open');
      var t = dd.querySelector('.nav__dropdown-trigger');
      if (t) t.setAttribute('aria-expanded', 'false');
    });
  });
});
