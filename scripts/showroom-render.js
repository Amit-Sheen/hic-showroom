/**
 * showroom-render.js — Renders showroom cards from showroomItems data
 *
 * Each component folder (showroom/components/{id}/) must contain:
 *   - index.js   — the importable web component
 *   - demo.html  — live demo loaded in the preview iframe
 *   - instructions.md   — markdown instructions rendered inside the card
 */
{
    const grid = document.querySelector('.showroom-grid');
    if (grid && typeof showroomItems !== 'undefined') {

        const COMPONENTS_BASE = '../components';

        const escapeHtml = (str) => {
            const div = document.createElement('div');
            div.appendChild(document.createTextNode(str));
            return div.innerHTML;
        };

        // Highlight code blocks inside a container after marked.parse()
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
                        setTimeout(() => (copyBtn.textContent = 'Copy'), 2000);
                    });
                });
                block.appendChild(copyBtn);


            });
        };

        const fetchInstructions = async (id) => {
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
                </div>
                <div class="showroom-card_bar">
                    <div>
                        <h3 class="showroom-card_title">${escapeHtml(item.name)}</h3>
                        <div class="showroom-card_author">by ${escapeHtml(item.author)}</div>
                    </div>
                    <input type="checkbox" class="showroom-card_info-toggle" />
                </div>
                <div class="showroom-card_info">
                    <div class="showroom-card_usage">
                        <h3>Import</h3>
                        <pre><code>import '${COMPONENTS_BASE}/${item.id}/index.js';</code></pre>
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

            // Fetch and render instructions.md
            fetchInstructions(item.id).then((md) => {
                if (!md) {
                    return;
                }
                if (typeof marked !== 'undefined') {
                    const instructionsSection = document.createElement('div');
                    instructionsSection.className = 'showroom-card_markup';
                    instructionsSection.innerHTML = marked.parse(md);
                    highlightCodeBlocks(instructionsSection);
                    card.querySelector('.showroom-card_info').appendChild(instructionsSection);
                } else {
                    instructionsSection.textContent = md;
                }
            });
            highlightCodeBlocks(card);

            return card;
        };

        const fragment = document.createDocumentFragment();
        showroomItems.forEach((item) => fragment.appendChild(createCard(item)));
        grid.appendChild(fragment);
    }
}
