export const showroomItems = [
    {
        id: 'ripple-trails',
        name: 'Ripple Trails',
        author: 'Amit Sheen',
        description: 'A mesmerizing ripple effect that follows the cursor, creating dynamic trails on the screen.',
        customization: [
            {
                attribute: 'data-strength',
                description: 'Ripple displacement intensity.',
                default: '1'
            },
            {
                attribute: 'data-size',
                description: 'How wide ripples spread.',
                default: '1'
            },
            {
                attribute: 'data-speed',
                description: 'How fast the waves propagate and fade.',
                default: '1'
            },
        ],
    },
    {
        id: 'prismatic-shift',
        name: 'Prismatic Shift',
        author: 'Amit Sheen',
        description: 'Hypnotic prismatic effect that shifts colors dynamically, creating a vibrant visual experience.',
        customization: [
            {
                attribute: 'data-strength',
                description: 'Intensity of the prismatic color shift. Higher values create a stronger effect, while lower values create a more subtle effect.',
                default: '10'
            },
        ],
    },
    {
        id: 'wobbly-cursor',
        name: 'Wobbly Cursor',
        author: 'Amit Sheen',
        customization: [
            {
                attribute: 'data-tint',
                description: 'Comma-separated RGB values (each between 0 and 1) that tints the ripple effect.',
                default: '0.18, 0.45, 1.0'
            },
            {
                attribute: 'data-size',
                description: 'Number that controls the size of the ripple effect.',
                default: '240'
            },
            {
                attribute: 'data-strength',
                description: 'Number that controls the intensity of the ripple effect.',
                default: '100'
            },
        ],
    },
    {
        id: 'fire-canvas',
        name: 'Fire Canvas',
        author: 'Amit Sheen',
        customization: [
            {
                attribute: 'data-speed',
                description: 'Controls how quickly the fire animates. Higher values will make the fire move faster.',
                default: '10',
            },
            {
                attribute: 'data-strength',
                description: 'Controls the intensity of the fire effect. Higher values will create a more intense and vibrant fire.',
                default: '10',
            },
        ],
        markdown: 'notes.md',
    },
    {
        id: 'elastic-bulge',
        name: 'Elastic Bulge',
        author: 'Amit Sheen',
        customization: [
            {
                attribute: 'data-strength',
                description: 'Multiplier for the displacement intensity.',
                default: '1'
            },
            {
                attribute: 'data-radius',
                description: 'Radius of the displacement area around the cursor, in pixels.',
                default: '100'
            },
            {
                attribute: 'data-blur',
                description: 'Maximum blur size for the shadow layer, in pixels. Blur is strongest near the cursor and fades toward the edge.',
                default: '5'
            },
        ],
        markdown: 'notes.md',
    },
    {
        id: 'basic-gradient',
        name: 'Basic Gradient',
        author: 'Amit Sheen',
        description: 'A simple yet elegant gradient effect that adds depth and color to your web components.',
        customization: [
            {
                attribute: 'data-tint-start',
                description: 'Comma-separated RGB values (each between 0 and 1) for the starting color of the gradient.',
                default: '1.5, 0.5, 0.5'
            },
            {
                attribute: 'data-tint-end',
                description: 'Comma-separated RGB values (each between 0 and 1) for the ending color of the gradient.',
                default: '0.5, 0.5, 1.5'
            },
            {
                attribute: 'data-angle',
                description: 'The angle of the gradient in degrees. 0 degrees means the gradient goes from left to right, and the angle increases clockwise.',
                default: '0'
            },
        ],
    },
    {
        id: 'rain-drops',
        name: 'Rain Drops',
        author: 'Amit Sheen',
        description: 'Simulates gentle raindrops falling at random positions — each drop creates a subtle expanding ripple and an organic noise-shaped wet spot that slowly fades away.',
        customization: [
            {
                attribute: 'data-frequency',
                description: 'Average number of drops per second.',
                default: '1',
            },
            {
                attribute: 'data-strength',
                description: 'Controls the ripple displacement intensity and the darkness of the wet spot.',
                default: '1',
            },
            {
                attribute: 'data-fade',
                description: 'Controls how quickly the wet spot fades away. Higher values make it disappear faster.',
                default: '1',
            },
        ],
    },
];
