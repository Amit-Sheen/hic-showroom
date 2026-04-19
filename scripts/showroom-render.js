import { showroomItems } from '../showroom-data.js';
import { fetchMarkdown, escapeHtml, highlightCodeBlocks, COMPONENTS_BASE, IMPORT_BASE } from './utils.js';

const createCard = (item) => {
    
    const card = document.createElement('article');
    card.className = 'showroom-card';

    card.innerHTML = `
        <div class="showroom-card_preview" id="${escapeHtml(item.id)}">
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
        fetchMarkdown(item.id, item.markdown).then((md) => {
            if (!md) return;

            const notesSection = document.createElement('div');
            notesSection.className = 'showroom-card_markup';
            notesSection.innerHTML = md;
            
            highlightCodeBlocks(notesSection);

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
