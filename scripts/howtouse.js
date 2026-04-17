const hash = location.hash.slice(1);

const escapeHtml = (str) => {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
};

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

        if (component.customization && component.customization.length > 0) {
            document.querySelector('.customization-content').innerHTML = `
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
    }
}
