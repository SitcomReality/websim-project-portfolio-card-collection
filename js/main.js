import { CONFIG } from './config/constants.js';
import { CardCollection } from './components/Collection.js';
import { Search } from './components/Search.js';
import { Filter } from './components/Filter.js';
import { Gameplay } from './components/Gameplay.js';
import { fetchUserProjects } from './utils/profileData.js';
import { InterfaceManager } from './components/InterfaceManager.js';

// Initialize the application
async function initApp() {
    try {
        // Get projects data - first from the API, then add our sample projects
        const apiProjects = await fetchUserProjects();
        const allProjects = [...apiProjects, ...CONFIG.SAMPLE_PROJECTS];

        // Initialize interface components
        const collection = new CardCollection('cards-grid', allProjects);
        const search = new Search('search-input', collection);
        const filter = new Filter(collection);
        const interfaceManager = new InterfaceManager();

        // Initialize Gameplay - this now sets up Engine, UIManager, Renderer, Controller internally
        const gameplay = new Gameplay(allProjects);

        // Render the initial state for the collection
        collection.render();

        // Event listeners for category filters
        const categoryButtons = document.querySelectorAll('.category-btn');
        const tagButtons = document.querySelectorAll('.tag-btn');

        categoryButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                categoryButtons.forEach(btn => btn.classList.remove('active'));
                e.target.classList.add('active');

                const category = e.target.dataset.category;
                filter.filterByCategory(category === 'all' ? null : category);
            });
        });

        tagButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                e.target.classList.toggle('active');

                const activeTags = Array.from(document.querySelectorAll('.tag-btn.active'))
                    .map(btn => btn.dataset.tag);

                filter.filterByTags(activeTags.length === 0 ? null : activeTags);
            });
        });

        // Initialize sort dropdown
        document.getElementById('sort-select').addEventListener('change', (e) => {
            filter.sortBy(e.target.value);
        });

        // Game control event listeners are now handled internally by GameplayController
        // No need for listeners here anymore:
        // document.getElementById('draw-card').addEventListener('click', () => gameplay.drawCard()); // Removed
        // document.getElementById('end-turn').addEventListener('click', () => gameplay.endTurn()); // Removed
        // document.getElementById('restart-game').addEventListener('click', () => gameplay.restartGame()); // Removed

    } catch (error) {
        console.error('Error initializing app:', error);
        // Display a user-friendly error message on the page if initialization fails badly
        const appElement = document.getElementById('app');
        if (appElement) {
             appElement.innerHTML = '<h1 style="color: red; text-align: center;">Application Error</h1><p style="text-align: center;">Could not initialize the application. Please check the console for details or try refreshing.</p>';
        }
    }
}

// Start the application when DOM is fully loaded
document.addEventListener('DOMContentLoaded', initApp);