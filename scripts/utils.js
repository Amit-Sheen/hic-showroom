import { marked } from 'https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.2/lib/marked.esm.js';
import hljs from 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/es/highlight.min.js';

export const COMPONENTS_BASE = '../components';
export const IMPORT_BASE = 'https://esm.sh/hic-components';

export const escapeHtml = (str) => {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
};

export const fetchMarkdown = async (id, file) => {
    try {
        const res = await fetch(`${COMPONENTS_BASE}/${id}/${file}`);
        if (!res.ok) return null;

        const text = await res.text();
        marked.use({ renderer: { html: () => '' } });
        return marked.parse(text);
        
    } catch {
        return null;
    }
};

export const highlightCodeBlocks = (container) => {
    
    if (typeof hljs === 'undefined') return;
    container = container.target || container || document;

    container.querySelectorAll('pre code').forEach((block) => {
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
};

