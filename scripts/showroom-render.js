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
        block.parentElement.appendChild(copyBtn);
    });
};

const fetchNotes = async (id, file) => {
    try {
        const res = await fetch(`${COMPONENTS_BASE}/${id}/${file}`);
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
            <a href="${COMPONENTS_BASE}/${item.id}/demo.html" target="_blank" rel="noopener" class="showroom-card_open"></a>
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
                <pre><code>import '${IMPORT_BASE}/${item.id}';</code></pre>
            </div>
            <div class="showroom-card_usage">
                <h3>Usage</h3>
                <pre><code>&lt;${escapeHtml(item.id)}&gt;
    &lt;!-- Your content here --&gt;
&lt;/${escapeHtml(item.id)}&gt;</code></pre>
            </div>
            ${item.customization ? `<div class="showroom-card_usage">
                <h3>Customization</h3>
                <ul>
                    ${item.customization.map((c) => `<li>
                        <strong>${escapeHtml(c.attribute)}</strong>: ${escapeHtml(c.description)} (Default: ${escapeHtml(c.default)})
                    </li>`).join('')}
                </ul>
            </div>
            <div class="showroom-card_usage">
                <p>Example usage:</p>
                <pre><code>&lt;${escapeHtml(item.id)} ${item.customization.map((c) => `${escapeHtml(c.attribute)}="${escapeHtml(c.default)}"`).join(' ')}&gt;
    &lt;!-- Your content here --&gt;
&lt;/${escapeHtml(item.id)}&gt;</code></pre>
            </div>` : ''}
            <a class="link" href="./howtouse.html#${escapeHtml(item.id)}">Learn how to use this component</a>

        </div>
    `;

    // Fetch and render markdown if available
    if (item.markdown) {
        fetchNotes(item.id, item.markdown).then((md) => {
            if (!md) {
                return;
            }

            const notesSection = document.createElement('div');
            notesSection.className = 'showroom-card_markup';

            if (typeof marked !== 'undefined') {
                marked.use({ renderer: { html: () => '' } });
                notesSection.innerHTML = marked.parse(md);
                highlightCodeBlocks(notesSection);
            } else {
                notesSection.textContent = md;
            }
            card.querySelector('.showroom-card_info').appendChild(notesSection);
        });
    }
    
    highlightCodeBlocks(card);
    return card;
};

const grid = document.querySelector('.showroom-grid');

if (grid && typeof showroomItems !== 'undefined') {
    const fragment = document.createDocumentFragment();
    showroomItems.forEach((item) => fragment.appendChild(createCard(item)));
    grid.appendChild(fragment);
}
