/**
 * code-highlight.js — Bootstraps syntax highlighting via highlight.js
 * Falls back gracefully to plain text if the library is unavailable.
 */
{
    const highlight = () => {
        if (typeof hljs !== 'undefined') hljs.highlightAll();
    };

    if (document.readyState === 'complete') {
        highlight();
    } else {
        window.addEventListener('load', highlight);
    }
}
