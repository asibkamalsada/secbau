(() => {
    const els = Array.from(document.querySelectorAll('[data-reveal]'));
    if (!els.length) return;

    // Optional stagger: parent sets per-child delays
    document.querySelectorAll('[data-reveal-stagger]').forEach((parent) => {
        const step = parseInt(parent.getAttribute('data-reveal-stagger') || '60', 10);
        parent.querySelectorAll(':scope > [data-reveal]').forEach((child, i) => {
            if (!child.hasAttribute('data-reveal-delay')) child.setAttribute('data-reveal-delay', String(i * step));
        });
    });

    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        els.forEach((el) => el.classList.add('reveal-show'));
        return;
    }

    // Reveal once on enter, then stop observing
    const io = new IntersectionObserver((entries) => {
        entries.forEach(({isIntersecting, target}) => {
            if (!isIntersecting) return;
            const delay = target.getAttribute('data-reveal-delay');
            if (delay) target.style.transitionDelay = `${parseInt(delay, 10)}ms`;
            target.classList.add('reveal-show');
            io.unobserve(target);
        });
    }, {rootMargin: '0px 0px -8% 0px', threshold: 0.08});

    els.forEach((el) => io.observe(el));
})();
