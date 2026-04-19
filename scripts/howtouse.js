import { showroomItems } from '../showroom-data.js';
import { fetchMarkdown, escapeHtml, highlightCodeBlocks } from './utils.js';

window.addEventListener('load', highlightCodeBlocks);
const hash = location.hash.slice(1);

if (hash) {

    //check if the hash matches a component id
    const component = showroomItems.find((c) => c.id === hash);

    if (component) {
        document.querySelectorAll('code').forEach((block) => {
            block.textContent = block.textContent.replaceAll('component-name', hash);
        });

        const h1 = document.querySelector('.page-header h1');
        if (h1) {
            h1.textContent = h1.textContent + " " + component.name;
        }

        const customizationContent = document.querySelector('.customization-content');

        if (component.customization && component.customization.length > 0) {
            customizationContent.innerHTML = `
            <p>You can customize this component using the following options:</p>
            <ul>
                ${component.customization.map((c) => `<li>
                    <strong>${escapeHtml(c.attribute)}</strong>: ${escapeHtml(c.description)} (Default: ${escapeHtml(c.default)})
                </li>`).join('')}
            </ul>
            <p>Example usage:</p>
            <pre><code>&lt;${escapeHtml(component.id)} ${component.customization.map((c) => `${escapeHtml(c.attribute)}="${escapeHtml(c.default)}"`).join(' ')}&gt;
  &lt;!-- Your content here --&gt;
&lt;/${escapeHtml(component.id)}&gt;</code></pre>`;
        } else {
            document.querySelector('.customization-content').innerHTML = `<p>No customization options available for this component.</p>`;
        }

        if (component.markdown) {
            fetchMarkdown(component.id, component.markdown).then((md) => {
                if (!md) return;

                const markdownSection = document.createElement('section');
                markdownSection.className = 'usage-steps';
                markdownSection.innerHTML = `
                    <div class="usage-content">
                        ${md}
                    </div>
                `;
                
                highlightCodeBlocks(markdownSection);

                document.querySelector('.placeholder-markup').replaceWith(markdownSection);
            });
        }
    }
}
