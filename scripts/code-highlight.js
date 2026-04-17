/**
 * code-highlight.js — Bootstraps syntax highlighting via highlight.js
 * Falls back gracefully to plain text if the library is unavailable.
 */
{
    const highlight = () => {
        if (typeof hljs !== 'undefined') {
            document.querySelectorAll('pre code').forEach((block) => {
                hljs.highlightElement(block);

                const copyBtn = document.createElement('button');
                copyBtn.className = 'copy-btn';
                copyBtn.textContent = '📋';
                copyBtn.addEventListener('click', () => {
                    navigator.clipboard.writeText(block.textContent).then(() => {
                        copyBtn.textContent = 'Copied!';
                        setTimeout(() => (copyBtn.textContent = '📋'), 2000);
                    });
                });
                block.parentElement.appendChild(copyBtn);
            });
        }
    };

    if (document.readyState === 'complete') {
        highlight();
    } else {
        window.addEventListener('load', highlight);
    }
}
