export class Search {
    constructor(inputId, collection) {
        this.input = document.getElementById(inputId);
        this.collection = collection;
        this.setupEventListeners();
    }
    
    setupEventListeners() {
        this.input.addEventListener('input', this.handleSearch.bind(this));
    }
    
    handleSearch() {
        const searchTerm = this.input.value.toLowerCase().trim();
        
        if (!searchTerm) {
            // If search is empty, show all projects
            this.collection.filterProjects(() => true);
            return;
        }
        
        // Filter projects by title or description
        this.collection.filterProjects(project => 
            project.title.toLowerCase().includes(searchTerm) || 
            project.description.toLowerCase().includes(searchTerm)
        );
    }
    
    clear() {
        this.input.value = '';
        this.collection.filterProjects(() => true);
    }
}

