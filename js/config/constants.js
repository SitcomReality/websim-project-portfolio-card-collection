export const CONFIG = {
    // Card properties
    CARD: {
        MIN_COST: 1,
        MAX_COST: 10,
        MIN_POWER: 0,
        MAX_POWER: 10,
        MIN_HEALTH: 1,
        MAX_HEALTH: 10,
    },

    // Game mechanics
    GAME: {
        STARTING_SANITY: 30,
        STARTING_PATIENCE: 1,
        MAX_PATIENCE: 10,
        PATIENCE_PER_TURN: 1,
        MAX_BOARD_CARDS: 7,
        MAX_HAND_CARDS: 10,
        STARTING_DECK_SIZE: 30,
        STARTING_HAND_SIZE: 4, 
    },

    // Categories
    CATEGORIES: [
        'Tools',
        'Games',
        'Informational',
        'Motley'
    ],

    // Tags
    TAGS: [
        'WIP',
        'Complete',
        'Test',
        'Popular',
        'Abandonware'
    ],

    // Sample projects with defined attributes for gameplay
    SAMPLE_PROJECTS: [
        {
            id: 'project-1',
            title: 'Task Management Tool',
            description: 'A productivity application for managing tasks and projects with a clean interface.',
            category: 'Tools',
            tags: ['Complete', 'Popular'],
            thumbnail: null,
            url: '#',
            gameAttributes: {
                cost: 3,
                power: 2,
                health: 5,
                ability: 'When played, draw a card.'
            }
        },
        {
            id: 'project-2',
            title: 'Space Exploration Game',
            description: 'An interactive browser-based space exploration game with procedurally generated planets.',
            category: 'Games',
            tags: ['WIP', 'Popular'],
            thumbnail: null,
            url: '#',
            gameAttributes: {
                cost: 5,
                power: 4,
                health: 4,
                ability: 'Deal 1 damage to all enemy cards at the end of your turn.'
            }
        },
        {
            id: 'project-3',
            title: 'Climate Data Visualization',
            description: 'Interactive visualizations of climate data from around the world.',
            category: 'Informational',
            tags: ['Complete'],
            thumbnail: null,
            url: '#',
            gameAttributes: {
                cost: 2,
                power: 1,
                health: 3,
                ability: 'Restore 1 Sanity when played.'
            }
        },
        {
            id: 'project-4',
            title: 'Experimental UI Components',
            description: 'A collection of experimental UI components using the latest web technologies.',
            category: 'Motley',
            tags: ['Test', 'WIP'],
            thumbnail: null,
            url: '#',
            gameAttributes: {
                cost: 1,
                power: 1,
                health: 1,
                ability: 'Each time you play another card, gain +1/+1.'
            }
        },
        {
            id: 'project-5',
            title: 'Vintage Code Editor',
            description: 'A code editor with vintage aesthetic and modern functionality.',
            category: 'Tools',
            tags: ['Abandonware', 'Complete'],
            thumbnail: null,
            url: '#',
            gameAttributes: {
                cost: 4,
                power: 3,
                health: 6,
                ability: 'When damaged, restore 1 Patience.'
            }
        }
    ]
};