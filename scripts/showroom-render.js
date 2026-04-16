const COMPONENTS_BASE = '../components';
const IMPORT_BASE = 'https://esm.sh/hic-components';

const escapeHtml = (str) => {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
};

// Highlight code blocks and add copy buttons after card content is rendered
const highlightCodeBlocks = (container) => {
    if (typeof hljs === 'undefined') return;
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
        block.appendChild(copyBtn);
    });
};

const fetchNotes = async (id) => {
    try {
        const res = await fetch(`${COMPONENTS_BASE}/${id}/notes.md`);
        if (!res.ok) return null;
        return await res.text();
    } catch {
        return null;
    }
};

const createCard = (item) => {
    const card = document.createElement('article');
    card.className = 'showroom-card';

    card.innerHTML = `
        <div class="showroom-card_preview">
            <iframe
                src="${COMPONENTS_BASE}/${item.id}/demo.html"
                sandbox="allow-scripts allow-same-origin"
                loading="lazy"
                title="Live preview of ${escapeHtml(item.name)}"
            ></iframe>
            <a href="${COMPONENTS_BASE}/${item.id}/demo.html" target="_blank" class="showroom-card_open"></a>
        </div>
        <div class="showroom-card_bar">
            <div>
                <h3 class="showroom-card_title">${escapeHtml(item.name)}</h3>
                <div class="showroom-card_author">by ${escapeHtml(item.author)}</div>
            </div>
            <input type="checkbox" class="showroom-card_info-toggle" />
        </div>
        ${item.description ? `<p class="showroom-card_description">${escapeHtml(item.description)}</p>` : ''}
        <div class="showroom-card_info">
            <div class="showroom-card_usage">
                <h3>Import</h3>
                <pre><code>import '${IMPORT_BASE}/${item.id}/index.js';</code></pre>
            </div>
            <div class="showroom-card_usage">
                <h3>Usage</h3>
                <pre><code>&lt;${escapeHtml(item.id)}&gt;
    &lt;!-- Your content here --&gt;
&lt;/${escapeHtml(item.id)}&gt;</code></pre>
                <a class="link" href="./howto.html#${escapeHtml(item.id)}" class="showroom-card_learn-more">Learn how to use this component</a>
            </div>
        </div>
    `;

    // Fetch and render notes.md
    fetchNotes(item.id).then((md) => {
        if (!md) {
            return;
        }

        const notesSection = document.createElement('div');
        notesSection.className = 'showroom-card_markup';

        if (typeof marked !== 'undefined') {
            notesSection.innerHTML = marked.parse(md);
            highlightCodeBlocks(notesSection);
        } else {
            notesSection.textContent = md;
        }
        card.querySelector('.showroom-card_info').appendChild(notesSection);
    });
    
    highlightCodeBlocks(card);
    return card;
};

const grid = document.querySelector('.showroom-grid');

if (grid && typeof showroomItems !== 'undefined') {
    const fragment = document.createDocumentFragment();
    showroomItems.forEach((item) => fragment.appendChild(createCard(item)));
    grid.appendChild(fragment);
}
