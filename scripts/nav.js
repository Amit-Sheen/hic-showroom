/**
 * nav.js — Shared navigation behavior
 * - Sets "active" class on current page link
 * - Handles mobile menu toggle
 */
{
    const currentPage = location.pathname.split('/').pop() || 'index.html';
    const links = document.querySelectorAll('.nav-list a[data-nav]');

    for (const link of links) {
        if (link.getAttribute('href') === currentPage) {
            link.classList.add('active');
            link.setAttribute('aria-current', 'page');
        }
    }

    const toggle = document.querySelector('.nav-toggle');
    const navList = document.querySelector('.nav-list');

    if (toggle && navList) {
        toggle.addEventListener('click', () => {
            const expanded = toggle.getAttribute('aria-expanded') === 'true';
            toggle.setAttribute('aria-expanded', String(!expanded));
            navList.classList.toggle('open');
        });

        navList.addEventListener('click', (e) => {
            if (e.target.tagName === 'A') {
                navList.classList.remove('open');
                toggle.setAttribute('aria-expanded', 'false');
            }
        });
    }
}
