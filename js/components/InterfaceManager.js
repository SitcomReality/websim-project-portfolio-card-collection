export class InterfaceManager {
    constructor() {
        this.collectionButton = document.getElementById('nav-collection');
        this.gameplayButton = document.getElementById('nav-gameplay');
        this.collectionSection = document.getElementById('collection-section');
        this.gameplaySection = document.getElementById('gameplay-section');
        
        this.setupEventListeners();
    }
    
    setupEventListeners() {
        this.collectionButton.addEventListener('click', () => this.showCollection());
        this.gameplayButton.addEventListener('click', () => this.showGameplay());
    }
    
    showCollection() {
        // Update section visibility
        this.collectionSection.classList.add('active-view');
        this.collectionSection.classList.remove('inactive-view');
        this.gameplaySection.classList.add('inactive-view');
        this.gameplaySection.classList.remove('active-view');
        
        // Update navigation buttons
        this.collectionButton.classList.add('active');
        this.gameplayButton.classList.remove('active');
        
        // Scroll to collection section
        this.collectionSection.scrollIntoView({ behavior: 'smooth' });
    }
    
    showGameplay() {
        // Update section visibility
        this.collectionSection.classList.add('inactive-view');
        this.collectionSection.classList.remove('active-view');
        this.gameplaySection.classList.add('active-view');
        this.gameplaySection.classList.remove('inactive-view');
        
        // Update navigation buttons
        this.collectionButton.classList.remove('active');
        this.gameplayButton.classList.add('active');
        
        // Scroll to gameplay section
        this.gameplaySection.scrollIntoView({ behavior: 'smooth' });
    }
}