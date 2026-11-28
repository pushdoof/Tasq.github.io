(() => {
  const rail = document.querySelector('.site-rail');
  const menu = rail.querySelector('.site-menu');
  const drawer = document.querySelector('.site-drawer');
  const open = document.querySelector('.site-menu-open');
  const close = drawer.querySelector('.site-menu-close');
  const wide = matchMedia('(min-width: 74rem)');

  if (typeof drawer.showModal !== 'function') return;

  function placeMenu() {
    if (wide.matches) {
      if (drawer.open) drawer.close();
      rail.append(menu);
    } else {
      drawer.append(menu);
    }
    open.hidden = wide.matches;
  }

  open.addEventListener('click', () => {
    open.focus({ preventScroll: true });
    drawer.showModal();
  });
  close.addEventListener('click', () => drawer.close());
  drawer.addEventListener('click', (event) => {
    if (event.target === drawer && event.clientX < drawer.getBoundingClientRect().left) {
      drawer.close();
    }
  });
  menu.addEventListener('click', (event) => {
    if (drawer.open && event.target.closest('a')?.hash === '#site-footer') drawer.close();
  });

  wide.addEventListener('change', placeMenu);
  placeMenu();
})();
