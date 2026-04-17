/**
 * Each entry represents one showcased web component.
 * Fields:
 * - id: Unique identifier, used for file paths and element tags
 * - name: Display name shown in the showroom
 * - author: Creator's name shown in the showroom
 * - description: (optional) Short description shown in the showroom card
 */
const showroomItems = [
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
                description: 'How fast the Wave propagate and fade.',
                default: '1'
            },
        ],
    },
    {
        id: 'prismatic-shift',
        name: 'Prismatic Shift',
        author: 'Amit Sheen',
        description: 'An hypnotic prismatic effect that shifts colors dynamically, creating a vibrant visual experience.',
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
                description: 'controls how quickly the fire animates. Higher values will make the fire move faster',
                default: '10',
            },
            {
                attribute: 'data-strength',
                description: 'controls the intensity of the fire effect. Higher values will create a more intense and vibrant fire',
                default: '10',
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
];
