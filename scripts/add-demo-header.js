window.addEventListener('DOMContentLoaded', () => {

    // Check if the page if is in an iframe:
    if (window.self !== window.top) {
        return;
    }

    // check if the header is already added 
    const headerContainer = document.querySelector('.added-header');
    if (headerContainer) {
        return;
    }

    // Add a header with a back link to the showroom:
    const style = document.createElement('style');
    style.textContent = `
        .added-header {
            position: sticky;
            top: 0;
            width: 100%;
            background: #000;
            color: #fff;
            padding: 1rem;
            z-index: 1000;
            box-shadow: 0 0 1em #fff3;

            .back-link {
                color: #fff;
                text-decoration: none;


                &:hover {
                    color: #7b6ff0;
                }
            }
        }
    `;
    document.head.appendChild(style);

    const header = document.createElement('header');
    header.className = 'added-header';
    header.innerHTML = `
        <a href="../../showroom.html" class="back-link">⇐ Back to the Showroom</a>
    `;
    document.body.insertAdjacentElement('afterbegin', header);
});

